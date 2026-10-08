"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

// Database backups: made automatically every night (newest 14 kept) and on
// demand here. Files live in a private storage bucket; download links expire
// after 10 minutes.
type Backup = { name: string; size: number | null; created_at: string | null; url: string | null };

const fmtSize = (n: number | null) => (n == null ? "" : n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
const fmtWhen = (name: string, created: string | null) => {
  const iso = created || name.replace(/^db-backup-/, "").replace(/\.json$/, "").replace(/T(\d\d)-(\d\d)-(\d\d)-(\d+)Z/, "T$1:$2:$3.$4Z");
  const d = new Date(iso);
  return isNaN(d.getTime()) ? name : d.toLocaleString();
};

export default function AdminBackups() {
  const [backups, setBackups] = useState<Backup[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const call = useCallback(async (method: "GET" | "POST") => {
    const token = (await supabase.auth.getSession()).data.session?.access_token;
    const res = await fetch("/api/admin/backups", { method, headers: { Authorization: `Bearer ${token}` } });
    const j = await res.json();
    if (!res.ok) throw new Error(j.error || "Request failed");
    return j;
  }, []);

  const load = useCallback(async () => {
    try { setBackups((await call("GET")).backups || []); }
    catch (e) { setMsg(e instanceof Error ? e.message : "Could not load backups"); setBackups([]); }
  }, [call]);

  useEffect(() => { void load(); }, [load]);

  const backupNow = async () => {
    setBusy(true); setMsg(null);
    try {
      const r = await call("POST");
      setMsg(`Backup made: ${r.rows} rows from ${r.tables} tables${r.errors?.length ? ` (skipped: ${r.errors.join("; ")})` : ""}.`);
      await load();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Backup failed");
    }
    setBusy(false);
  };

  return (
    <div className="p-5 border border-dark-border/40 rounded-xl bg-dark-elevated/30">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="font-semibold text-sm text-dark-text">Database backups</div>
          <div className="text-xs text-dark-muted mt-1 max-w-sm">
            A copy of every table is saved automatically each night, and the newest 14 are kept. Login passwords are handled by Supabase and aren&apos;t included.
          </div>
        </div>
        <button onClick={backupNow} disabled={busy} className="shrink-0 bg-primary hover:bg-primary/90 text-dark-bg font-semibold text-sm px-4 py-2.5 rounded-xl transition-all disabled:opacity-40">
          {busy ? "Backing up…" : "Back up now"}
        </button>
      </div>
      {msg && <div className="mt-3 text-xs text-dark-muted">{msg}</div>}
      <div className="mt-4 space-y-1.5 max-h-56 overflow-auto">
        {backups === null ? (
          <div className="text-xs text-dark-muted">Loading…</div>
        ) : backups.length === 0 ? (
          <div className="text-xs text-dark-muted">No backups yet. The first one is made tonight, or press Back up now.</div>
        ) : (
          backups.map((b) => (
            <div key={b.name} className="flex items-center justify-between gap-3 text-xs">
              <span className="text-dark-text">{fmtWhen(b.name, b.created_at)} <span className="text-dark-muted">{fmtSize(b.size)}</span></span>
              {b.url && <a href={b.url} className="font-bold text-primary hover:underline">Download</a>}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
