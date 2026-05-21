import JoinForm from "@/components/JoinForm";

export default function JoinPage() {
  return (
    <>
      <section className="bg-indigo text-smoke border-b border-[rgba(242,240,239,0.08)]">
        <div className="mx-auto max-w-[1240px] px-6 pt-20 pb-16">
          <div className="mono-label text-smoke/50 mb-8">§ JOIN US · S04</div>
          <div className="grid grid-cols-12 gap-6 items-end">
            <h1 className="col-span-12 md:col-span-9 text-[clamp(44px,8vw,112px)] font-black leading-[0.88] tracking-tightest">
              Apply.
              <br />
              <span className="text-smoke/40">Solve. Repeat.</span>
            </h1>
            <p className="col-span-12 md:col-span-3 text-sm text-smoke/70 leading-relaxed border-l border-[rgba(242,240,239,0.14)] pl-5">
              Open to all AAST Abu Qir students. No prior CP background needed
              for the Newcomer track — we start from <code className="font-mono text-smoke">cin &gt;&gt; n;</code>.
            </p>
          </div>
        </div>
      </section>

      <section className="bg-smoke">
        <div className="mx-auto max-w-[1240px] px-6 py-20 grid grid-cols-12 gap-10">
          {/* Left: process */}
          <aside className="col-span-12 md:col-span-4 md:sticky md:top-20 self-start">
            <div className="mono-label text-onyx/50 mb-8">§ PROCESS</div>
            <ol className="border-t border-onyx/10">
              {steps.map((s, i) => (
                <li key={s.title} className="grid grid-cols-12 gap-3 py-5 border-b border-onyx/10">
                  <div className="col-span-2 mono-label text-onyx/40">
                    0{i + 1}
                  </div>
                  <div className="col-span-10">
                    <div className="text-[15px] font-medium tracking-tight">
                      {s.title}
                    </div>
                    <div className="text-[13px] text-onyx/60 mt-1 leading-relaxed">
                      {s.desc}
                    </div>
                  </div>
                </li>
              ))}
            </ol>
            <div className="mt-8 mono-label text-onyx/50">
              APPLICATIONS CLOSE · 30 SEP
              <br />
              ENTRY EXAM · 06 OCT
            </div>
          </aside>

          {/* Right: form */}
          <div className="col-span-12 md:col-span-8">
            <div className="mono-label text-onyx/50 mb-8">§ APPLICATION</div>
            <JoinForm />
          </div>
        </div>
      </section>
    </>
  );
}

const steps = [
  {
    title: "Submit application",
    desc: "Tell us your handle, your year, and what you've solved. Takes 3 minutes.",
  },
  {
    title: "Entry exam",
    desc: "90-minute Codeforces-style round. Decides your starting track — there's no fail, only a placement.",
  },
  {
    title: "Track placement",
    desc: "Newcomer, Specialist, Expert, or CM+. You can promote any time you out-rate the bracket.",
  },
  {
    title: "First training",
    desc: "Week one: editorial reading group + first internal round. You'll have a handle on the scoreboard by week two.",
  },
];
