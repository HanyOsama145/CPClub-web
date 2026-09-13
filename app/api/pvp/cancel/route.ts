import { NextResponse } from "next/server";
import { callerId, service } from "@/lib/pvpServer";

// Host cancels a match (only before it finishes). Leaving mid-match isn't allowed
// so people can't dodge a loss — they just stop solving.
export async function POST(request: Request) {
  try {
    const uid = await callerId(request);
    if (!uid) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const b = await request.json().catch(() => ({}));
    const matchId = String(b.matchId || "");
    if (!matchId) return NextResponse.json({ error: "Missing match." }, { status: 400 });

    const db = service();
    const { data: match } = await db.from("pvp_matches").select("host_id, status").eq("id", matchId).single();
    if (!match) return NextResponse.json({ error: "Match not found." }, { status: 404 });
    if (match.host_id !== uid) return NextResponse.json({ error: "Only the host can cancel." }, { status: 403 });
    if (match.status === "finished" || match.status === "cancelled")
      return NextResponse.json({ error: "Match already ended." }, { status: 400 });

    await db.from("pvp_matches").update({ status: "cancelled" }).eq("id", matchId);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
