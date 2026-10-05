"use client";

import { useState, useRef } from "react";
import Turnstile from "react-turnstile";
import { FEE_EGP } from "@/lib/registrationEmails";

type Level = "0" | "1" | "2" | "";
type Participation = "new" | "returning" | "";

export default function JoinForm({ closedLevels = [] }: { closedLevels?: string[] }) {
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [level, setLevel] = useState<Level>("");
  const [participation, setParticipation] = useState<Participation>("");
  const [feeAck, setFeeAck] = useState(false);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const turnstileRef = useRef<any>(null);

  if (submitted) {
    const qualifier = level === "1" || level === "2";
    return (
      <div className="border border-onyx/15 p-8 md:p-10 rounded-[6px] bg-white">
        <div className="mono-label text-green-700 inline-block bg-green/30 px-1.5 py-0.5">
          AC · APPLICATION RECEIVED
        </div>
        <h3 className="mt-6 text-[clamp(24px,3vw,36px)] font-black tracking-tight">
          Your submission has been recorded.
        </h3>
        <p className="mt-3 text-[14px] text-onyx/60 leading-relaxed max-w-[52ch]">
          {qualifier
            ? <>We sent a confirmation to your email. Level {level} starts with a qualification contest, and we&apos;ll email you the details soon.</>
            : <>We sent a confirmation to your email with the next steps.</>}
        </p>
        <button
          onClick={() => { setSubmitted(false); setFeeAck(false); }}
          className="mt-8 mono-label text-onyx/50 hover:text-onyx transition-colors"
        >
          ← SUBMIT ANOTHER
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setError("");

        if (!participation) {
          setError("Please tell us if you're a new or returning participant.");
          return;
        }
        if (!level) {
          setError("Please choose the level you want to join.");
          return;
        }
        if (!feeAck) {
          setError(`Please confirm you've read the ${FEE_EGP} EGP registration fee.`);
          return;
        }

        setLoading(true);

        const form = e.currentTarget;
        const data = {
          name: (form.elements.namedItem("name") as HTMLInputElement).value,
          email: (form.elements.namedItem("email") as HTMLInputElement).value,
          phone: (form.elements.namedItem("phone") as HTMLInputElement).value,
          college: (form.elements.namedItem("college") as HTMLInputElement).value,
          year: (form.elements.namedItem("year") as HTMLSelectElement).value,
          registration: (form.elements.namedItem("registration") as HTMLInputElement).value,
          level,
          participation,
          captchaToken,
        };

        try {
          const res = await fetch("/api/join", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(data),
          });

          const body = await res.json().catch(() => ({}));
          if (!res.ok) {
            // Surface the real reason the server gave (rate limit, captcha,
            // registration closed, etc.) instead of a generic message.
            setError(body?.error || "Something went wrong. Please try again.");
            // The Turnstile token is single-use — reset the widget so the next
            // attempt gets a fresh one.
            setCaptchaToken(null);
            turnstileRef.current?.reset?.();
            return;
          }
          setSubmitted(true);
        } catch {
          setError("Couldn't reach the server. Check your connection and try again.");
          setCaptchaToken(null);
          turnstileRef.current?.reset?.();
        } finally {
          setLoading(false);
        }
      }}
      className="space-y-6"
    >
      {/* Full Name */}
      <Field label="Full name" name="name" required placeholder="e.g. Omar Sherif" />

      {/* Email + Phone */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Field label="Email" name="email" type="email" required placeholder="you@email.com" />
        <Field label="Phone number" name="phone" type="tel" required placeholder="01XXXXXXXXX" />
      </div>

      {/* College + Year */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Field label="College / Major" name="college" required placeholder="e.g. Computer Science" />
        <div>
          <Label>
            Year <span className="text-coral">*</span>
          </Label>
          <select
            name="year"
            required
            defaultValue=""
            className="w-full bg-white border border-onyx/15 px-4 py-2.5 text-[14px] rounded-[4px] focus:outline-none focus:border-indigo text-onyx appearance-none cursor-pointer"
            style={{
              backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%230B0C0B' opacity='0.4' d='M2 4l4 4 4-4'/%3E%3C/svg%3E")`,
              backgroundRepeat: "no-repeat",
              backgroundPosition: "right 14px center",
            }}
          >
            <option value="" disabled className="text-onyx/30">
              Select year
            </option>
            <option value="1">Year 1</option>
            <option value="2">Year 2</option>
            <option value="3">Year 3</option>
            <option value="4">Year 4</option>
            <option value="5">Year 5</option>
          </select>
        </div>
      </div>

      {/* Registration Number */}
      <Field
        label="Registration number"
        name="registration"
        required
        placeholder="e.g. 20XXXXXX"
        mono
      />

      {/* New vs Returning participant */}
      <div>
        <Label>
          Have you joined CPClub before? <span className="text-coral">*</span>
        </Label>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-1">
          {[
            { val: "new" as Participation, name: "New participant", sub: "First season with us" },
            { val: "returning" as Participation, name: "Returning participant", sub: "I've joined before" },
          ].map((p) => (
            <button
              key={p.val}
              type="button"
              onClick={() => setParticipation(p.val)}
              className={[
                "flex flex-col items-start px-4 py-3.5 border rounded-[4px] transition-all text-left",
                participation === p.val
                  ? "bg-indigo text-smoke border-indigo"
                  : "bg-white border-onyx/15 text-onyx hover:border-onyx/30",
              ].join(" ")}
            >
              <span className="text-[15px] font-bold tracking-tight">{p.name}</span>
              <span
                className={[
                  "mono-label mt-0.5",
                  participation === p.val ? "text-smoke/60" : "text-onyx/45",
                ].join(" ")}
              >
                {p.sub}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Level Selection */}
      <div>
        <Label>
          Level you want to join <span className="text-coral">*</span>
        </Label>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-1">
          {[
            { val: "0" as Level, name: "Level 0", sub: "Newcomer" },
            { val: "1" as Level, name: "Level 1", sub: "Intermediate" },
            { val: "2" as Level, name: "Level 2", sub: "Advanced" },
          ].map((l) => {
            const closed = closedLevels.includes(l.val);
            return (
              <button
                key={l.val}
                type="button"
                disabled={closed}
                onClick={() => !closed && setLevel(l.val)}
                className={[
                  "flex flex-col items-start px-4 py-3.5 border rounded-[4px] transition-all text-left",
                  closed
                    ? "bg-onyx/[0.03] border-onyx/10 text-onyx/35 cursor-not-allowed"
                    : level === l.val
                      ? "bg-indigo text-smoke border-indigo"
                      : "bg-white border-onyx/15 text-onyx hover:border-onyx/30",
                ].join(" ")}
              >
                <span className="text-[15px] font-bold tracking-tight">
                  {l.name}
                </span>
                <span
                  className={[
                    "mono-label mt-0.5",
                    closed ? "text-coral/70" : level === l.val ? "text-smoke/60" : "text-onyx/45",
                  ].join(" ")}
                >
                  {closed ? "Closed" : l.sub}
                </span>
              </button>
            );
          })}
        </div>

      </div>

      {/* Registration fee: wording depends on the level (1 and 2 qualify first) */}
      <div className="px-4 py-4 bg-coral/10 border border-coral/25 rounded-[4px]">
        <div className="flex items-baseline justify-between gap-3 flex-wrap">
          <span className="mono-label text-coral">Registration fee</span>
          <span className="text-[20px] font-black tracking-tight text-onyx">{FEE_EGP} EGP <span className="text-[13px] font-medium text-onyx/55">/ full term</span></span>
        </div>
        <p className="mt-2 text-[13px] text-onyx/70 leading-relaxed">
          {level === "1" || level === "2"
            ? <>Level {level} starts with a qualification contest to make sure the level fits you. You pay the fee only after you pass; we&apos;ll email you the steps.</>
            : <>Paid through the AAST student portal (Invoices). We&apos;ll email you the payment steps after you register.</>}
        </p>
        <label className="mt-3 flex items-start gap-2.5 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={feeAck}
            onChange={(e) => setFeeAck(e.target.checked)}
            className="mt-0.5 w-4 h-4 accent-[#161B39] cursor-pointer shrink-0"
          />
          <span className="text-[13px] text-onyx/80 leading-snug">
            I understand the registration fee is {FEE_EGP} EGP for the full term.
          </span>
        </label>
      </div>

      {/* Hidden input for level */}
      <input type="hidden" name="level" value={level} />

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
      <div className="pt-5 border-t border-onyx/10 flex items-center justify-end">
        <button
          type="submit"
          disabled={loading || !captchaToken}
          className="inline-flex items-center gap-2 px-6 py-3 bg-indigo text-smoke text-[14px] font-medium rounded-[4px] hover:bg-onyx transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {loading ? "Submitting..." : "Submit application"}{" "}
          <span className="font-mono">→</span>
        </button>
      </div>
    </form>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return <div className="mono-label text-onyx/60 mb-2">{children}</div>;
}

function Field({
  label,
  name,
  type = "text",
  required = false,
  placeholder,
  mono = false,
}: {
  label: string;
  name: string;
  type?: string;
  required?: boolean;
  placeholder?: string;
  mono?: boolean;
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
        className={[
          "w-full bg-white border border-onyx/15 px-4 py-2.5 text-[14px] rounded-[4px] focus:outline-none focus:border-indigo placeholder:text-onyx/30",
          mono ? "font-mono" : "",
        ].join(" ")}
      />
    </div>
  );
}
