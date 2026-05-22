import Link from "next/link";

export default function Footer() {
  return (
    <footer className="bg-onyx text-smoke">
      <div className="mx-auto max-w-[1240px] px-4 sm:px-6 py-12 sm:py-16 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-12 gap-8 sm:gap-10 border-b border-smoke/10">
        <div className="col-span-1 sm:col-span-2 md:col-span-6">
          <p className="text-sm text-smoke/60 leading-relaxed max-w-[36ch]">
            The Competitive Programming Club at the Arab Academy for Science &
            Technology, Abu Qir branch.
          </p>
          <p className="mt-6 mono-label text-smoke/40">EST · AAST ABU QIR</p>
        </div>

        <FooterCol
          label="Club"
          links={[
            { href: "/events", label: "Events & Contests" },
            { href: "/join", label: "Join Us" },
            { href: "/contact", label: "Contact" },
          ]}
        />
        <FooterCol
          label="Connect"
          links={[
            { href: "https://facebook.com", label: "Facebook", external: true },
            { href: "https://instagram.com", label: "Instagram", external: true },
            { href: "https://linkedin.com", label: "LinkedIn", external: true },
            { href: "mailto:cpc@aast.edu", label: "cpc@aast.edu" },
          ]}
        />
      </div>

      <div className="mx-auto max-w-[1240px] px-4 sm:px-6 py-6 flex flex-col md:flex-row gap-4 md:items-center md:justify-between text-[12px] text-smoke/50">
        <div className="mono-label">© {new Date().getFullYear()} CPC · AAST ABU QIR</div>
        <div className="mono-label">ALL VERDICTS RESERVED</div>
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
    <div className="md:col-span-3">
      <div className="mono-label text-smoke/40 mb-4">{label}</div>
      <ul className="space-y-2.5">
        {links.map((l) => (
          <li key={l.href}>
            {l.external ? (
              <a
                href={l.href}
                target="_blank"
                rel="noreferrer"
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
