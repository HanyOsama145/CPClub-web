import { NextResponse } from "next/server";
import { callerId, service } from "@/lib/pvpServer";

// Returns a minimal list of students the caller can invite to a duel. Uses the
// service role because students can't read each other's rows directly (RLS).
export async function POST(request: Request) {
  try {
    const uid = await callerId(request);
    if (!uid) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const db = service();

    // The caller's level — used to scope "same-level" invitees.
    const { data: meRow } = await db.from("students").select("level").eq("id", uid).single();
    const myLevel = meRow?.level ?? null;

    // Only real students with a name; expose nothing sensitive.
    const { data } = await db.from("students")
      .select("id, name, level, photo_url, cf_verified_at, pvp_invites")
      .not("name", "is", null)
      .order("name", { ascending: true })
      .limit(300);

    // A student is invitable by the caller only if their privacy allows it:
    //  nobody → never · anyone → always · level (default) → only same level.
    const allows = (pref: string | null | undefined, targetLevel: string | null) => {
      const p = pref || "level";
      if (p === "nobody") return false;
      if (p === "anyone") return true;
      return !!myLevel && targetLevel === myLevel;
    };

    const candidates = (data || [])
      .filter((s) => s.id !== uid && allows(s.pvp_invites, s.level))
      .map((s) => ({ id: s.id, name: s.name, level: s.level, photo_url: s.photo_url, cf_verified_at: s.cf_verified_at ? true : null }));
    return NextResponse.json({ candidates });
  } catch {
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
