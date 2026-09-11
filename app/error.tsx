"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="min-h-dvh bg-indigo text-smoke flex items-center justify-center px-6">
      <div className="max-w-[520px] text-center">
        <div className="mono-label text-smoke/40 mb-6">SOMETHING WENT WRONG</div>
        <h1 className="text-[clamp(48px,12vw,110px)] font-black leading-[0.85] tracking-tightest">
          Oops<span className="text-coral">.</span>
        </h1>
        <p className="mt-6 text-smoke/60 text-[15px] leading-relaxed max-w-[42ch] mx-auto">
          An unexpected error occurred. Try again — if it keeps happening, let us know.
        </p>
        <div className="mt-10 flex items-center justify-center gap-3">
          <button
            onClick={reset}
            className="group inline-flex items-center gap-2.5 px-6 py-3 bg-smoke text-indigo text-[14px] font-medium rounded-[4px] hover:bg-white transition-colors"
          >
            Try again
            <span className="font-mono transition-transform group-hover:translate-x-0.5">→</span>
          </button>
          <Link
            href="/"
            className="group inline-flex items-center gap-2 px-6 py-3 border border-smoke/25 text-smoke text-[14px] font-medium rounded-[4px] hover:bg-smoke/10 transition-colors"
          >
            Back home
            <span className="font-mono transition-transform group-hover:translate-x-0.5">→</span>
          </Link>
        </div>
      </div>
    </main>
  );
}
