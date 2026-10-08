import Link from "next/link";

export const metadata = {
  title: "Levels",
  description: "What each CPClub level covers, from Level 0 for complete beginners to Level 2 for advanced competitive programmers.",
};

type Tint = "green" | "azure" | "coral";

type Level = {
  number: number;
  label: string;
  tint: Tint;
  topics?: string[];
  terms?: { name: string; topics: string[] }[];
};

const levels: Level[] = [
  {
    number: 0,
    label: "Newcomer Level",
    tint: "green",
    topics: [
      "I/O & Data Types",
      "Conditions + Operators",
      "Loops",
      "Arrays",
      "Functions",
      "STLs · Part 1",
      "STLs · Part 2",
      "Complexities",
    ],
  },
  {
    number: 1,
    label: "Intermediate Level",
    tint: "azure",
    topics: [
      "Recursion",
      "Complete Search",
      "Sorting & Searching",
      "Prefix Sum + Freq Arrays",
      "Greedy Algorithms",
      "Amortized Analysis",
      "Bit Operations",
      "Basic Number Theory",
    ],
  },
  {
    number: 2,
    label: "Advanced Level",
    tint: "coral",
    terms: [
      {
        name: "First Term",
        topics: ["Dynamic Programming", "Number Theory"],
      },
      {
        name: "Second Term",
        topics: ["Graph Algorithms", "Data Structures"],
      },
    ],
  },
];

export default function LevelsPage() {
  return (
    <>
      {/* HEADER */}
      <section className="bg-indigo text-smoke border-b border-smoke/10">
        <div className="mx-auto max-w-[1240px] px-4 sm:px-6 pt-12 sm:pt-16 pb-10 sm:pb-12">
          <div className="mono-label text-smoke/50 mb-6">TRAINING LEVELS</div>
          <h1 className="text-[clamp(36px,6vw,72px)] font-black leading-[0.90] tracking-tightest max-w-[14ch]">
            Three levels<span className="text-coral">.</span>
            <br />
            <span className="text-smoke/40">One rating curve.</span>
          </h1>

          <div className="mt-10 flex flex-wrap gap-2">
              {levels.map((l) => (
                <a
                  key={l.number}
                  href={`#level-${l.number}`}
                  className={[
                    "mono-label px-2.5 py-1 transition-colors",
                    l.tint === "green"
                      ? "bg-green/25 text-onyx hover:bg-green/40"
                      : l.tint === "azure"
                        ? "bg-azure/25 text-smoke hover:bg-azure/40"
                        : "bg-coral/20 text-coral hover:bg-coral/35",
                  ].join(" ")}
                >
                  LEVEL {l.number} · {l.label.toUpperCase()}
                </a>
              ))}
          </div>
        </div>
      </section>

      {/* LEVEL SECTIONS */}
      {levels.map((level, i) => (
        <LevelSection key={level.number} level={level} index={i} />
      ))}

      {/* CTA */}
      <section className="bg-onyx text-smoke">
        <div className="mx-auto max-w-[1240px] px-4 sm:px-6 py-12 sm:py-16 grid grid-cols-12 gap-6 items-end">
          <h2 className="col-span-12 md:col-span-8 text-[clamp(24px,4.5vw,56px)] font-black leading-[0.95] tracking-tightest">
            Not sure where you fit<span className="text-coral">?</span>
            <br />
            <span className="text-smoke/40">The entry exam decides.</span>
          </h2>
          <div className="col-span-12 md:col-span-4 md:text-right">
            <Link
              href="/join"
              className="inline-flex items-center gap-3 px-4 py-2.5 bg-coral text-smoke text-[14px] font-medium rounded-[4px] hover:bg-[#ff6b6b] transition-colors"
            >
              Apply to CPC
              <span className="font-mono">→</span>
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}

function LevelSection({ level, index }: { level: Level; index: number }) {
  const isDark = index % 2 === 0;
  const bg = isDark ? "bg-indigo" : "bg-smoke";
  const fg = isDark ? "text-smoke" : "text-onyx";
  const divider = isDark ? "border-smoke/15" : "border-onyx/10";
  const muted = isDark ? "text-smoke/45" : "text-onyx/45";
  const numMuted = isDark ? "text-smoke/30" : "text-onyx/30";
  const hoverRow = isDark ? "hover:bg-smoke/[0.04]" : "hover:bg-onyx/[0.03]";

  const tintText =
    level.tint === "green"
      ? "text-green"
      : level.tint === "azure"
        ? "text-azure"
        : "text-coral";
  const tintChip =
    level.tint === "green"
      ? "bg-green/25 text-onyx"
      : level.tint === "azure"
        ? "bg-azure/25 text-smoke"
        : "bg-coral/20 text-coral";

  return (
    <section
      id={`level-${level.number}`}
      className={`${bg} ${fg} border-t ${divider}`}
    >
      <div className="mx-auto max-w-[1240px] px-4 sm:px-6 py-14 sm:py-20 md:py-24">
        {/* level masthead */}
        <div className="grid grid-cols-12 gap-6 items-end mb-14">
            <div className="col-span-12 md:col-span-7">
              <div className={`mono-label ${muted} mb-4`}>
                <span className={`${tintChip} px-1.5 py-0.5 mr-2`}>
                  {level.label.toUpperCase()}
                </span>
              </div>
              <h2 className="text-[clamp(48px,12vw,200px)] font-black leading-[0.82] tracking-tightest">
                Level <span className={tintText}>{level.number}</span>
              </h2>
            </div>
            <div className={`col-span-12 md:col-span-5 md:text-right mono-label ${muted}`}>
              {level.terms ? "TWO TERMS · 4 TOPICS" : "8 TOPICS"}
            </div>
        </div>

        {/* curriculum */}
        {level.topics && (
          <div className={`grid grid-cols-1 md:grid-cols-2 border-t ${divider}`}>
            {level.topics.map((t, idx) => (
              <Row
                key={t}
                index={idx + 1}
                name={t}
                divider={divider}
                hoverRow={hoverRow}
                numMuted={numMuted}
                tintText={tintText}
              />
            ))}
          </div>
        )}

        {level.terms && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-12 md:gap-16">
            {level.terms.map((term) => (
              <div key={term.name}>
                <div className={`mono-label ${muted} mb-4`}>
                  {term.name.toUpperCase()}
                </div>
                <div className={`border-t ${divider}`}>
                  {term.topics.map((t, idx) => (
                    <Row
                      key={t}
                      index={idx + 1}
                      name={t}
                      divider={divider}
                      hoverRow={hoverRow}
                      numMuted={numMuted}
                      tintText={tintText}
                      large
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function Row({
  index,
  name,
  divider,
  hoverRow,
  numMuted,
  tintText,
  large = false,
}: {
  index: number;
  name: string;
  divider: string;
  hoverRow: string;
  numMuted: string;
  tintText: string;
  large?: boolean;
}) {
  const idx = index.toString().padStart(2, "0");
  return (
    <div
      className={`group grid grid-cols-12 items-center gap-6 ${
        large ? "py-7 md:py-8" : "py-5 md:py-6"
      } border-b ${divider} ${hoverRow} transition-colors`}
    >
      <div className={`col-span-2 md:col-span-1 mono-label ${numMuted}`}>
        {idx}
      </div>
      <div
        className={[
          "col-span-10 md:col-span-11 font-black tracking-tight transition-colors",
          large ? "text-[26px] md:text-[34px]" : "text-[19px] md:text-[22px]",
          tintText,
        ].join(" ")}
      >
        {name}
      </div>
    </div>
  );
}
