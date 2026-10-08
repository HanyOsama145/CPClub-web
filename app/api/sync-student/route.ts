import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import crypto from "crypto";
import { computeAndAwardForStudent, acRecordsOf } from "@/lib/achievements";
import { vjFetchJson, readSignedVjudge, VJudgeBlockedError } from "@/lib/vjudge";
import { vjStatusUrl as vjStatusUrlOf, vjRankUrl, vjSolveDetailUrl } from "@/lib/vjudgeShared";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const supabase = createClient(supabaseUrl, supabaseServiceKey);

const CF_API_KEY = process.env.CODEFORCES_API_KEY?.trim();
const CF_API_SECRET = process.env.CODEFORCES_API_SECRET?.trim();

function generateCFAuthUrl(methodName: string, params: Record<string, string>): string {
  if (!CF_API_KEY || !CF_API_SECRET) {
    const searchParams = new URLSearchParams(params);
    return `https://codeforces.com/api/${methodName}?${searchParams.toString()}`;
  }

  const time = Math.floor(Date.now() / 1000).toString();
  const rand = Math.floor(Math.random() * 900000 + 100000).toString(); 

  const allParams: Record<string, string> = {
    ...params,
    apiKey: CF_API_KEY,
    time: time,
  };

  const sortedKeys = Object.keys(allParams).sort();
  const sortedParamsArr = sortedKeys.map(k => `${k}=${encodeURIComponent(allParams[k])}`);
  const queryString = sortedParamsArr.join('&');

  const textToHash = `${rand}/${methodName}?${queryString}#${CF_API_SECRET}`;
  const hash = crypto.createHash('sha512').update(textToHash).digest('hex');
  const apiSig = `${rand}${hash}`;

  return `https://codeforces.com/api/${methodName}?${queryString}&apiSig=${apiSig}`;
}

// In-memory rate limiting map
const RATE_LIMIT_WINDOW = 60 * 1000; // 1 minute
const MAX_REQUESTS = 5; // max 5 requests per minute per IP

const ipRateLimitMap = new Map<string, { count: number, resetTime: number }>();

export async function POST(request: Request) {
  try {
    // 1. Check Rate Limit BEFORE doing any expensive work or DB queries
    const ip = request.headers.get("x-real-ip") || request.headers.get("x-forwarded-for")?.split(',')[0].trim() || "127.0.0.1";
    const now = Date.now();
    const limitData = ipRateLimitMap.get(ip);

    if (limitData) {
      if (now > limitData.resetTime) {
        ipRateLimitMap.set(ip, { count: 1, resetTime: now + RATE_LIMIT_WINDOW });
      } else {
        limitData.count++;
        if (limitData.count > MAX_REQUESTS) {
          return NextResponse.json({ error: "Too Many Requests" }, { status: 429 });
        }
      }
    } else {
      ipRateLimitMap.set(ip, { count: 1, resetTime: now + RATE_LIMIT_WINDOW });
    }

    const authHeader = request.headers.get("Authorization");
    if (!authHeader) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const token = authHeader.replace("Bearer ", "").trim();

    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!supabaseAnonKey) {
      return NextResponse.json({ error: "Server Configuration Error" }, { status: 500 });
    }
    const supabaseAuth = createClient(supabaseUrl, supabaseAnonKey);

    // Verify the token against Supabase. This is a server-to-server call, so on a
    // slow/unstable connection it can transiently fail to connect. Retry a few
    // times with backoff before giving up, so users on poor internet aren't
    // wrongly rejected. A genuinely invalid token returns an authError (no retry).
    let user = null;
    let lastNetworkError: unknown = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const { data, error: authError } = await supabaseAuth.auth.getUser(token);
        if (authError) {
          // The auth server responded and rejected the token — don't retry.
          return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }
        user = data.user;
        break;
      } catch (networkErr) {
        // Connection-level failure (timeout/DNS) — wait and retry.
        lastNetworkError = networkErr;
        if (attempt < 2) {
          await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
        }
      }
    }

    if (!user) {
      if (lastNetworkError) {
        console.error("sync-student: could not reach auth server:", lastNetworkError);
        return NextResponse.json({ error: "Service temporarily unavailable, please try again" }, { status: 503 });
      }
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { studentId } = body;

    // VJudge blocks our server, so the student's browser fetches VJudge through
    // the Worker and sends the signed pages here. Each one is only used if its
    // signature checks out; otherwise we try the server fetch (once — after the
    // first block we stop, so the sync doesn't wait on every sheet).
    const vjSigned: { status?: unknown; solve?: unknown; ranks?: unknown[] } =
      body && typeof body.vjudge === "object" && body.vjudge ? body.vjudge : {};
    const signedRank = (url: string) =>
      (Array.isArray(vjSigned.ranks) ? vjSigned.ranks : []).find((x: any) => x && x.url === url);
    let vjServerBlocked = false;
    const getVj = async (url: string, signed?: unknown) => {
      const fromBrowser = readSignedVjudge(signed, url);
      if (fromBrowser) return fromBrowser;
      if (vjServerBlocked) return null;
      try {
        return await vjFetchJson(url);
      } catch (e) {
        if (e instanceof VJudgeBlockedError) vjServerBlocked = true;
        throw e;
      }
    };

    if (!studentId) {
      return NextResponse.json({ error: "Missing studentId" }, { status: 400 });
    }

    // Object-level authorization: a caller may only sync their own data,
    // unless they are an admin. Prevents IDOR via an arbitrary studentId.
    if (user.id !== studentId) {
      const { data: adminRow } = await supabase
        .from("users")
        .select("role")
        .eq("id", user.id)
        .single();
      if (adminRow?.role !== "admin") {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
    }

    // 1. Fetch the single student
    const { data: student, error: studentError } = await supabase
      .from("students")
      .select("id, codeforces_handle, vjudge_handle, points")
      .eq("id", studentId)
      .single();

    if (studentError || !student) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 });
    }

    // Level 1/2 students often only use VJudge, so either handle is enough to sync.
    const cfHandle: string | null = student.codeforces_handle?.trim() || null;
    const vjOwnHandle: string | null = student.vjudge_handle?.trim() || null;
    if (!cfHandle && !vjOwnHandle) {
      return NextResponse.json({ message: "No Codeforces or VJudge handle configured" });
    }

    // 2. Fetch User Ratings & Info from CF
    if (cfHandle) try {
      const userInfoUrl = `https://codeforces.com/api/user.info?handles=${encodeURIComponent(cfHandle)}`;
      const userRes = await fetch(userInfoUrl);
      const userData = await userRes.json();

      if (userData.status === "OK" && userData.result.length > 0) {
        await supabase
          .from("students")
          .update({ points: userData.result[0].rating || 0 })
          .eq("id", student.id);
      }
    } catch (err) {
      console.error("CF User Info Error:", err);
    }

    // 3. Fetch Activity for heatmap (Codeforces + VJudge)
    try {
      const todayStr = new Date().toISOString().split('T')[0];
      let cfSolvedToday = 0;
      let vjSolvedToday = 0;

      // --- Codeforces ---
      if (cfHandle) try {
        const statusUrl = generateCFAuthUrl("user.status", { handle: cfHandle, from: "1", count: "100" });
        const statusRes = await fetch(statusUrl);
        const statusData = await statusRes.json();

        if (statusData.status === "OK") {
          const todaySubmissions = statusData.result.filter((sub: any) => {
            const subDate = new Date(sub.creationTimeSeconds * 1000).toISOString().split('T')[0];
            return subDate === todayStr && sub.verdict === "OK";
          });
          cfSolvedToday = new Set(todaySubmissions.map((sub: any) => `${sub.problem.contestId}-${sub.problem.index}`)).size;
        }
      } catch (err) {
        console.error("CF Activity Error:", err);
      }

      // --- VJudge ---
      try {
        const vjHandle = vjOwnHandle || cfHandle!;
        const vjData = await getVj(vjStatusUrlOf(vjHandle, 100), vjSigned.status);

        if (vjData && vjData.data) {
          const todayVjSubmissions = vjData.data.filter((sub: any) => {
            const subDate = new Date(sub.time).toISOString().split('T')[0];
            return subDate === todayStr && sub.status === "Accepted";
          });
          vjSolvedToday = new Set(todayVjSubmissions.map((s:any) => s.problemId)).size;
        }
      } catch (err) {
        console.error("VJudge Activity Error:", err);
      }

      const totalUniqueSolvedToday = cfSolvedToday + vjSolvedToday;

      if (totalUniqueSolvedToday > 0) {
        const { data: existingActivity } = await supabase
          .from("student_activity")
          .select("id, solved_count")
          .eq("student_id", student.id)
          .eq("date", todayStr)
          .single();

        if (existingActivity) {
          await supabase
            .from("student_activity")
            .update({ solved_count: Math.max(existingActivity.solved_count, totalUniqueSolvedToday) })
            .eq("id", existingActivity.id);
        } else {
          await supabase
            .from("student_activity")
            .insert({
              student_id: student.id,
              date: todayStr,
              solved_count: totalUniqueSolvedToday
            });
        }
      }
    } catch (err) {
      console.error("Activity Sync Error:", err);
    }

    // 4. Fetch VJudge training-sheet progress for this student.
    const { data: sheets } = await supabase
      .from("training_sheets")
      .select("id, codeforces_contest_id, vjudge_contest_id")
      .not("vjudge_contest_id", "is", null);

    if (sheets && sheets.length > 0) {
      for (const sheet of sheets) {
        try {
          const vjUrl = vjRankUrl(sheet.vjudge_contest_id);
          const vjData = await getVj(vjUrl, signedRank(vjUrl));
          if (!vjData) continue;

          const participantsMap = vjData.participants || {};
          const solvedMap: Record<string, Set<number>> = {};
          
          for (const sub of (vjData.submissions || [])) {
            const [pId, probId, accepted] = sub;
            if (accepted === 1) {
              if (!solvedMap[pId]) solvedMap[pId] = new Set();
              solvedMap[pId].add(probId);
            }
          }

          for (const pId of Object.keys(participantsMap)) {
            const handle = participantsMap[pId][0];
            const solvedCount = solvedMap[pId] ? solvedMap[pId].size : 0;
            
            // Match their VJudge username (or their CF handle, which many reuse on VJudge)
            const h = String(handle || "").toLowerCase();
            if ((vjOwnHandle && h === vjOwnHandle.toLowerCase()) || (cfHandle && h === cfHandle.toLowerCase())) {
              
              const { data: existingProgress } = await supabase
                .from("student_sheet_progress")
                .select("id")
                .eq("student_id", student.id)
                .eq("sheet_id", sheet.id)
                .single();

              if (existingProgress) {
                await supabase
                  .from("student_sheet_progress")
                  .update({ solved_count: solvedCount, updated_at: new Date().toISOString() })
                  .eq("id", existingProgress.id);
              } else {
                await supabase
                  .from("student_sheet_progress")
                  .insert({
                    student_id: student.id,
                    sheet_id: sheet.id,
                    solved_count: solvedCount
                  });
              }
              break; // Found the student, move to next sheet
            }
          }
        } catch (err) {
          console.error(`Error fetching VJudge standings for contest ${sheet.vjudge_contest_id}:`, err);
        }
      }
    }

    // 4b. Codeforces training-sheet progress (including PRIVATE GROUP contests,
    // which need asManager=true). Read this student's best solved count in each
    // CF sheet's standings and store it. Runs before badges so counts are fresh.
    const cfLower = cfHandle?.toLowerCase() || "";
    const { data: cfSheets } = cfHandle
      ? await supabase
          .from("training_sheets")
          .select("id, codeforces_contest_id, cf_group")
          .not("codeforces_contest_id", "is", null)
      : { data: [] as { id: string; codeforces_contest_id: string; cf_group: boolean }[] };

    for (const sheet of cfSheets || []) {
      try {
        const params: Record<string, string> = { contestId: sheet.codeforces_contest_id, showUnofficial: "true", from: "1", count: "1000" };
        if (sheet.cf_group) params.asManager = "true";
        const res = await fetch(generateCFAuthUrl("contest.standings", params));
        const data = await res.json();
        if (data.status === "OK") {
          let best = -1;
          for (const row of data.result.rows) {
            const mine = row.party.members.some((m: { handle: string }) => m.handle.toLowerCase() === cfLower);
            if (mine) {
              const solved = row.problemResults.filter((pr: { points: number }) => pr.points > 0).length;
              if (solved > best) best = solved;
            }
          }
          if (best >= 0) {
            const { data: existing } = await supabase
              .from("student_sheet_progress")
              .select("id").eq("student_id", student.id).eq("sheet_id", sheet.id).single();
            if (existing) {
              await supabase.from("student_sheet_progress")
                .update({ solved_count: best, updated_at: new Date().toISOString() }).eq("id", existing.id);
            } else {
              await supabase.from("student_sheet_progress")
                .insert({ student_id: student.id, sheet_id: sheet.id, solved_count: best });
            }
          }
        }
        await new Promise(r => setTimeout(r, 300)); // CF rate limit
      } catch (err) {
        console.error(`Error fetching CF standings for contest ${sheet.codeforces_contest_id}:`, err);
      }
    }

    // 5. All-platform stats (CF + VJudge) and badge awards — server-side, unfakeable.
    let badges: Awaited<ReturnType<typeof computeAndAwardForStudent>> = null;
    try {
      // VJudge solved list from the browser's signed copy (null = keep last known).
      let vjRecords: Record<string, string[]> | null = null;
      const solveHandle = vjOwnHandle || cfHandle;
      if (solveHandle) {
        try { vjRecords = acRecordsOf(readSignedVjudge(vjSigned.solve, vjSolveDetailUrl(solveHandle))); }
        catch { vjRecords = null; }
      }
      badges = await computeAndAwardForStudent(supabase, student.id, { vjRecords });
    } catch (err) {
      console.error("Achievements error:", err);
    }

    return NextResponse.json({ success: true, message: "Sync completed", badges });

  } catch (error: any) {
    console.error("Student Sync Error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
