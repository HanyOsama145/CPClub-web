import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { diagnoseVjudge } from "@/lib/vjudge";

export const dynamic = "force-dynamic";

// Admin-only: open https://cpclub.dev/api/admin/vjudge-check while signed in as an
// admin to see whether the live site can reach VJudge through the Worker.
// Never returns the secret itself, only its source, length and first characters.
export async function GET() {
  const cookieStore = cookies();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { getAll() { return cookieStore.getAll(); }, setAll() {} } }
  );
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in as an admin first." }, { status: 401 });
  const { data: me } = await supabase.from("users").select("role").eq("id", user.id).maybeSingle();
  if (me?.role !== "admin") return NextResponse.json({ error: "Admins only." }, { status: 403 });

  return NextResponse.json({
    deployedCommit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? "unknown",
    ...(await diagnoseVjudge()),
  });
}
