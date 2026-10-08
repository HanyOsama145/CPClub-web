import { createClient } from "@supabase/supabase-js";

export const metadata = {
  title: "Events",
  description: "Contests, workshops and club events from the Competitive Programming Club at AAST.",
};

export const revalidate = 60; // Revalidate every 60 seconds

// Initialize a generic Supabase client for reading public data
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

type Post = {
  id?: string;
  title: string;
  date: string;
  description: string;
  image: string;
  link: string;
};

export default async function EventsPage() {
  // Fetch events from Supabase securely on the server
  const { data: postsData } = await supabase
    .from("events")
    .select("*")
    .order("event_date", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false });

  const posts: Post[] = postsData || [];
  return (
    <>
      {/* HEADER */}
      <section className="bg-indigo text-smoke border-b border-[rgba(242,240,239,0.08)]">
        <div className="mx-auto max-w-[1240px] px-4 sm:px-6 pt-12 sm:pt-16 pb-10 sm:pb-12">
          <div className="mono-label text-smoke/50 mb-6">
            EVENTS &amp; CONTESTS
          </div>
          <div className="grid grid-cols-12 gap-6 items-end">
            <h1 className="col-span-12 md:col-span-9 text-[clamp(36px,6vw,72px)] font-black leading-[0.90] tracking-tightest">
              Events
              <span className="text-coral">.</span>
              <br />
              <span className="text-smoke/40">Stay in the loop.</span>
            </h1>
            <p className="col-span-12 md:col-span-3 text-sm text-smoke/70 leading-relaxed md:border-l border-[rgba(242,240,239,0.14)] md:pl-5">
              Contests, Sessions, workshops, and announcements from CPClub.
              Never miss a round.
            </p>
          </div>
        </div>
      </section>

      {/* POSTS GRID */}
      <section className="bg-smoke">
        <div className="mx-auto max-w-[1240px] px-4 sm:px-6 py-12 sm:py-20">
          <div className="grid grid-cols-12 gap-4 sm:gap-6 mb-8 sm:mb-10 items-end">
            <div className="col-span-12 md:col-span-9">
              <h2 className="text-[clamp(28px,4vw,48px)] font-black leading-none tracking-tighter">
                Latest posts.
              </h2>
            </div>
          </div>

          {posts.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {posts.map((p, i) => (
                <PostCard key={i} post={p} />
              ))}
            </div>
          ) : (
            <div className="border border-dashed border-onyx/15 rounded-[6px] bg-white py-20 text-center">
              <div className="w-14 h-14 rounded-full bg-onyx/[0.04] grid place-items-center mx-auto mb-4">
                <svg className="w-7 h-7 text-onyx/30" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              </div>
              <p className="text-[15px] font-black tracking-tight text-onyx/70">No posts yet</p>
              <p className="text-[13px] text-onyx/45 mt-1.5 max-w-[34ch] mx-auto leading-relaxed">
                New contests, sessions, and announcements will show up here. Check back soon.
              </p>
            </div>
          )}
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
      <a href={post.link} target="_blank" rel="noopener noreferrer" className="flex">
        {inner}
      </a>
    );
  }

  return inner;
}
