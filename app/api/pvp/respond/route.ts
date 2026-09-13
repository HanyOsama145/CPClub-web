import { NextResponse } from "next/server";
import { callerId, service } from "@/lib/pvpServer";

// An invited student accepts or declines. Accepting requires a verified CF handle.
export async function POST(request: Request) {
  try {
    const uid = await callerId(request);
    if (!uid) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const b = await request.json().catch(() => ({}));
    const matchId = String(b.matchId || "");
    const accept = !!b.accept;
    if (!matchId) return NextResponse.json({ error: "Missing match." }, { status: 400 });

    const db = service();
    const { data: row } = await db.from("pvp_participants").select("id, status").eq("match_id", matchId).eq("student_id", uid).single();
    if (!row) return NextResponse.json({ error: "You weren't invited to this match." }, { status: 403 });

    if (!accept) {
      await db.from("pvp_participants").update({ status: "declined" }).eq("id", row.id);
      return NextResponse.json({ ok: true, status: "declined" });
    }

    const { data: match } = await db.from("pvp_matches").select("status, max_players").eq("id", matchId).single();
    if (!match || match.status !== "lobby") return NextResponse.json({ error: "This match already started." }, { status: 400 });

    const { data: me } = await db.from("students").select("cf_verified_at").eq("id", uid).single();
    if (!me?.cf_verified_at) return NextResponse.json({ error: "Verify your Codeforces handle before joining a duel." }, { status: 403 });

    const { count } = await db.from("pvp_participants").select("id", { count: "exact", head: true }).eq("match_id", matchId).eq("status", "joined");
    if ((count || 0) >= match.max_players) return NextResponse.json({ error: "This lobby is full." }, { status: 400 });

    await db.from("pvp_participants").update({ status: "joined", joined_at: new Date().toISOString() }).eq("id", row.id);
    return NextResponse.json({ ok: true, status: "joined" });
  } catch {
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
