import Link from "next/link";
import postsData from "@/data/posts.json";

/*
  ─── HOW TO ADD A NEW POST ──────────────────────────────
  1. Open data/posts.json
  2. Add a new object at the TOP of the array:

     {
       "title": "Post Title Here",
       "date": "19 MAY 2025",
       "description": "Short description of the post.",
       "image": "",
       "link": "https://facebook.com/AASTCPClub/posts/..."
     }

  3. For the image: right-click the Facebook post image
     → "Copy image address" → paste as the "image" value.
     Leave "" for no image.

  4. Push to GitHub — Vercel auto-deploys.
  ──────────────────────────────────────────────────────────
*/

type Post = {
  title: string;
  date: string;
  description: string;
  image: string;
  link: string;
};

const posts: Post[] = postsData;

export default function EventsPage() {
  return (
    <>
      {/* HEADER */}
      <section className="bg-indigo text-smoke border-b border-[rgba(242,240,239,0.08)]">
        <div className="mx-auto max-w-[1240px] px-4 sm:px-6 pt-12 sm:pt-16 pb-10 sm:pb-12">
          <div className="mono-label text-smoke/50 mb-6">
            § EVENTS &amp; CONTESTS
          </div>
          <div className="grid grid-cols-12 gap-6 items-end">
            <h1 className="col-span-12 md:col-span-9 text-[clamp(36px,6vw,72px)] font-black leading-[0.90] tracking-tightest">
              Events
              <span className="text-coral">.</span>
              <br />
              <span className="text-smoke/40">Stay in the loop.</span>
            </h1>
            <p className="col-span-12 md:col-span-3 text-sm text-smoke/70 leading-relaxed md:border-l border-[rgba(242,240,239,0.14)] md:pl-5">
              Contests, lectures, workshops, and announcements — pulled live
              from our page. Never miss a round.
            </p>
          </div>
        </div>
      </section>

      {/* POSTS GRID */}
      <section className="bg-smoke">
        <div className="mx-auto max-w-[1240px] px-4 sm:px-6 py-12 sm:py-20">
          <div className="grid grid-cols-12 gap-4 sm:gap-6 mb-8 sm:mb-10 items-end">
            <div className="col-span-12 md:col-span-3 mono-label text-onyx/50">
              § 01 / LATEST
            </div>
            <div className="col-span-12 md:col-span-9">
              <h2 className="text-[clamp(28px,4vw,48px)] font-black leading-none tracking-tighter">
                Latest posts.
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {posts.map((p, i) => (
              <PostCard key={i} post={p} />
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-onyx text-smoke">
        <div className="mx-auto max-w-[1240px] px-4 sm:px-6 py-12 sm:py-16 grid grid-cols-12 gap-6 items-center">
          <p className="col-span-12 md:col-span-8 text-xl sm:text-2xl md:text-3xl font-black leading-tight tracking-tight">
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

/* ── card ─────────────────────────────────────────────────── */

function PostCard({ post }: { post: Post }) {
  const inner = (
    <div className="group flex flex-col h-full border border-onyx/10 rounded-[6px] overflow-hidden transition-all hover:border-onyx/20 hover:shadow-sm bg-white">
      {/* image or placeholder */}
      {post.image ? (
        <div className="relative h-52 overflow-hidden bg-onyx/[0.04]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={post.image}
            alt={post.title}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/30 to-transparent" />
        </div>
      ) : (
        <div className="h-32 bg-indigo relative overflow-hidden grid place-items-center">
          <span className="text-[48px] font-black text-smoke/[0.06] tracking-tightest select-none">
            CPC
          </span>
          <div className="absolute inset-0 grid-bg pointer-events-none" />
        </div>
      )}

      <div className="flex flex-col flex-1 p-5">
        {/* date */}
        <span className="mono-label text-onyx/40 mb-3">{post.date}</span>

        {/* title */}
        <h3 className="text-[16px] font-black tracking-tight leading-snug group-hover:text-coral transition-colors">
          {post.title}
        </h3>

        {/* description */}
        <p className="mt-3 text-[13px] text-onyx/55 leading-relaxed flex-1 line-clamp-3">
          {post.description}
        </p>

        {/* footer */}
        <div className="mt-5 pt-4 border-t border-onyx/8 flex items-center justify-end">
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
