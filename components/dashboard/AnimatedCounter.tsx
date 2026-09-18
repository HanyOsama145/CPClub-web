"use client";

import { useEffect, useRef, useState } from "react";

/** Counts from the previous value to the new one with an ease-out. Honours
 *  prefers-reduced-motion (jumps straight to the value). */
export default function AnimatedCounter({ value, duration = 900 }: { value: number; duration?: number }) {
  const [count, setCount] = useState(0);
  const fromRef = useRef(0); // previous value we animate FROM (0 on first mount)

  useEffect(() => {
    const target = Number.isFinite(value) ? value : 0;
    const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce || target === fromRef.current) { setCount(target); fromRef.current = target; return; }

    const from = fromRef.current;
    let start = 0, raf = 0;
    const step = (t: number) => {
      if (!start) start = t;
      const p = Math.min((t - start) / duration, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      setCount(Math.round(from + (target - from) * eased));
      if (p < 1) raf = requestAnimationFrame(step);
      else fromRef.current = target;
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);

  return <>{count}</>;
}
