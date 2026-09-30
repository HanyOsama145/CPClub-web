"use client";

import { useMemo, useState } from "react";
import { LEVEL_TOPICS, LESSONS } from "@/lib/lessons";
import LessonPlayer from "./LessonPlayer";

const levelNum = (l: string) => parseInt(l.replace(/\D/g, ""), 10) || 0;
const firstReady = (lv: string) => (LEVEL_TOPICS[lv] || []).find((t) => LESSONS[t]) || null;

export default function LearnHub({ level }: { level: string }) {
  // Students see their own level plus every level below it (a Level 1 student can
  // revisit Level 0). Levels above the highest one with lessons get everything.
  const levels = useMemo(() => {
    const mine = levelNum(level);
    const open = Object.keys(LEVEL_TOPICS).filter((l) => levelNum(l) <= mine);
    return open.length ? open : ["Level 0"];
  }, [level]);
  const [lv, setLv] = useState(levels[levels.length - 1]);
  const topics = LEVEL_TOPICS[lv] || [];
  const [sel, setSel] = useState<string | null>(firstReady(lv));
  const pickLevel = (l: string) => { setLv(l); setSel(firstReady(l)); };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-[24px] sm:text-[28px] font-black tracking-tight text-onyx flex items-center gap-2.5">
          <svg viewBox="0 0 24 24" fill="none" stroke="#0071BC" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="w-7 h-7"><path d="M22 10L12 5 2 10l10 5 10-5z" /><path d="M6 12v5c0 1 2.5 2.5 6 2.5s6-1.5 6-2.5v-5" /><path d="M22 10v6" /></svg>
          Learn
          <span className="text-[12px] font-bold text-[#0071BC] bg-[#0071BC]/10 px-2.5 py-0.5 rounded-full">{level}</span>
        </h1>
        <p className="text-sm text-onyx/60 mt-0.5">Watch each topic run line-by-line — built for when you can&rsquo;t picture how it works.</p>
      </div>

      {/* Level switcher: own level plus the ones below it */}
      {levels.length > 1 && (
        <div className="inline-flex gap-1 p-1 rounded-xl bg-white border border-onyx/10">
          {levels.map((l) => {
            const on = lv === l;
            return (
              <button key={l} onClick={() => pickLevel(l)}
                className={`px-3.5 py-1.5 rounded-lg text-[13px] font-bold transition-colors ${on ? "bg-[#0071BC] text-white" : "text-onyx/55 hover:text-[#0071BC]"}`}>
                {l}
                {levelNum(l) === levelNum(level) && <span className={`ml-1.5 text-[10px] font-bold uppercase tracking-wide ${on ? "text-white/70" : "text-onyx/35"}`}>yours</span>}
              </button>
            );
          })}
        </div>
      )}

      {/* Topic chips for the selected level */}
      <div className="flex flex-wrap gap-2">
        {topics.map((t) => {
          const ready = !!LESSONS[t];
          const active = sel === t;
          const count = LESSONS[t]?.length || 0;
          return (
            <button key={t} disabled={!ready} onClick={() => ready && setSel(t)}
              className={`px-3.5 py-2 rounded-xl text-[13px] font-bold transition-all inline-flex items-center gap-1.5 ${
                active ? "bg-gradient-to-r from-[#0071BC] to-[#29ABE2] text-white shadow-lg shadow-[#0071BC]/25"
                : ready ? "bg-white border border-onyx/10 text-onyx/70 hover:text-[#0071BC] hover:border-[#0071BC]/30"
                : "bg-white/60 border border-onyx/[0.06] text-onyx/30 cursor-not-allowed"}`}>
              {t}
              {ready
                ? <span className={`text-[9px] font-black rounded-full px-1.5 py-0.5 ${active ? "bg-white/20" : "bg-[#0071BC]/10 text-[#0071BC]"}`}>{count}</span>
                : <span className="text-[9px] font-bold uppercase tracking-wide opacity-70">soon</span>}
            </button>
          );
        })}
      </div>

      {sel && LESSONS[sel]
        ? <LessonPlayer lessons={LESSONS[sel]} />
        : (
          <div className="p-10 rounded-2xl bg-white border border-onyx/10 text-center">
            <div className="text-[15px] font-bold text-onyx mb-1">Lessons for {lv} are on the way</div>
            <p className="text-[13px] text-onyx/55">Animated walkthroughs for these topics are being added. Check back soon.</p>
          </div>
        )}
    </div>
  );
}
