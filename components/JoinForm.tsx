"use client";

import { useState } from "react";

type Track = "NEWCOMER" | "SPECIALIST" | "EXPERT" | "CM+";

export default function JoinForm() {
  const [submitted, setSubmitted] = useState(false);
  const [track, setTrack] = useState<Track>("NEWCOMER");

  if (submitted) {
    return (
      <div className="border border-onyx/15 p-8 rounded-[6px] bg-white">
        <div className="mono-label text-green-700 inline-block bg-green/30 px-1.5 py-0.5">
          AC · APPLICATION RECEIVED
        </div>
        <h3 className="mt-6 text-3xl font-black tracking-tight">
          Your handle is on the list.
        </h3>
        <p className="mt-3 text-[14px] text-onyx/60 leading-relaxed max-w-[52ch]">
          We'll email entry-exam details by the end of the week. In the
          meantime, warm up on{" "}
          <a
            href="https://codeforces.com/problemset"
            className="underline underline-offset-2"
            target="_blank"
            rel="noreferrer"
          >
            Codeforces Problemset
          </a>{" "}
          (rating 800–1300).
        </p>
        <button
          onClick={() => setSubmitted(false)}
          className="mt-8 mono-label text-onyx/60 hover:text-onyx"
        >
          ← SUBMIT ANOTHER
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
      className="space-y-8"
    >
      <Row>
        <Field label="Full name" name="name" required placeholder="Omar Sherif" />
        <Field label="AAST email" name="email" type="email" required placeholder="20XXXXXX@student.aast.edu" />
      </Row>

      <Row>
        <Field
          label="Codeforces handle"
          name="handle"
          required
          placeholder="tourist"
          mono
        />
        <Field
          label="Year / Major"
          name="year"
          required
          placeholder="CS · Sophomore"
        />
      </Row>

      <div>
        <Label>Preferred track</Label>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-0 border border-onyx/15 rounded-[4px] overflow-hidden">
          {(["NEWCOMER", "SPECIALIST", "EXPERT", "CM+"] as Track[]).map((t, i) => (
            <button
              key={t}
              type="button"
              onClick={() => setTrack(t)}
              className={[
                "mono-label py-3 transition-colors",
                i < 3 ? "border-r border-onyx/15" : "",
                track === t
                  ? "bg-indigo text-smoke"
                  : "bg-white text-onyx/70 hover:bg-onyx/[0.04]",
              ].join(" ")}
            >
              {t}
            </button>
          ))}
        </div>
        <p className="mono-label text-onyx/40 mt-2">
          DON'T WORRY — THE ENTRY EXAM SETS YOUR REAL PLACEMENT
        </p>
      </div>

      <div>
        <Label>What have you solved?</Label>
        <textarea
          name="solved"
          rows={4}
          placeholder="A few words on your CP background. CSES sections? Codeforces problems? AtCoder Beginner Contests? OI background? Anything counts."
          className="w-full bg-white border border-onyx/15 px-4 py-3 text-[14px] rounded-[4px] focus:outline-none focus:border-indigo placeholder:text-onyx/30"
        />
      </div>

      <div className="flex items-start gap-3">
        <input
          id="commit"
          type="checkbox"
          required
          className="mt-1 w-4 h-4 rounded-[2px] accent-indigo"
        />
        <label htmlFor="commit" className="text-[13px] text-onyx/70 leading-relaxed">
          I can commit to <strong>~4 hours/week</strong> for training and contests during Season 04.
        </label>
      </div>

      <div className="pt-4 border-t border-onyx/10 flex items-center justify-between">
        <span className="mono-label text-onyx/40">
          5 FIELDS · ~3 MIN
        </span>
        <button
          type="submit"
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-indigo text-smoke text-[14px] font-medium rounded-[4px] hover:bg-onyx transition-colors"
        >
          Submit application <span className="font-mono">→</span>
        </button>
      </div>
    </form>
  );
}

function Row({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-1 md:grid-cols-2 gap-6">{children}</div>;
}

function Label({ children }: { children: React.ReactNode }) {
  return (
    <div className="mono-label text-onyx/60 mb-2">
      {children}
    </div>
  );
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
