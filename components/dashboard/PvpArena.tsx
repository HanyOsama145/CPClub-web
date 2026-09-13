"use client";

/* eslint-disable @next/next/no-img-element */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/AuthContext";
import { useDialog } from "@/lib/DialogContext";

interface Problem { contestId: number; index: string; rating: number; name: string; }
interface MatchRow {
  id: string; host_id: string; status: string;
  rating_min: number; rating_max: number; num_problems: number; max_players: number; duration_min: number;
  problems: Problem[]; starts_at: string | null; ends_at: string | null; winner_id: string | null;
}
interface Standing {
  student_id: string; status: string; solved_count: number; penalty: number; place: number | null;
  progress: Record<string, { ac_at: string; wrong: number }>;
  student: { id: string; name: string; codeforces_handle: string | null; photo_url: string | null } | null;
}
interface Candidate { id: string; name: string; level: string | null; photo_url: string | null; cf_verified_at: string | null; }

const fmt = (ms: number) => {
  if (ms < 0) ms = 0;
  const s = Math.floor(ms / 1000), m = Math.floor(s / 60);
  return `${String(m).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

// Postgres/PostgREST returns timestamptz like "2026-09-13 17:58:29.917+00"
// (space separator, 2-digit offset) which isn't valid ISO 8601, so new Date()
// parses it inconsistently (off by the local tz offset in some browsers).
// Normalize to strict ISO UTC before parsing.
const parseTs = (s?: string | null): number => {
  if (!s) return 0;
  let t = s.trim().replace(" ", "T").replace(/([+-]\d{2})$/, "$1:00");
  const ms = new Date(t).getTime();
  return Number.isNaN(ms) ? new Date(s).getTime() : ms;
};

export default function PvpArena() {
  const { user, userProfile } = useAuth();
  const { showError, showSuccess } = useDialog();
  const me = user?.id || "";

  const [match, setMatch] = useState<MatchRow | null>(null);
  const [standings, setStandings] = useState<Standing[]>([]);
  const [invites, setInvites] = useState<{ matchId: string; host: string }[]>([]);
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const syncing = useRef(false);
  // Difference between the server clock and this device's clock, so the countdown
  // is correct even if the user's machine clock is wrong. Updated from every sync.
  const clockOffset = useRef(0);

  const cfVerified = !!(userProfile as any)?.cf_verified_at;
  const stats = {
    wins: Number((userProfile as any)?.pvp_wins || 0),
    points: Number((userProfile as any)?.pvp_points || 0),
    played: Number((userProfile as any)?.pvp_played || 0),
  };

  const authHeaders = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession();
    return { "Content-Type": "application/json", Authorization: `Bearer ${session?.access_token || ""}` };
  }, []);

  const api = useCallback(async (path: string, body?: Record<string, unknown>) => {
    const res = await fetch(`/api/pvp/${path}`, { method: "POST", headers: await authHeaders(), body: JSON.stringify(body || {}) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(j.error || "Something went wrong");
    return j;
  }, [authHeaders]);

  // Find my current active match (lobby/running) + my pending invites.
  const loadActive = useCallback(async () => {
    if (!me) return;
    const { data: myParts } = await supabase.from("pvp_participants")
      .select("match_id, status").eq("student_id", me).in("status", ["invited", "joined"]);
    const ids = (myParts || []).map((p) => p.match_id);
    if (ids.length === 0) { setMatch(null); setInvites([]); return; }
    const { data: matches } = await supabase.from("pvp_matches").select("*")
      .in("id", ids).in("status", ["lobby", "running"]).order("created_at", { ascending: false });
    const rows = (matches || []) as MatchRow[];

    // Pending invites = lobby matches where my row is still 'invited' and I'm not the host.
    const invitedIn = new Set((myParts || []).filter((p) => p.status === "invited").map((p) => p.match_id));
    const inv = rows.filter((r) => r.status === "lobby" && invitedIn.has(r.id) && r.host_id !== me).map((r) => ({ matchId: r.id, host: r.host_id }));
    setInvites(inv);

    // Active match = one I've joined (or am hosting), most recent.
    const joinedIn = new Set((myParts || []).filter((p) => p.status === "joined").map((p) => p.match_id));
    const active = rows.find((r) => joinedIn.has(r.id)) || null;
    setMatch(active);
  }, [me]);

  // Pull standings (and student info) from the sync route — it also advances the
  // match/judging when it's running (throttled server-side).
  const pull = useCallback(async (matchId: string) => {
    if (syncing.current) return;
    syncing.current = true;
    try {
      const j = await api("sync", { matchId });
      if (typeof j.server_now === "number") { clockOffset.current = j.server_now - Date.now(); setNow(Date.now() + clockOffset.current); }
      if (Array.isArray(j.standings)) setStandings(j.standings as Standing[]);
      if (j.status && match && j.status !== match.status) loadActive();
    } catch { /* ignore transient */ } finally { syncing.current = false; }
  }, [api, match, loadActive]);

  useEffect(() => { loadActive(); }, [loadActive]);

  // Tick for countdown/timer, corrected by the server clock offset.
  useEffect(() => { const t = setInterval(() => setNow(Date.now() + clockOffset.current), 1000); return () => clearInterval(t); }, []);

  // Realtime: re-read on any change to my match / its participants.
  useEffect(() => {
    if (!me) return;
    const ch = supabase.channel(`pvp-user-${me}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "pvp_participants", filter: `student_id=eq.${me}` }, () => loadActive())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [me, loadActive]);

  useEffect(() => {
    if (!match) return;
    const ch = supabase.channel(`pvp-match-${match.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "pvp_matches", filter: `id=eq.${match.id}` }, () => loadActive())
      .on("postgres_changes", { event: "*", schema: "public", table: "pvp_participants", filter: `match_id=eq.${match.id}` }, () => pull(match.id))
      .subscribe();
    pull(match.id);
    return () => { supabase.removeChannel(ch); };
  }, [match?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // While running, poll the judge every 12s.
  useEffect(() => {
    if (!match || match.status !== "running") return;
    const t = setInterval(() => pull(match.id), 12000);
    return () => clearInterval(t);
  }, [match?.id, match?.status]); // eslint-disable-line react-hooks/exhaustive-deps

  // In the lobby, poll every 4s so the host sees players join/leave — Realtime
  // can't push other players' participant rows (RLS scopes reads to your own).
  useEffect(() => {
    if (!match || match.status !== "lobby") return;
    const t = setInterval(() => pull(match.id), 4000);
    return () => clearInterval(t);
  }, [match?.id, match?.status]); // eslint-disable-line react-hooks/exhaustive-deps

  const startMs = parseTs(match?.starts_at);
  const endMs = parseTs(match?.ends_at);
  const phase = !match ? "none"
    : match.status === "lobby" ? "lobby"
    : match.status === "finished" ? "finished"
    : now < startMs ? "countdown"
    : now < endMs ? "running" : "ending";

  const sorted = useMemo(() =>
    [...standings].sort((a, b) => (a.place && b.place ? a.place - b.place : b.solved_count - a.solved_count || a.penalty - b.penalty)),
  [standings]);

  const isHost = match?.host_id === me;

  // ── Actions ──
  const doRespond = async (matchId: string, accept: boolean) => {
    setBusy(true);
    try { await api("respond", { matchId, accept }); await loadActive(); }
    catch (e: any) { showError(e.message); } finally { setBusy(false); }
  };
  const doStart = async () => {
    if (!match) return; setBusy(true);
    try { await api("start", { matchId: match.id }); await loadActive(); }
    catch (e: any) { showError(e.message); } finally { setBusy(false); }
  };
  const doCancel = async () => {
    if (!match) return; setBusy(true);
    try { await api("cancel", { matchId: match.id }); setMatch(null); await loadActive(); }
    catch (e: any) { showError(e.message); } finally { setBusy(false); }
  };

  // ── UI ──
  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[24px] sm:text-[28px] font-black tracking-tight text-onyx flex items-center gap-2">
            <span>⚔️</span> PvP Arena
          </h1>
          <p className="text-sm text-onyx/60 mt-0.5">Challenge teammates to a live Codeforces duel.</p>
        </div>
        <div className="flex gap-3">
          {[["Wins", stats.wins, "#39B54A"], ["Points", stats.points, "#0071BC"], ["Played", stats.played, "#161B39"]].map(([l, v, c]) => (
            <div key={l as string} className="px-4 py-2.5 rounded-xl bg-white border border-onyx/10 text-center min-w-[76px]">
              <div className="text-[20px] font-black" style={{ color: c as string }}>{v as number}</div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-onyx/50">{l as string}</div>
            </div>
          ))}
        </div>
      </div>

      {!cfVerified && (
        <div className="p-4 rounded-xl bg-[#F7931E]/10 border border-[#F7931E]/25 text-[13px] text-onyx">
          You need a <b>verified Codeforces handle</b> to host or join duels. Verify it from the Getting Started checklist or your Settings.
        </div>
      )}

      {/* Pending invites */}
      {invites.length > 0 && (
        <div className="space-y-2">
          {invites.map((inv) => (
            <div key={inv.matchId} className="flex items-center justify-between gap-3 p-4 rounded-xl bg-[#0071BC]/[0.06] border border-[#0071BC]/20">
              <div className="text-[13px] font-semibold text-onyx">⚔️ You&rsquo;ve been invited to a duel.</div>
              <div className="flex gap-2">
                <button disabled={busy || !cfVerified} onClick={() => doRespond(inv.matchId, true)} className="px-4 py-2 bg-[#39B54A] text-white text-[12px] font-bold rounded-lg hover:bg-[#2e9c3c] disabled:opacity-50">Accept</button>
                <button disabled={busy} onClick={() => doRespond(inv.matchId, false)} className="px-4 py-2 bg-onyx/5 text-onyx/60 text-[12px] font-bold rounded-lg hover:bg-onyx/10">Decline</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Main */}
      {phase === "none" && (
        <>
          {showCreate
            ? <CreatePanel api={api} onCreated={async () => { setShowCreate(false); await loadActive(); }} onCancel={() => setShowCreate(false)} />
            : (
              <div className="p-8 rounded-2xl bg-white border border-onyx/10 text-center">
                <div className="text-[15px] font-bold text-onyx mb-1">No active duel</div>
                <p className="text-[13px] text-onyx/55 mb-5">Host a match, pick a rating range, and invite teammates.</p>
                <button disabled={!cfVerified} onClick={() => setShowCreate(true)} className="px-6 py-2.5 bg-[#0071BC] text-white text-[13px] font-bold rounded-xl hover:bg-[#2E3192] disabled:opacity-50">Create a duel</button>
              </div>
            )}
        </>
      )}

      {match && phase !== "none" && (
        <div className="rounded-2xl bg-white border border-onyx/10 overflow-hidden">
          {/* Match header */}
          <div className="p-5 border-b border-onyx/10 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 text-[13px] text-onyx/70">
              <span className="px-2.5 py-1 rounded-md bg-onyx/[0.05] font-bold">{match.rating_min}–{match.rating_max}</span>
              <span>{match.num_problems} problems</span>
              <span>·</span>
              <span>{match.duration_min} min</span>
            </div>
            <div className="flex items-center gap-3">
              {phase === "countdown" && <span className="text-[13px] font-black text-[#F7931E]">Starts in {fmt(startMs - now)}</span>}
              {phase === "running" && <span className="text-[13px] font-black text-[#0071BC]">⏱ {fmt(endMs - now)} left</span>}
              {phase === "finished" && <span className="text-[13px] font-black text-[#39B54A]">Finished</span>}
              {isHost && phase !== "finished" && <button disabled={busy} onClick={doCancel} className="text-[12px] font-bold text-coral hover:underline">Cancel</button>}
            </div>
          </div>

          {/* Lobby */}
          {phase === "lobby" && (
            <div className="p-5 space-y-5">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-onyx/50 mb-2">Players</div>
                <div className="flex flex-wrap gap-2">
                  {sorted.map((s) => (
                    <div key={s.student_id} className={`flex items-center gap-2 px-3 py-2 rounded-xl border ${s.status === "joined" ? "bg-[#39B54A]/[0.06] border-[#39B54A]/25" : "bg-onyx/[0.03] border-onyx/10"}`}>
                      <span className="text-[13px] font-bold text-onyx">{s.student?.name || "Player"}</span>
                      <span className={`text-[10px] font-bold ${s.status === "joined" ? "text-[#39B54A]" : "text-onyx/40"}`}>{s.status === "joined" ? "Ready" : s.status === "invited" ? "Invited" : s.status}</span>
                    </div>
                  ))}
                </div>
              </div>
              {isHost && <InvitePicker api={api} matchId={match.id} meId={me} onInvited={() => pull(match.id)} taken={sorted.map((s) => s.student_id)} />}
              {isHost && (
                <button disabled={busy || sorted.filter((s) => s.status === "joined").length < 2} onClick={doStart}
                  className="w-full py-3 bg-[#0071BC] text-white text-[14px] font-black rounded-xl hover:bg-[#2E3192] disabled:opacity-50">
                  {sorted.filter((s) => s.status === "joined").length < 2 ? "Waiting for players to join…" : "Start duel (30s countdown)"}
                </button>
              )}
              {!isHost && <div className="text-center text-[13px] text-onyx/55 py-2">Waiting for the host to start…</div>}
            </div>
          )}

          {/* Countdown */}
          {phase === "countdown" && (
            <div className="p-10 text-center">
              <div className="text-[13px] font-bold uppercase tracking-[0.2em] text-[#29ABE2] mb-3">Get ready</div>
              <div className="text-[72px] font-black text-onyx leading-none tabular-nums">{Math.max(0, Math.ceil((startMs - now) / 1000))}</div>
              <p className="text-[13px] text-onyx/55 mt-3">Problems reveal when the clock starts. No peeking 👀</p>
            </div>
          )}

          {/* Running / Finished — problems + standings */}
          {(phase === "running" || phase === "ending" || phase === "finished") && (
            <div className="p-5 space-y-6">
              {phase === "finished" && (() => {
                const w = sorted.find((s) => s.place === 1);
                return (
                  <div className="p-5 rounded-xl bg-gradient-to-r from-[#39B54A]/10 to-transparent border border-[#39B54A]/25 text-center">
                    <div className="text-[12px] font-bold uppercase tracking-wider text-[#39B54A]">Winner</div>
                    <div className="text-[22px] font-black text-onyx mt-1">🏆 {w?.student?.name || "—"}</div>
                    <div className="text-[12px] text-onyx/55 mt-0.5">{w ? `${w.solved_count} solved · ${w.penalty} penalty` : ""}</div>
                  </div>
                );
              })()}

              {/* Problems */}
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-onyx/50 mb-2">Problems</div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
                  {match.problems.map((p, i) => (
                    <a key={i} href={`https://codeforces.com/contest/${p.contestId}/problem/${p.index}`} target="_blank" rel="noopener noreferrer"
                      className="p-3 rounded-xl bg-onyx/[0.03] border border-onyx/10 hover:border-[#0071BC]/40 hover:bg-[#0071BC]/[0.04] transition-colors text-center">
                      <div className="text-[15px] font-black text-onyx">{String.fromCharCode(65 + i)}</div>
                      <div className="text-[10px] text-onyx/50 mt-0.5">{p.rating}</div>
                    </a>
                  ))}
                </div>
              </div>

              {/* Standings */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-onyx/50">Standings</div>
                  {phase !== "finished" && <button onClick={() => match && pull(match.id)} className="text-[11px] font-bold text-[#0071BC] hover:underline">Refresh</button>}
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-[13px]">
                    <thead>
                      <tr className="text-onyx/45 text-[11px] uppercase tracking-wider">
                        <th className="text-left font-bold py-2 pl-2">#</th>
                        <th className="text-left font-bold py-2">Player</th>
                        {match.problems.map((_, i) => <th key={i} className="font-bold py-2 w-9 text-center">{String.fromCharCode(65 + i)}</th>)}
                        <th className="font-bold py-2 text-center">Solved</th>
                        <th className="font-bold py-2 text-center pr-2">Pen.</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sorted.filter((s) => s.status === "joined").map((s, idx) => (
                        <tr key={s.student_id} className={`border-t border-onyx/[0.06] ${s.student_id === me ? "bg-[#0071BC]/[0.04]" : ""}`}>
                          <td className="py-2.5 pl-2 font-black text-onyx">{s.place || idx + 1}</td>
                          <td className="py-2.5 font-bold text-onyx">{s.student?.name || "Player"}{s.student_id === me && <span className="text-[10px] text-[#0071BC] ml-1">you</span>}</td>
                          {match.problems.map((p, i) => {
                            const k = `${p.contestId}${p.index}`; const pr = s.progress?.[k];
                            return <td key={i} className="py-2.5 text-center">{pr ? <span className="text-[#39B54A] font-black">✓</span> : <span className="text-onyx/20">·</span>}</td>;
                          })}
                          <td className="py-2.5 text-center font-black text-onyx">{s.solved_count}</td>
                          <td className="py-2.5 text-center pr-2 text-onyx/60">{s.penalty}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="text-[11px] text-onyx/40 mt-2">Standings update from Codeforces every ~12s. Solve on CF, then come back — it syncs automatically.</p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Create panel ──
function CreatePanel({ api, onCreated, onCancel }: { api: (p: string, b?: Record<string, unknown>) => Promise<any>; onCreated: () => void; onCancel: () => void; }) {
  const { showError } = useDialog();
  const [f, setF] = useState({ rating_min: 800, rating_max: 1200, num_problems: 4, max_players: 4, duration_min: 45 });
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: number) => setF((p) => ({ ...p, [k]: v }));

  const create = async () => {
    if (f.rating_max < f.rating_min) return showError("Max rating must be ≥ min.");
    setBusy(true);
    try { await api("create", f); onCreated(); }
    catch (e: any) { showError(e.message); } finally { setBusy(false); }
  };

  const Num = ({ label, k, min, max, step = 1 }: { label: string; k: keyof typeof f; min: number; max: number; step?: number }) => (
    <div>
      <label className="block text-[11px] font-bold uppercase tracking-wider text-onyx/50 mb-1.5">{label}</label>
      <input type="number" min={min} max={max} step={step} value={f[k]} onChange={(e) => set(k, Number(e.target.value))}
        className="w-full px-3 py-2.5 bg-onyx/[0.03] border border-onyx/15 rounded-xl text-sm text-onyx focus:border-[#0071BC] focus:bg-white outline-none" />
    </div>
  );

  return (
    <div className="p-6 rounded-2xl bg-white border border-onyx/10 space-y-5">
      <h3 className="text-[16px] font-black text-onyx">Create a duel</h3>
      <div className="grid grid-cols-2 gap-4">
        <Num label="Min rating" k="rating_min" min={800} max={3500} step={100} />
        <Num label="Max rating" k="rating_max" min={800} max={3500} step={100} />
        <Num label="Problems" k="num_problems" min={1} max={10} />
        <Num label="Max players" k="max_players" min={2} max={20} />
        <Num label="Duration (min)" k="duration_min" min={5} max={180} step={5} />
      </div>
      <div className="flex gap-2 justify-end">
        <button onClick={onCancel} className="px-5 py-2.5 bg-onyx/5 text-onyx/60 text-[13px] font-bold rounded-xl hover:bg-onyx/10">Cancel</button>
        <button disabled={busy} onClick={create} className="px-6 py-2.5 bg-[#0071BC] text-white text-[13px] font-bold rounded-xl hover:bg-[#2E3192] disabled:opacity-50">{busy ? "Creating…" : "Create lobby"}</button>
      </div>
    </div>
  );
}

// ── Invite picker ──
function InvitePicker({ api, matchId, meId, taken, onInvited }: { api: (p: string, b?: Record<string, unknown>) => Promise<any>; matchId: string; meId: string; taken: string[]; onInvited: () => void; }) {
  const { showError, showSuccess } = useDialog();
  const [q, setQ] = useState("");
  const [cands, setCands] = useState<Candidate[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      try { const j = await api("candidates"); setCands((j.candidates || []) as Candidate[]); }
      catch { setCands([]); }
    })();
  }, [api]);

  const takenSet = new Set([...taken, meId]);
  const list = cands.filter((c) => !takenSet.has(c.id) && (!q || (c.name || "").toLowerCase().includes(q.toLowerCase())));

  const invite = async (id: string) => {
    setBusy(true);
    try { await api("invite", { matchId, studentIds: [id] }); showSuccess("Invited!"); onInvited(); }
    catch (e: any) { showError(e.message); } finally { setBusy(false); }
  };

  return (
    <div className="rounded-xl border border-onyx/10 p-4">
      <div className="text-[11px] font-bold uppercase tracking-wider text-onyx/50 mb-2">Invite players</div>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search teammates…"
        className="w-full px-3 py-2 bg-onyx/[0.03] border border-onyx/15 rounded-lg text-sm text-onyx focus:border-[#0071BC] focus:bg-white outline-none mb-3" />
      <div className="max-h-52 overflow-y-auto space-y-1.5">
        {list.length === 0 && <div className="text-[12px] text-onyx/40 py-2">No teammates found.</div>}
        {list.slice(0, 30).map((c) => (
          <div key={c.id} className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg hover:bg-onyx/[0.03]">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[13px] font-semibold text-onyx truncate">{c.name || "Student"}</span>
              {c.level && <span className="text-[10px] text-onyx/40">{c.level}</span>}
              {!c.cf_verified_at && <span className="text-[9px] font-bold text-[#F7931E]">unverified</span>}
            </div>
            <button disabled={busy} onClick={() => invite(c.id)} className="px-3 py-1.5 bg-[#0071BC] text-white text-[11px] font-bold rounded-lg hover:bg-[#2E3192] disabled:opacity-50 flex-shrink-0">Invite</button>
          </div>
        ))}
      </div>
    </div>
  );
}
