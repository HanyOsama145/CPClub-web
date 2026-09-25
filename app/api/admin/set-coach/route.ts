import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

// Admin-only: promote a student to coach, or demote a coach back to student.
// Uses the service role (moving rows between students/users bypasses the
// role-immutability triggers), but only after verifying the caller is an admin.
export async function POST(req: Request) {
  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const token = authHeader.replace("Bearer ", "").trim();
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const anon = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!.trim(), process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!.trim());
    const { data: { user }, error: authErr } = await anon.auth.getUser(token);
    if (authErr || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!.trim(), process.env.SUPABASE_SERVICE_ROLE_KEY!.trim());

    // Caller must be an admin.
    const { data: me } = await db.from("users").select("role").eq("id", user.id).single();
    if (me?.role !== "admin") return NextResponse.json({ error: "Forbidden: admin only" }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const targetId = String(body.userId || "");
    const action = String(body.action || "");
    if (!targetId || (action !== "promote" && action !== "demote"))
      return NextResponse.json({ error: "Provide userId and action ('promote' | 'demote')." }, { status: 400 });
    if (targetId === user.id) return NextResponse.json({ error: "You can't change your own role here." }, { status: 400 });

    if (action === "promote") {
      const { data: s } = await db.from("students").select("id, email, name").eq("id", targetId).single();
      if (!s) return NextResponse.json({ error: "That student wasn't found." }, { status: 404 });
      const { error: upErr } = await db.from("users")
        .upsert({ id: s.id, email: s.email, name: s.name || "Coach", role: "coach" }, { onConflict: "id" });
      if (upErr) return NextResponse.json({ error: upErr.message }, { status: 500 });
      await db.from("students").delete().eq("id", s.id);
      return NextResponse.json({ ok: true, role: "coach" });
    }

    // demote: only a coach (never an admin)
    const { data: u } = await db.from("users").select("id, email, name, role").eq("id", targetId).single();
    if (!u) return NextResponse.json({ error: "That user wasn't found." }, { status: 404 });
    if (u.role === "admin") return NextResponse.json({ error: "Admins can't be demoted here." }, { status: 400 });
    const { error: insErr } = await db.from("students")
      .upsert({ id: u.id, email: u.email, name: u.name || "Student", registration_number: "PENDING" }, { onConflict: "id" });
    if (insErr) return NextResponse.json({ error: insErr.message }, { status: 500 });
    await db.from("users").delete().eq("id", u.id);
    return NextResponse.json({ ok: true, role: "student" });
  } catch {
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
