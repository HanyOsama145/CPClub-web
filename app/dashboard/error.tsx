"use client";

import { useEffect } from "react";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Log the error to an error reporting service
    console.error("Dashboard error boundary caught:", error);
  }, [error]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-dark-bg p-4">
      <div className="bg-dark-card border border-error/50 p-6 rounded-2xl max-w-lg w-full shadow-2xl">
        <div className="flex items-center gap-3 text-error mb-4">
          <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          <h2 className="text-xl font-bold text-white">Dashboard Crashed</h2>
        </div>
        <div className="bg-dark-elevated p-4 rounded-xl mb-6 overflow-auto max-h-64 border border-dark-border">
          <p className="text-red-400 font-mono text-sm mb-2">{error.message}</p>
          <pre className="text-dark-muted text-xs whitespace-pre-wrap">{error.stack}</pre>
        </div>
        <button
          onClick={() => reset()}
          className="w-full bg-primary hover:bg-primary-dark text-white font-bold py-3 px-4 rounded-xl transition-colors"
        >
          Try Again
        </button>
      </div>
    </div>
  );
}
