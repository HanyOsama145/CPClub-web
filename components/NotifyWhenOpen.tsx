"use client";

import { useState } from "react";

// Email capture shown when registration is closed: visitors leave an address
// and we notify them when the next season opens.
export default function NotifyWhenOpen() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [message, setMessage] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (status === "loading") return;
    setStatus("loading");
    setMessage("");
    try {
      const res = await fetch("/api/notify-signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatus("error");
        setMessage(data?.error || "Something went wrong. Please try again.");
        return;
      }
      setStatus("done");
      setEmail("");
    } catch {
      setStatus("error");
      setMessage("Something went wrong. Please try again.");
    }
  };

  if (status === "done") {
    return (
      <div className="mt-8 mx-auto max-w-[420px] rounded-[6px] border border-success/30 bg-success/10 px-5 py-4 text-center">
        <div className="text-[15px] font-bold text-onyx tracking-tight">You&apos;re on the list 🎉</div>
        <p className="mt-1 text-[13px] text-onyx/60 leading-relaxed">
          We&apos;ll email you the moment registration opens for the next season.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="mt-8 mx-auto max-w-[420px]">
      <label htmlFor="notify-email" className="sr-only">Your email</label>
      <div className="flex flex-col sm:flex-row gap-2.5">
        <input
          id="notify-email"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@aast.edu"
          autoComplete="email"
          className="flex-1 rounded-[4px] border border-onyx/15 bg-white px-4 py-2.5 text-[14px] text-onyx placeholder:text-onyx/35 focus:outline-none focus:border-onyx/40"
        />
        <button
          type="submit"
          disabled={status === "loading"}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-indigo text-smoke text-[14px] font-medium rounded-[4px] hover:bg-onyx transition-colors disabled:opacity-60"
        >
          {status === "loading" ? "Adding…" : <>Notify me <span className="font-mono">→</span></>}
        </button>
      </div>
      {status === "error" && (
        <p className="mt-2 text-[12px] text-error text-left">{message}</p>
      )}
      <p className="mt-2.5 text-[12px] text-onyx/45 leading-relaxed">
        We&apos;ll only use your email to tell you when registration opens. No spam.
      </p>
    </form>
  );
}
