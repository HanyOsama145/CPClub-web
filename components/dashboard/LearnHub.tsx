"use client";

import { useMemo, useState } from "react";
import { LEVEL_TOPICS, LESSONS } from "@/lib/lessons";
import LessonPlayer from "./LessonPlayer";

export default function LearnHub({ level }: { level: string }) {
  const topics = useMemo(() => LEVEL_TOPICS[level] || LEVEL_TOPICS["Level 0"], [level]);
  const firstReady = topics.find((t) => LESSONS[t]) || null;
  const [sel, setSel] = useState<string | null>(firstReady);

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

      {/* Topic chips — only this level's content */}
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
            <div className="text-[15px] font-bold text-onyx mb-1">Lessons for {level} are on the way</div>
            <p className="text-[13px] text-onyx/55">Animated walkthroughs for these topics are being added. Check back soon.</p>
          </div>
        )}
    </div>
  );
}
