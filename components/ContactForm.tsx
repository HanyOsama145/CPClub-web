"use client";

import { useState } from "react";

const topics = [
  "SPONSORSHIP",
  "COLLABORATION",
  "PARTNERSHIP",
  "OTHER",
] as const;
type Topic = (typeof topics)[number];

export default function ContactForm() {
  const [submitted, setSubmitted] = useState(false);
  const [topic, setTopic] = useState<Topic>("SPONSORSHIP");

  if (submitted) {
    return (
      <div className="text-center py-8">
        <div className="mono-label inline-block bg-green/30 text-onyx px-1.5 py-0.5">
          AC · MESSAGE SENT
        </div>
        <h3 className="mt-6 text-[clamp(22px,3vw,30px)] font-black tracking-tight">
          Got it. We&apos;ll be in touch.
        </h3>
        <p className="mt-3 text-[14px] text-onyx/55 leading-relaxed max-w-[44ch] mx-auto">
          We typically respond within 48 hours. For urgent matters, email us
          directly at{" "}
          <a
            href="mailto:cpc@aast.edu"
            className="underline underline-offset-2 hover:text-onyx transition-colors"
          >
            cpc@aast.edu
          </a>
        </p>
        <button
          onClick={() => setSubmitted(false)}
          className="mt-8 mono-label text-onyx/40 hover:text-onyx transition-colors"
        >
          ← SEND ANOTHER
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setSubmitted(true);
      }}
      className="space-y-6"
    >
      {/* Topic */}
      <div>
        <Label>Topic</Label>
        <div className="flex flex-wrap gap-2">
          {topics.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTopic(t)}
              className={[
                "mono-label px-2.5 py-1 rounded-[4px] transition-colors",
                topic === t
                  ? "bg-indigo text-smoke"
                  : "bg-white border border-onyx/15 text-onyx/60 hover:border-onyx/30",
              ].join(" ")}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* Name + Email */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <Field label="Name" name="name" required placeholder="Your name" />
        <Field
          label="Email"
          name="email"
          type="email"
          required
          placeholder="you@domain.com"
        />
      </div>

      {/* Subject */}
      <Field
        label="Subject"
        name="subject"
        required
        placeholder="e.g. Sponsorship inquiry for upcoming season"
      />

      {/* Message */}
      <div>
        <Label>
          Message <span className="text-coral">*</span>
        </Label>
        <textarea
          name="message"
          required
          rows={5}
          placeholder="Tell us what you have in mind."
          className="w-full bg-white border border-onyx/15 px-4 py-3 text-[14px] rounded-[4px] focus:outline-none focus:border-indigo placeholder:text-onyx/30 resize-none"
        />
      </div>

      {/* Submit */}
      <div className="pt-4 border-t border-onyx/10 flex items-center justify-end">
        <button
          type="submit"
          className="inline-flex items-center gap-2 px-6 py-3 bg-indigo text-smoke text-[14px] font-medium rounded-[4px] hover:bg-onyx transition-colors"
        >
          Send message <span className="font-mono">→</span>
        </button>
      </div>
    </form>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return <div className="mono-label text-onyx/55 mb-2">{children}</div>;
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
      <Label>
        {label}
        {required && <span className="text-coral ml-1">*</span>}
      </Label>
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
