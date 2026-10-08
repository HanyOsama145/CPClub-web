import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import crypto from "crypto";
import { computeAndAwardForStudent } from "@/lib/achievements";
import { runBackup } from "@/lib/backup";
import { sendAlert } from "@/lib/alert";
import { vjFetchJson, VJudgeBlockedError } from "@/lib/vjudge";

// Scheduled job: always run live. Without this, Next.js test-runs the route while
// building the site; it reads request headers, which throws Next's internal
// "dynamic" signal, and our error handler mistook that for a crash and sent an alert.
export const dynamic = "force-dynamic";

// VJudge blocks server requests (students' browsers sync VJudge instead), so after
// the first block this run stops trying, instead of waiting on every student/sheet.
let vjBlocked = false;
async function vjTry(url: string) {
  if (vjBlocked) return null;
  try { return await vjFetchJson(url); }
  catch (e) { if (e instanceof VJudgeBlockedError) vjBlocked = true; throw e; }
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
// Use service role to bypass RLS during background sync
const supabase = createClient(supabaseUrl, supabaseServiceKey);

const CF_API_KEY = process.env.CODEFORCES_API_KEY?.trim();
const CF_API_SECRET = process.env.CODEFORCES_API_SECRET?.trim();

// Helper to generate authenticated CF API URL
function generateCFAuthUrl(methodName: string, params: Record<string, string>): string {
  if (!CF_API_KEY || !CF_API_SECRET) {
    // Fallback to unauthenticated URL if keys are not provided
    const searchParams = new URLSearchParams(params);
    return `https://codeforces.com/api/${methodName}?${searchParams.toString()}`;
  }

  const time = Math.floor(Date.now() / 1000).toString();
  const rand = Math.floor(Math.random() * 900000 + 100000).toString(); // 6 digit random string

  const allParams: Record<string, string> = {
    ...params,
    apiKey: CF_API_KEY,
    time: time,
  };

  // Sort params lexicographically by key, then by value
  const sortedKeys = Object.keys(allParams).sort();
  const sortedParamsArr = sortedKeys.map(k => `${k}=${encodeURIComponent(allParams[k])}`);
  const queryString = sortedParamsArr.join('&');

  const textToHash = `${rand}/${methodName}?${queryString}#${CF_API_SECRET}`;
  const hash = crypto.createHash('sha512').update(textToHash).digest('hex');
  const apiSig = `${rand}${hash}`;

  return `https://codeforces.com/api/${methodName}?${queryString}&apiSig=${apiSig}`;
}

export async function GET(request: Request) {
  vjBlocked = false; // module state survives between runs on a warm instance
  try {
    const authHeader = request.headers.get("authorization");
    if ((!process.env.CRON_SECRET || authHeader !== `Bearer ${process.env.CRON_SECRET}`) && process.env.NODE_ENV !== 'development') {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // 0. Nightly database backup first, so a sync problem can't skip it.
    try {
      const b = await runBackup(supabase);
      if (b.errors.length) await sendAlert("backup-partial", "Nightly backup skipped some tables", b.errors.join("\n"));
    } catch (e) {
      console.error("Nightly backup failed:", e);
      await sendAlert("backup-failed", "Nightly database backup failed", e instanceof Error ? e.message : String(e));
    }

    // 1. Fetch all students with a Codeforces OR a VJudge handle (Level 1/2
    //    students often only use VJudge).
    const { data: allStudents, error: studentsError } = await supabase
      .from("students")
      .select("id, codeforces_handle, vjudge_handle, points");

    if (studentsError) throw studentsError;
    const students = (allStudents || [])
      .map(s => ({ ...s, codeforces_handle: s.codeforces_handle?.trim() || null, vjudge_handle: s.vjudge_handle?.trim() || null }))
      .filter(s => s.codeforces_handle || s.vjudge_handle);
    if (students.length === 0) {
      return NextResponse.json({ message: "No students to sync" });
    }

    // Problems that don't stop the run; reported in one alert at the end.
    const problems: string[] = [];

    // 2. Fetch everyone's rating in one call. Codeforces rejects the WHOLE call if
    //    a single handle doesn't exist ("User with handle X not found"), so drop
    //    that handle and retry. A non-JSON answer (busy / rate-limited / blocked)
    //    must not crash the run: record it and carry on with the rest.
    let cfHandles = students.filter(s => s.codeforces_handle).map(s => s.codeforces_handle as string);
    let userData: any = { status: "SKIPPED" };
    for (let attempt = 0; attempt < 4 && cfHandles.length > 0; attempt++) {
      try {
        const r = await fetch(generateCFAuthUrl("user.info", { handles: cfHandles.join(";") }));
        const text = await r.text();
        try { userData = JSON.parse(text); }
        catch { throw new Error(`Codeforces answered HTTP ${r.status} with a non-JSON page: ${text.replace(/\s+/g, " ").slice(0, 150)}`); }
        const missing = userData.status === "FAILED" && String(userData.comment || "").match(/handle (\S+) not found/i)?.[1];
        if (!missing) break;
        problems.push(`Codeforces handle not found (skipped): ${missing}`);
        cfHandles = cfHandles.filter(h => h.toLowerCase() !== missing.toLowerCase());
      } catch (e) {
        problems.push(`Codeforces ratings not updated: ${e instanceof Error ? e.message : String(e)}`);
        userData = { status: "ERROR" };
        break;
      }
    }
    if (userData.status === "FAILED") problems.push(`Codeforces ratings not updated: ${userData.comment}`);

    if (userData.status === "OK") {
      for (const cfUser of userData.result) {
        const student = students.find(s => s.codeforces_handle?.toLowerCase() === cfUser.handle.toLowerCase());
        if (student) {
          await supabase
            .from("students")
            .update({ points: cfUser.rating || 0 })
            .eq("id", student.id);
        }
      }
    }

    // 3. Fetch Activity (user.status) for heatmap
    // Since hitting user.status for everyone simultaneously might trigger rate limits,
    // we process sequentially with a small delay
    const todayStr = new Date().toISOString().split('T')[0];

    for (const student of students) {
      try {
        let cfSolvedToday = 0;
        let vjSolvedToday = 0;

        // --- Codeforces ---
        if (student.codeforces_handle) try {
          const statusUrl = generateCFAuthUrl("user.status", { handle: student.codeforces_handle, from: "1", count: "100" });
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
          console.error(`Error fetching CF status for ${student.codeforces_handle}:`, err);
        }

        // --- VJudge ---
        try {
          // Their VJudge username, or their CF handle (many reuse it on VJudge).
          const vjHandle = (student.vjudge_handle || student.codeforces_handle)!;
          const vjStatusUrl = `https://vjudge.net/status/data?draw=1&start=0&length=100&un=${encodeURIComponent(vjHandle)}`;
          const vjData = await vjTry(vjStatusUrl);
          
          if (vjData && vjData.data) {
            const todayVjSubmissions = vjData.data.filter((sub: any) => {
              const subDate = new Date(sub.time).toISOString().split('T')[0];
              return subDate === todayStr && sub.status === "Accepted";
            });
            vjSolvedToday = new Set(todayVjSubmissions.map((s:any) => s.problemId)).size;
          }
        } catch (err) {
          console.error(`Error fetching VJudge status for ${student.codeforces_handle}:`, err);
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
        console.error(`Activity Error for ${student.codeforces_handle}:`, err);
      }
      
      // Delay to avoid CF rate limiting
      await new Promise(resolve => setTimeout(resolve, 300));
    }

    // 4. Fetch Training Sheets Progress
    const { data: sheets } = await supabase
      .from("training_sheets")
      .select("id, codeforces_contest_id, vjudge_contest_id, cf_group")
      .or("codeforces_contest_id.not.is.null,vjudge_contest_id.not.is.null");

    if (sheets && sheets.length > 0) {
      for (const sheet of sheets) {
        if (sheet.codeforces_contest_id) {

        try {
          // Private group contests require asManager=true (and the API-key
          // account must be a manager of that group).
          const standingsParams: Record<string, string> = { contestId: sheet.codeforces_contest_id, showUnofficial: "true" };
          if (sheet.cf_group) standingsParams.asManager = "true";
          const standingsUrl = generateCFAuthUrl("contest.standings", standingsParams);
          const standingsRes = await fetch(standingsUrl);
          const standingsData = await standingsRes.json();

          if (standingsData.status === "OK") {
            // A handle can appear more than once (official + virtual/practice).
            // Keep each handle's BEST solved count.
            const bestByHandle: Record<string, number> = {};
            for (const row of standingsData.result.rows) {
              const solved = row.problemResults.filter((pr: { points: number }) => pr.points > 0).length;
              for (const m of row.party.members) {
                const h = m.handle.toLowerCase();
                if (solved > (bestByHandle[h] ?? -1)) bestByHandle[h] = solved;
              }
            }

            for (const student of students) {
              const h = student.codeforces_handle?.toLowerCase();
              if (!h || !(h in bestByHandle)) continue;
              const solvedCount = bestByHandle[h];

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
                  .insert({ student_id: student.id, sheet_id: sheet.id, solved_count: solvedCount });
              }
            }
          }
        } catch (err) {
          console.error(`Error fetching standings for contest ${sheet.codeforces_contest_id}:`, err);
        }
        } else if (sheet.vjudge_contest_id) {
          try {
            const vjUrl = `https://vjudge.net/contest/rank/single/${sheet.vjudge_contest_id}`;
            const vjData = await vjTry(vjUrl);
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
              
              const h = String(handle || "").toLowerCase();
              const student = students.find(s => s.vjudge_handle?.toLowerCase() === h)
                || students.find(s => s.codeforces_handle?.toLowerCase() === h);
              
              if (student) {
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
              }
            }
          } catch (err) {
            console.error(`Error fetching VJudge standings for contest ${sheet.vjudge_contest_id}:`, err);
          }
        }

        // Delay
        await new Promise(resolve => setTimeout(resolve, 500));
      }
    }

    // 5. All-platform stats and badge awards for every synced student.
    for (const s of students) {
      try {
        await computeAndAwardForStudent(supabase, s.id);
      } catch (err) {
        console.error(`Achievements error for ${s.id}:`, err);
      }
      await new Promise(resolve => setTimeout(resolve, 300));
    }

    if (problems.length) {
      await sendAlert("sync-stats-problems", "Nightly sync finished, but with problems", problems.join("\n"));
    }
    return NextResponse.json({ success: true, message: "Sync completed", problems });

  } catch (error: any) {
    console.error("Sync API Error:", error);
    await sendAlert("sync-stats-crash", "Nightly Codeforces sync crashed", String(error?.stack || error?.message || error));
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
