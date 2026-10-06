"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/AuthContext";
import { FEE_EGP } from "@/lib/registrationEmails";

type StudentRow = {
  id: string;
  name: string;
  email: string;
  level: string;
  codeforces_handle: string | null;
  created_at: string;
};
type Membership = { student_id: string; season: string; activated_at: string };
type SeasonConfig = { season: string; season_start: string | null; season_end: string | null };

// Membership label for people who were in the club before the website existed and
// only signed up now. It counts as a past season, so they aren't treated as new.
const OLD_MEMBER = "Old member";

export default function AdminMembers() {
  const { user } = useAuth();
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [memberships, setMemberships] = useState<Membership[]>([]);
  const [config, setConfig] = useState<SeasonConfig>({ season: "", season_start: null, season_end: null });
  const [staff, setStaff] = useState<Record<string, string>>({}); // user id -> role (coach/admin)
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "active" | "past" | "none">("all");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [savingConfig, setSavingConfig] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const load = async () => {
    const [{ data: s }, { data: m }, { data: c }, { data: u }] = await Promise.all([
      supabase.from("students").select("id, name, email, level, codeforces_handle, created_at").order("created_at", { ascending: false }),
      supabase.from("student_memberships").select("student_id, season, activated_at"),
      supabase.from("site_config").select("season, season_start, season_end").eq("id", 1).maybeSingle(),
      supabase.from("users").select("id, role"),
    ]);
    setStudents((s as StudentRow[]) || []);
    setMemberships((m as Membership[]) || []);
    if (c) setConfig({ season: c.season || "", season_start: c.season_start, season_end: c.season_end });
    // Map of anyone already in the users table (coach/admin) so we don't offer
    // "Make coach" for someone who is already staff.
    const staffMap: Record<string, string> = {};
    for (const row of (u as { id: string; role: string }[]) || []) staffMap[row.id] = row.role;
    setStaff(staffMap);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const seasonsOf = (studentId: string) =>
    memberships.filter(m => m.student_id === studentId).map(m => m.season).sort();
  const isActive = (studentId: string) => !!config.season && seasonsOf(studentId).includes(config.season);

  const activate = async (studentId: string) => {
    if (!config.season) { setMessage("Set the current season name first."); return; }
    setBusyId(studentId);
    const { error } = await supabase.from("student_memberships").insert({ student_id: studentId, season: config.season, activated_by: user?.id ?? null });
    setBusyId(null);
    if (error) { setMessage("Could not activate: " + error.message); return; }
    setMemberships(prev => [...prev, { student_id: studentId, season: config.season, activated_at: new Date().toISOString() }]);
  };

  const deactivate = async (studentId: string) => {
    if (!confirm("Deactivate this student for the current season? Their account, progress and past seasons are kept, and you can activate them again any time.")) return;
    setBusyId(studentId);
    const { error } = await supabase.from("student_memberships").delete().eq("student_id", studentId).eq("season", config.season);
    setBusyId(null);
    if (error) { setMessage("Could not deactivate: " + error.message); return; }
    setMemberships(prev => prev.filter(m => !(m.student_id === studentId && m.season === config.season)));
  };

  const [pay, setPay] = useState({ name: "", email: "", level: "1" });
  const [sendingPay, setSendingPay] = useState(false);
  const sendPaymentEmail = async () => {
    if (!pay.name.trim() || !pay.email.trim()) { setMessage("Enter the student's name and email first."); return; }
    if (!confirm(`Send the payment email to ${pay.name} (${pay.email}) for Level ${pay.level}?`)) return;
    setSendingPay(true); setMessage(null);
    try {
      const token = (await supabase.auth.getSession()).data.session?.access_token;
      const res = await fetch("/api/admin/payment-email", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(pay),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "Failed");
      setMessage(`Payment email sent to ${pay.email}.`);
      setPay({ name: "", email: "", level: pay.level });
    } catch (e: any) {
      setMessage("Could not send: " + (e?.message || "error"));
    } finally {
      setSendingPay(false);
    }
  };

  const markOld = async (studentId: string) => {
    setBusyId(studentId);
    const { error } = await supabase.from("student_memberships").insert({ student_id: studentId, season: OLD_MEMBER, activated_by: user?.id ?? null });
    setBusyId(null);
    if (error) { setMessage("Could not mark as old member: " + error.message); return; }
    setMemberships(prev => [...prev, { student_id: studentId, season: OLD_MEMBER, activated_at: new Date().toISOString() }]);
  };

  const unmarkOld = async (studentId: string) => {
    if (!confirm("Remove the old member mark? They'll be treated as a new student again.")) return;
    setBusyId(studentId);
    const { error } = await supabase.from("student_memberships").delete().eq("student_id", studentId).eq("season", OLD_MEMBER);
    setBusyId(null);
    if (error) { setMessage("Could not remove the mark: " + error.message); return; }
    setMemberships(prev => prev.filter(m => !(m.student_id === studentId && m.season === OLD_MEMBER)));
  };

  // Promote a student to coach (server-side, admin-only). They move to the users table.
  const makeCoach = async (studentId: string, name: string) => {
    if (!confirm(`Promote ${name} to coach? They'll gain coach access and leave the student list.`)) return;
    setBusyId(studentId);
    setMessage(null);
    try {
      const token = (await supabase.auth.getSession()).data.session?.access_token;
      const res = await fetch("/api/admin/set-coach", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ userId: studentId, action: "promote" }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "Failed");
      setStudents(prev => prev.filter(x => x.id !== studentId));
      setMessage(`${name} is now a coach.`);
    } catch (e: any) {
      setMessage("Could not promote: " + (e?.message || "error"));
    } finally {
      setBusyId(null);
    }
  };

  const saveConfig = async () => {
    setSavingConfig(true);
    setMessage(null);
    const { error } = await supabase.from("site_config").update({
      season: config.season.trim(),
      season_start: config.season_start || null,
      season_end: config.season_end || null,
    }).eq("id", 1);
    setSavingConfig(false);
    setMessage(error ? "Could not save season: " + error.message : "Season saved.");
  };

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter(s => {
      const matches = !q || s.name.toLowerCase().includes(q) || s.email.toLowerCase().includes(q) || (s.codeforces_handle || "").toLowerCase().includes(q);
      if (!matches) return false;
      const seasons = seasonsOf(s.id);
      if (filter === "active") return isActive(s.id);
      if (filter === "past") return seasons.length > 0 && !isActive(s.id);
      if (filter === "none") return seasons.length === 0;
      return true;
    });
  }, [students, memberships, search, filter, config.season]);

  const activeCount = students.filter(s => isActive(s.id)).length;
  const pastCount = students.filter(s => seasonsOf(s.id).length > 0 && !isActive(s.id)).length;
  const noneCount = students.filter(s => seasonsOf(s.id).length === 0).length;

  const inputCls = "w-full bg-dark-bg/50 border border-dark-border/50 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-primary/50 transition-colors";

  return (
    <div className="p-6 md:p-8 max-w-6xl mx-auto space-y-8">
      <div>
        <h1 className="text-3xl font-black text-dark-text tracking-tight mb-2">Members</h1>
        <p className="text-dark-muted">Activate students for the current season. Members keep everything from the seasons they joined.</p>
      </div>

      {message && (
        <div className="p-3 rounded-lg text-sm bg-primary/10 text-primary-light border border-primary/20 flex items-center justify-between">
          <span>{message}</span>
          <button onClick={() => setMessage(null)} className="text-xs opacity-70 hover:opacity-100">Dismiss</button>
        </div>
      )}

      {/* Season config */}
      <div className="glass-card border border-dark-border/40 p-6 rounded-2xl">
        <h2 className="text-lg font-bold text-white mb-4">Current season</h2>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
          <div>
            <label className="block text-xs text-dark-muted mb-1.5">Season name</label>
            <input className={inputCls} value={config.season} onChange={e => setConfig({ ...config, season: e.target.value })} placeholder="e.g. 2026-27" />
          </div>
          <div>
            <label className="block text-xs text-dark-muted mb-1.5">Starts</label>
            <input type="date" className={inputCls} value={config.season_start || ""} onChange={e => setConfig({ ...config, season_start: e.target.value || null })} />
          </div>
          <div>
            <label className="block text-xs text-dark-muted mb-1.5">Ends (optional)</label>
            <input type="date" className={inputCls} value={config.season_end || ""} onChange={e => setConfig({ ...config, season_end: e.target.value || null })} />
          </div>
          <button onClick={saveConfig} disabled={savingConfig} className="bg-primary text-white py-2.5 rounded-xl font-bold hover:bg-primary-dark disabled:opacity-50 transition-colors">
            {savingConfig ? "Saving..." : "Save season"}
          </button>
        </div>
      </div>

      {/* Payment email for Level 1/2 applicants who passed the qualification contest */}
      <div className="glass-card border border-dark-border/40 p-6 rounded-2xl">
        <h2 className="text-lg font-bold text-white mb-1">Passed the qualification contest</h2>
        <p className="text-sm text-dark-muted mb-4">Sends the {FEE_EGP} EGP fee and the AAST student portal payment steps to a Level 1 or 2 applicant who passed.</p>
        <div className="grid grid-cols-1 md:grid-cols-[1fr_1fr_140px_auto] gap-3 items-end">
          <div>
            <label className="block text-xs text-dark-muted mb-1.5">Name</label>
            <input className={inputCls} value={pay.name} onChange={e => setPay({ ...pay, name: e.target.value })} placeholder="Omar Sherif" />
          </div>
          <div>
            <label className="block text-xs text-dark-muted mb-1.5">Email</label>
            <input type="email" className={inputCls} value={pay.email} onChange={e => setPay({ ...pay, email: e.target.value })} placeholder="omar@email.com" />
          </div>
          <div>
            <label className="block text-xs text-dark-muted mb-1.5">Level</label>
            <select className={inputCls} value={pay.level} onChange={e => setPay({ ...pay, level: e.target.value })}>
              <option value="1">Level 1</option>
              <option value="2">Level 2</option>
            </select>
          </div>
          <button onClick={sendPaymentEmail} disabled={sendingPay} className="bg-primary text-white py-2.5 px-5 rounded-xl font-bold hover:bg-primary-dark disabled:opacity-50 transition-colors whitespace-nowrap">
            {sendingPay ? "Sending..." : "Send payment email"}
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        <div className="glass-card border border-dark-border/40 rounded-2xl p-4">
          <div className="text-xs text-dark-muted">Active this season</div>
          <div className="text-2xl font-black text-success mt-1">{activeCount}</div>
        </div>
        <div className="glass-card border border-dark-border/40 rounded-2xl p-4">
          <div className="text-xs text-dark-muted">Past members</div>
          <div className="text-2xl font-black text-warning mt-1">{pastCount}</div>
        </div>
        <div className="glass-card border border-dark-border/40 rounded-2xl p-4">
          <div className="text-xs text-dark-muted">Not yet members</div>
          <div className="text-2xl font-black text-dark-text mt-1">{noneCount}</div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <input className={inputCls} placeholder="Search by name, email, or Codeforces handle" value={search} onChange={e => setSearch(e.target.value)} />
        <div className="flex gap-1 p-1 rounded-xl bg-dark-bg/50 border border-dark-border/50 shrink-0">
          {([["all", "All"], ["active", "Active"], ["past", "Past"], ["none", "Not members"]] as const).map(([k, l]) => (
            <button key={k} onClick={() => setFilter(k)} className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${filter === k ? "bg-primary text-white" : "text-dark-muted hover:text-dark-text"}`}>{l}</button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="glass-card border border-dark-border/40 rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-dark-muted">Loading students...</div>
        ) : rows.length === 0 ? (
          <div className="p-8 text-center text-dark-muted">No students match.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-dark-border/40">
                  <th className="text-left px-5 py-3 text-[10px] font-bold text-dark-muted uppercase tracking-wider">Student</th>
                  <th className="text-left px-5 py-3 text-[10px] font-bold text-dark-muted uppercase tracking-wider hidden md:table-cell">Level</th>
                  <th className="text-left px-5 py-3 text-[10px] font-bold text-dark-muted uppercase tracking-wider hidden lg:table-cell">Seasons</th>
                  <th className="text-left px-5 py-3 text-[10px] font-bold text-dark-muted uppercase tracking-wider">Status</th>
                  <th className="text-right px-5 py-3 text-[10px] font-bold text-dark-muted uppercase tracking-wider">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-dark-border/30">
                {rows.map(s => {
                  const active = isActive(s.id);
                  const seasons = seasonsOf(s.id);
                  const busy = busyId === s.id;
                  return (
                    <tr key={s.id} className="hover:bg-dark-elevated/20 transition-colors">
                      <td className="px-5 py-3.5">
                        <div className="text-sm font-bold text-dark-text">{s.name}</div>
                        <div className="text-xs text-dark-muted">{s.email}{s.codeforces_handle ? ` · ${s.codeforces_handle}` : ""}</div>
                      </td>
                      <td className="px-5 py-3.5 hidden md:table-cell text-sm text-dark-muted">{s.level}</td>
                      <td className="px-5 py-3.5 hidden lg:table-cell text-xs text-dark-muted">{seasons.length ? seasons.join(", ") : "—"}</td>
                      <td className="px-5 py-3.5">
                        {active ? (
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-md whitespace-nowrap bg-success/15 text-success">Active · {config.season}</span>
                        ) : seasons.length === 1 && seasons[0] === OLD_MEMBER ? (
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-md whitespace-nowrap bg-[#0071BC]/15 text-[#0071BC]">Old member</span>
                        ) : seasons.length > 0 ? (
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-md whitespace-nowrap bg-warning/15 text-warning">Past member</span>
                        ) : (
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-md whitespace-nowrap bg-dark-elevated text-dark-muted">Not a member</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        {staff[s.id] ? (
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-md whitespace-nowrap bg-[#0071BC]/15 text-[#0071BC] mr-4 capitalize" title="Already has a staff account">
                            {staff[s.id] === "admin" ? "Admin" : "Coach"}
                          </span>
                        ) : (
                          <button onClick={() => makeCoach(s.id, s.name)} disabled={busy} title="Promote to coach" className="text-xs font-bold text-[#0071BC] hover:underline disabled:opacity-50 mr-4">
                            Make coach
                          </button>
                        )}
                        {seasons.length === 0 ? (
                          <button onClick={() => markOld(s.id)} disabled={busy} title="They were in the club before the website" className="text-xs font-bold text-dark-muted hover:text-dark-text hover:underline disabled:opacity-50 mr-4">
                            Mark as old member
                          </button>
                        ) : seasons.includes(OLD_MEMBER) && !active ? (
                          <button onClick={() => unmarkOld(s.id)} disabled={busy} title="Remove the old member mark" className="text-xs font-bold text-dark-muted hover:text-dark-text hover:underline disabled:opacity-50 mr-4">
                            Undo old member
                          </button>
                        ) : null}
                        {active ? (
                          <button onClick={() => deactivate(s.id)} disabled={busy} className="text-xs font-bold text-error/70 hover:text-error disabled:opacity-50">
                            {busy ? "..." : "Deactivate"}
                          </button>
                        ) : (
                          <button onClick={() => activate(s.id)} disabled={busy || !config.season} className="text-xs font-bold px-3 py-1.5 rounded-lg bg-primary text-white hover:bg-primary-dark disabled:opacity-50">
                            {busy ? "..." : `Activate for ${config.season || "season"}`}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
