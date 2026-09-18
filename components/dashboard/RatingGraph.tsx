"use client";

import { useEffect, useRef, useState } from "react";

interface Pt { t: number; r: number; name: string; }

// CF rank bands (colour the current-rating pill).
const BANDS = [
  { min: 2400, c: "#ef4444", n: "Grandmaster" },
  { min: 2100, c: "#f59e0b", n: "Master" },
  { min: 1900, c: "#a855f7", n: "Candidate Master" },
  { min: 1600, c: "#3b82f6", n: "Expert" },
  { min: 1400, c: "#06b6d4", n: "Specialist" },
  { min: 1200, c: "#22c55e", n: "Pupil" },
  { min: 0, c: "#6b7280", n: "Newbie" },
];
const bandFor = (r: number) => BANDS.find((b) => r >= b.min) || BANDS[BANDS.length - 1];

export default function RatingGraph({ handle }: { handle?: string | null }) {
  const [pts, setPts] = useState<Pt[] | null>(null);
  const [err, setErr] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(720); // measured container width → draw in real px (no stretch)

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => { const cw = entries[0]?.contentRect.width; if (cw) setW(Math.round(cw)); });
    ro.observe(el);
    return () => ro.disconnect();
  }, [pts]);

  useEffect(() => {
    let live = true;
    if (!handle) { setPts([]); return; }
    (async () => {
      try {
        const r = await fetch(`https://codeforces.com/api/user.rating?handle=${encodeURIComponent(handle)}`);
        const j = await r.json();
        if (!live) return;
        if (j.status !== "OK") { setErr(true); return; }
        setPts((j.result as Array<{ ratingUpdateTimeSeconds: number; newRating: number; contestName: string }>).map((x) => ({
          t: x.ratingUpdateTimeSeconds * 1000, r: x.newRating, name: x.contestName,
        })));
      } catch { if (live) setErr(true); }
    })();
    return () => { live = false; };
  }, [handle]);

  const card = "bg-white border border-onyx/10 rounded-2xl p-5";

  if (!handle) {
    return <div className={card}><h3 className="text-[15px] font-black text-onyx mb-1">Rating history</h3><p className="text-[13px] text-onyx/55">Link &amp; verify your Codeforces handle to see your rating climb.</p></div>;
  }
  if (pts === null && !err) {
    return <div className={card}><h3 className="text-[15px] font-black text-onyx mb-3">Rating history</h3><div className="h-[180px] rounded-xl bg-onyx/[0.03] animate-pulse" /></div>;
  }
  if (err) {
    return <div className={card}><h3 className="text-[15px] font-black text-onyx mb-1">Rating history</h3><p className="text-[13px] text-onyx/55">Couldn&rsquo;t reach Codeforces right now. Try again later.</p></div>;
  }
  if (!pts || pts.length === 0) {
    return <div className={card}><h3 className="text-[15px] font-black text-onyx mb-1">Rating history</h3><p className="text-[13px] text-onyx/55">No rated contests yet — join a Codeforces round and your curve starts here.</p></div>;
  }

  // ── build the SVG in real pixels (viewBox == render size ⇒ no distortion) ──
  const W = Math.max(320, w), H = 160, padL = 40, padR = 14, padT = 14, padB = 24;
  const ratings = pts.map((p) => p.r);
  const lo = Math.min(...ratings) - 60, hi = Math.max(...ratings) + 60;
  const x = (i: number) => padL + (pts.length === 1 ? (W - padL - padR) / 2 : (i / (pts.length - 1)) * (W - padL - padR));
  const y = (r: number) => padT + (1 - (r - lo) / (hi - lo)) * (H - padT - padB);
  const line = pts.map((p, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(p.r).toFixed(1)}`).join(" ");
  const area = `${line} L${x(pts.length - 1).toFixed(1)},${(H - padB).toFixed(1)} L${x(0).toFixed(1)},${(H - padB).toFixed(1)} Z`;
  const cur = pts[pts.length - 1].r;
  const peak = Math.max(...ratings);
  const band = bandFor(cur);
  // ~4 horizontal gridlines
  const ticks = 4;
  const grid = Array.from({ length: ticks + 1 }, (_, i) => Math.round(lo + (i / ticks) * (hi - lo)));

  return (
    <div className={card}>
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-[15px] font-black text-onyx">Rating history</h3>
        <div className="flex items-center gap-3 text-[11px]">
          <span className="font-bold px-2 py-0.5 rounded-md" style={{ color: band.c, backgroundColor: `${band.c}1a` }}>{cur} · {band.n}</span>
          <span className="text-onyx/50">peak <b className="text-onyx/70">{peak}</b></span>
        </div>
      </div>
      <div ref={wrapRef} className="w-full">
        <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} className="block">
          <defs>
            <linearGradient id="rg-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#0071BC" stopOpacity="0.22" />
              <stop offset="1" stopColor="#0071BC" stopOpacity="0" />
            </linearGradient>
          </defs>
          {grid.map((g, i) => {
            const gy = y(g);
            return (
              <g key={i}>
                <line x1={padL} y1={gy} x2={W - padR} y2={gy} stroke="rgba(11,12,11,0.06)" strokeWidth="1" />
                <text x={padL - 6} y={gy + 3} textAnchor="end" fontSize="9" fill="rgba(11,12,11,0.4)">{g}</text>
              </g>
            );
          })}
          <path d={area} fill="url(#rg-fill)" />
          <path d={line} pathLength={1} className="rg-line" fill="none" stroke="#0071BC" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" />
          {pts.map((p, i) => (
            <circle key={i} cx={x(i)} cy={y(p.r)} r={pts.length > 30 ? 1.6 : 2.6} fill="#fff" stroke="#0071BC" strokeWidth="1.6">
              <title>{p.name}: {p.r}</title>
            </circle>
          ))}
        </svg>
      </div>
      <p className="text-[11px] text-onyx/40 mt-2">{pts.length} rated contest{pts.length > 1 ? "s" : ""} · live from Codeforces</p>
    </div>
  );
}
