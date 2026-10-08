import JoinForm from "@/components/JoinForm";
import NotifyWhenOpen from "@/components/NotifyWhenOpen";
import { createClient } from "@supabase/supabase-js";

export const metadata = {
  title: "Join",
  description: "Register for CPClub this term. Pick your level and start training in competitive programming.",
};

export const revalidate = 60; // Cache for 60 seconds

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export default async function JoinPage() {
  const { data } = await supabase.from("site_config").select("registration_open, closed_levels").eq("id", 1).single();
  const closedLevels: string[] = data?.closed_levels ?? [];
  // If every level is closed, treat registration as closed overall.
  const open = (data?.registration_open ?? false) && ["0", "1", "2"].some((l) => !closedLevels.includes(l));

  return (
    <>
      <section className="bg-indigo text-smoke border-b border-[rgba(242,240,239,0.08)]">
        <div className="mx-auto max-w-[1240px] px-4 sm:px-6 pt-12 sm:pt-16 pb-10 sm:pb-12">
          <div className="mono-label text-smoke/50 mb-6">§ JOIN CPCLUB</div>
          <div className="grid grid-cols-12 gap-6 items-end">
            <h1 className="col-span-12 md:col-span-9 text-[clamp(36px,6vw,72px)] font-black leading-[0.90] tracking-tightest">
              Join us
              <span className="text-coral">.</span>
              <br />
              <span className="text-smoke/40">Start competing.</span>
            </h1>
            <p className="col-span-12 md:col-span-3 text-sm text-smoke/70 leading-relaxed md:border-l border-[rgba(242,240,239,0.14)] md:pl-5">
              Open to AAST Alexandria students. Pick your level, fill in your
              details, and we&apos;ll take it from there.
            </p>
          </div>
        </div>
      </section>

      <section className="bg-smoke">
        <div className="mx-auto max-w-[1240px] px-4 sm:px-6 py-12 sm:py-20">
          <div className="grid grid-cols-12 gap-8 sm:gap-10">
            {/* Left side — info */}
            <div className="col-span-12 md:col-span-5">
              <div className="md:sticky md:top-24">
                <div className="mono-label text-onyx/50 mb-6">FAQs</div>

                <div className="border-t border-onyx/10">
                  <FaqItem
                    q="Do I need prior experience?"
                    a="Not at all. Level 0 starts from scratch — if you know basic programming, you're good to go."
                  />
                  <FaqItem
                    q="When do applications close?"
                    a="Applications are reviewed on a rolling basis. Join early to secure your spot."
                  />
                  <FaqItem
                    q="What if I pick the wrong level?"
                    a="No worries — Level 1 & 2 have a placement contest. You can always move up or down."
                  />
                  <FaqItem
                    q="Is this only for CS students?"
                    a="Any AAST Alexandria student can join. We have members from CS, Engineering, and more."
                  />
                </div>

                <div className="mt-6 p-5 border border-onyx/10 rounded-[6px] bg-white">
                  <div className="flex items-start gap-3">
                    <span className="text-[20px]">💡</span>
                    <div>
                      <div className="text-[14px] font-bold tracking-tight">
                        Not sure which level?
                      </div>
                      <p className="text-[13px] text-onyx/55 mt-1 leading-relaxed">
                        Check what each level covers before applying.
                      </p>
                      <a
                        href="/levels"
                        className="inline-flex items-center gap-1 mt-2 mono-label text-coral hover:text-onyx transition-colors"
                      >
                        VIEW LEVELS CONTENT →
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right side — form or closed message */}
            <div className="col-span-12 md:col-span-7">
              {open ? (
                <>
                  <div className="mono-label text-onyx/50 mb-6">
                    Registration Form
                  </div>
                  <div className="border border-onyx/10 rounded-[6px] bg-white p-6 md:p-8">
                    <JoinForm closedLevels={closedLevels} />
                  </div>
                </>
              ) : (
                <div className="border border-onyx/10 rounded-[6px] bg-white p-8 md:p-12 text-center">
                  <div className="mono-label inline-block bg-coral/15 text-coral px-2 py-0.5 mb-6">
                    REGISTRATION CLOSED
                  </div>
                  <h3 className="text-[clamp(22px,3vw,30px)] font-black tracking-tight">
                    Registration is currently closed for the season.
                  </h3>
                  <p className="mt-4 text-[14px] text-onyx/55 leading-relaxed max-w-[46ch] mx-auto">
                    Registration for the current season has ended. Leave your
                    email and we&apos;ll let you know the moment the next season
                    opens.
                  </p>
                  <NotifyWhenOpen />
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

function FaqItem({ q, a }: { q: string; a: string }) {
  return (
    <div className="py-4 border-b border-onyx/10">
      <div className="text-[14px] font-bold tracking-tight">{q}</div>
      <p className="text-[13px] text-onyx/50 mt-1.5 leading-relaxed">{a}</p>
    </div>
  );
}
