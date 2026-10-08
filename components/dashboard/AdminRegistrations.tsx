"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";

// Every Join form submission, saved by the server alongside the Google Sheet.
// Admins can read, update the status of, and delete rows (RLS); nobody can
// insert from the browser, so rows only come from the captcha-checked form.
type Reg = {
  id: string;
  created_at: string;
  name: string;
  email: string;
  phone: string;
  college: string;
  year: string;
  registration: string | null;
  level: string;
  participation: string | null;
  season: string;
  status: string | null;
};

const STATUSES = ["pending", "accepted", "rejected"] as const;
const STATUS_STYLE: Record<string, string> = {
  pending: "bg-warning/15 text-warning",
  accepted: "bg-success/15 text-success",
  rejected: "bg-error/15 text-error",
};

function toCsv(rows: Reg[]) {
  const cols: (keyof Reg)[] = ["created_at", "name", "email", "phone", "college", "year", "registration", "level", "participation", "season", "status"];
  const cell = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  return [cols.join(","), ...rows.map((r) => cols.map((c) => cell(r[c])).join(","))].join("\n");
}

export default function AdminRegistrations() {
  const [rows, setRows] = useState<Reg[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [season, setSeason] = useState("all");
  const [level, setLevel] = useState("all");
  const [search, setSearch] = useState("");

  useEffect(() => {
    (async () => {
      const { data, error: e } = await supabase.from("registrations").select("*").order("created_at", { ascending: false });
      if (e) setError(e.message);
      setRows((data as Reg[]) || []);
      setLoading(false);
    })();
  }, []);

  const seasons = useMemo(() => Array.from(new Set(rows.map((r) => r.season))).sort().reverse(), [rows]);
  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) =>
      (season === "all" || r.season === season) &&
      (level === "all" || r.level === level) &&
      (!q || [r.name, r.email, r.phone, r.registration || ""].some((v) => v.toLowerCase().includes(q)))
    );
  }, [rows, season, level, search]);

  const setStatus = async (id: string, status: string) => {
    const prev = rows;
    setRows((rs) => rs.map((r) => (r.id === id ? { ...r, status } : r)));
    const { error: e } = await supabase.from("registrations").update({ status }).eq("id", id);
    if (e) { setRows(prev); setError("Could not update status: " + e.message); }
  };

  const exportCsv = () => {
    const blob = new Blob(["﻿" + toCsv(shown)], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `registrations-${season === "all" ? "all" : season.replace(/[^\w-]+/g, "_")}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const inputCls = "bg-dark-bg/50 border border-dark-border/50 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-primary/50";

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="text-3xl font-black text-dark-text tracking-tight mb-2">Registrations</h1>
        <p className="text-dark-muted">Everyone who submitted the Join form. This is a copy kept in the database alongside your Google Sheet.</p>
      </div>

      {error && <div className="p-3 rounded-lg text-sm bg-error/10 text-error border border-error/20">{error}</div>}

      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        {(["pending", "accepted", "rejected"] as const).map((s) => (
          <div key={s} className="glass-card border border-dark-border/40 rounded-2xl p-4">
            <div className="text-xs text-dark-muted capitalize">{s}</div>
            <div className="text-2xl font-black text-dark-text mt-1">{shown.filter((r) => (r.status || "pending") === s).length}</div>
          </div>
        ))}
      </div>

      <div className="flex flex-col md:flex-row gap-3">
        <input className={`${inputCls} flex-1`} placeholder="Search by name, email, phone or registration number" value={search} onChange={(e) => setSearch(e.target.value)} />
        <select className={inputCls} value={season} onChange={(e) => setSeason(e.target.value)}>
          <option value="all">All seasons</option>
          {seasons.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select className={inputCls} value={level} onChange={(e) => setLevel(e.target.value)}>
          <option value="all">All levels</option>
          {["0", "1", "2"].map((l) => <option key={l} value={l}>Level {l}</option>)}
        </select>
        <button onClick={exportCsv} disabled={shown.length === 0} className="bg-primary text-white px-5 py-2.5 rounded-xl font-bold hover:bg-primary-dark disabled:opacity-50 whitespace-nowrap">
          Export CSV ({shown.length})
        </button>
      </div>

      <div className="glass-card border border-dark-border/40 rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-dark-muted">Loading registrations...</div>
        ) : shown.length === 0 ? (
          <div className="p-8 text-center text-dark-muted">{rows.length === 0 ? "No registrations yet. New Join form submissions will appear here." : "No registrations match."}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-dark-border/40 text-left text-[10px] font-bold text-dark-muted uppercase tracking-wider">
                  <th className="px-4 py-3">Applicant</th>
                  <th className="px-4 py-3 hidden md:table-cell">Phone</th>
                  <th className="px-4 py-3 hidden lg:table-cell">College · Year</th>
                  <th className="px-4 py-3">Level</th>
                  <th className="px-4 py-3 hidden lg:table-cell">Reg. no.</th>
                  <th className="px-4 py-3 hidden md:table-cell">Submitted</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-dark-border/30">
                {shown.map((r) => (
                  <tr key={r.id} className="hover:bg-dark-elevated/20">
                    <td className="px-4 py-3">
                      <div className="font-bold text-dark-text">{r.name}</div>
                      <div className="text-xs text-dark-muted">{r.email}</div>
                    </td>
                    <td className="px-4 py-3 hidden md:table-cell text-dark-muted font-mono text-xs">{r.phone}</td>
                    <td className="px-4 py-3 hidden lg:table-cell text-dark-muted text-xs">{r.college} · Year {r.year}</td>
                    <td className="px-4 py-3 text-dark-muted text-xs whitespace-nowrap">
                      Level {r.level}
                      {r.participation && <span className="ml-1.5 text-[10px] uppercase tracking-wide opacity-70">{r.participation === "returning" ? "returning" : "new"}</span>}
                    </td>
                    <td className="px-4 py-3 hidden lg:table-cell text-dark-muted font-mono text-xs">{r.registration || "—"}</td>
                    <td className="px-4 py-3 hidden md:table-cell text-dark-muted text-xs whitespace-nowrap">{new Date(r.created_at).toLocaleString()}</td>
                    <td className="px-4 py-3">
                      <select
                        value={r.status || "pending"}
                        onChange={(e) => setStatus(r.id, e.target.value)}
                        className={`text-[11px] font-bold px-2 py-1 rounded-md border-0 capitalize cursor-pointer ${STATUS_STYLE[r.status || "pending"]}`}
                      >
                        {STATUSES.map((s) => <option key={s} value={s} className="bg-dark-bg text-dark-text">{s}</option>)}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
