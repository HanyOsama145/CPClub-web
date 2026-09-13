import { NextResponse } from "next/server";
import { callerId, service, solvedKeys, pickProblems } from "@/lib/pvpServer";

const COUNTDOWN_SEC = 30;

// Host starts the match: pick problems none of the joined players have solved,
// then arm a 30s countdown before the clock begins.
export async function POST(request: Request) {
  try {
    const uid = await callerId(request);
    if (!uid) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const b = await request.json().catch(() => ({}));
    const matchId = String(b.matchId || "");
    if (!matchId) return NextResponse.json({ error: "Missing match." }, { status: 400 });

    const db = service();
    const { data: match } = await db.from("pvp_matches")
      .select("id, host_id, status, rating_min, rating_max, num_problems, duration_min").eq("id", matchId).single();
    if (!match) return NextResponse.json({ error: "Match not found." }, { status: 404 });
    if (match.host_id !== uid) return NextResponse.json({ error: "Only the host can start." }, { status: 403 });
    if (match.status !== "lobby") return NextResponse.json({ error: "Match already started." }, { status: 400 });

    // Joined players + their CF handles.
    const { data: parts } = await db.from("pvp_participants").select("student_id").eq("match_id", matchId).eq("status", "joined");
    const joinedIds = (parts || []).map((p) => p.student_id);
    if (joinedIds.length < 2) return NextResponse.json({ error: "Need at least 2 players to start." }, { status: 400 });

    const { data: studs } = await db.from("students").select("id, codeforces_handle, cf_verified_at").in("id", joinedIds);
    const handles = (studs || []).filter((s) => s.codeforces_handle && s.cf_verified_at).map((s) => s.codeforces_handle as string);
    if (handles.length !== joinedIds.length)
      return NextResponse.json({ error: "Every player needs a verified Codeforces handle." }, { status: 400 });

    // Exclude problems any player has already solved, so nobody starts ahead.
    const solvedSets = await Promise.all(handles.map((h) => solvedKeys(h).catch(() => new Set<string>())));
    const problems = await pickProblems(match.rating_min, match.rating_max, match.num_problems, solvedSets);
    if (problems.length < match.num_problems)
      return NextResponse.json({ error: "Not enough fresh problems in that rating range — widen the range or lower the count." }, { status: 400 });

    const startsAt = new Date(Date.now() + COUNTDOWN_SEC * 1000);
    const endsAt = new Date(startsAt.getTime() + match.duration_min * 60000);
    const { error } = await db.from("pvp_matches").update({
      status: "running", problems, starts_at: startsAt.toISOString(), ends_at: endsAt.toISOString(),
    }).eq("id", matchId);
    if (error) return NextResponse.json({ error: "Could not start match." }, { status: 500 });

    // Nudge everyone the match is starting.
    await db.from("notifications").insert(joinedIds.filter((id) => id !== uid).map((id) => ({
      user_id: id, type: "pvp_start", title: "⚔️ Duel starting!", message: "Your PvP match begins in 30 seconds.", data: { matchId },
    })));

    return NextResponse.json({ ok: true, startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString() });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "Something went wrong." }, { status: 500 });
  }
}
