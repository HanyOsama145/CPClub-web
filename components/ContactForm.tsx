"use client";

import { useState } from "react";

const topics = [
  "GENERAL",
  "SPONSORSHIP",
  "MIRROR REQUEST",
  "COLLAB",
  "PRESS",
] as const;
type Topic = (typeof topics)[number];

export default function ContactForm() {
  const [submitted, setSubmitted] = useState(false);
  const [topic, setTopic] = useState<Topic>("GENERAL");

  if (submitted) {
    return (
      <div className="border border-onyx/15 p-8 rounded-[6px] bg-white">
        <div className="mono-label inline-block bg-green/30 text-onyx px-1.5 py-0.5">
          AC · MESSAGE QUEUED
        </div>
        <h3 className="mt-6 text-2xl font-black tracking-tight">
          Got it. We'll be in touch.
        </h3>
        <p className="mt-3 text-[14px] text-onyx/60 leading-relaxed max-w-[52ch]">
          Typical response window is 48 hours. Urgent ECPC mirror requests can
          email <a href="mailto:cpc@aast.edu" className="underline underline-offset-2">cpc@aast.edu</a> directly.
        </p>
      </div>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setSubmitted(true);
      }}
      className="space-y-7"
    >
      <div>
        <div className="mono-label text-onyx/60 mb-2">Topic</div>
        <div className="flex flex-wrap gap-2">
          {topics.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTopic(t)}
              className={[
                "mono-label px-2 py-1 rounded-[4px] transition-colors",
                topic === t
                  ? "bg-indigo text-smoke"
                  : "bg-white border border-onyx/15 text-onyx/70 hover:bg-onyx/[0.04]",
              ].join(" ")}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Field label="Name" name="name" required placeholder="Your name" />
        <Field label="Email" name="email" type="email" required placeholder="you@domain.com" />
      </div>

      <Field label="Subject" name="subject" required placeholder="Re: ECPC 2026 campus mirror" />

      <div>
        <div className="mono-label text-onyx/60 mb-2">Message <span className="text-coral">*</span></div>
        <textarea
          name="message"
          required
          rows={6}
          placeholder="Tell us what you need. Specifics save us a back-and-forth."
          className="w-full bg-white border border-onyx/15 px-4 py-3 text-[14px] rounded-[4px] focus:outline-none focus:border-indigo placeholder:text-onyx/30"
        />
      </div>

      <div className="pt-4 border-t border-onyx/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <span className="mono-label text-onyx/40">RESPONSE WINDOW · 48H</span>
        <button
          type="submit"
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-indigo text-smoke text-[14px] font-medium rounded-[4px] hover:bg-onyx transition-colors"
        >
          Send message <span className="font-mono">→</span>
        </button>
      </div>
    </form>
  );
}

function Field({
  label,
  name,
  type = "text",
  required = false,
  placeholder,
}: {
  label: string;
  name: string;
  type?: string;
  required?: boolean;
  placeholder?: string;
}) {
  return (
    <div>
      <div className="mono-label text-onyx/60 mb-2">
        {label}
        {required && <span className="text-coral ml-1">*</span>}
      </div>
      <input
        type={type}
        name={name}
        required={required}
        placeholder={placeholder}
        className="w-full bg-white border border-onyx/15 px-4 py-2.5 text-[14px] rounded-[4px] focus:outline-none focus:border-indigo placeholder:text-onyx/30"
      />
    </div>
  );
}
