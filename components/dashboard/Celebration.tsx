"use client";

import { useEffect, useState } from "react";

/** One-shot confetti burst, fired from anywhere via
 *    window.dispatchEvent(new CustomEvent("cpc:celebrate"))
 *  Mount once near the dashboard root. Skips when reduced-motion is on. */
interface Piece { x: number; delay: number; dur: number; color: string; w: number; h: number; }
interface Burst { id: number; pieces: Piece[]; }

const COLORS = ["#0071BC", "#29ABE2", "#39B54A", "#F7931E", "#F85858", "#161B39"];

export default function Celebration() {
  const [bursts, setBursts] = useState<Burst[]>([]);

  useEffect(() => {
    const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const onFire = () => {
      if (reduce) return;
      const pieces: Piece[] = Array.from({ length: 90 }, () => ({
        x: Math.random() * 100,
        delay: Math.random() * 0.3,
        dur: 1.3 + Math.random() * 1.1,
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
        w: 6 + Math.random() * 6,
        h: 8 + Math.random() * 8,
      }));
      const id = Date.now() + Math.random();
      setBursts((b) => [...b, { id, pieces }]);
      window.setTimeout(() => setBursts((b) => b.filter((x) => x.id !== id)), 2800);
    };
    window.addEventListener("cpc:celebrate", onFire as EventListener);
    return () => window.removeEventListener("cpc:celebrate", onFire as EventListener);
  }, []);

  if (bursts.length === 0) return null;
  return (
    <div className="fixed inset-0 z-[100] pointer-events-none overflow-hidden" aria-hidden>
      {bursts.map((b) => b.pieces.map((p, i) => (
        <span key={`${b.id}-${i}`} className="confetti-piece"
          style={{ left: `${p.x}%`, width: p.w, height: p.h, background: p.color, animationDelay: `${p.delay}s`, animationDuration: `${p.dur}s` }} />
      )))}
    </div>
  );
}
