import { NextResponse } from "next/server";
import { callerId, service } from "@/lib/pvpServer";

// Club-wide duels feed: who's dueling right now + recent finished results.
// Service role because RLS scopes match reads to participants only.
export async function POST(request: Request) {
  try {
    const uid = await callerId(request);
    if (!uid) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const db = service();
    const { data: matches } = await db.from("pvp_matches")
      .select("id, status, rating_min, rating_max, num_problems, duration_min, starts_at, ends_at, winner_id, created_at")
      .in("status", ["running", "finished"])
      .order("created_at", { ascending: false })
      .limit(40);
    const rows = matches || [];
    if (rows.length === 0) return NextResponse.json({ live: [], recent: [], server_now: Date.now() });

    const ids = rows.map((m) => m.id);
    const { data: parts } = await db.from("pvp_participants")
      .select("match_id, student_id, status, solved_count, place").in("match_id", ids).eq("status", "joined");
    const sids = Array.from(new Set((parts || []).map((p) => p.student_id)));
    const { data: studs } = sids.length ? await db.from("students").select("id, name, photo_url").in("id", sids) : { data: [] };
    const byId = new Map((studs || []).map((s) => [s.id, s]));

    const playersFor = (mid: string) => (parts || []).filter((p) => p.match_id === mid)
      .map((p) => ({ id: p.student_id, name: byId.get(p.student_id)?.name || "Player", photo_url: byId.get(p.student_id)?.photo_url || null, solved: p.solved_count, place: p.place }));

    const shape = (m: typeof rows[number]) => ({
      id: m.id, status: m.status, rating_min: m.rating_min, rating_max: m.rating_max,
      num_problems: m.num_problems, duration_min: m.duration_min,
      starts_at: m.starts_at, ends_at: m.ends_at, created_at: m.created_at,
      winner: m.winner_id ? { id: m.winner_id, name: byId.get(m.winner_id)?.name || "—" } : null,
      players: playersFor(m.id),
    });

    const live = rows.filter((m) => m.status === "running").map(shape).slice(0, 12);
    const recent = rows.filter((m) => m.status === "finished").map(shape).slice(0, 10);
    return NextResponse.json({ live, recent, server_now: Date.now() });
  } catch {
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
