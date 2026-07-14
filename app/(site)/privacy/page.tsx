export const metadata = {
  title: "Privacy Policy — CPClub",
  description: "How the Competitive Programming Club collects, uses, and protects your information.",
};

const UPDATED = "July 2, 2026";

export default function PrivacyPage() {
  return (
    <>
      <section className="bg-indigo text-smoke border-b border-[rgba(242,240,239,0.08)]">
        <div className="mx-auto max-w-[1240px] px-4 sm:px-6 pt-12 sm:pt-16 pb-10 sm:pb-12">
          <div className="mono-label text-smoke/50 mb-6">LEGAL</div>
          <h1 className="text-[clamp(36px,6vw,72px)] font-black leading-[0.90] tracking-tightest max-w-[14ch]">
            Privacy Policy<span className="text-coral">.</span>
          </h1>
          <p className="mt-5 text-sm text-smoke/60 leading-relaxed max-w-[48ch]">
            Last updated {UPDATED}. This explains what we collect and why.
          </p>
        </div>
      </section>

      <section className="bg-smoke text-onyx">
        <div className="mx-auto max-w-[720px] px-4 sm:px-6 py-12 sm:py-20 space-y-8 text-[15px] leading-relaxed">
          <Block title="Who we are">
            The Competitive Programming Club (&ldquo;CPClub&rdquo;, &ldquo;we&rdquo;) is a student
            club at the Arab Academy for Science &amp; Technology (AAST), Abu Qir branch. You can
            reach us at <a className="text-indigo underline" href="mailto:cpclub@aast.edu">cpclub@aast.edu</a>.
          </Block>

          <Block title="Information we collect">
            When you register or contact us, we collect the details you provide — your name, email
            address, phone number, college/major, academic year, and Codeforces handle. For members,
            we also store training progress, session attendance, and problem-solving activity used to
            display your dashboard and the club leaderboard.
          </Block>

          <Block title="How we use it">
            We use your information to run the club: to process registrations, organize sessions and
            contests, track training progress, display standings among members, and send you reminders
            about upcoming sessions and deadlines. We do not sell your personal information.
          </Block>

          <Block title="What other members can see">
            The member leaderboard shows your name, photo, Codeforces handle, and rating to other
            signed-in members of your level, so the club can display standings. Your email, phone
            number, and registration details are never shown to other members.
          </Block>

          <Block title="Sharing">
            We use a small number of trusted service providers to run the club — for things like
            hosting, email, and security. They only process your information to provide their service
            to us. We do not sell your personal information.
          </Block>

          <Block title="Data retention">
            We keep your information for as long as you are a member or applicant, and remove it on
            request or when it is no longer needed for club purposes.
          </Block>

          <Block title="Your choices">
            You can ask us to access, correct, or delete your personal information, or to stop sending
            you emails, at any time by contacting{" "}
            <a className="text-indigo underline" href="mailto:cpclub@aast.edu">cpclub@aast.edu</a>.
          </Block>

          <Block title="Changes">
            We may update this policy from time to time. The &ldquo;last updated&rdquo; date above
            reflects the latest version.
          </Block>
        </div>
      </section>
    </>
  );
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h2 className="text-[18px] font-bold tracking-tight mb-2">{title}</h2>
      <p className="text-onyx/70">{children}</p>
    </div>
  );
}
