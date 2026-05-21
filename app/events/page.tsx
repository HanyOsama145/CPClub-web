import Link from "next/link";

const FB_PAGE = "https://www.facebook.com/AASTCPClub";

/*
  ─── HOW TO ADD A NEW EVENT ──────────────────────────────
  1. Right-click the Facebook post image → "Copy image address"
  2. Copy the post link from Facebook
  3. Paste both below as a new object at the TOP of the array

  Example:
  {
    image: "https://scontent...",     ← right-click image → copy address
    title: "Event Name Here",
    date: "19 MAY 2025",
    description: "Short description of the event.",
    tag: "WORKSHOP",
    link: "https://facebook.com/AASTCPClub/posts/...",
  },
  ──────────────────────────────────────────────────────────
*/

type Post = {
  image?: string;
  title: string;
  date: string;
  description: string;
  tag: string;
  link?: string;
};

const posts: Post[] = [
  {
    image: "",
    title: "Build Projects With AI — HackerRank Collab",
    date: "19 MAY 2025",
    description:
      "CPClub × HackerRank collaboration. Learn how developers actually use AI to build real projects. Speaker: Eng. Yusuf Emad. Prizes & certificates.",
    tag: "WORKSHOP",
    link: FB_PAGE,
  },
  {
    image: "",
    title: "ECPC 2025 — Campus Mirror",
    date: "18 MAY 2025",
    description:
      "5-hour contest · 12 problems · ICPC rules · 3-person teams. Our campus mirror before the real qualifications.",
    tag: "CONTEST",
    link: FB_PAGE,
  },
  {
    image: "",
    title: "Segment Trees — Lecture 09",
    date: "25 MAY 2025",
    description:
      "Lazy propagation, persistent segment trees, and Li Chao trees. Hands-on problem solving included.",
    tag: "LECTURE",
    link: FB_PAGE,
  },
  {
    image: "",
    title: "CPC Internal Round #15",
    date: "31 MAY 2025",
    description:
      "Problem-setters: O. Sherif & M. Adel. Editorials shipped within 48h after the round.",
    tag: "INTERNAL",
    link: FB_PAGE,
  },
  {
    image: "",
    title: "Newcomer Cup · Summer",
    date: "07 JUN 2025",
    description:
      "First-year exclusive — 3 hours, 8 problems, prizes from RIC. No prior experience needed.",
    tag: "OPEN",
    link: FB_PAGE,
  },
  {
    image: "",
    title: "ECPC 2025 Qualifications · Mirror",
    date: "04 MAY 2025",
    description:
      "Team sigma_segfault secured 1st place on our campus mirror. Full results and analysis posted.",
    tag: "COMPLETED",
    link: FB_PAGE,
  },
];

const tagColor: Record<string, string> = {
  WORKSHOP: "bg-azure/15 text-azure",
  CONTEST: "bg-coral/15 text-coral",
  LECTURE: "bg-azure/15 text-azure",
  INTERNAL: "bg-coral/15 text-coral",
  OPEN: "bg-green/25 text-onyx",
  COMPLETED: "bg-onyx/8 text-onyx/50",
};

const accentColor: Record<string, string> = {
  WORKSHOP: "bg-azure",
  CONTEST: "bg-coral",
  LECTURE: "bg-azure",
  INTERNAL: "bg-coral",
  OPEN: "bg-green",
  COMPLETED: "bg-onyx/20",
};

export default function EventsPage() {
  return (
    <>
      {/* HEADER */}
      <section className="bg-indigo text-smoke border-b border-[rgba(242,240,239,0.08)]">
        <div className="mx-auto max-w-[1240px] px-6 pt-20 pb-16">
          <div className="mono-label text-smoke/50 mb-8">
            § EVENTS &amp; CONTESTS
          </div>
          <div className="grid grid-cols-12 gap-6 items-end">
            <h1 className="col-span-12 md:col-span-9 text-[clamp(44px,8vw,112px)] font-black leading-[0.88] tracking-tightest">
              Events
              <span className="text-coral">.</span>
              <br />
              <span className="text-smoke/40">Stay in the loop.</span>
            </h1>
            <p className="col-span-12 md:col-span-3 text-sm text-smoke/70 leading-relaxed border-l border-[rgba(242,240,239,0.14)] pl-5">
              Contests, lectures, and announcements from CPClub. Follow us on
              Facebook for live updates.
            </p>
          </div>
        </div>
      </section>

      {/* POSTS GRID */}
      <section className="bg-smoke">
        <div className="mx-auto max-w-[1240px] px-6 py-20">
          <div className="grid grid-cols-12 gap-6 mb-10 items-end">
            <div className="col-span-12 md:col-span-3 mono-label text-onyx/50">
              § 01 / LATEST
            </div>
            <div className="col-span-12 md:col-span-9 flex items-end justify-between">
              <h2 className="text-[clamp(28px,4vw,48px)] font-black leading-none tracking-tighter">
                Latest posts.
              </h2>
              <a
                href={FB_PAGE}
                target="_blank"
                rel="noreferrer"
                className="mono-label text-onyx/50 hover:text-onyx transition-colors"
              >
                FOLLOW ON FACEBOOK →
              </a>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {posts.map((p, i) => (
              <PostCard key={i} post={p} />
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-onyx text-smoke">
        <div className="mx-auto max-w-[1240px] px-6 py-16 grid grid-cols-12 gap-6 items-center">
          <p className="col-span-12 md:col-span-8 text-2xl md:text-3xl font-black leading-tight tracking-tight">
            Want your handle on next week&apos;s scoreboard?
          </p>
          <div className="col-span-12 md:col-span-4 md:text-right">
            <Link
              href="/join"
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-coral text-smoke text-[14px] font-medium rounded-[4px] hover:bg-[#ff6b6b] transition-colors"
            >
              Apply to CPC <span className="font-mono">→</span>
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}

function PostCard({ post }: { post: Post }) {
  const isCompleted = post.tag === "COMPLETED";
  const accent = accentColor[post.tag] || "bg-onyx/15";
  const badge = tagColor[post.tag] || "bg-onyx/8 text-onyx/50";

  const inner = (
    <div
      className={[
        "group flex flex-col h-full border border-onyx/10 rounded-[6px] overflow-hidden transition-all hover:border-onyx/20",
        isCompleted ? "opacity-60 hover:opacity-100" : "",
      ].join(" ")}
    >
      {/* image or accent bar */}
      {post.image ? (
        <div className="relative h-52 overflow-hidden bg-onyx/[0.04]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={post.image}
            alt={post.title}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/30 to-transparent" />
          <div className="absolute top-3 left-3">
            <span
              className={[
                "mono-label px-1.5 py-0.5 rounded-[3px] text-[10px]",
                "bg-indigo/90 text-smoke",
              ].join(" ")}
            >
              {post.tag}
            </span>
          </div>
        </div>
      ) : (
        <div className={["h-1.5 w-full", accent].join(" ")} />
      )}

      <div className="flex flex-col flex-1 p-5">
        {/* date + tag (only if no image, since tag is on image) */}
        <div className="flex items-center justify-between mb-3">
          <span className="mono-label text-onyx/40">{post.date}</span>
          {!post.image && (
            <span
              className={["mono-label px-1.5 py-0.5 rounded-[3px]", badge].join(
                " ",
              )}
            >
              {post.tag}
            </span>
          )}
        </div>

        {/* title */}
        <h3 className="text-[16px] font-black tracking-tight leading-snug group-hover:text-coral transition-colors">
          {post.title}
        </h3>

        {/* description */}
        <p className="mt-3 text-[13px] text-onyx/55 leading-relaxed flex-1">
          {post.description}
        </p>

        {/* footer */}
        <div className="mt-5 pt-4 border-t border-onyx/8 flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <svg
              className="w-3.5 h-3.5 text-[#1877F2]"
              viewBox="0 0 24 24"
              fill="currentColor"
            >
              <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
            </svg>
            <span className="mono-label text-onyx/35">CPCLUB</span>
          </div>
          <span className="mono-label text-onyx/35 group-hover:text-coral transition-colors">
            VIEW POST →
          </span>
        </div>
      </div>
    </div>
  );

  if (post.link) {
    return (
      <a href={post.link} target="_blank" rel="noreferrer" className="flex">
        {inner}
      </a>
    );
  }

  return inner;
}
