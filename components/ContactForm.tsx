"use client";

import { useState, useRef } from "react";
import Turnstile from "react-turnstile";

const topics = [
  "SPONSORSHIP",
  "COLLABORATION",
  "PARTNERSHIP",
  "OTHER",
] as const;
type Topic = (typeof topics)[number];

export default function ContactForm() {
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [topic, setTopic] = useState<Topic>("SPONSORSHIP");
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const turnstileRef = useRef<any>(null);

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
            href="mailto:cpclub@aast.edu"
            className="underline underline-offset-2 hover:text-onyx transition-colors"
          >
            cpclub@aast.edu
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
      onSubmit={async (e) => {
        e.preventDefault();
        setLoading(true);
        setError("");

        const form = e.currentTarget;
        const data = {
          name: (form.elements.namedItem("name") as HTMLInputElement).value,
          email: (form.elements.namedItem("email") as HTMLInputElement).value,
          topic,
          subject: (form.elements.namedItem("subject") as HTMLInputElement).value,
          message: (form.elements.namedItem("message") as HTMLTextAreaElement).value,
          captchaToken,
        };

        try {
          const res = await fetch("/api/contact", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(data),
          });

          if (!res.ok) throw new Error("Failed to send");
          setSubmitted(true);
        } catch {
          setError("Something went wrong. Please try again.");
          setCaptchaToken(null);
        } finally {
          setLoading(false);
        }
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

      {/* Error */}
      {error && (
        <div className="px-4 py-3 bg-coral/10 border border-coral/20 rounded-[4px]">
          <p className="text-[13px] text-coral">{error}</p>
        </div>
      )}

      {/* Captcha */}
      {process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ? (
        <div className="flex justify-center">
          <Turnstile
            sitekey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY}
            onVerify={(token) => setCaptchaToken(token)}
            onError={() => setError("Captcha verification failed. Please try again.")}
            onExpire={() => setCaptchaToken(null)}
          />
        </div>
      ) : (
        <div className="text-coral text-sm">
          Security verification unavailable. Please contact admin.
        </div>
      )}

      {/* Submit */}
      <div className="pt-4 border-t border-onyx/10 flex items-center justify-end">
        <button
          type="submit"
          disabled={loading || !captchaToken}
          className="inline-flex items-center gap-2 px-6 py-3 bg-indigo text-smoke text-[14px] font-medium rounded-[4px] hover:bg-onyx transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {loading ? "Sending..." : "Send message"}{" "}
          <span className="font-mono">→</span>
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
