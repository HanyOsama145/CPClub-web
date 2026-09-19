"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Lesson, Frame } from "@/lib/lessons";

export default function LessonPlayer({ lessons }: { lessons: Lesson[] }) {
  const [ex, setEx] = useState(0);                 // which example of this topic
  const lesson = lessons[Math.min(ex, lessons.length - 1)];

  // custom student input (only for lessons that declare `input`)
  const [custom, setCustom] = useState<{ arr?: number[]; target?: number; text?: string } | null>(null);
  const [rawArr, setRawArr] = useState("");
  const [rawTarget, setRawTarget] = useState("");
  const [rawText, setRawText] = useState("");
  const [inputErr, setInputErr] = useState<string | null>(null);
  const isText = !!lesson.input && lesson.input.text != null; // text-input lesson (strings/names)

  const frames = useMemo(() => {
    if (!lesson.input) return lesson.build();
    if (isText) return lesson.build(undefined, undefined, custom?.text ?? lesson.input.text);
    return lesson.build(custom?.arr ?? lesson.input.def, custom?.target ?? lesson.input.target);
  }, [lesson, custom, isText]);

  const [k, setK] = useState(0);
  const [playing, setPlaying] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const stop = () => { setPlaying(false); if (timer.current) { clearInterval(timer.current); timer.current = null; } };
  useEffect(() => { setEx(0); }, [lessons]);        // new topic → first example
  useEffect(() => {                                 // reset when example changes
    stop(); setK(0); setCustom(null); setInputErr(null);
    setRawArr(lesson.input?.def ? lesson.input.def.join(", ") : "");
    setRawTarget(lesson.input?.target != null ? String(lesson.input.target) : "");
    setRawText(lesson.input?.text != null ? lesson.input.text : "");
  }, [lesson]);
  useEffect(() => { setK(0); }, [frames]);          // restart when input rebuilds the frames
  useEffect(() => () => { if (timer.current) clearInterval(timer.current); }, []);

  const step = (d: number) => setK((v) => Math.max(0, Math.min(frames.length - 1, v + d)));
  useEffect(() => {
    if (!playing) return;
    timer.current = setInterval(() => setK((v) => { if (v >= frames.length - 1) { setPlaying(false); return v; } return v + 1; }), 780);
    return () => { if (timer.current) clearInterval(timer.current); };
  }, [playing, frames.length]);

  const kk = Math.max(0, Math.min(k, frames.length - 1));
  const f: Frame = frames[kk];
  const numeric = (f.arr || []).map((v) => (typeof v === "number" ? v : 0));
  const maxV = Math.max(1, ...frames.flatMap((fr) => (fr.arr || []).map((v) => (typeof v === "number" ? v : 0))));
  const restart = () => { stop(); setK(0); };

  const runCustom = () => {
    const spec = lesson.input!;
    if (isText) {
      const t = rawText.trim();
      if (!t) { setInputErr("Type something first."); return; }
      if (t.length > (spec.maxLen || 14)) { setInputErr(`Keep it to ${spec.maxLen || 14} characters.`); return; }
      setInputErr(null); stop(); setCustom({ text: t }); return;
    }
    const arr = rawArr.split(/[\s,]+/).filter(Boolean).map(Number);
    if (arr.some((x) => !Number.isFinite(x) || !Number.isInteger(x))) { setInputErr("Use whole numbers, separated by spaces or commas."); return; }
    if (arr.length < 1) { setInputErr("Enter at least one number."); return; }
    if (spec.max && arr.length > spec.max) { setInputErr(`Keep it to ${spec.max} numbers so it fits nicely.`); return; }
    if (arr.some((x) => Math.abs(x) > 999)) { setInputErr("Keep numbers under 1000."); return; }
    let target: number | undefined;
    if (spec.target != null) { target = Number(rawTarget); if (!Number.isInteger(target)) { setInputErr("Target must be a whole number."); return; } }
    setInputErr(null); stop(); setCustom({ arr, target });
  };
  const resetCustom = () => {
    stop(); setCustom(null); setInputErr(null);
    setRawArr(lesson.input?.def ? lesson.input.def.join(", ") : "");
    setRawTarget(lesson.input?.target != null ? String(lesson.input.target) : "");
    setRawText(lesson.input?.text != null ? lesson.input.text : "");
  };

  // shared cell renderer (used by "cells" and "grid"); compact shrinks it for dense grids
  const Cell = (v: number | string, idx: number, showIndex: boolean, compact = false) => {
    const cmp = f.cmp?.includes(idx), done = f.done?.includes(idx), best = f.best === idx, struck = f.strike?.includes(idx), src = f.src?.includes(idx);
    const ptrs = (f.ptr || []).filter(([, i]) => i === idx).map(([name]) => name);
    const empty = v === "·";
    const border = best ? "border-[#39B54A]" : cmp ? "border-[#F7931E]" : src ? "border-[#0071BC]" : struck ? "border-onyx/10" : done ? "border-[#39B54A]/50" : "border-onyx/12";
    const bg = best ? "bg-[#39B54A]/12" : cmp ? "bg-[#F7931E]/12" : src ? "bg-[#0071BC]/12" : struck ? "bg-onyx/[0.05]" : done ? "bg-[#39B54A]/[0.06]" : "bg-white";
    const text = struck ? "text-onyx/30 line-through" : empty ? "text-onyx/20" : "text-onyx";
    const box = compact ? "w-11 h-11 rounded-xl text-[14px]" : "w-16 h-16 rounded-2xl text-[19px]";
    return (
      <div key={idx} className="flex flex-col items-center gap-1.5">
        <div className="h-5 flex items-end gap-1">{ptrs.map((p) => <span key={p} className="text-[11px] font-black text-[#0071BC] leading-none">{p}↓</span>)}</div>
        <div className={`${box} border-2 ${border} ${bg} flex items-center justify-center font-black transition-all duration-300 ${text}`}
          style={{ transform: cmp ? "translateY(-6px)" : "none", boxShadow: best ? "0 0 0 3px rgba(57,181,74,.2)" : "none" }}>{v}</div>
        {showIndex && <span className="text-[11px] font-bold text-onyx/30">{idx}</span>}
      </div>
    );
  };

  // recursion-tree renderer
  const treeView = () => {
    const nodes = f.tree!;
    const maxD = Math.max(0, ...nodes.map((n) => n.depth));
    const W = 340, rowH = 66, vh = 20 + maxD * rowH + 24;
    const cx = (n: typeof nodes[number]) => 20 + n.x * (W - 40);
    const cy = (d: number) => 22 + d * rowH;
    return (
      <svg viewBox={`0 0 ${W} ${vh}`} className="w-full" style={{ maxHeight: 320 }}>
        {nodes.map((n, i) => n.parent >= 0 && (
          <line key={`e${i}`} x1={cx(n)} y1={cy(n.depth)} x2={cx(nodes[n.parent])} y2={cy(nodes[n.parent].depth) + 14}
            stroke="#cbd2da" strokeWidth={1.6} />
        ))}
        {nodes.map((n, i) => {
          const stroke = n.state === "active" ? "#F7931E" : n.state === "done" ? "#39B54A" : "#d3d8df";
          const fill = n.state === "active" ? "#FEF3E6" : n.state === "done" ? "#EAF7EC" : "#ffffff";
          const x = cx(n), y = cy(n.depth);
          return (
            <g key={`n${i}`}>
              <rect x={x - 28} y={y - 14} width={56} height={n.val != null ? 34 : 28} rx={8} fill={fill} stroke={stroke} strokeWidth={2} />
              <text x={x} y={n.val != null ? y - 1 : y + 4} textAnchor="middle" fontSize="10.5" fontWeight="800" fill="#0B0C0B">{n.label}</text>
              {n.val != null && <text x={x} y={y + 12} textAnchor="middle" fontSize="10" fontWeight="900" fill="#2f9d40">= {n.val}</text>}
            </g>
          );
        })}
      </svg>
    );
  };

  // graph renderer (nodes + edges)
  const graphView = () => {
    const nodes = f.gnodes!, edges = f.gedges || [];
    const W = 380, H = 250, R = 17;
    const px = (x: number) => 24 + x * (W - 48), py = (y: number) => 20 + y * (H - 40);
    const col = (s: string) => (s === "active" ? "#F7931E" : s === "done" ? "#39B54A" : "#9aa3ad");
    return (
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ maxHeight: 300 }}>
        {edges.map((e, i) => {
          const A = nodes[e.a], B = nodes[e.b];
          const x1 = px(A.x), y1 = py(A.y), x2 = px(B.x), y2 = py(B.y);
          const stroke = e.state === "active" ? "#F7931E" : e.state === "done" ? "#39B54A" : "#d3d8df";
          const wdt = e.state === "idle" ? 1.8 : 3;
          return (
            <g key={`e${i}`}>
              <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={stroke} strokeWidth={wdt} />
              {e.w != null && <>
                <circle cx={(x1 + x2) / 2} cy={(y1 + y2) / 2} r={9} fill="#fff" stroke={stroke} strokeWidth={1.4} />
                <text x={(x1 + x2) / 2} y={(y1 + y2) / 2 + 3.2} textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#0B0C0B">{e.w}</text>
              </>}
            </g>
          );
        })}
        {nodes.map((n, i) => (
          <g key={`n${i}`}>
            <circle cx={px(n.x)} cy={py(n.y)} r={R} fill={n.state === "active" ? "#FEF3E6" : n.state === "done" ? "#EAF7EC" : "#fff"} stroke={col(n.state)} strokeWidth={2.4} />
            <text x={px(n.x)} y={py(n.y) + 4} textAnchor="middle" fontSize="12" fontWeight="900" fill="#0B0C0B">{n.label}</text>
            {n.sub != null && <text x={px(n.x)} y={py(n.y) - R - 4} textAnchor="middle" fontSize="10" fontWeight="800" fill="#0071BC">{n.sub}</text>}
          </g>
        ))}
      </svg>
    );
  };

  return (
    <div className="space-y-4">
      {/* Example switcher (only when a topic has more than one) */}
      {lessons.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {lessons.map((l, i) => (
            <button key={l.title} onClick={() => setEx(i)}
              className={`px-4 py-2 rounded-xl text-[13px] font-bold transition-all ${
                i === ex ? "bg-[#161B39] text-white shadow-md" : "bg-white border border-onyx/10 text-onyx/60 hover:text-onyx hover:border-onyx/25"}`}>
              {l.title}
            </button>
          ))}
        </div>
      )}

      {/* What it's used for */}
      {lesson.use && (
        <div className="flex items-start gap-2.5 px-4 py-3 rounded-xl bg-[#39B54A]/[0.08] border border-[#39B54A]/20">
          <svg className="w-4 h-4 mt-0.5 flex-shrink-0 text-[#39B54A]" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2l2.9 6.3 6.9.7-5.1 4.6 1.4 6.8L12 17.8 5.9 20.4l1.4-6.8L2.2 9l6.9-.7z" /></svg>
          <div className="text-[13px] text-[#161B39] leading-snug"><b className="font-black">Used for:</b> {lesson.use}</div>
        </div>
      )}

      {/* Try your own input */}
      {lesson.input && (
        <div className="flex flex-wrap items-end gap-3 p-4 rounded-2xl bg-[#0071BC]/[0.05] border border-[#0071BC]/15">
          <div className="flex-1 min-w-[200px]">
            <label className="block text-[11px] font-black uppercase tracking-wide text-onyx/45 mb-1.5">{lesson.input.label}</label>
            {isText ? (
              <input value={rawText} onChange={(e) => setRawText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && runCustom()}
                placeholder="type here…" className="w-full px-3.5 py-2.5 rounded-xl border border-onyx/15 bg-white text-[14px] font-mono text-onyx focus:outline-none focus:border-[#0071BC]" />
            ) : (
              <input value={rawArr} onChange={(e) => setRawArr(e.target.value)} onKeyDown={(e) => e.key === "Enter" && runCustom()}
                placeholder="e.g. 4, 2, 7, 1, 5" className="w-full px-3.5 py-2.5 rounded-xl border border-onyx/15 bg-white text-[14px] font-mono text-onyx focus:outline-none focus:border-[#0071BC]" />
            )}
          </div>
          {!isText && lesson.input.target != null && (
            <div className="w-28">
              <label className="block text-[11px] font-black uppercase tracking-wide text-onyx/45 mb-1.5">{lesson.input.targetLabel || "Target"}</label>
              <input value={rawTarget} onChange={(e) => setRawTarget(e.target.value)} onKeyDown={(e) => e.key === "Enter" && runCustom()}
                className="w-full px-3.5 py-2.5 rounded-xl border border-onyx/15 bg-white text-[14px] font-mono text-onyx focus:outline-none focus:border-[#0071BC]" />
            </div>
          )}
          <button onClick={runCustom} className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#0071BC] to-[#29ABE2] text-white text-[13px] font-bold shadow-md shadow-[#0071BC]/25">Visualize ▸</button>
          {custom && <button onClick={resetCustom} className="px-4 py-2.5 rounded-xl bg-white border border-onyx/15 text-onyx/60 text-[13px] font-bold hover:text-onyx">Reset</button>}
          {inputErr && <div className="w-full text-[12px] font-semibold text-[#F85858]">{inputErr}</div>}
        </div>
      )}

      <div className="grid lg:grid-cols-[minmax(0,430px)_1fr] gap-4">
        {/* Code — light theme, matches the site */}
        <div className="bg-white border border-onyx/10 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-onyx/10 flex items-center gap-2.5">
            <span className="w-1.5 h-5 rounded-full bg-gradient-to-b from-[#0071BC] to-[#29ABE2]" />
            <h3 className="text-[15px] font-black text-onyx">{lesson.title}</h3>
            <span className="ml-auto text-[11px] font-bold text-onyx/40 bg-onyx/[0.04] px-2 py-0.5 rounded-md">{lesson.lang}</span>
          </div>
          <pre className="py-4 text-[14px] leading-[2.1] font-mono overflow-x-auto">
            {lesson.code.map((ln, i) => (
              <div key={i} className={`flex px-4 border-l-[3px] transition-colors duration-200 ${i === f.line ? "bg-[#0071BC]/[0.09] border-[#0071BC]" : "border-transparent"}`}>
                <span className="w-7 text-onyx/25 select-none flex-shrink-0 text-[13px]">{i + 1}</span>
                <span className={i === f.line ? "text-onyx font-semibold" : "text-onyx/60"}>{ln || " "}</span>
              </div>
            ))}
          </pre>
        </div>

        {/* Visualisation */}
        <div className="bg-white border border-onyx/10 rounded-2xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-onyx/10 flex items-center gap-2.5">
            <span className="w-1.5 h-5 rounded-full bg-gradient-to-b from-[#39B54A] to-[#0071BC]" />
            <h3 className="text-[15px] font-black text-onyx">Visualisation</h3>
            {custom && <span className="text-[10px] font-black text-[#0071BC] bg-[#0071BC]/10 px-2 py-0.5 rounded-full">your input</span>}
            <span className="ml-auto text-[12px] font-bold text-onyx/35">step {kk} / {frames.length - 1}</span>
          </div>

          <div className="p-6 flex-1 flex flex-col">
            <div className="flex-1 min-h-[210px] flex items-center justify-center">
              {f.arr && lesson.kind === "bars" && (
                <div className="flex items-end justify-center gap-3 w-full">
                  {numeric.map((v, idx) => {
                    const cmp = f.cmp?.includes(idx), done = f.done?.includes(idx), best = f.best === idx;
                    const bg = cmp ? "linear-gradient(180deg,#ffd27a,#F7931E)" : (done || best) ? "linear-gradient(180deg,#8fe0a0,#39B54A)" : "linear-gradient(180deg,#9fc4e6,#0071BC)";
                    return (
                      <div key={idx} className="w-14 rounded-t-xl flex items-end justify-center text-white font-black text-[15px] pb-2 transition-all duration-300"
                        style={{ height: 46 + (v / maxV) * 150, background: bg, transform: cmp ? "translateY(-10px)" : "none", boxShadow: best ? "0 0 0 3px rgba(57,181,74,.35)" : cmp ? "0 12px 22px -8px rgba(247,147,30,.6)" : "none" }}>
                        {v}
                      </div>
                    );
                  })}
                </div>
              )}

              {f.arr && lesson.kind === "cells" && (
                <div className="flex flex-wrap items-start justify-center gap-3 w-full">
                  {f.arr.map((v, idx) => Cell(v, idx, true))}
                </div>
              )}

              {lesson.kind === "stack" && (
                <div className="flex flex-col items-center gap-2">
                  <div className="text-[11px] font-black uppercase tracking-wide text-onyx/40 h-4">{f.arr && f.arr.length ? "top ↓" : ""}</div>
                  <div className="flex flex-col-reverse gap-1.5 px-2.5 pb-2.5 pt-1 rounded-b-2xl border-2 border-t-0 border-onyx/20 bg-onyx/[0.02] min-w-[150px] min-h-[64px] justify-center">
                    {(!f.arr || f.arr.length === 0) && <div className="text-[12px] text-onyx/35 font-semibold py-4">empty stack</div>}
                    {f.arr && f.arr.map((v, idx) => {
                      const top = f.best === idx, cmp = f.cmp?.includes(idx);
                      const cls = top ? "border-[#39B54A] bg-[#39B54A]/12" : cmp ? "border-[#F7931E] bg-[#F7931E]/12" : "border-onyx/12 bg-white";
                      return (
                        <div key={idx} className={`relative w-32 h-11 rounded-lg border-2 ${cls} flex items-center justify-center font-black text-[16px] text-onyx transition-all duration-300`}>
                          {v}
                          {top && <span className="absolute -right-11 text-[10px] font-black text-[#39B54A]">← top</span>}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {f.arr && lesson.kind === "grid" && (() => {
                const cols = f.cols || Math.ceil(Math.sqrt(f.arr.length));
                const compact = cols >= 6;
                return (
                  <div className="max-w-full overflow-x-auto">
                    <div className="grid gap-2 mx-auto w-fit" style={{ gridTemplateColumns: `repeat(${cols}, auto)` }}>
                      {f.arr!.map((v, idx) => Cell(v, idx, false, compact))}
                    </div>
                  </div>
                );
              })()}

              {f.tree && lesson.kind === "tree" && <div className="w-full">{treeView()}</div>}

              {f.gnodes && lesson.kind === "graph" && <div className="w-full">{graphView()}</div>}

              {!f.arr && !f.tree && !f.gnodes && f.out && (
                <div className="w-full flex items-center justify-center">
                  <div className="w-full max-w-[360px] rounded-2xl bg-[#F1F3F7] border border-onyx/10 p-5 font-mono min-h-[140px]">
                    <div className="flex items-center gap-1.5 text-onyx/40 text-[11px] font-black mb-3 tracking-wide">
                      <span className="w-2 h-2 rounded-full bg-[#39B54A]" /> OUTPUT
                    </div>
                    {(f.out.length ? f.out : ["…"]).map((line, i) => (
                      <div key={i} className="text-[16px] font-bold text-[#161B39] leading-relaxed">{line}</div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Legend for DP dependency colours */}
            {f.src && f.src.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] font-bold text-onyx/55">
                <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded border-2 border-[#0071BC] bg-[#0071BC]/12" /> depends on</span>
                <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded border-2 border-[#F7931E] bg-[#F7931E]/12" /> computing now</span>
                <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded border-2 border-[#39B54A]/60 bg-[#39B54A]/[0.06]" /> solved</span>
              </div>
            )}

            {/* Console under a visual (when both arr and out are present) */}
            {f.arr && f.out && f.out.length > 0 && (
              <div className="mt-4 rounded-xl bg-[#F1F3F7] border border-onyx/10 px-4 py-3 font-mono text-[14px] flex items-center gap-2">
                <span className="text-onyx/40 text-[11px] font-black">OUTPUT ›</span>
                <span className="text-[#161B39] font-bold">{f.out[f.out.length - 1]}</span>
              </div>
            )}

            {/* Variables — clean name = value chips */}
            {f.vars && f.vars.length > 0 && (
              <div className="flex gap-2 flex-wrap mt-4">
                {f.vars.map(([name, val]) => (
                  <span key={name} className="inline-flex items-center gap-1.5 rounded-lg border border-onyx/12 bg-white px-3 py-1.5 font-mono shadow-sm">
                    <span className="text-[13px] font-bold text-onyx/45">{name}</span>
                    <span className="text-[13px] text-onyx/25">=</span>
                    <span className="text-[15px] font-black text-[#0071BC]">{val}</span>
                  </span>
                ))}
              </div>
            )}

            <div className="mt-4 px-4 py-3 rounded-xl bg-[#0071BC]/[0.06] border border-[#0071BC]/10 text-[14px] font-semibold text-[#161B39] min-h-[48px] flex items-center">{f.note}</div>

            <div className="flex items-center gap-3 mt-4">
              <button onClick={() => { stop(); step(-1); }} className="w-10 h-10 rounded-xl border border-onyx/10 bg-white hover:bg-onyx/[0.04] flex items-center justify-center text-onyx transition-colors" aria-label="Previous step">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2.2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" /></svg>
              </button>
              <button onClick={() => (playing ? stop() : ((k >= frames.length - 1) && setK(0), setPlaying(true)))} className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#0071BC] to-[#29ABE2] text-white flex items-center justify-center shadow-lg shadow-[#0071BC]/30" aria-label="Play or pause">
                {playing
                  ? <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24"><path d="M6 5h4v14H6zM14 5h4v14h-4z" /></svg>
                  : <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>}
              </button>
              <button onClick={() => { stop(); step(1); }} className="w-10 h-10 rounded-xl border border-onyx/10 bg-white hover:bg-onyx/[0.04] flex items-center justify-center text-onyx transition-colors" aria-label="Next step">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2.2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" /></svg>
              </button>
              <button onClick={restart} className="w-10 h-10 rounded-xl border border-onyx/10 bg-white hover:bg-onyx/[0.04] flex items-center justify-center text-onyx/70 transition-colors" aria-label="Restart">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2.2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M3 12a9 9 0 1 0 3-6.7L3 8m0-5v5h5" /></svg>
              </button>
              <div className="flex-1 h-2 rounded-full bg-[#F1F3F7] overflow-hidden">
                <div className="h-full bg-gradient-to-r from-[#0071BC] to-[#29ABE2] transition-all" style={{ width: `${(kk / Math.max(1, frames.length - 1)) * 100}%` }} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
