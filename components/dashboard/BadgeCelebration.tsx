"use client";

import { useMemo } from "react";
import BadgeMedal from "./BadgeMedal";

type Badge = { id: string; category: string; tier: number; name: string; description: string; prize: string | null };

// Warm families rise like embers; everything else bursts like confetti.
const PALETTE: Record<string, string[]> = {
  on_fire: ["#F85858", "#F7931E", "#FFD24C"],
  sprinter: ["#F7931E", "#FFD24C", "#FFFFFF"],
  contender: ["#FBE08A", "#F7931E", "#FFF3C0"],
  climber: ["#7E93FF", "#29ABE2", "#5BB6EE"],
  solver: ["#39B54A", "#7BE08A", "#BFF3C6"],
  finisher: ["#0071BC", "#39B54A", "#F7931E", "#F85858"],
  journey: ["#29ABE2", "#5BB6EE", "#BEE7F7"],
};

export default function BadgeCelebration({
  badge, remaining, onDismiss,
}: { badge: Badge | null; remaining: number; onDismiss: () => void }) {
  const rise = badge?.category === "on_fire" || badge?.category === "sprinter";
  const colors = (badge && PALETTE[badge.category]) || ["#0071BC", "#29ABE2", "#39B54A"];

  // Particle field (computed once per badge)
  const particles = useMemo(() => {
    const N = 46;
    return Array.from({ length: N }, (_, i) => {
      const ang = Math.random() * Math.PI * 2;
      const dist = 120 + Math.random() * 220;
      return {
        color: colors[i % colors.length],
        size: 6 + Math.random() * 8,
        tx: Math.cos(ang) * dist,
        ty: rise ? -(80 + Math.random() * 260) : Math.sin(ang) * dist + 40,
        rot: (Math.random() * 720 - 360),
        delay: Math.random() * (rise ? 0.9 : 0.25),
        dur: (rise ? 1.4 : 1.0) + Math.random() * 0.8,
        round: rise || Math.random() > 0.5,
      };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [badge?.id]);

  if (!badge) return null;

  return (
    <div className="fixed inset-0 z-[10000] flex items-center justify-center px-5" role="dialog" aria-modal="true"
      style={{ background: "rgba(11,12,11,0.62)", backdropFilter: "blur(4px)" }} onClick={onDismiss}>
      <style>{`
        @keyframes bc-pop{0%{transform:scale(.2) rotate(-14deg);opacity:0}55%{transform:scale(1.12) rotate(4deg);opacity:1}75%{transform:scale(.97) rotate(-1deg)}100%{transform:scale(1) rotate(0)}}
        @keyframes bc-spin{to{transform:rotate(360deg)}}
        @keyframes bc-ring{0%{transform:scale(.3);opacity:.55}100%{transform:scale(2.4);opacity:0}}
        @keyframes bc-fly{0%{transform:translate(0,0) rotate(0);opacity:1}100%{transform:translate(var(--tx),var(--ty)) rotate(var(--rot));opacity:0}}
        @keyframes bc-fade{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
        .bc-card{animation:bc-fade .5s .15s both}
        @media (prefers-reduced-motion: reduce){
          .bc-pop,.bc-spin,.bc-ring,.bc-particle{animation:none!important}
          .bc-particle{display:none}
        }
      `}</style>

      <div className="relative w-full max-w-[440px] text-center" onClick={(e) => e.stopPropagation()}>
        {/* Medal + burst, both anchored to the coin center (y≈66 of the 174px medal). */}
        <div className="relative mx-auto" style={{ width: 150, height: 182 }}>
          {/* burst — its 220px box is centered on the coin */}
          <div className="pointer-events-none absolute" style={{ left: 75, top: 66, width: 220, height: 220, marginLeft: -110, marginTop: -110 }}>
            <svg className="bc-spin" width="220" height="220" viewBox="0 0 220 220"
              style={{ position: "absolute", inset: 0, animation: "bc-spin 14s linear infinite", opacity: 0.5 }}>
              {Array.from({ length: 16 }).map((_, i) => (
                <path key={i} d="M110 110 L104 6 L116 6 Z" fill={colors[i % colors.length]}
                  transform={`rotate(${i * 22.5} 110 110)`} opacity={i % 2 ? 0.35 : 0.7} />
              ))}
            </svg>
            <div style={{ position: "absolute", inset: 30, borderRadius: "50%", border: `3px solid ${colors[0]}`, animation: "bc-ring 1.1s .1s ease-out" }} />
            <div style={{ position: "absolute", inset: 30, borderRadius: "50%", border: `3px solid ${colors[1] || colors[0]}`, animation: "bc-ring 1.1s .35s ease-out" }} />
            {particles.map((p, i) => (
              <span key={i} className="bc-particle" style={{
                position: "absolute", left: 110, top: 110, width: p.size, height: p.size,
                background: p.color, borderRadius: p.round ? "50%" : "2px",
                // @ts-expect-error CSS custom props
                "--tx": `${p.tx}px`, "--ty": `${p.ty}px`, "--rot": `${p.rot}deg`,
                animation: `bc-fly ${p.dur}s ${p.delay}s cubic-bezier(.2,.6,.3,1) forwards`,
                boxShadow: `0 0 8px ${p.color}`,
              }} />
            ))}
          </div>
          {/* medallion */}
          <div className="absolute" style={{ left: 0, top: 0, width: 150, zIndex: 2 }}>
            <div className="bc-pop" style={{ animation: "bc-pop .8s cubic-bezier(.2,.8,.2,1) both", filter: `drop-shadow(0 12px 30px ${colors[0]}66)` }}>
              <BadgeMedal category={badge.category} tier={badge.tier} id={badge.id} size={150} />
            </div>
          </div>
        </div>

        {/* card */}
        <div className="bc-card mt-2">
          <div className="text-[12px] font-bold tracking-[0.28em] uppercase" style={{ color: colors[0], fontFamily: "var(--font-dm-mono, monospace)" }}>Badge earned</div>
          <h2 className="text-[30px] font-black tracking-tight text-smoke mt-2 leading-tight" style={{ textShadow: "0 2px 20px rgba(0,0,0,.4)" }}>{badge.name}</h2>
          <p className="text-smoke/70 text-[14px] leading-relaxed max-w-[34ch] mx-auto mt-2">{badge.description}</p>
          {badge.prize && <p className="text-[12px] mt-2 text-[#F7931E]">🎁 {badge.prize}</p>}
          <button onClick={onDismiss}
            className="mt-7 inline-flex items-center gap-2 px-7 py-3 rounded-full bg-smoke text-indigo text-[15px] font-bold hover:bg-white transition-colors">
            {remaining > 0 ? `Next (${remaining} more)` : "Awesome!"}
            <span className="font-mono">→</span>
          </button>
        </div>
      </div>
    </div>
  );
}
