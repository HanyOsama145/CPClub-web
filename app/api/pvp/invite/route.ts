import { NextResponse } from "next/server";
import { callerId, service } from "@/lib/pvpServer";

// Host invites students to a lobby. Sends each an in-app notification.
export async function POST(request: Request) {
  try {
    const uid = await callerId(request);
    if (!uid) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const b = await request.json().catch(() => ({}));
    const matchId = String(b.matchId || "");
    const ids: string[] = Array.isArray(b.studentIds)
      ? Array.from(new Set((b.studentIds as unknown[]).map((x) => String(x))))
      : [];
    if (!matchId || ids.length === 0) return NextResponse.json({ error: "Nothing to invite." }, { status: 400 });

    const db = service();
    const { data: match } = await db.from("pvp_matches").select("id, host_id, status, max_players").eq("id", matchId).single();
    if (!match) return NextResponse.json({ error: "Match not found." }, { status: 404 });
    if (match.host_id !== uid) return NextResponse.json({ error: "Only the host can invite." }, { status: 403 });
    if (match.status !== "lobby") return NextResponse.json({ error: "Match already started." }, { status: 400 });

    const { data: existing } = await db.from("pvp_participants").select("student_id").eq("match_id", matchId);
    const have = new Set((existing || []).map((r) => r.student_id));
    const toAdd = ids.filter((id) => id !== uid && !have.has(id));
    if (have.size + toAdd.length > match.max_players)
      return NextResponse.json({ error: `That exceeds the ${match.max_players}-player limit.` }, { status: 400 });
    if (toAdd.length === 0) return NextResponse.json({ ok: true });

    // Only invite real students who allow being invited by this host (privacy).
    const { data: host } = await db.from("students").select("name, level").eq("id", uid).single();
    const hostLevel = host?.level ?? null;
    const { data: valid } = await db.from("students").select("id, name, level, pvp_invites").in("id", toAdd);
    const validIds = (valid || [])
      .filter((s) => {
        const p = (s as { pvp_invites?: string }).pvp_invites || "level";
        if (p === "nobody") return false;
        if (p === "anyone") return true;
        return !!hostLevel && s.level === hostLevel;
      })
      .map((s) => s.id);
    if (validIds.length === 0) return NextResponse.json({ error: "Those players can't be invited (their privacy settings)." }, { status: 403 });
    await db.from("pvp_participants").insert(validIds.map((id) => ({ match_id: matchId, student_id: id, status: "invited" })));
    await db.from("notifications").insert(validIds.map((id) => ({
      user_id: id, type: "pvp_invite",
      title: "⚔️ PvP duel invite",
      message: `${host?.name || "A teammate"} invited you to a Codeforces duel.`,
      data: { matchId },
    })));
    return NextResponse.json({ ok: true, invited: validIds.length });
  } catch {
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
