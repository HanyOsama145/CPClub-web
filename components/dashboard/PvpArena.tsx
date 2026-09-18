"use client";

/* eslint-disable @next/next/no-img-element */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/AuthContext";
import { useDialog } from "@/lib/DialogContext";
import PvpDemo from "./PvpDemo";

interface Problem { contestId: number; index: string; rating: number; name: string; }
interface MatchRow {
  id: string; host_id: string; status: string;
  rating_min: number; rating_max: number; num_problems: number; max_players: number; duration_min: number;
  starts_at: string | null; ends_at: string | null; winner_id: string | null;
}
interface Standing {
  student_id: string; status: string; solved_count: number; penalty: number; place: number | null;
  progress: Record<string, { ac_at: string; wrong: number }>;
  student: { id: string; name: string; codeforces_handle: string | null; photo_url: string | null } | null;
}
interface Candidate { id: string; name: string; level: string | null; photo_url: string | null; cf_verified_at: string | null; }
interface FeedPlayer { id: string; name: string; photo_url: string | null; solved: number; place: number | null; }
interface FeedMatch {
  id: string; status: string; rating_min: number; rating_max: number; num_problems: number; duration_min: number;
  starts_at: string | null; ends_at: string | null; created_at: string;
  winner: { id: string; name: string } | null; players: FeedPlayer[];
}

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
  const [problems, setProblems] = useState<Problem[]>([]); // delivered by sync only once live
  const [standings, setStandings] = useState<Standing[]>([]);
  const [invites, setInvites] = useState<{ matchId: string; host: string }[]>([]);
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const syncing = useRef(false);
  // Difference between the server clock and this device's clock, so the countdown
  // is correct even if the user's machine clock is wrong. Updated from every sync.
  const clockOffset = useRef(0);

  const [feed, setFeed] = useState<{ live: FeedMatch[]; recent: FeedMatch[] }>({ live: [], recent: [] });
  const [finish, setFinish] = useState<{ won: boolean; place: number; points: number; solved: number; players: number } | null>(null);
  const prevPhase = useRef<string>("none");
  const shownFor = useRef<string | null>(null); // match id we've already opened the result for
  // Remember which finished matches the player has already acknowledged, so the
  // result screen shows once (even on reload) and then steps aside.
  const seenKey = (id: string) => `cpc_pvp_seen_${id}`;
  const isSeen = (id: string) => { try { return localStorage.getItem(seenKey(id)) === "1"; } catch { return false; } };
  const markSeen = (id: string) => { try { localStorage.setItem(seenKey(id), "1"); } catch { /* ignore */ } };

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
    // NOTE: never select "problems" — that column is revoked for players so they
    // can't peek during the countdown; problems arrive via the sync route once live.
    const { data: matches } = await supabase.from("pvp_matches")
      .select("id, host_id, status, rating_min, rating_max, num_problems, max_players, duration_min, starts_at, ends_at, winner_id, created_at")
      .in("id", ids).in("status", ["lobby", "running", "finished"]).order("created_at", { ascending: false });
    const rows = (matches || []) as MatchRow[];

    // Pending invites = lobby matches where my row is still 'invited' and I'm not the host.
    const invitedIn = new Set((myParts || []).filter((p) => p.status === "invited").map((p) => p.match_id));
    const inv = rows.filter((r) => r.status === "lobby" && invitedIn.has(r.id) && r.host_id !== me).map((r) => ({ matchId: r.id, host: r.host_id }));
    setInvites(inv);

    // Active match = a joined lobby/running one, else a recently-finished one the
    // player hasn't dismissed yet (so they still see the result screen on reload).
    const joinedIn = new Set((myParts || []).filter((p) => p.status === "joined").map((p) => p.match_id));
    const live = rows.find((r) => joinedIn.has(r.id) && (r.status === "lobby" || r.status === "running")) || null;
    const recentFinished = live ? null : rows.find((r) =>
      joinedIn.has(r.id) && r.status === "finished" && !isSeen(r.id) &&
      (!r.ends_at || Date.now() - new Date(r.ends_at).getTime() < 30 * 60 * 1000)) || null;
    setMatch(live || recentFinished);
  }, [me]);

  // Pull standings (and student info) from the sync route — it also advances the
  // match/judging when it's running (throttled server-side).
  const pull = useCallback(async (matchId: string) => {
    if (syncing.current) return;
    syncing.current = true;
    try {
      const j = await api("sync", { matchId });
      if (typeof j.server_now === "number") { clockOffset.current = j.server_now - Date.now(); setNow(Date.now() + clockOffset.current); }
      setProblems(Array.isArray(j.problems) ? (j.problems as Problem[]) : []);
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

  // Club-wide duels feed (live + recent). Refresh every 15s.
  const loadFeed = useCallback(async () => {
    try { const j = await api("list"); setFeed({ live: j.live || [], recent: j.recent || [] }); } catch { /* ignore */ }
  }, [api]);
  useEffect(() => { loadFeed(); const t = setInterval(loadFeed, 15000); return () => clearInterval(t); }, [loadFeed]);

  const startMs = parseTs(match?.starts_at);
  const endMs = parseTs(match?.ends_at);
  const phase = !match ? "none"
    : match.status === "lobby" ? "lobby"
    : match.status === "finished" ? "finished"
    : now < startMs ? "countdown"
    : now < endMs ? "running" : "ending";

  // The instant the clock goes live, the problems must appear for EVERYONE at
  // once — so nobody loses time waiting for the next 12s poll. Poll fast (1.2s)
  // until the problems have actually arrived, then stop.
  useEffect(() => {
    if (phase !== "running" || problems.length > 0 || !match) return;
    pull(match.id);
    const t = setInterval(() => pull(match.id), 1200);
    return () => clearInterval(t);
  }, [phase, problems.length, match?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const sorted = useMemo(() =>
    [...standings].sort((a, b) => (a.place && b.place ? a.place - b.place : b.solved_count - a.solved_count || a.penalty - b.penalty)),
  [standings]);

  const isHost = match?.host_id === me;

  // Show the result screen once the match is finished — whether the player
  // watched it end live or came back to the page afterwards.
  useEffect(() => {
    if (phase !== "finished" || !match) { prevPhase.current = phase; return; }
    const joined = sorted.filter((s) => s.status === "joined");
    const mine = joined.find((s) => s.student_id === me);
    if (mine && !isSeen(match.id)) {
      const place = mine.place || joined.findIndex((s) => s.student_id === me) + 1;
      const points = mine.solved_count > 0 ? (place === 1 ? 25 : place === 2 ? 12 : place === 3 ? 6 : 3) : 0;
      // Keep the card in sync with the latest standings (solved count can still be
      // settling right after the match ends) — but only fetch the feed once.
      const won = place === 1 && mine.solved_count > 0;
      setFinish({ won, place, points, solved: mine.solved_count, players: joined.length });
      if (shownFor.current !== match.id) { shownFor.current = match.id; loadFeed(); }
    }
    prevPhase.current = phase;
  }, [phase, sorted, me, match, loadFeed]); // eslint-disable-line react-hooks/exhaustive-deps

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
  // Rematch: new lobby with the same settings, re-inviting the same opponents.
  const doRematch = async () => {
    if (!match) return; setBusy(true); markSeen(match.id);
    try {
      const opponents = sorted.filter((s) => s.status === "joined" && s.student_id !== me).map((s) => s.student_id);
      const j = await api("create", { rating_min: match.rating_min, rating_max: match.rating_max, num_problems: match.num_problems, max_players: match.max_players, duration_min: match.duration_min });
      if (opponents.length) await api("invite", { matchId: j.matchId, studentIds: opponents });
      setFinish(null);
      await loadActive();
    } catch (e: any) { showError(e.message); } finally { setBusy(false); }
  };

  // ── UI ──
  return (
    <div className="space-y-6">
      {finish && <FinishOverlay result={finish} onClose={() => { if (match) markSeen(match.id); setFinish(null); }} />}
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[24px] sm:text-[28px] font-black tracking-tight text-onyx flex items-center gap-2">
            <svg viewBox="0 0 24 24" fill="none" stroke="#0071BC" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="w-7 h-7"><polyline points="14.5 17.5 3 6 3 3 6 3 17.5 14.5" /><line x1="13" y1="19" x2="19" y2="13" /><line x1="16" y1="16" x2="20" y2="20" /><line x1="19" y1="21" x2="21" y2="19" /><polyline points="14.5 6.5 18 3 21 3 21 6 17.5 9.5" /><line x1="5" y1="14" x2="9" y2="18" /><line x1="7" y1="17" x2="4" y2="20" /><line x1="3" y1="19" x2="5" y2="21" /></svg> PvP Arena
          </h1>
          <p className="text-sm text-onyx/60 mt-0.5">Race teammates through the same Codeforces problems — 1-v-1 or a whole lobby.</p>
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

      {/* How it works — shown while idle */}
      {phase === "none" && !showCreate && <PvpDemo />}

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
              <div className="text-[13px] font-semibold text-onyx flex items-center gap-2">
                <svg viewBox="0 0 24 24" fill="none" stroke="#0071BC" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4 flex-shrink-0"><polyline points="14.5 17.5 3 6 3 3 6 3 17.5 14.5" /><line x1="13" y1="19" x2="19" y2="13" /><line x1="16" y1="16" x2="20" y2="20" /><line x1="19" y1="21" x2="21" y2="19" /><polyline points="14.5 6.5 18 3 21 3 21 6 17.5 9.5" /><line x1="5" y1="14" x2="9" y2="18" /><line x1="7" y1="17" x2="4" y2="20" /><line x1="3" y1="19" x2="5" y2="21" /></svg>
                You&rsquo;ve been invited to a duel.
              </div>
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

      {/* Duels feed — visible whenever you're not mid-match */}
      {phase === "none" && <DuelsFeed feed={feed} now={now} />}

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
              {isHost && phase === "finished" && <button disabled={busy} onClick={doRematch} className="px-3.5 py-1.5 bg-[#0071BC] text-white text-[12px] font-bold rounded-lg hover:bg-[#2E3192] disabled:opacity-50">↻ Rematch</button>}
              {!isHost && phase === "finished" && <button onClick={() => { if (match) markSeen(match.id); setMatch(null); }} className="text-[12px] font-bold text-onyx/50 hover:text-onyx">Leave</button>}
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
                {problems.length === 0 ? (
                  <div className="p-6 rounded-xl bg-onyx/[0.03] border border-onyx/10 text-center text-[12.5px] font-semibold text-onyx/55 flex items-center justify-center gap-2.5">
                    <span className="w-4 h-4 rounded-full border-2 border-[#0071BC]/25 border-t-[#0071BC] animate-spin" />
                    Loading problems… (they appear for everyone at once)
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
                    {problems.map((p, i) => (
                      <a key={i} href={`https://codeforces.com/contest/${p.contestId}/problem/${p.index}`} target="_blank" rel="noopener noreferrer"
                        className="p-3 rounded-xl bg-onyx/[0.03] border border-onyx/10 hover:border-[#0071BC]/40 hover:bg-[#0071BC]/[0.04] transition-colors text-center">
                        <div className="text-[15px] font-black text-onyx">{String.fromCharCode(65 + i)}</div>
                        <div className="text-[10px] text-onyx/50 mt-0.5">{p.rating}</div>
                      </a>
                    ))}
                  </div>
                )}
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
                        {problems.map((_, i) => <th key={i} className="font-bold py-2 w-9 text-center">{String.fromCharCode(65 + i)}</th>)}
                        <th className="font-bold py-2 text-center">Solved</th>
                        <th className="font-bold py-2 text-center pr-2">Pen.</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sorted.filter((s) => s.status === "joined").map((s, idx) => {
                        const rank = s.place || idx + 1;
                        const medal = phase === "finished" && rank <= 3 ? ["🥇", "🥈", "🥉"][rank - 1] : null;
                        return (
                        <tr key={s.student_id} className={`border-t border-onyx/[0.06] ${s.student_id === me ? "bg-[#0071BC]/[0.05]" : ""} ${phase === "finished" && rank === 1 ? "bg-[#39B54A]/[0.06]" : ""}`}>
                          <td className="py-2.5 pl-2 font-black text-onyx">{medal || rank}</td>
                          <td className="py-2.5 font-bold text-onyx flex items-center gap-2">
                            <span className="w-6 h-6 rounded-full bg-gradient-to-br from-[#29ABE2] to-[#0071BC] text-white flex items-center justify-center text-[10px] font-bold flex-shrink-0 overflow-hidden">
                              {s.student?.photo_url ? <img src={s.student.photo_url} alt="" className="w-full h-full object-cover" /> : (s.student?.name || "P").charAt(0).toUpperCase()}
                            </span>
                            {s.student?.name || "Player"}{s.student_id === me && <span className="text-[10px] text-[#0071BC]">you</span>}
                          </td>
                          {problems.map((p, i) => {
                            const k = `${p.contestId}${p.index}`; const pr = s.progress?.[k];
                            return <td key={i} className="py-2.5 text-center">{pr ? <span className="text-[#39B54A] font-black">✓</span> : <span className="text-onyx/20">·</span>}</td>;
                          })}
                          <td className="py-2.5 text-center font-black text-onyx">{s.solved_count}</td>
                          <td className="py-2.5 text-center pr-2 text-onyx/60">{s.penalty}</td>
                        </tr>
                        );
                      })}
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

  const presets: [string, number, number][] = [
    ["Beginner", 800, 1000], ["Easy", 1000, 1200], ["Medium", 1200, 1500], ["Hard", 1500, 1900], ["Expert", 1900, 2400],
  ];
  const activePreset = presets.find((p) => p[1] === f.rating_min && p[2] === f.rating_max)?.[0];

  const Seg = ({ label, k, opts, suffix }: { label: string; k: keyof typeof f; opts: number[]; suffix?: string }) => (
    <div>
      <label className="block text-[11px] font-bold uppercase tracking-wider text-onyx/50 mb-2">{label}</label>
      <div className="flex gap-1.5 flex-wrap">
        {opts.map((o) => (
          <button key={o} onClick={() => set(k, o)}
            className={`px-3.5 py-2 rounded-lg text-[13px] font-bold transition-all ${f[k] === o ? "bg-[#0071BC] text-white shadow-md shadow-[#0071BC]/25" : "bg-onyx/[0.04] text-onyx/70 hover:bg-onyx/[0.08]"}`}>
            {o}{suffix || ""}
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <div className="p-6 rounded-2xl bg-white border border-onyx/10 space-y-6">
      <h3 className="text-[17px] font-black text-onyx flex items-center gap-2">
        <svg viewBox="0 0 24 24" fill="none" stroke="#0071BC" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5"><polyline points="14.5 17.5 3 6 3 3 6 3 17.5 14.5" /><line x1="13" y1="19" x2="19" y2="13" /><line x1="16" y1="16" x2="20" y2="20" /><line x1="19" y1="21" x2="21" y2="19" /><polyline points="14.5 6.5 18 3 21 3 21 6 17.5 9.5" /><line x1="5" y1="14" x2="9" y2="18" /><line x1="7" y1="17" x2="4" y2="20" /><line x1="3" y1="19" x2="5" y2="21" /></svg>
        Create a duel
      </h3>

      {/* Rating range */}
      <div>
        <label className="block text-[11px] font-bold uppercase tracking-wider text-onyx/50 mb-2">Difficulty (problem rating)</label>
        <div className="flex gap-1.5 flex-wrap mb-3">
          {presets.map(([name, lo, hi]) => (
            <button key={name} onClick={() => setF((p) => ({ ...p, rating_min: lo, rating_max: hi }))}
              className={`px-3.5 py-2 rounded-lg text-[13px] font-bold transition-all ${activePreset === name ? "bg-[#161B39] text-white shadow-md" : "bg-onyx/[0.04] text-onyx/70 hover:bg-onyx/[0.08]"}`}>
              {name} <span className="opacity-60 font-semibold">{lo}–{hi}</span>
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <input type="number" min={800} max={3500} step={100} value={f.rating_min} onChange={(e) => set("rating_min", Number(e.target.value))}
            className="w-24 px-3 py-2 bg-onyx/[0.03] border border-onyx/15 rounded-lg text-sm text-onyx focus:border-[#0071BC] focus:bg-white outline-none" />
          <span className="text-onyx/40 text-sm">to</span>
          <input type="number" min={800} max={3500} step={100} value={f.rating_max} onChange={(e) => set("rating_max", Number(e.target.value))}
            className="w-24 px-3 py-2 bg-onyx/[0.03] border border-onyx/15 rounded-lg text-sm text-onyx focus:border-[#0071BC] focus:bg-white outline-none" />
          <span className="text-[11px] text-onyx/40">custom range</span>
        </div>
      </div>

      <Seg label="Problems" k="num_problems" opts={[3, 4, 5, 6, 8]} />
      <Seg label="Max players" k="max_players" opts={[2, 3, 4, 6, 8]} />
      <Seg label="Duration" k="duration_min" opts={[30, 45, 60, 90]} suffix="m" />

      <div className="flex gap-2 justify-end pt-1">
        <button onClick={onCancel} className="px-5 py-2.5 bg-onyx/5 text-onyx/60 text-[13px] font-bold rounded-xl hover:bg-onyx/10">Cancel</button>
        <button disabled={busy} onClick={create} className="px-6 py-2.5 bg-[#0071BC] text-white text-[13px] font-bold rounded-xl hover:bg-[#2E3192] disabled:opacity-50">{busy ? "Creating…" : "Create lobby"}</button>
      </div>
    </div>
  );
}

// ── Finish celebration overlay ──
function FinishOverlay({ result, onClose }: { result: { won: boolean; place: number; points: number; solved: number; players: number }; onClose: () => void }) {
  const colors = ["#0071BC", "#29ABE2", "#39B54A", "#F7931E", "#F85858", "#161B39"];
  const ord = ["1st", "2nd", "3rd"][result.place - 1] || `${result.place}th`;
  // Generate confetti ONCE — otherwise it reshuffles on every parent re-render (the 1s timer).
  const pieces = useMemo(() => Array.from({ length: result.won ? 90 : 0 }, (_, i) => ({
    left: Math.random() * 100, w: 8 + Math.random() * 6, h: 10 + Math.random() * 8,
    color: colors[i % colors.length], dur: 2.2 + Math.random() * 1.8, delay: Math.random() * 0.6,
  })), [result.won]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="fixed inset-0 z-[95] flex items-center justify-center p-4 backdrop-blur-md" onClick={onClose}>
      <style>{`@keyframes pvpfall{0%{transform:translateY(-30px) rotate(0);opacity:1}90%{opacity:1}100%{transform:translateY(112vh) rotate(720deg);opacity:0}}
      @keyframes pvppop{0%{transform:scale(.7);opacity:0}60%{transform:scale(1.06)}100%{transform:scale(1);opacity:1}}`}</style>
      {pieces.map((p, i) => (
        <span key={i} style={{
          position: "fixed", top: -20, left: `${p.left}%`,
          width: p.w, height: p.h, background: p.color,
          borderRadius: 2, animation: `pvpfall ${p.dur}s linear ${p.delay}s forwards`,
        }} />
      ))}
      <div onClick={(e) => e.stopPropagation()} className="relative bg-white rounded-2xl border border-onyx/10 shadow-2xl shadow-black/25 max-w-sm w-full p-8 text-center" style={{ animation: "pvppop .5s cubic-bezier(.18,1.2,.4,1) both" }}>
        <div className="flex justify-center mb-3">
          {result.won ? (
            <svg viewBox="0 0 24 24" className="w-16 h-16" fill="none" stroke="#F7931E" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
              <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4z" fill="#FEF3E6" />
              <path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" className="w-16 h-16" fill="none" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"
              stroke={result.place === 2 ? "#9aa3ad" : result.place === 3 ? "#C98B5A" : "#0071BC"}>
              <circle cx="12" cy="14" r="6" fill={result.place === 2 ? "#f1f3f7" : result.place === 3 ? "#f6ece2" : "#eef6fc"} />
              <path d="M8.5 8.5 6 3h4l1.5 3M15.5 8.5 18 3h-4l-1.5 3" />
              <text x="12" y="17" textAnchor="middle" fontSize="7" fontWeight="900" fill="currentColor" stroke="none">{result.place}</text>
            </svg>
          )}
        </div>
        <h2 className="text-[26px] font-black tracking-tight text-onyx">{result.won ? "Victory!" : `${ord} place`}</h2>
        <p className="text-[13px] text-onyx/60 mt-1">
          {result.won
            ? `You won with ${result.solved} solved!`
            : `You solved ${result.solved} — finished ${ord} of ${result.players}.`}
        </p>
        {result.points > 0 && (
          <div className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#39B54A]/12 border border-[#39B54A]/25 text-[13px] font-black text-[#2f9d40]">
            +{result.points} PvP points
          </div>
        )}
        <button onClick={onClose} className="mt-6 px-8 py-2.5 bg-[#0071BC] text-white text-[13px] font-bold rounded-xl hover:bg-[#2E3192]">
          {result.won ? "Nice!" : "Rematch soon"}
        </button>
      </div>
    </div>
  );
}

// ── Club-wide duels feed (live now + recent results) ──
function DuelsFeed({ feed, now }: { feed: { live: FeedMatch[]; recent: FeedMatch[] }; now: number }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const Avatar = ({ p }: { p: FeedPlayer }) => (
    <span className="w-6 h-6 rounded-full bg-gradient-to-br from-[#29ABE2] to-[#0071BC] text-white flex items-center justify-center text-[10px] font-bold overflow-hidden ring-2 ring-white -ml-1.5 first:ml-0">
      {p.photo_url ? <img src={p.photo_url} alt="" className="w-full h-full object-cover" /> : (p.name || "P").charAt(0).toUpperCase()}
    </span>
  );
  if (feed.live.length === 0 && feed.recent.length === 0) return null;
  return (
    <div className="grid md:grid-cols-2 gap-5">
      {/* Live now */}
      <div className="rounded-2xl bg-white border border-onyx/10 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-onyx/10 flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#F85858] animate-pulse" />
          <h3 className="text-[13px] font-black text-onyx">Live now</h3>
          <span className="text-[11px] text-onyx/40 ml-auto">{feed.live.length} dueling</span>
        </div>
        <div className="divide-y divide-onyx/[0.06] max-h-72 overflow-y-auto">
          {feed.live.length === 0 && <div className="p-5 text-[12px] text-onyx/40 text-center">No live duels right now.</div>}
          {feed.live.map((m) => {
            const endMs = parseTs(m.ends_at); const left = Math.max(0, endMs - now);
            return (
              <div key={m.id} className="px-5 py-3 flex items-center gap-3">
                <div className="flex">{m.players.slice(0, 4).map((p) => <Avatar key={p.id} p={p} />)}</div>
                <div className="min-w-0 flex-1">
                  <div className="text-[12.5px] font-bold text-onyx truncate">{m.players.map((p) => p.name).join(" vs ")}</div>
                  <div className="text-[11px] text-onyx/50">{m.rating_min}–{m.rating_max} · {m.num_problems} problems</div>
                </div>
                <div className="text-[11px] font-black text-[#0071BC] tabular-nums flex-shrink-0">{fmt(left)}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Recent results */}
      <div className="rounded-2xl bg-white border border-onyx/10 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-onyx/10 flex items-center gap-2">
          <span>🏁</span><h3 className="text-[13px] font-black text-onyx">Recent duels</h3>
        </div>
        <div className="divide-y divide-onyx/[0.06] max-h-72 overflow-y-auto">
          {feed.recent.length === 0 && <div className="p-5 text-[12px] text-onyx/40 text-center">No finished duels yet.</div>}
          {feed.recent.map((m) => {
            const isOpen = openId === m.id;
            const ranked = [...m.players].sort((a, b) => (a.place ?? 99) - (b.place ?? 99) || b.solved - a.solved);
            return (
              <div key={m.id}>
                <button onClick={() => setOpenId(isOpen ? null : m.id)} className="w-full px-5 py-3 flex items-center gap-3 text-left hover:bg-onyx/[0.02] transition-colors">
                  <div className="flex">{m.players.slice(0, 4).map((p) => <Avatar key={p.id} p={p} />)}</div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[12.5px] font-bold text-onyx truncate">{m.players.map((p) => p.name).join(" vs ")}</div>
                    <div className="text-[11px] text-onyx/50">{m.rating_min}–{m.rating_max} · {m.num_problems} problems</div>
                  </div>
                  {m.winner && <div className="text-[11px] font-bold text-[#39B54A] flex-shrink-0 hidden sm:block">🏆 {m.winner.name}</div>}
                  <svg className={`w-4 h-4 text-onyx/30 flex-shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth={2.2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" /></svg>
                </button>
                {isOpen && (
                  <div className="px-5 pb-3 pt-0.5 bg-onyx/[0.015]">
                    <div className="text-[10px] font-black uppercase tracking-wider text-onyx/40 mb-1.5">Final standings</div>
                    {ranked.map((p, i) => (
                      <div key={p.id} className="flex items-center gap-2.5 py-1.5 text-[12.5px]">
                        <span className={`w-5 text-center font-black ${i === 0 ? "text-[#F7931E]" : "text-onyx/40"}`}>{p.place ?? i + 1}</span>
                        <span className="w-6 h-6 rounded-full bg-gradient-to-br from-[#29ABE2] to-[#0071BC] text-white flex items-center justify-center text-[10px] font-bold overflow-hidden flex-shrink-0">
                          {p.photo_url ? <img src={p.photo_url} alt="" className="w-full h-full object-cover" /> : (p.name || "P").charAt(0).toUpperCase()}
                        </span>
                        <span className="flex-1 truncate font-semibold text-onyx/80">{p.name}</span>
                        <span className="text-onyx/50 tabular-nums">{p.solved} solved</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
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
