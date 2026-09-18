"use client";

/* Personal practice hub — recommendations + topic mastery, computed client-side
   from the Codeforces API via lib/cfPractice (shared cache). No backend. */
import { useEffect, useMemo, useState } from "react";
import { getPractice, CORE_TAGS, prettyTag, type Rec } from "@/lib/cfPractice";
import RatingGraph from "./RatingGraph";

const key = (c: number | string, i: string) => `${c}-${i}`;

export default function PracticeHub({ handle, cfRating }: { handle?: string | null; cfRating?: number }) {
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState(false);
  const [tagCounts, setTagCounts] = useState<Record<string, number>>({});
  const [target, setTarget] = useState(800);
  const [recs, setRecs] = useState<Rec[]>([]);
  const [totalSolved, setTotalSolved] = useState(0);

  useEffect(() => {
    let live = true;
    if (!handle) { setLoading(false); return; }
    (async () => {
      setLoading(true); setErr(false);
      try {
        const d = await getPractice(handle, cfRating);
        if (!live) return;
        setTagCounts(d.tagCounts); setTarget(d.target); setRecs(d.recs); setTotalSolved(d.solvedCount); setLoading(false);
      } catch { if (live) { setErr(true); setLoading(false); } }
    })();
    return () => { live = false; };
  }, [handle, cfRating]);

  const mastery = useMemo(() => {
    const rows = CORE_TAGS.map((t) => ({ tag: t, count: tagCounts[t] || 0 }));
    const max = Math.max(1, ...rows.map((r) => r.count));
    return { rows: rows.sort((a, b) => b.count - a.count), max };
  }, [tagCounts]);

  if (!handle) {
    return (
      <div className="max-w-4xl mx-auto p-8 rounded-2xl bg-white border border-onyx/10 text-center">
        <div className="text-[15px] font-bold text-onyx mb-1">Link your Codeforces handle</div>
        <p className="text-[13px] text-onyx/55">Verify your Codeforces handle to unlock personalised problem recommendations and topic mastery.</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-[24px] sm:text-[28px] font-black tracking-tight text-onyx flex items-center gap-2.5">
          <svg viewBox="0 0 24 24" fill="none" stroke="#0071BC" strokeWidth={2} className="w-7 h-7"><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.6" fill="#0071BC" /></svg>
          Practice
        </h1>
        <p className="text-sm text-onyx/60 mt-0.5">Personalised for <b>{handle}</b>{!loading && ` · ${totalSolved} solved`}.</p>
      </div>

      {err && <div className="p-4 rounded-xl bg-[#F7931E]/10 border border-[#F7931E]/25 text-[13px] text-onyx">Couldn&rsquo;t reach Codeforces right now — try again in a moment.</div>}

      {/* Rating history (moved here from the Overview) */}
      <RatingGraph handle={handle} />

      <div className="grid lg:grid-cols-2 gap-5">
        {/* What to solve next */}
        <div className="bg-white border border-onyx/10 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-onyx/10 flex items-center gap-2">
            <span className="w-1.5 h-5 rounded-full bg-gradient-to-b from-[#0071BC] to-[#29ABE2]" />
            <h3 className="text-[15px] font-black text-onyx">What to solve next</h3>
            {!loading && <span className="ml-auto text-[11px] font-bold text-[#0071BC] bg-[#0071BC]/10 px-2 py-0.5 rounded-full">~{target}</span>}
          </div>
          <div className="p-3">
            {loading ? Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-14 m-1 rounded-xl bg-onyx/[0.03] animate-pulse" />)
              : recs.length === 0 ? <div className="p-5 text-[13px] text-onyx/50 text-center">No fresh problems found in your range — you&rsquo;re grinding hard!</div>
              : recs.map((p) => (
                <a key={key(p.contestId, p.index)} href={`https://codeforces.com/contest/${p.contestId}/problem/${p.index}`} target="_blank" rel="noopener noreferrer"
                  className="flex items-center gap-3 p-3 rounded-xl hover:bg-[#0071BC]/[0.04] transition-colors group">
                  <div className="w-10 h-10 rounded-xl bg-[#0071BC]/10 text-[#0071BC] flex items-center justify-center font-black text-[13px] flex-shrink-0">{p.rating}</div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[13.5px] font-bold text-onyx truncate group-hover:text-[#0071BC]">{p.contestId}{p.index} · {p.name}</div>
                    <div className="text-[11px] text-onyx/45 truncate">{p.tags.slice(0, 3).map(prettyTag).join(" · ") || "—"}</div>
                  </div>
                  <svg className="w-4 h-4 text-onyx/30 group-hover:text-[#0071BC] flex-shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M13 7l5 5m0 0l-5 5m5-5H6" /></svg>
                </a>
              ))}
          </div>
        </div>

        {/* Topic mastery */}
        <div className="bg-white border border-onyx/10 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-onyx/10 flex items-center gap-2">
            <span className="w-1.5 h-5 rounded-full bg-gradient-to-b from-[#39B54A] to-[#0071BC]" />
            <h3 className="text-[15px] font-black text-onyx">Topic mastery</h3>
          </div>
          <div className="p-4">
            {loading ? Array.from({ length: 8 }).map((_, i) => <div key={i} className="h-6 my-2 rounded bg-onyx/[0.03] animate-pulse" />)
              : (
                <div className="space-y-2.5">
                  {mastery.rows.map((row, idx) => {
                    const strong = idx < 3 && row.count > 0;
                    const weak = row.count === 0 || idx >= mastery.rows.length - 4;
                    const color = strong ? "#39B54A" : weak ? "#F7931E" : "#0071BC";
                    return (
                      <div key={row.tag} className="flex items-center gap-3">
                        <div className="w-32 text-[12px] font-semibold text-onyx/70 truncate flex-shrink-0">{prettyTag(row.tag)}</div>
                        <div className="flex-1 h-2.5 rounded-full bg-onyx/[0.05] overflow-hidden">
                          <div className="h-full rounded-full transition-all" style={{ width: `${Math.max((row.count / mastery.max) * 100, row.count > 0 ? 4 : 0)}%`, backgroundColor: color }} />
                        </div>
                        <div className="w-8 text-right text-[12px] font-bold text-onyx/60 flex-shrink-0">{row.count}</div>
                      </div>
                    );
                  })}
                </div>
              )}
            {!loading && (
              <p className="text-[11px] text-onyx/45 mt-4 leading-relaxed">
                <span className="text-[#39B54A] font-bold">Green</span> = your strengths · <span className="text-[#F7931E] font-bold">orange</span> = areas to grow. Your recommendations lean toward the weak ones.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
