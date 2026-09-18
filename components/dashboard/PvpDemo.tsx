"use client";

import { useEffect, useState } from "react";

/** Visual "how a duel works" walkthrough for the PvP arena — a 4-stage flow with a looping highlight. */
export default function PvpDemo() {
  const [open, setOpen] = useState(true);
  const [active, setActive] = useState(0);
  const key = "cpc_guide_pvp_demo";

  useEffect(() => { try { if (localStorage.getItem(key) === "off") setOpen(false); } catch { } }, []);
  useEffect(() => {
    if (!open) return;
    const t = setInterval(() => setActive((a) => (a + 1) % 4), 1400);
    return () => clearInterval(t);
  }, [open]);

  const dismiss = () => { setOpen(false); try { localStorage.setItem(key, "off"); } catch { } };
  const reopen = () => { setOpen(true); try { localStorage.removeItem(key); } catch { } };

  if (!open) {
    return (
      <button onClick={reopen} className="inline-flex items-center gap-1.5 text-[12px] font-bold text-onyx/50 hover:text-[#0071BC] transition-colors">
        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" /><path strokeLinecap="round" d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.8.4-1 .8-1 1.7" /><path strokeLinecap="round" d="M12 17h.01" /></svg>
        How a match works
      </button>
    );
  }

  const stages = [
    { t: "Host or join", d: "Set a rating range and invite one — or several — clubmates.", c: "#0071BC", icon: <><circle cx="9" cy="7" r="3" /><path d="M3 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2" /><circle cx="17" cy="8" r="2.2" /><path d="M21 21v-1.5a3 3 0 0 0-2.5-3" /></> },
    { t: "Same problems", d: "Everyone in the lobby gets the identical Codeforces set, at once.", c: "#29ABE2", icon: <><rect x="4" y="3" width="16" height="18" rx="2" /><line x1="8" y1="8" x2="16" y2="8" /><line x1="8" y1="12" x2="16" y2="12" /><line x1="8" y1="16" x2="13" y2="16" /></> },
    { t: "Race to solve", d: "First to get each problem Accepted scores it — live scoreboard.", c: "#F7931E", icon: <><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2 2" /><line x1="9" y1="2" x2="15" y2="2" /></> },
    { t: "Win & climb", d: "Top the lobby to earn arena points and a leaderboard boost.", c: "#39B54A", icon: <><path d="M8 21h8" /><path d="M12 17v4" /><path d="M7 4h10v5a5 5 0 0 1-10 0z" /><path d="M17 5h3v2a3 3 0 0 1-3 3" /><path d="M7 5H4v2a3 3 0 0 0 3 3" /></> },
  ];

  return (
    <div className="relative rounded-2xl border border-[#0071BC]/25 bg-[#0071BC]/[0.05] p-5 overflow-hidden">
      <button onClick={dismiss} aria-label="Dismiss" className="absolute top-3.5 right-3.5 w-7 h-7 rounded-lg flex items-center justify-center text-onyx/40 hover:text-onyx hover:bg-black/[0.04] transition-colors">
        <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2.2} viewBox="0 0 24 24"><path strokeLinecap="round" d="M6 6l12 12M18 6L6 18" /></svg>
      </button>
      <div className="flex items-center gap-2 mb-4">
        <svg className="w-4 h-4 text-[#0071BC]" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2l2.4 5.3 5.8.5-4.4 3.8 1.3 5.7L12 20l-5.1 2.3 1.3-5.7L3.8 12l5.8-.5z" /></svg>
        <h3 className="text-[15px] font-black text-onyx">How a match works</h3>
        <span className="text-[10px] font-black uppercase tracking-wide px-2 py-0.5 rounded-full text-[#0071BC] bg-[#0071BC]/10">demo</span>
      </div>

      <div className="flex flex-col sm:flex-row items-stretch gap-2">
        {stages.map((s, i) => (
          <div key={i} className="flex items-stretch gap-2 flex-1 min-w-0">
            <div className={`flex-1 rounded-xl border p-3.5 bg-white transition-all duration-500 ${active === i ? "shadow-lg scale-[1.02]" : "opacity-70"}`}
              style={{ borderColor: active === i ? s.c : "rgba(11,12,11,0.08)" }}>
              <div className="flex items-center gap-2 mb-1.5">
                <span className="w-8 h-8 rounded-lg flex items-center justify-center transition-colors duration-500" style={{ background: active === i ? s.c : `${s.c}1a` }}>
                  <svg viewBox="0 0 24 24" fill="none" stroke={active === i ? "#fff" : s.c} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">{s.icon}</svg>
                </span>
                <span className="text-[9px] font-black uppercase tracking-wider" style={{ color: s.c }}>Step {i + 1}</span>
              </div>
              <div className="text-[13px] font-black text-onyx leading-tight">{s.t}</div>
              <div className="text-[11.5px] text-onyx/55 leading-snug mt-0.5">{s.d}</div>
            </div>
            {i < stages.length - 1 && (
              <div className="hidden sm:flex items-center text-onyx/25">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" /></svg>
              </div>
            )}
          </div>
        ))}
      </div>
      <p className="text-[12px] text-onyx/50 mt-3.5">Solving happens on Codeforces with your verified handle — the arena watches your submissions and scores them automatically.</p>
    </div>
  );
}
