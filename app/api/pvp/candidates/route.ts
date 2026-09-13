import { NextResponse } from "next/server";
import { callerId, service } from "@/lib/pvpServer";

// Returns a minimal list of students the caller can invite to a duel. Uses the
// service role because students can't read each other's rows directly (RLS).
export async function POST(request: Request) {
  try {
    const uid = await callerId(request);
    if (!uid) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const db = service();
    // Only real students with a name; expose nothing sensitive.
    const { data } = await db.from("students")
      .select("id, name, level, photo_url, cf_verified_at")
      .not("name", "is", null)
      .order("name", { ascending: true })
      .limit(300);

    const candidates = (data || [])
      .filter((s) => s.id !== uid)
      .map((s) => ({ id: s.id, name: s.name, level: s.level, photo_url: s.photo_url, cf_verified_at: s.cf_verified_at ? true : null }));
    return NextResponse.json({ candidates });
  } catch {
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
