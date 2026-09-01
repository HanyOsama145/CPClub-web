import Link from "next/link";

export default function Footer() {
  return (
    <footer className="bg-onyx text-smoke">
      <div className="mx-auto max-w-[1240px] px-4 sm:px-6 py-12 sm:py-16 grid grid-cols-2 sm:grid-cols-2 md:grid-cols-12 gap-8 sm:gap-10 border-b border-smoke/10">
        <div className="col-span-2 md:col-span-5">
          <div className="text-[15px] font-bold tracking-tight mb-3">
            Competitive Programming Club
          </div>
          <p className="text-sm text-smoke/60 leading-relaxed max-w-[36ch]">
            The Competitive Programming Club at the Arab Academy for Science &
            Technology, Abu Qir branch. We train competitive programmers.
          </p>
        </div>

        <FooterCol
          label="Club"
          links={[
            { href: "/events", label: "Events" },
            { href: "/levels", label: "Levels" },
            { href: "/join", label: "Join Us" },
            { href: "/contact", label: "Contact" },
          ]}
        />
        <FooterCol
          label="Connect"
          links={[
            { href: "https://www.facebook.com/AASTCPClub", label: "Facebook", external: true },
            { href: "https://www.instagram.com/AASTCPClub", label: "Instagram", external: true },
            { href: "https://www.linkedin.com/company/aastcpclub", label: "LinkedIn", external: true },
          ]}
        />
        <FooterCol
          label="Legal"
          links={[
            { href: "/privacy", label: "Privacy Policy" },
            { href: "/terms", label: "Terms of Use" },
          ]}
        />
      </div>

      <div className="mx-auto max-w-[1240px] px-4 sm:px-6 py-6 flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between text-[12px] text-smoke/50">
        <div className="mono-label">© CPCLUB {new Date().getFullYear()}</div>
        <div className="flex items-center gap-4">
          <Link href="/privacy" className="hover:text-smoke transition-colors">Privacy</Link>
          <span className="text-smoke/20">·</span>
          <Link href="/terms" className="hover:text-smoke transition-colors">Terms</Link>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({
  label,
  links,
}: {
  label: string;
  links: { href: string; label: string; external?: boolean }[];
}) {
  return (
    <div className="md:col-span-2">
      <div className="mono-label text-smoke/40 mb-4">{label}</div>
      <ul className="space-y-2.5">
        {links.map((l) => (
          <li key={l.href}>
            {l.external ? (
              <a
                href={l.href}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[13px] text-smoke/80 hover:text-smoke transition-colors"
              >
                {l.label}
              </a>
            ) : (
              <Link
                href={l.href}
                className="text-[13px] text-smoke/80 hover:text-smoke transition-colors"
              >
                {l.label}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
