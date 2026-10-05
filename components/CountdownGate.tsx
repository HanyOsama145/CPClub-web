"use client";

/* eslint-disable @next/next/no-img-element */
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { COUNTDOWN } from "@/lib/countdown";

type Parts = { d: number; h: number; m: number; s: number };

function split(ms: number): Parts {
  const t = Math.max(0, ms);
  return {
    d: Math.floor(t / 86400000),
    h: Math.floor((t % 86400000) / 3600000),
    m: Math.floor((t % 3600000) / 60000),
    s: Math.floor((t % 60000) / 1000),
  };
}
const pad = (n: number) => String(n).padStart(2, "0");

export default function CountdownGate({ children }: { children: React.ReactNode }) {
  const { enabled, targetISO, unlockSecret } = COUNTDOWN;
  const target = useMemo(() => new Date(targetISO).getTime(), [targetISO]);

  // When the gate is off, start unlocked so the very first render (including the
  // server HTML) is the real site, with no flash of the countdown.
  const [unlocked, setUnlocked] = useState(!enabled);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [soundOn, setSoundOn] = useState(false);

  const audioRef = useRef<AudioContext | null>(null);
  const soundOnRef = useRef(false);
  soundOnRef.current = soundOn;

  // One synthesized clock tick (alternating tick/tock pitch) — no audio files.
  const playTick = (high: boolean) => {
    const ctx = audioRef.current;
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "square";
    osc.frequency.setValueAtTime(high ? 1700 : 1200, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.3, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.07);
  };

  useEffect(() => {
    if (!enabled) { setUnlocked(true); return; }
    try {
      const q = new URLSearchParams(window.location.search).get("unlock");
      if (q && q === unlockSecret) localStorage.setItem("cpc_unlock", unlockSecret);
      if (localStorage.getItem("cpc_unlock") === unlockSecret) { setUnlocked(true); return; }
    } catch { /* ignore */ }

    let lastSec = -1;
    const tick = () => {
      const r = target - Date.now();
      setRemaining(r);
      if (r <= 0) { setUnlocked(true); return; }
      const sec = Math.floor(r / 1000);
      if (soundOnRef.current && sec !== lastSec) { playTick(sec % 2 === 0); lastSec = sec; }
    };
    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [enabled, target, unlockSecret]);

  const toggleSound = async () => {
    try {
      if (!audioRef.current) {
        const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        audioRef.current = new Ctx();
      }
      await audioRef.current.resume();
      setSoundOn((v) => !v);
    } catch { /* ignore */ }
  };

  if (unlocked) return <>{children}</>;

  const p = remaining == null ? null : split(remaining);
  const boxes: [string, number | null][] = [
    ["Days", p ? p.d : null],
    ["Hours", p ? p.h : null],
    ["Minutes", p ? p.m : null],
    ["Seconds", p ? p.s : null],
  ];
  return (
    <div className="fixed inset-0 z-[9999] overflow-hidden bg-[#F2F0EF] text-onyx flex flex-col items-center justify-center px-5">
      {/* dramatic backdrop: soft blue top glow, red danger glow below, dark vignette */}
      <div className="pointer-events-none absolute inset-0"
        style={{ background: "radial-gradient(1100px 560px at 50% 30%, rgba(0,113,188,0.12), transparent 60%), radial-gradient(900px 520px at 50% 118%, rgba(248,88,88,0.16), transparent 60%)" }} />
      <div className="pointer-events-none absolute inset-0"
        style={{ background: "radial-gradient(circle at 50% 45%, transparent 60%, rgba(11,12,11,0.10) 100%)" }} />

      <div className="relative w-full max-w-[880px] text-center">
        {/* Logo on top */}
        <img src="/ric-cpclub.png" alt="AAST Regional Informatics Center — Competitive Programming Club"
          className="h-28 sm:h-40 w-auto max-w-[680px] mx-auto object-contain mb-8" />

        {/* Eyebrow */}
        <div className="inline-flex items-center gap-2 mb-6">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-coral opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-coral" />
          </span>
          <span className="mono-label text-coral tracking-[0.3em] text-[11px] sm:text-[12px]">NEW SEASON STARTS IN</span>
        </div>

        {/* Countdown — digits and colons are all direct flex children with one
            uniform gap, so each colon is evenly spaced between two numbers. */}
        <div className="flex items-start justify-center gap-2 sm:gap-4">
          {boxes.map(([label, val], i) => (
            <Fragment key={label}>
              <div className="flex flex-col items-center">
                <div className="tabular-nums font-black leading-none tracking-tight text-[clamp(46px,13.5vw,116px)]"
                  style={{ textShadow: "0 6px 30px rgba(0,113,188,0.18)" }}>
                  {val == null ? "--" : pad(val)}
                </div>
                <div className="mono-label text-onyx/45 mt-2.5 text-[10px] sm:text-[12px] tracking-[0.2em]">{label}</div>
              </div>
              {i < boxes.length - 1 && (
                // Height matches the digit line so the colon sits centered on the digits.
                <div className="flex items-center justify-center h-[clamp(46px,13.5vw,116px)]">
                  <span className="font-black leading-none text-[clamp(26px,7vw,64px)] text-coral animate-pulse select-none">:</span>
                </div>
              )}
            </Fragment>
          ))}
        </div>

        {/* Sound toggle */}
        <button onClick={toggleSound}
          className={`mt-8 inline-flex items-center gap-2 px-4 py-2 rounded-full border text-[13px] font-medium transition-colors ${soundOn ? "border-coral/40 text-coral bg-coral/[0.06]" : "border-onyx/20 text-onyx/70 hover:text-onyx hover:border-onyx/40"}`}>
          {soundOn ? (
            <>
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.536 8.464a5 5 0 010 7.072M18.364 5.636a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" /></svg>
              Ticking on
            </>
          ) : (
            <>
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z M17 14l4-4m0 4l-4-4" /></svg>
              Tap to enable sound
            </>
          )}
        </button>
      </div>
    </div>
  );
}
