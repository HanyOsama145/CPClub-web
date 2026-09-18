"use client";

import { useEffect, useLayoutEffect, useMemo, useState, useCallback } from "react";

export interface TourStep {
  /** CSS selector of the element to highlight. Omit for a centered slide (welcome/outro). */
  target?: string;
  title: string;
  body: string;
  /** Called before the step shows — e.g. open a menu or switch tab so the target exists. */
  onBeforeStep?: () => void;
}

interface Props {
  open: boolean;
  steps: TourStep[];
  onClose: () => void; // fired on finish or skip; caller persists "seen"
}

interface Rect { top: number; left: number; width: number; height: number; }

const PAD = 8;
const CARD_W = 390;

export default function SpotlightTour({ open, steps, onClose }: Props) {
  const [i, setI] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);

  const step = steps[Math.min(i, steps.length - 1)];
  const isLast = i >= steps.length - 1;

  // Reset to first step whenever the tour is (re)opened.
  useEffect(() => { if (open) { setI(0); } }, [open]);

  const measure = useCallback(() => {
    if (!step?.target) { setRect(null); return; }
    const el = document.querySelector(step.target) as HTMLElement | null;
    // Target missing OR hidden on this breakpoint (display:none → no client
    // rects, or a zero-size box) → fall back to a centered slide instead of
    // pointing the spotlight at the top-left corner (the mobile "misdirection").
    if (!el || el.getClientRects().length === 0) { setRect(null); return; }
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) { setRect(null); return; }
    setRect({ top: r.top, left: r.left, width: r.width, height: r.height });
  }, [step]);

  // On step change: run its side-effect, scroll into view INSTANTLY, and measure
  // synchronously so the spotlight and the card update together (no lag/flash).
  useLayoutEffect(() => {
    if (!open || !step) return;
    step.onBeforeStep?.();
    const el = step.target ? (document.querySelector(step.target) as HTMLElement | null) : null;
    // inline:"center" also scrolls horizontally-scrollable rows (the mobile nav
    // tabs) so the target actually comes on-screen instead of staying off to the side.
    if (el) el.scrollIntoView({ block: "center", inline: "center", behavior: "auto" });
    measure();
    // Re-measure next frame + shortly after, in case onBeforeStep switched a tab
    // or the mobile scroll hadn't settled when we first measured.
    const raf = requestAnimationFrame(measure);
    const t = setTimeout(measure, 140);
    return () => { cancelAnimationFrame(raf); clearTimeout(t); };
  }, [open, i, step, measure]);

  // Keep the spotlight aligned on scroll/resize.
  useEffect(() => {
    if (!open) return;
    const onMove = () => measure();
    window.addEventListener("resize", onMove);
    window.addEventListener("scroll", onMove, true);
    return () => {
      window.removeEventListener("resize", onMove);
      window.removeEventListener("scroll", onMove, true);
    };
  }, [open, measure]);

  // Keyboard: → / Enter next, ← back, Esc skip.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight" || e.key === "Enter") { isLast ? onClose() : setI(v => v + 1); }
      else if (e.key === "ArrowLeft") setI(v => Math.max(0, v - 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, isLast, onClose]);

  // Position the tooltip relative to the spotlight (or centered).
  const cardStyle = useMemo<React.CSSProperties>(() => {
    const vw = typeof window !== "undefined" ? window.innerWidth : 1200;
    const vh = typeof window !== "undefined" ? window.innerHeight : 800;
    const cardW = Math.min(CARD_W, vw - 24); // never wider than the phone screen
    if (!rect) {
      return { top: "50%", left: "50%", transform: "translate(-50%, -50%)", width: cardW };
    }
    // Estimate the card height so we can keep it fully on-screen on small phones.
    const estH = 250;
    const spaceBelow = vh - (rect.top + rect.height);
    const spaceAbove = rect.top;
    let top: number;
    if (spaceBelow > estH + 24) top = rect.top + rect.height + 14;      // below the target
    else if (spaceAbove > estH + 24) top = rect.top - estH - 14;         // above the target
    else top = vh - estH - 16;                                           // pin near the bottom
    top = Math.max(16, Math.min(top, vh - estH - 16));                   // clamp inside viewport
    let left = rect.left + rect.width / 2 - cardW / 2;
    left = Math.max(12, Math.min(left, vw - cardW - 12));
    return { top, left, width: cardW };
  }, [rect]);

  if (!open || !step) return null;

  return (
    <div className="fixed inset-0 z-[80]" aria-live="polite">
      {/* Click-blocking layer */}
      <div className="absolute inset-0" onClick={() => { /* swallow */ }} />

      {/* Spotlight cutout via a huge box-shadow; when no target, dim the whole screen */}
      {rect ? (
        <div
          className="absolute rounded-xl pointer-events-none transition-all duration-200 ease-out"
          style={{
            top: rect.top - PAD,
            left: rect.left - PAD,
            width: rect.width + PAD * 2,
            height: rect.height + PAD * 2,
            boxShadow: "0 0 0 9999px rgba(6,8,20,0.72)",
            outline: "2px solid rgba(41,171,226,0.9)",
            outlineOffset: "2px",
          }}
        />
      ) : (
        <div className="absolute inset-0" style={{ background: "rgba(6,8,20,0.78)" }} />
      )}

      {/* Tooltip / slide card */}
      <div
        className="absolute rounded-2xl p-6 shadow-2xl"
        style={{
          ...cardStyle,
          background: "linear-gradient(135deg, #171c2e 0%, #12172a 100%)",
          border: "1px solid rgba(255,255,255,0.10)",
        }}
      >
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-[19px] font-black tracking-tight text-smoke leading-snug">{step.title}</h3>
          <button onClick={onClose} className="text-[12px] font-bold text-smoke/45 hover:text-smoke transition-colors shrink-0 mt-1">Skip</button>
        </div>
        <p className="text-[14.5px] text-smoke/70 mt-2.5 leading-relaxed">{step.body}</p>

        <div className="flex items-center justify-between gap-3 mt-5">
          {steps.length <= 8 ? (
            <div className="flex gap-1.5 min-w-0 flex-wrap">
              {steps.map((_, idx) => (
                <span key={idx} className={`h-1.5 rounded-full transition-all ${idx === i ? "w-5 bg-[#29ABE2]" : "w-1.5 bg-white/20"}`} />
              ))}
            </div>
          ) : (
            <div className="flex items-center gap-2 shrink-0">
              <div className="w-16 h-1.5 rounded-full bg-white/15 overflow-hidden">
                <div className="h-full bg-[#29ABE2] transition-all duration-200" style={{ width: `${((i + 1) / steps.length) * 100}%` }} />
              </div>
              <span className="text-[11px] font-bold text-smoke/45 tabular-nums">{i + 1}/{steps.length}</span>
            </div>
          )}
          <div className="flex gap-2 shrink-0">
            {i > 0 && (
              <button onClick={() => setI(v => Math.max(0, v - 1))} className="px-4 py-2 rounded-lg text-[13px] font-bold text-smoke/60 hover:text-smoke transition-colors">Back</button>
            )}
            <button
              onClick={() => (isLast ? onClose() : setI(v => v + 1))}
              className="px-5 py-2 rounded-lg text-[13px] font-bold bg-[#0071BC] text-white hover:bg-[#1a86d0] transition-colors"
            >
              {isLast ? "Got it" : "Next"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
