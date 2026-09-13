import { NextResponse } from "next/server";
import { callerId, service } from "@/lib/pvpServer";

// Host creates a match lobby. Requires a VERIFIED Codeforces handle.
export async function POST(request: Request) {
  try {
    const uid = await callerId(request);
    if (!uid) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const b = await request.json().catch(() => ({}));
    const rating_min = Number(b.rating_min), rating_max = Number(b.rating_max);
    const num_problems = Number(b.num_problems), max_players = Number(b.max_players);
    const duration_min = Number(b.duration_min);

    if (![rating_min, rating_max, num_problems, max_players, duration_min].every(Number.isFinite))
      return NextResponse.json({ error: "Invalid settings" }, { status: 400 });
    if (rating_min < 800 || rating_max > 3500 || rating_max < rating_min)
      return NextResponse.json({ error: "Rating range must be within 800–3500." }, { status: 400 });
    if (num_problems < 1 || num_problems > 10) return NextResponse.json({ error: "1–10 problems." }, { status: 400 });
    if (max_players < 2 || max_players > 20) return NextResponse.json({ error: "2–20 players." }, { status: 400 });
    if (duration_min < 5 || duration_min > 180) return NextResponse.json({ error: "Duration 5–180 min." }, { status: 400 });

    const db = service();
    const { data: me } = await db.from("students").select("codeforces_handle, cf_verified_at").eq("id", uid).single();
    if (!me?.codeforces_handle || !me?.cf_verified_at)
      return NextResponse.json({ error: "Verify your Codeforces handle before hosting a duel." }, { status: 403 });

    const { data: match, error } = await db.from("pvp_matches").insert({
      host_id: uid, status: "lobby", rating_min, rating_max, num_problems, max_players, duration_min,
    }).select("id").single();
    if (error || !match) return NextResponse.json({ error: "Could not create match." }, { status: 500 });

    await db.from("pvp_participants").insert({ match_id: match.id, student_id: uid, status: "joined", joined_at: new Date().toISOString() });
    return NextResponse.json({ matchId: match.id });
  } catch {
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
