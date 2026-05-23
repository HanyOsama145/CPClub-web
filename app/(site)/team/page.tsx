"use client";

import CountUp from "@/components/CountUp";

type Member = {
  name: string;
  role: string;
  handle: string;
  rating: number;
  year: string;
};

const board: Member[] = [
  { name: "Omar Sherif", role: "President", handle: "omar.sh", rating: 2104, year: "CS · Senior" },
  { name: "Mariam Adel", role: "Vice President", handle: "mariam_a", rating: 1987, year: "CS · Senior" },
  { name: "Youssef Saad", role: "Head of Training", handle: "y.saad", rating: 2210, year: "CS · MSc" },
  { name: "Habiba Nour", role: "Head of Logistics", handle: "habiba.n", rating: 1612, year: "IS · Junior" },
];

const coaches: Member[] = [
  { name: "Tarek Hesham", role: "Coach · Advanced", handle: "tarek_hesham", rating: 2348, year: "Alumni · 2023" },
  { name: "Nour El-Din", role: "Coach · Specialist", handle: "noureldin", rating: 1854, year: "CS · Senior" },
  { name: "Karim Fathy", role: "Coach · Newcomer", handle: "k_fathy", rating: 1521, year: "CS · Junior" },
  { name: "Salma Hany", role: "Coach · Newcomer", handle: "salma.h", rating: 1487, year: "IS · Sophomore" },
];

const teams = [
  {
    name: "sigma_segfault",
    season: "S04",
    members: ["O. Sherif", "T. Hesham", "Y. Saad"],
    last: "ECPC 2025 Quals — 1st (campus mirror)",
  },
  {
    name: "off_by_one",
    season: "S04",
    members: ["M. Adel", "N. El-Din", "H. Nour"],
    last: "ECPC 2024 Finals — 23rd",
  },
  {
    name: "tle_supremacy",
    season: "S04",
    members: ["K. Fathy", "S. Hany", "A. Mostafa"],
    last: "ECPC 2024 Quals — 41st",
  },
  {
    name: "ac_or_die",
    season: "S03",
    members: ["R. Magdy", "F. Ashraf", "M. Tarek"],
    last: "ECPC 2023 Quals — 67th",
  },
  {
    name: "log_n_panic",
    season: "S03",
    members: ["A. Yasser", "S. Khaled", "D. Wagih"],
    last: "ECPC 2023 Quals — 89th",
  },
  {
    name: "mod_998244353",
    season: "S04",
    members: ["H. Fawzy", "L. Samir", "K. Aly"],
    last: "Newcomer Cup 2025 — winners",
  },
];

export default function TeamPage() {
  return (
    <>
      <section className="bg-indigo text-smoke border-b border-[rgba(242,240,239,0.08)]">
        <div className="mx-auto max-w-[1240px] px-6 pt-20 pb-16">
          <div className="mono-label text-smoke/50 mb-8">§ TEAM</div>
          <div className="grid grid-cols-12 gap-6 items-end">
            <h1 className="col-span-12 md:col-span-9 text-[clamp(44px,8vw,112px)] font-black leading-[0.88] tracking-tightest">
              The people
              <br />
              <span className="text-smoke/40">behind the verdicts.</span>
            </h1>
            <p className="col-span-12 md:col-span-3 text-sm text-smoke/70 leading-relaxed border-l border-[rgba(242,240,239,0.14)] pl-5">
              Board, coaches, and the ICPC squads they cohort. Ratings are
              Codeforces, refreshed each season.
            </p>
          </div>
        </div>
      </section>

      <section className="bg-smoke">
        <div className="mx-auto max-w-[1240px] px-6 py-20">
          <SectionHeader index="01" title="Board" />
          <MemberGrid members={board} />
        </div>
      </section>

      <section className="bg-smoke border-t border-onyx/10">
        <div className="mx-auto max-w-[1240px] px-6 py-20">
          <SectionHeader index="02" title="Coaches" />
          <MemberGrid members={coaches} />
        </div>
      </section>

      <section className="bg-indigo text-smoke">
        <div className="mx-auto max-w-[1240px] px-6 py-20">
          <div className="grid grid-cols-12 gap-6 mb-10 items-end">
            <div className="col-span-12 md:col-span-3 mono-label text-smoke/50">
              § 03 / ICPC SQUADS
            </div>
            <h2 className="col-span-12 md:col-span-9 text-[clamp(28px,4vw,48px)] font-black leading-none tracking-tighter2">
              Six teams, two seasons deep.
            </h2>
          </div>

          <div className="border-t border-[rgba(242,240,239,0.10)]">
            {teams.map((t) => (
              <div
                key={t.name}
                className="grid grid-cols-12 gap-6 py-6 border-b border-[rgba(242,240,239,0.10)] hover:bg-[rgba(242,240,239,0.04)] transition-colors"
              >
                <div className="col-span-3 md:col-span-2 mono-label text-smoke/40 pt-1">
                  {t.season}
                </div>
                <div className="col-span-9 md:col-span-4">
                  <div className="text-[18px] font-black tracking-tight font-mono">
                    {"{ "}
                    {t.name}
                    {" }"}
                  </div>
                </div>
                <div className="col-span-6 md:col-span-3 text-[13px] text-smoke/70">
                  {t.members.join(" · ")}
                </div>
                <div className="col-span-6 md:col-span-3 mono-label text-smoke/50 md:text-right">
                  {t.last}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}

function SectionHeader({ index, title }: { index: string; title: string }) {
  return (
    <div className="grid grid-cols-12 gap-6 mb-10 items-end">
      <div className="col-span-12 md:col-span-3 mono-label text-onyx/50">
        § {index} / {title.toUpperCase()}
      </div>
      <h2 className="col-span-12 md:col-span-9 text-[clamp(28px,4vw,48px)] font-black leading-none tracking-tighter2">
        {title}.
      </h2>
    </div>
  );
}

function MemberGrid({ members }: { members: Member[] }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-t border-l border-onyx/10">
      {members.map((m) => (
        <MemberCell key={m.handle} m={m} />
      ))}
    </div>
  );
}

function MemberCell({ m }: { m: Member }) {
  const initials = m.name
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("");

  const tier =
    m.rating >= 2100
      ? "coral"
      : m.rating >= 1600
        ? "azure"
        : m.rating >= 1200
          ? "green"
          : "onyx";

  const tierClass: Record<string, string> = {
    coral: "bg-coral/15 text-coral",
    azure: "bg-azure/15 text-azure",
    green: "bg-green/25 text-onyx",
    onyx: "bg-onyx/10 text-onyx/70",
  };

  return (
    <div className="p-6 border-r border-b border-onyx/10 group hover:bg-onyx/[0.02] transition-colors">
      <div className="flex items-start justify-between mb-12">
        <div className="w-12 h-12 grid place-items-center bg-indigo text-smoke font-black text-[18px] tracking-tight rounded-[4px]">
          {initials}
        </div>
        <span className={["mono-label px-1.5 py-0.5", tierClass[tier]].join(" ")}>
          <CountUp target={m.rating} duration={1800} />
        </span>
      </div>
      <div className="text-[18px] font-black tracking-tight">{m.name}</div>
      <div className="text-[13px] text-onyx/60 mt-0.5">{m.role}</div>
      <div className="mt-4 pt-4 border-t border-onyx/10 flex items-center justify-between mono-label text-onyx/50">
        <span>@{m.handle}</span>
        <span>{m.year}</span>
      </div>
    </div>
  );
}
