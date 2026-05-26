/* eslint-disable @next/next/no-img-element */
import ScrollHero from "@/components/ScrollHero";

export default function HomePage() {
  return (
    <>
      <ScrollHero />

      {/* POWERED BY — RIC only, centered */}
      <section className="bg-smoke border-t border-onyx/10">
        <div className="mx-auto max-w-[1240px] px-4 sm:px-6 py-14 sm:py-20 text-center">
          <div className="mono-label text-[14px] sm:text-[16px] font-bold tracking-widest text-onyx/80">POWERED BY</div>

          <a
            href="https://aast.edu/en/centers/ric/"
            target="_blank"
            rel="noreferrer"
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
