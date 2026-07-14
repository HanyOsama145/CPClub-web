export const metadata = {
  title: "Terms of Use — CPClub",
  description: "The terms for using the Competitive Programming Club website and services.",
};

const UPDATED = "July 2, 2026";

export default function TermsPage() {
  return (
    <>
      <section className="bg-indigo text-smoke border-b border-[rgba(242,240,239,0.08)]">
        <div className="mx-auto max-w-[1240px] px-4 sm:px-6 pt-12 sm:pt-16 pb-10 sm:pb-12">
          <div className="mono-label text-smoke/50 mb-6">LEGAL</div>
          <h1 className="text-[clamp(36px,6vw,72px)] font-black leading-[0.90] tracking-tightest max-w-[14ch]">
            Terms of Use<span className="text-coral">.</span>
          </h1>
          <p className="mt-5 text-sm text-smoke/60 leading-relaxed max-w-[48ch]">
            Last updated {UPDATED}. Please read these terms before using the site.
          </p>
        </div>
      </section>

      <section className="bg-smoke text-onyx">
        <div className="mx-auto max-w-[720px] px-4 sm:px-6 py-12 sm:py-20 space-y-8 text-[15px] leading-relaxed">
          <Block title="Using the site">
            This website is provided by the Competitive Programming Club (&ldquo;CPClub&rdquo;) at the
            Arab Academy for Science &amp; Technology for its members and applicants. By using it, you
            agree to these terms. If you do not agree, please do not use the site.
          </Block>

          <Block title="Accounts">
            Some features require an account. You are responsible for keeping your login details
            secure and for activity under your account. Provide accurate information when registering,
            and keep it up to date.
          </Block>

          <Block title="Acceptable use">
            Use the site only for lawful, club-related purposes. Do not attempt to access other
            members&rsquo; accounts or data, disrupt the service, scrape or overload it, or misuse the
            training materials, leaderboard, or communications.
          </Block>

          <Block title="Training materials">
            Materials shared through the club (sheets, sessions, and resources) are for members&rsquo;
            personal educational use. Do not redistribute them outside the club without permission.
          </Block>

          <Block title="Fair standings">
            The leaderboard reflects members&rsquo; competitive programming activity. Manipulating
            ratings or activity data, or misrepresenting your results, may lead to removal from the
            standings or the club.
          </Block>

          <Block title="Availability and disclaimer">
            The site is provided &ldquo;as is&rdquo; and &ldquo;as available.&rdquo; We do our best to
            keep it running and accurate, but we do not guarantee it will be uninterrupted or
            error-free. To the fullest extent permitted by law, CPClub is not liable for any
            loss arising from use of the site.
          </Block>

          <Block title="Changes">
            We may update these terms or the site&rsquo;s features at any time. Continued use after an
            update means you accept the revised terms.
          </Block>

          <Block title="Contact">
            Questions about these terms? Email{" "}
            <a className="text-indigo underline" href="mailto:cpclub@aast.edu">cpclub@aast.edu</a>.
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
