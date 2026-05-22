import ContactForm from "@/components/ContactForm";

export default function ContactPage() {
  return (
    <>
      <section className="bg-indigo text-smoke border-b border-[rgba(242,240,239,0.08)]">
        <div className="mx-auto max-w-[1240px] px-4 sm:px-6 pt-12 sm:pt-16 pb-10 sm:pb-12">
          <div className="mono-label text-smoke/50 mb-6">§ CONTACT</div>
          <div className="grid grid-cols-12 gap-6 items-end">
            <h1 className="col-span-12 md:col-span-9 text-[clamp(36px,6vw,72px)] font-black leading-[0.90] tracking-tightest">
              Send us
              <br />
              <span className="text-smoke/40">a message.</span>
            </h1>
            <p className="col-span-12 md:col-span-3 text-sm text-smoke/70 leading-relaxed md:border-l border-[rgba(242,240,239,0.14)] md:pl-5">
              Sponsorships, collaborations, ECPC mirroring requests, or just a
              question about training — we answer within 48h.
            </p>
          </div>
        </div>
      </section>

      <section className="bg-smoke">
        <div className="mx-auto max-w-[1240px] px-4 sm:px-6 py-12 sm:py-20 grid grid-cols-12 gap-8 sm:gap-10">
          {/* Left: info */}
          <aside className="col-span-12 md:col-span-5">
            <InfoBlock label="EMAIL">
              <a
                href="mailto:cpc@aast.edu"
                className="text-[18px] sm:text-[22px] font-medium hover:underline underline-offset-4 break-all"
              >
                cpc@aast.edu
              </a>
            </InfoBlock>

            <InfoBlock label="LOCATION">
              <div className="text-[15px] leading-relaxed">
                Arab Academy for Science & Technology
                <br />
                Abu Qir Branch · Lab B2 / RIC
                <br />
                Alexandria, Egypt
              </div>
            </InfoBlock>

            <InfoBlock label="OFFICE HOURS">
              <div className="text-[15px] leading-relaxed">
                Sunday — Thursday
                <br />
                14:00 — 18:00 EET
              </div>
            </InfoBlock>

            <InfoBlock label="SOCIAL">
              <div className="flex flex-wrap gap-2">
                {socials.map((s) => (
                  <a
                    key={s.label}
                    href={s.href}
                    target="_blank"
                    rel="noreferrer"
                    className="mono-label px-2 py-1 bg-white border border-onyx/15 rounded-[4px] hover:bg-onyx hover:text-smoke transition-colors"
                  >
                    {s.label}
                  </a>
                ))}
              </div>
            </InfoBlock>

            <InfoBlock label="SUPPORTED BY">
              <a
                href="https://aast.edu/en/centers/ric/"
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-3 group"
              >
                <span className="w-10 h-10 grid place-items-center bg-indigo text-smoke mono-label text-[10px] rounded-[4px]">
                  RIC
                </span>
                <span className="text-[13px] text-onyx/70 leading-tight group-hover:text-onyx transition-colors">
                  Regional Informatics Center
                  <br />
                  <span className="text-onyx/40">AAST Abu Qir</span>
                </span>
              </a>
            </InfoBlock>
          </aside>

          {/* Right: form */}
          <div className="col-span-12 md:col-span-7 md:border-l md:border-onyx/10 md:pl-10">
            <div className="mono-label text-onyx/50 mb-6">§ SEND A MESSAGE</div>
            <ContactForm />
          </div>
        </div>
      </section>
    </>
  );
}

function InfoBlock({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="py-6 border-b border-onyx/10 first:pt-0 first:border-t-0">
      <div className="mono-label text-onyx/40 mb-3">{label}</div>
      {children}
    </div>
  );
}

const socials = [
  { label: "FACEBOOK", href: "https://facebook.com" },
  { label: "INSTAGRAM", href: "https://instagram.com" },
  { label: "LINKEDIN", href: "https://linkedin.com" },
];
