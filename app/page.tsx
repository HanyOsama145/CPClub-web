/* eslint-disable @next/next/no-img-element */
import ScrollHero from "@/components/ScrollHero";

export default function HomePage() {
  return (
    <>
      <ScrollHero />

      {/* POWERED BY — RIC only, centered */}
      <section className="bg-smoke border-t border-onyx/10">
        <div className="mx-auto max-w-[1240px] px-4 sm:px-6 py-14 sm:py-20 text-center">
          <div className="mono-label text-onyx/50">POWERED BY</div>

          <a
            href="https://aast.edu/en/centers/ric/"
            target="_blank"
            rel="noreferrer"
            className="mt-10 inline-block group"
          >
            <img
              src="/RIC-blackk.PNG"
              alt="Regional Informatics Center · AAST"
              className="h-28 sm:h-40 md:h-56 w-auto object-contain mx-auto opacity-90 group-hover:opacity-100 transition-opacity"
              draggable={false}
            />
          </a>

          <div className="mt-6 mono-label text-onyx/40">
            REGIONAL INFORMATICS CENTER · AAST ABU QIR
          </div>
        </div>
      </section>
    </>
  );
}
