// Server-only: computes a student's all-platform stats (Codeforces + VJudge)
// and awards badges. Must be called with a service-role Supabase client from
// an API route — never from the browser. Students cannot grant themselves
// badges: the only client-writable field is `student_achievements.visible`.
import type { SupabaseClient } from "@supabase/supabase-js";

/** Unique accepted problems on Codeforces, keyed as `${contestId}${index}` (e.g. "1326D1"). */
async function fetchCfSolvedSet(handle: string): Promise<Set<string>> {
  const res = await fetch(`https://codeforces.com/api/user.status?handle=${encodeURIComponent(handle)}`);
  const json = await res.json();
  const set = new Set<string>();
  if (json?.status === "OK" && Array.isArray(json.result)) {
    for (const s of json.result) {
      if (s?.verdict === "OK" && s.problem) {
        set.add(`${s.problem.contestId ?? ""}${s.problem.index ?? ""}`);
      }
    }
  }
  return set;
}

/** VJudge accepted records grouped by judge, e.g. { CodeForces: ["13E", ...], AtCoder: [...] }. */
async function fetchVjAcRecords(handle: string): Promise<Record<string, string[]> | null> {
  const res = await fetch(`https://vjudge.net/user/solveDetail/${encodeURIComponent(handle)}`, {
    headers: { accept: "application/json", "user-agent": "Mozilla/5.0" },
  });
  const json = await res.json();
  return acRecordsOf(json);
}

/** Pull `acRecords` out of a VJudge solveDetail response, or null if it isn't one. */
export function acRecordsOf(json: unknown): Record<string, string[]> | null {
  const ac = (json as { acRecords?: unknown } | null)?.acRecords;
  return ac && typeof ac === "object" ? (ac as Record<string, string[]>) : null;
}

/** Current streak (must reach today or yesterday) and longest-ever streak from active dates (YYYY-MM-DD). */
function computeStreaks(activeDates: string[]): { current: number; longest: number } {
  const days = Array.from(new Set(activeDates)).sort(); // ascending, unique
  if (days.length === 0) return { current: 0, longest: 0 };

  const toDay = (d: string) => Math.floor(new Date(d + "T00:00:00Z").getTime() / 86400000);
  const nums = days.map(toDay);

  let longest = 1;
  let run = 1;
  for (let i = 1; i < nums.length; i++) {
    run = nums[i] === nums[i - 1] + 1 ? run + 1 : 1;
    if (run > longest) longest = run;
  }

  const today = Math.floor(Date.now() / 86400000);
  const last = nums[nums.length - 1];
  let current = 0;
  if (last === today || last === today - 1) {
    current = 1;
    for (let i = nums.length - 1; i > 0; i--) {
      if (nums[i - 1] === nums[i] - 1) current++;
      else break;
    }
  }
  return { current, longest };
}

export interface AchievementRunResult {
  total_solved: number;
  cf_solved: number;
  vj_solved: number;
  current_streak: number;
  longest_streak: number;
  weekly_solved: number;
  sheets_completed: number;
  total_sheets: number;
  rank: number;
  peers: number;
  newly_earned: string[];
}

/**
 * Recompute a student's stats from Codeforces + VJudge and award any badges
 * whose conditions are now met. Badges are permanent (never revoked).
 */
export async function computeAndAwardForStudent(
  supabase: SupabaseClient,
  studentId: string,
  // VJudge solved list fetched (and signature-checked) via the student's browser.
  // VJudge blocks our server, so without it we keep the last known VJudge numbers.
  opts: { vjRecords?: Record<string, string[]> | null } = {}
): Promise<AchievementRunResult | null> {
  const { data: student } = await supabase
    .from("students")
    .select("id, level, codeforces_handle, vjudge_handle, points, pvp_wins, pvp_points")
    .eq("id", studentId)
    .single();
  if (!student) return null;

  // ── All-platform solved count (deduped across CF direct + VJudge's CF mirror) ──
  let cfSet = new Set<string>();
  let vjRecords: Record<string, string[]> | null = opts.vjRecords ?? null;
  if (student.codeforces_handle) {
    try { cfSet = await fetchCfSolvedSet(student.codeforces_handle); } catch (e) { console.error("CF fetch failed:", e); }
  }
  const vjHandle = student.vjudge_handle || student.codeforces_handle;
  if (!vjRecords && vjHandle) {
    // Usually blocked by VJudge's bot check; kept in case it ever lets us in.
    try { vjRecords = await fetchVjAcRecords(vjHandle); } catch { vjRecords = null; }
  }

  let cf_solved: number;
  let vj_solved: number;
  if (vjRecords) {
    const vjCf = Array.isArray(vjRecords["CodeForces"]) ? vjRecords["CodeForces"].map(String) : [];
    const cfUnion = new Set<string>([...cfSet, ...vjCf]);
    let vjOther = 0;
    for (const [judge, list] of Object.entries(vjRecords)) {
      if (judge !== "CodeForces" && Array.isArray(list)) vjOther += list.length;
    }
    cf_solved = cfUnion.size;
    vj_solved = vjOther;
  } else {
    // No fresh VJudge data (e.g. the nightly sync): don't drop the VJudge part
    // the student already earned. Keep the last stored numbers.
    const { data: prev } = await supabase
      .from("student_stats")
      .select("cf_solved, vj_solved")
      .eq("student_id", studentId)
      .maybeSingle();
    cf_solved = Math.max(cfSet.size, Number(prev?.cf_solved) || 0);
    vj_solved = Number(prev?.vj_solved) || 0;
  }
  const total_solved = cf_solved + vj_solved;

  // ── Streaks + weekly volume from the activity heatmap data ──
  const { data: activity } = await supabase
    .from("student_activity")
    .select("date, solved_count")
    .eq("student_id", studentId);
  const rows = activity || [];
  const { current, longest } = computeStreaks(rows.filter(a => a.solved_count > 0).map(a => String(a.date)));
  const weekCutoff = new Date();
  weekCutoff.setDate(weekCutoff.getDate() - 7);
  const weekly_solved = rows
    .filter(a => new Date(a.date) >= weekCutoff)
    .reduce((s, a) => s + (a.solved_count || 0), 0);

  // ── Sheet completion for the student's level ──
  const { data: sheets } = await supabase
    .from("training_sheets")
    .select("id, total_problems")
    .in("level", [student.level, "All"]);
  const { data: progress } = await supabase
    .from("student_sheet_progress")
    .select("sheet_id, solved_count")
    .eq("student_id", studentId);
  const total_sheets = (sheets || []).length;
  const sheets_completed = (sheets || []).filter(sh => {
    const p = (progress || []).find(x => x.sheet_id === sh.id);
    return !!p && sh.total_problems > 0 && p.solved_count >= sh.total_problems;
  }).length;

  // ── Rank within level (by Codeforces rating) ──
  const { data: peersData } = await supabase
    .from("students")
    .select("id, points")
    .eq("level", student.level)
    .order("points", { ascending: false });
  const peers = (peersData || []).length;
  const rank = (peersData || []).findIndex(p => p.id === studentId) + 1;

  // ── Persist stats (server-only table) ──
  const { error: statsError } = await supabase.from("student_stats").upsert(
    {
      student_id: studentId,
      total_solved,
      cf_solved,
      vj_solved,
      current_streak: current,
      longest_streak: longest,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "student_id" }
  );
  if (statsError) console.error("student_stats upsert failed:", statsError.message);

  // ── Blended season score (rewards club effort + skill, fair to beginners) ──
  //   problems×10 + sheets_completed×50 + streak×5 + cf_rating×0.1 + pvp_points
  const season_points = Math.round(
    total_solved * 10 +
    sheets_completed * 50 +
    current * 5 +
    (Number(student.points) || 0) * 0.1 +
    (Number(student.pvp_points) || 0)
  );
  const { error: spError } = await supabase.from("students").update({ season_points }).eq("id", studentId);
  if (spError) console.error("season_points update failed:", spError.message);

  // ── Evaluate badge conditions ──
  const rating = Number(student.points) || 0;
  // Champion (#1 in the level) is only finalized once the season has ended —
  // rankings move all season, so the title is decided on the last day.
  const { data: cfg } = await supabase.from("site_config").select("season_end").eq("id", 1).maybeSingle();
  const seasonEnded = !!cfg?.season_end && Date.now() > new Date(cfg.season_end + "T23:59:59").getTime();
  const { data: defs, error: defsError } = await supabase.from("achievements").select("id, category, threshold");
  if (defsError) console.error("achievements read failed:", defsError.message);
  const earnedIds: string[] = [];
  for (const a of defs || []) {
    const t = a.threshold ?? 0;
    let ok = false;
    switch (a.category) {
      case "on_fire":   ok = longest >= t; break;                 // a past streak still counts
      case "solver":    ok = total_solved >= t; break;
      case "finisher":  ok = a.threshold == null
                          ? total_sheets > 0 && sheets_completed >= total_sheets
                          : sheets_completed >= t; break;
      case "climber":   ok = rating >= t; break;
      case "contender":
        ok = rank > 0 && rank <= t && peers > t; // must actually outrank someone
        if (a.id === "contender_3" && !seasonEnded) ok = false; // Champion is decided at season end
        break;
      case "sprinter":  ok = weekly_solved >= t; break;
      case "duelist":   ok = (Number(student.pvp_wins) || 0) >= t; break;
      case "journey":
        if (a.id === "journey_joined") ok = true;
        else if (a.id === "journey_first_solve") ok = total_solved >= 1;
        else if (a.id === "journey_linked_cf") ok = !!student.codeforces_handle;
        break;
    }
    if (ok) earnedIds.push(a.id);
  }

  // Award (insert-only; existing rows keep their earned_at and visibility).
  let newly_earned: string[] = [];
  if (earnedIds.length > 0) {
    const { data: existing } = await supabase
      .from("student_achievements")
      .select("achievement_id")
      .eq("student_id", studentId);
    const have = new Set((existing || []).map(e => e.achievement_id));
    newly_earned = earnedIds.filter(id => !have.has(id));
    if (newly_earned.length > 0) {
      const { error: awardError } = await supabase
        .from("student_achievements")
        .insert(newly_earned.map(id => ({ student_id: studentId, achievement_id: id })));
      if (awardError) {
        console.error("student_achievements insert failed:", awardError.message);
        newly_earned = [];
      }
    }
  }

  return {
    total_solved, cf_solved, vj_solved,
    current_streak: current, longest_streak: longest,
    weekly_solved, sheets_completed, total_sheets, rank, peers, newly_earned,
  };
}
