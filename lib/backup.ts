// Server-only: snapshot every app table into one JSON file in the private
// "backups" storage bucket, keeping the newest KEEP files. Runs nightly from
// the sync cron and on demand from Admin → Settings → Backups.
//
// The bucket has no access policies, so only the service role can read or
// write it. Login accounts (auth.users, passwords) are managed by Supabase and
// are not part of this file.
import type { SupabaseClient } from "@supabase/supabase-js";

// Every table in the public schema. Add new tables here.
export const BACKUP_TABLES = [
  "achievements", "events", "handle_verifications", "notifications", "page_views",
  "profiles", "pvp_matches", "pvp_participants", "registrations", "season_waitlist",
  "sessions", "site_config", "student_achievements", "student_activity",
  "student_announcements", "student_memberships", "student_sheet_progress",
  "student_stats", "students", "tasks", "training_sheets", "users",
];
export const BACKUP_BUCKET = "backups";
const KEEP = 14;
const PAGE = 1000;

export async function runBackup(db: SupabaseClient) {
  const tables: Record<string, unknown[]> = {};
  const errors: string[] = [];
  let rows = 0;

  for (const t of BACKUP_TABLES) {
    const all: unknown[] = [];
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await db.from(t).select("*").range(from, from + PAGE - 1);
      if (error) { errors.push(`${t}: ${error.message}`); break; }
      all.push(...(data || []));
      if (!data || data.length < PAGE) break;
    }
    tables[t] = all;
    rows += all.length;
  }

  const createdAt = new Date().toISOString();
  const name = `db-backup-${createdAt.replace(/[:.]/g, "-")}.json`;
  const body = Buffer.from(JSON.stringify({ created_at: createdAt, tables, errors }));
  const { error: upErr } = await db.storage.from(BACKUP_BUCKET).upload(name, body, { contentType: "application/json", upsert: false });
  if (upErr) throw new Error(`upload failed: ${upErr.message}`);

  // Keep only the newest KEEP backups (names sort by date).
  const { data: files } = await db.storage.from(BACKUP_BUCKET).list("", { limit: 1000, sortBy: { column: "name", order: "desc" } });
  const old = (files || []).filter((f) => f.name.startsWith("db-backup-")).slice(KEEP);
  if (old.length) await db.storage.from(BACKUP_BUCKET).remove(old.map((f) => f.name));

  return { name, tables: BACKUP_TABLES.length, rows, bytes: body.length, errors };
}

export async function listBackups(db: SupabaseClient) {
  const { data, error } = await db.storage.from(BACKUP_BUCKET).list("", { limit: 100, sortBy: { column: "name", order: "desc" } });
  if (error) throw new Error(error.message);
  return (data || [])
    .filter((f) => f.name.startsWith("db-backup-"))
    .map((f) => ({ name: f.name, size: (f.metadata as { size?: number } | null)?.size ?? null, created_at: f.created_at }));
}
