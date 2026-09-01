/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { createClient } from "@supabase/supabase-js";
import ScrollHero from "@/components/ScrollHero";

export const revalidate = 60;

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

type EventPost = {
  id?: string;
  title: string;
  date: string;
  description: string;
  image: string;
  link: string;
};

const FEATURES = [
  {
    title: "Structured training",
    body: "Three progressive levels take you from your first loop to advanced algorithms — at your own pace.",
    tint: "coral" as const,
    icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13 10V3L4 14h7v7l9-11h-7z" />,
  },
  {
    title: "Weekly sessions",
    body: "Hands-on lectures and upsolving sessions led by experienced coaches, every single week.",
    tint: "green" as const,
    icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />,
  },
  {
    title: "Real contests",
    body: "Train for ICPC, ECPC, and Codeforces rated rounds with contests that mirror the real thing.",
    tint: "coral" as const,
    icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />,
  },
  {
    title: "A team behind you",
    body: "Mentorship, feedback, and a community of people chasing the same rating gains you are.",
    tint: "green" as const,
    icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 20h5v-2a4 4 0 00-3-3.87M9 20H4v-2a4 4 0 013-3.87m6-1.13a4 4 0 10-4-4 4 4 0 004 4z" />,
  },
];

export default async function HomePage() {
  const { data } = await supabase
    .from("events")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(3);
  const events: EventPost[] = data || [];

  return (
    <>
      <ScrollHero />

      {/* WHAT WE DO */}
      <section className="bg-smoke border-t border-onyx/10">
        <div className="mx-auto max-w-[1240px] px-4 sm:px-6 py-16 sm:py-24">
          <div className="mono-label text-onyx/40 mb-5">WHAT WE DO</div>
          <h2 className="text-[clamp(30px,4.5vw,56px)] font-black leading-[0.92] tracking-tightest max-w-[16ch]">
            Everything you need to level up<span className="text-coral">.</span>
          </h2>
          <div className="w-14 h-[2px] mt-5 bg-coral" />

          <div className="mt-10 sm:mt-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            {FEATURES.map((f, i) => {
              const tintText = f.tint === "coral" ? "text-coral" : "text-green";
              const tintBar = f.tint === "coral" ? "bg-coral" : "bg-green";
              return (
                <div
                  key={f.title}
                  className="group border border-onyx/10 rounded-[6px] bg-white p-6 transition-all hover:border-onyx/20 hover:shadow-sm"
                >
                  <div className="flex items-start justify-between mb-6">
                    <svg className={`w-6 h-6 ${tintText}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      {f.icon}
                    </svg>
                    <span className="mono-label text-onyx/25 text-[11px]">0{i + 1}</span>
                  </div>
                  <h3 className="text-[16px] font-black tracking-tight leading-snug">{f.title}</h3>
                  <div className={`w-9 h-[2px] mt-3 mb-4 ${tintBar}`} />
                  <p className="text-[13px] font-medium text-onyx/55 leading-relaxed">{f.body}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* LATEST EVENTS */}
      <section className="bg-smoke border-t border-onyx/10">
        <div className="mx-auto max-w-[1240px] px-4 sm:px-6 py-16 sm:py-24">
          <div className="flex items-end justify-between gap-4 mb-10 sm:mb-12">
            <div>
              <div className="mono-label text-onyx/40 mb-5">LATEST</div>
              <h2 className="text-[clamp(30px,4.5vw,56px)] font-black leading-[0.92] tracking-tightest">
                What&apos;s happening<span className="text-coral">.</span>
              </h2>
              <div className="w-14 h-[2px] mt-5 bg-green" />
            </div>
            <Link
              href="/events"
              className="group hidden sm:inline-flex items-center gap-2 mono-label text-onyx/50 hover:text-coral transition-colors whitespace-nowrap"
            >
              ALL EVENTS
              <span className="font-mono transition-transform group-hover:translate-x-0.5">→</span>
            </Link>
          </div>

          {events.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
              {events.map((p, i) => (
                <HomeEventCard key={p.id || i} post={p} />
              ))}
            </div>
          ) : (
            <div className="border border-dashed border-onyx/15 rounded-[6px] bg-white py-16 text-center">
              <div className="w-12 h-12 rounded-full bg-onyx/[0.04] grid place-items-center mx-auto mb-4">
                <svg className="w-6 h-6 text-onyx/30" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              </div>
              <p className="text-[15px] font-black tracking-tight text-onyx/70">No events yet</p>
              <p className="text-[13px] font-medium text-onyx/40 mt-1.5">New sessions and contests will show up here.</p>
            </div>
          )}

          <Link
            href="/events"
            className="group sm:hidden mt-8 inline-flex items-center gap-2 mono-label text-onyx/50 hover:text-coral transition-colors"
          >
            ALL EVENTS
            <span className="font-mono transition-transform group-hover:translate-x-0.5">→</span>
          </Link>
        </div>
      </section>

      {/* JOIN CTA */}
      <section className="relative bg-indigo text-smoke overflow-hidden border-t border-[rgba(242,240,239,0.08)]">
        <div className="absolute inset-0 grid-bg pointer-events-none" aria-hidden />
        <div className="relative mx-auto max-w-[1240px] px-4 sm:px-6 py-20 sm:py-28">
          <div className="mono-label text-smoke/40 mb-5">JOIN THE CLUB</div>
          <h2 className="text-[clamp(34px,6vw,72px)] font-black leading-[0.9] tracking-tightest max-w-[16ch]">
            Ready to start competing<span className="text-coral">?</span>
          </h2>
          <div className="w-14 h-[2px] mt-6 bg-coral" />
          <p className="mt-6 text-smoke/70 font-medium text-[15px] md:text-[16px] leading-relaxed max-w-[46ch]">
            No experience needed — just curiosity and a laptop. New members are always welcome.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-3">
            <Link
              href="/join"
              className="group inline-flex items-center gap-2.5 px-6 py-3 bg-smoke text-indigo text-[14px] font-medium rounded-[4px] hover:bg-white transition-colors"
            >
              Join CPClub
              <span className="font-mono transition-transform group-hover:translate-x-0.5">→</span>
            </Link>
            <Link
              href="/levels"
              className="group inline-flex items-center gap-2 px-6 py-3 border border-smoke/25 text-smoke text-[14px] font-medium rounded-[4px] hover:bg-smoke/10 transition-colors"
            >
              Explore levels
              <span className="font-mono transition-transform group-hover:translate-x-0.5">→</span>
            </Link>
          </div>
        </div>
      </section>

      {/* POWERED BY — RIC */}
      <section className="bg-smoke border-t border-onyx/10">
        <div className="mx-auto max-w-[1240px] px-4 sm:px-6 py-16 sm:py-24 text-center">
          <div className="mono-label text-[14px] sm:text-[16px] font-bold tracking-widest text-onyx/80">POWERED BY</div>

          <a
            href="https://aast.edu/en/centers/ric/"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-10 inline-block group"
          >
            <img
              src="/RIC-blackk.PNG"
              alt="Regional Informatics Center · AAST"
              className="h-32 sm:h-48 md:h-64 w-auto object-contain mx-auto opacity-90 group-hover:opacity-100 transition-opacity"
              draggable={false}
            />
          </a>

          <div className="mt-6 mono-label text-[12px] sm:text-[13px] font-semibold tracking-wider text-onyx/70">
            REGIONAL INFORMATICS CENTER · AAST ABU QIR
          </div>
        </div>
      </section>
    </>
  );
}

function HomeEventCard({ post }: { post: EventPost }) {
  const inner = (
    <div className="group flex flex-col h-full border border-onyx/10 rounded-[6px] overflow-hidden transition-all hover:border-onyx/20 hover:shadow-sm bg-white">
      {post.image ? (
        <div className="relative h-40 overflow-hidden bg-onyx/[0.04]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={post.image}
            alt={post.title}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/30 to-transparent" />
        </div>
      ) : (
        <div className="h-28 bg-indigo relative overflow-hidden grid place-items-center">
          <span className="text-[40px] font-black text-smoke/[0.06] tracking-tightest select-none">CPC</span>
          <div className="absolute inset-0 grid-bg pointer-events-none" />
        </div>
      )}
      <div className="flex flex-col flex-1 p-5">
        <span className="mono-label text-onyx/40 mb-2">{post.date}</span>
        <h3 className="text-[15px] font-black tracking-tight leading-snug group-hover:text-coral transition-colors">
          {post.title}
        </h3>
        <p className="mt-2 text-[13px] font-medium text-onyx/55 leading-relaxed flex-1 line-clamp-2">
          {post.description}
        </p>
      </div>
    </div>
  );

  if (post.link) {
    return (
      <a href={post.link} target="_blank" rel="noopener noreferrer" className="flex">
        {inner}
      </a>
    );
  }
  return inner;
}
