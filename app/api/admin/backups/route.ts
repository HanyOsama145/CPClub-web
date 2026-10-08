import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { runBackup, listBackups, BACKUP_BUCKET } from "@/lib/backup";

export const dynamic = "force-dynamic";

// Admin-only. GET = list backups (with short-lived download links),
// POST = make a backup now.
async function adminDb(req: Request) {
  const token = (req.headers.get("Authorization") || "").replace("Bearer ", "").trim();
  if (!token) return null;
  const anon = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!.trim(), process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!.trim());
  const { data: { user } } = await anon.auth.getUser(token);
  if (!user) return null;
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!.trim(), process.env.SUPABASE_SERVICE_ROLE_KEY!.trim());
  const { data: me } = await db.from("users").select("role").eq("id", user.id).single();
  return me?.role === "admin" ? db : null;
}

export async function GET(req: Request) {
  const db = await adminDb(req);
  if (!db) return NextResponse.json({ error: "Admins only." }, { status: 403 });
  try {
    const files = await listBackups(db);
    const withLinks = await Promise.all(files.map(async (f) => {
      const { data } = await db.storage.from(BACKUP_BUCKET).createSignedUrl(f.name, 600, { download: true });
      return { ...f, url: data?.signedUrl ?? null };
    }));
    return NextResponse.json({ backups: withLinks });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Failed to list backups" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const db = await adminDb(req);
  if (!db) return NextResponse.json({ error: "Admins only." }, { status: 403 });
  try {
    return NextResponse.json({ ok: true, ...(await runBackup(db)) });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Backup failed" }, { status: 500 });
  }
}
