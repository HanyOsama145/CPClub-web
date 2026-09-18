import { NextResponse } from "next/server";
import { callerId, service, scoreHandle, type PvpProblem } from "@/lib/pvpServer";

const THROTTLE_MS = 7000; // don't hit CF more than ~once/7s no matter how many clients poll

// Any participant polls this while the match runs. It scores everyone off
// Codeforces, updates standings, and finalizes the match when it's over.
export async function POST(request: Request) {
  try {
    const uid = await callerId(request);
    if (!uid) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const b = await request.json().catch(() => ({}));
    const matchId = String(b.matchId || "");
    if (!matchId) return NextResponse.json({ error: "Missing match." }, { status: 400 });

    const db = service();
    const { data: match } = await db.from("pvp_matches")
      .select("id, status, problems, starts_at, ends_at, last_synced_at, num_problems, winner_id").eq("id", matchId).single();
    if (!match) return NextResponse.json({ error: "Match not found." }, { status: 404 });

    // caller must be in the match
    const { data: mine } = await db.from("pvp_participants").select("id").eq("match_id", matchId).eq("student_id", uid).maybeSingle();
    if (!mine) return NextResponse.json({ error: "Not your match." }, { status: 403 });

    const now = Date.now();
    const startMs = match.starts_at ? new Date(match.starts_at).getTime() : 0;
    const endMs = match.ends_at ? new Date(match.ends_at).getTime() : 0;

    const standings = async () => {
      const { data: rows } = await db.from("pvp_participants")
        .select("student_id, status, solved_count, penalty, place, progress").eq("match_id", matchId);
      const ids = (rows || []).map((r) => r.student_id);
      const { data: studs } = ids.length ? await db.from("students").select("id, name, codeforces_handle, photo_url").in("id", ids) : { data: [] };
      const byId = new Map((studs || []).map((s) => [s.id, s]));
      return (rows || []).map((r) => ({ ...r, student: byId.get(r.student_id) || null }));
    };

    // Problems are handed out ONLY once the clock is live (or the match is done),
    // never during the lobby/countdown — otherwise players could pre-solve.
    const revealProblems = match.status === "finished" || (match.status === "running" && startMs > 0 && now >= startMs);
    const problemsOut = revealProblems ? (match.problems || []) : undefined;

    // Not live yet (lobby / countdown / finished) → just return current state.
    if (match.status !== "running" || now < startMs) {
      return NextResponse.json({ status: match.status, starts_at: match.starts_at, ends_at: match.ends_at, server_now: Date.now(), problems: problemsOut, standings: await standings() });
    }

    // Throttle CF polling across the many clients that may call this at once.
    const lastSync = match.last_synced_at ? new Date(match.last_synced_at).getTime() : 0;
    if (now - lastSync < THROTTLE_MS) {
      return NextResponse.json({ status: match.status, starts_at: match.starts_at, ends_at: match.ends_at, server_now: Date.now(), problems: problemsOut, standings: await standings() });
    }
    await db.from("pvp_matches").update({ last_synced_at: new Date().toISOString() }).eq("id", matchId);

    const problems = (match.problems || []) as PvpProblem[];
    const scoreEnd = Math.min(now, endMs);

    const { data: joined } = await db.from("pvp_participants").select("id, student_id").eq("match_id", matchId).eq("status", "joined");
    const ids = (joined || []).map((j) => j.student_id);
    const { data: studs } = ids.length ? await db.from("students").select("id, codeforces_handle").in("id", ids) : { data: [] };
    const handleById = new Map((studs || []).map((s) => [s.id, s.codeforces_handle as string | null]));

    // Score each player off Codeforces and store their standings.
    for (const j of joined || []) {
      const handle = handleById.get(j.student_id);
      if (!handle) continue;
      try {
        const sc = await scoreHandle(handle, problems, startMs, scoreEnd);
        await db.from("pvp_participants").update({ solved_count: sc.solved, penalty: sc.penalty, progress: sc.progress }).eq("id", j.id);
      } catch { /* transient CF error — keep old standings */ }
    }

    // Re-read fresh standings to decide if the match is over.
    const { data: fresh } = await db.from("pvp_participants")
      .select("id, student_id, solved_count, penalty").eq("match_id", matchId).eq("status", "joined");
    const someoneCleared = (fresh || []).some((r) => r.solved_count >= match.num_problems);
    const timeUp = now >= endMs;

    if (someoneCleared || timeUp) {
      // Rank: most solved, then lowest penalty.
      const ranked = [...(fresh || [])].sort((a, b) => b.solved_count - a.solved_count || a.penalty - b.penalty);
      for (let i = 0; i < ranked.length; i++) {
        await db.from("pvp_participants").update({ place: i + 1 }).eq("id", ranked[i].id);
      }
      const winner = ranked[0];
      await db.from("pvp_matches").update({ status: "finished", winner_id: winner?.student_id || null }).eq("id", matchId);

      // Award: everyone +1 played. Points by placement (only if you solved ≥1):
      //   1st +25 · 2nd +12 · 3rd +6 · anyone else who solved ≥1 → +3.
      // A "win" (and its badges) still belongs to 1st place only.
      for (let i = 0; i < ranked.length; i++) {
        const r = ranked[i];
        const place = i + 1;
        const { data: s } = await db.from("students").select("pvp_points, pvp_wins, pvp_played").eq("id", r.student_id).single();
        const isWinner = r.student_id === winner?.student_id && winner.solved_count > 0;
        const pts = r.solved_count > 0 ? (place === 1 ? 25 : place === 2 ? 12 : place === 3 ? 6 : 3) : 0;
        const newWins = (s?.pvp_wins || 0) + (isWinner ? 1 : 0);
        await db.from("students").update({
          pvp_played: (s?.pvp_played || 0) + 1,
          pvp_wins: newWins,
          pvp_points: (s?.pvp_points || 0) + pts,
        }).eq("id", r.student_id);

        // Unlock duelist badges by win count (bronze/silver/gold).
        if (isWinner) {
          const earned = [["duelist_1", 1], ["duelist_2", 10], ["duelist_3", 50]]
            .filter(([, n]) => newWins >= (n as number)).map(([id]) => id as string);
          if (earned.length) {
            const { data: have } = await db.from("student_achievements")
              .select("achievement_id").eq("student_id", r.student_id).in("achievement_id", earned);
            const haveSet = new Set((have || []).map((h) => h.achievement_id));
            const toAdd = earned.filter((id) => !haveSet.has(id));
            if (toAdd.length) await db.from("student_achievements").insert(toAdd.map((id) => ({ student_id: r.student_id, achievement_id: id })));
          }
        }
      }
      return NextResponse.json({ status: "finished", starts_at: match.starts_at, ends_at: match.ends_at, server_now: Date.now(), problems: match.problems || [], winner_id: winner?.student_id, standings: await standings() });
    }

    return NextResponse.json({ status: "running", starts_at: match.starts_at, ends_at: match.ends_at, server_now: Date.now(), problems: problemsOut, standings: await standings() });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "Something went wrong." }, { status: 500 });
  }
}
