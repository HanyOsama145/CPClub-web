"use client";

/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useRef } from "react";
import {
  motion,
  useScroll,
  useTransform,
  useInView,
} from "framer-motion";

type Fact = { value: string; label: string };

type Chapter = {
  word: string;
  tag: string;
  copy: string;
  bg: "smoke" | "indigo";
  fg: "onyx" | "smoke";
  logoSide: "left" | "right";
  tint: "coral" | "smoke" | "green";
  logoSrc: string;
  cropPos: string;
  cropSize: string;
  facts: Fact[];
  link: { href: string; text: string };
};

const chapters: Chapter[] = [
  {
    word: "Competitive",
    tag: "NODE · 01",
    copy: "Structured training designed to build competitive programmers from the ground up. Learn how to think under pressure, solve efficiently, and approach problems with a contest mindset.",
    bg: "smoke",
    fg: "onyx",
    logoSide: "left",
    tint: "coral",
    logoSrc: "/logo_CPC_black.png",
    cropPos: "40% 25%",
    cropSize: "430%",
    facts: [
      { value: "3", label: "Competitive Levels" },
      { value: "50+", label: "Training Sessions" },
      { value: "1000+", label: "Problems Solved" },
    ],
    link: { href: "/events", text: "View Schedule" },
  },
  {
    word: "Programming",
    tag: "NODE · 02",
    copy: "Master algorithms, data structures, and advanced problem-solving techniques through practical sessions and guided practice built for real contests.",
    bg: "indigo",
    fg: "smoke",
    logoSide: "right",
    tint: "smoke",
    logoSrc: "/logo_CPC.png",
    cropPos: "115% 48%",
    cropSize: "125%",
    facts: [
      { value: "20+", label: "Topics Covered" },
      { value: "100+", label: "Practice Problems" },
      { value: "Advanced", label: "Problem Solving Track" },
    ],
    link: { href: "/levels", text: "See Curriculum" },
  },
  {
    word: "Club",
    tag: "NODE · 03",
    copy: "A student community focused on growth, teamwork, and competitive programming. Whether you're a beginner or experienced contestant, CPC gives you the environment to improve and compete.",
    bg: "smoke",
    fg: "onyx",
    logoSide: "left",
    tint: "green",
    logoSrc: "/logo_CPC_black.png",
    cropPos: "38% 72%",
    cropSize: "430%",
    facts: [
      { value: "600+", label: "Students Trained" },
      { value: "6", label: "Seasons Running" },
      { value: "Multiple", label: "Contest Teams Formed" },
    ],
    link: { href: "/join", text: "Join the Club" },
  },
];

export default function ScrollHero() {
  return (
    <>
      <IntroSection />
      {chapters.map((c, i) => (
        <ChapterSection key={i} chapter={c} index={i + 1} />
      ))}
    </>
  );
}

/* ── intro ─────────────────────────────────────────────────────────── */

function IntroSection() {
  const ref = useRef<HTMLElement>(null);
  const isInView = useInView(ref, { once: true, margin: "-10% 0px" });

  const heroWords = ["We", "train", "competitive", "programmers"];

  return (
    <section
      ref={ref}
      className="relative w-full bg-indigo text-smoke overflow-hidden"
    >
      <div
        className="absolute inset-0 bg-cover bg-center pointer-events-none"
        style={{ backgroundImage: "url(/hero.jpg)" }}
        aria-hidden
      />
      <div
        className="absolute inset-0 pointer-events-none"
        style={{ backgroundColor: "rgba(22, 27, 57, 0.78)" }}
        aria-hidden
      />
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "linear-gradient(to right, rgba(22,27,57,0.85) 0%, rgba(22,27,57,0.55) 55%, rgba(22,27,57,0.30) 100%)",
        }}
        aria-hidden
      />
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "linear-gradient(to bottom, rgba(22,27,57,0.55) 0%, rgba(22,27,57,0) 25%, rgba(22,27,57,0) 70%, rgba(22,27,57,0.7) 100%)",
        }}
        aria-hidden
      />

      <div className="relative mx-auto max-w-[1240px] px-4 sm:px-6 w-full py-16 sm:py-24 md:py-40">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-10 md:gap-16 items-center">
          <div>
            <motion.div
              className="mono-label text-smoke/40 mb-5"
              initial={{ opacity: 0, y: 12 }}
              animate={isInView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.6, delay: 0.1 }}
            >
              COMPETITIVE PROGRAMMING CLUB · AAST
            </motion.div>

            <h1 className="text-[clamp(36px,5vw,64px)] font-black leading-[0.95] tracking-tightest">
              {heroWords.map((word, i) => {
                const isLast = i === heroWords.length - 1;
                return (
                  <span
                    key={i}
                    // pb/-mb give the clip box room for descenders (p, g) so
                    // they aren't cropped; the last word drops its right margin
                    // so the coral dot hugs it like a real period.
                    className={`inline-block overflow-hidden pb-[0.18em] -mb-[0.18em] ${isLast ? "" : "mr-[0.28em]"}`}
                  >
                    <motion.span
                      className="inline-block"
                      initial={{ y: "110%", opacity: 0 }}
                      animate={isInView ? { y: "0%", opacity: 1 } : {}}
                      transition={{
                        duration: 0.65,
                        delay: 0.25 + i * 0.1,
                        ease: [0.25, 0.1, 0.25, 1],
                      }}
                    >
                      {word}
                    </motion.span>
                    {i === 1 && <br />}
                  </span>
                );
              })}
              <motion.span
                className="text-coral inline-block align-baseline"
                initial={{ opacity: 0, scale: 0 }}
                animate={isInView ? { opacity: 1, scale: 1 } : {}}
                transition={{ duration: 0.4, delay: 0.85, ease: "backOut" }}
              >
                .
              </motion.span>
            </h1>

            <motion.p
              className="mt-6 text-[16px] md:text-[18px] font-medium text-smoke/95 leading-relaxed max-w-[52ch]"
              initial={{ opacity: 0, y: 20 }}
              animate={isInView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.7, delay: 0.7 }}
            >
              Building the next generation of competitive programmers. From your
              first solved problem to advanced contest preparation, CPClub
              provides the training, practice, and community to help you compete
              with confidence.
            </motion.p>

            <motion.div
              className="mt-8"
              initial={{ opacity: 0, y: 16 }}
              animate={isInView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.6, delay: 0.9 }}
            >
              <Link
                href="/levels"
                className="group inline-flex items-center gap-3 px-6 py-3 bg-smoke text-indigo text-[14px] font-medium rounded-[4px] hover:bg-white transition-colors"
              >
                Explore levels
                <span className="font-mono transition-transform group-hover:translate-x-0.5">
                  →
                </span>
              </Link>
            </motion.div>
          </div>

          <motion.div
            className="flex items-center justify-center"
            initial={{ opacity: 0, scale: 0.85 }}
            animate={isInView ? { opacity: 1, scale: 1 } : {}}
            transition={{ duration: 0.8, delay: 0.3, ease: [0.25, 0.1, 0.25, 1] }}
          >
            <img
              src="/CPClub Logo.png"
              alt="CPC"
              className="object-contain w-[200px] h-[200px] sm:w-[280px] sm:h-[280px] md:w-[340px] md:h-[340px] lg:w-[400px] lg:h-[400px]"
              draggable={false}
            />
          </motion.div>
        </div>
      </div>

    </section>
  );
}

/* ── chapter ───────────────────────────────────────────────────────── */

function ChapterSection({
  chapter,
  index,
}: {
  chapter: Chapter;
  index: number;
}) {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });

  // letter wipes in from its side
  const clipFrom =
    chapter.logoSide === "left"
      ? ["inset(0 100% 0 0)", "inset(0 0% 0 0)"]
      : ["inset(0 0 0 100%)", "inset(0 0 0 0%)"];
  const clipLogo = useTransform(scrollYProgress, [0.05, 0.35], clipFrom);
  const opacityLogo = useTransform(scrollYProgress, [0.03, 0.3], [0, 1]);

  // text slides up
  const translateText = useTransform(scrollYProgress, [0.1, 0.35], [40, 0]);
  const opacityText = useTransform(scrollYProgress, [0.1, 0.3], [0, 1]);

  const isDark = chapter.bg === "indigo";
  const bgClass = isDark ? "bg-indigo" : "bg-smoke";
  const fgClass = isDark ? "text-smoke" : "text-onyx";
  const borderClass = isDark
    ? "border-[rgba(242,240,239,0.08)]"
    : "border-onyx/10";
  const mutedClass = isDark ? "text-smoke/90 font-medium" : "text-onyx/85 font-medium";
  const mutedSoftClass = isDark ? "text-smoke/70 font-medium" : "text-onyx/70 font-medium";
  const factBorder = isDark
    ? "border-[rgba(242,240,239,0.10)]"
    : "border-onyx/10";

  const tintAccent =
    chapter.tint === "coral"
      ? "bg-coral"
      : chapter.tint === "green"
        ? "bg-green"
        : "bg-smoke/40";
  const tintText =
    chapter.tint === "coral"
      ? "text-coral"
      : chapter.tint === "green"
        ? "text-green"
        : isDark
          ? "text-smoke"
          : "text-onyx";

  const linkStyle = isDark
    ? "border-smoke/25 text-smoke hover:bg-smoke/10"
    : "border-onyx/20 text-onyx hover:bg-onyx/[0.06]";

  const logoBlock = (
    <motion.div
      className="flex items-center justify-center"
      style={{ clipPath: clipLogo, opacity: opacityLogo }}
    >
      <div
        className="w-[220px] h-[220px] md:w-[340px] md:h-[340px] lg:w-[400px] lg:h-[400px] rounded-[8px]"
        style={{
          backgroundImage: `url(${chapter.logoSrc})`,
          backgroundSize: chapter.cropSize,
          backgroundPosition: chapter.cropPos,
          backgroundRepeat: "no-repeat",
        }}
        aria-hidden
      />
    </motion.div>
  );

  const textBlock = (
    <motion.div
      className="flex flex-col justify-center"
      style={{ y: translateText, opacity: opacityText }}
    >
      <h2 className="text-[clamp(32px,4.5vw,56px)] font-black leading-[0.92] tracking-tightest">
        {chapter.word}
        <span className="text-coral">.</span>
      </h2>
      <div className={["w-14 h-[2px] mt-5 mb-5", tintAccent].join(" ")} />
      <p
        className={[
          "text-[15px] md:text-[16px] leading-relaxed max-w-[48ch]",
          mutedClass,
        ].join(" ")}
      >
        {chapter.copy}
      </p>

      {/* facts row */}
      <div className={["mt-6 sm:mt-8 grid grid-cols-3 border-t pt-5 sm:pt-6 gap-3 sm:gap-4", factBorder].join(" ")}>
        {chapter.facts.map((f) => (
          <div key={f.label} className="flex flex-col">
            <span
              className={[
                "text-[18px] sm:text-[20px] md:text-[24px] font-black leading-none tracking-tightest",
                tintText,
              ].join(" ")}
            >
              {f.value}
            </span>
            <span className={["mono-label mt-1 sm:mt-1.5 text-[10px] sm:text-[12px]", mutedSoftClass].join(" ")}>
              {f.label}
            </span>
          </div>
        ))}
      </div>

      {/* CTA */}
      <div className="mt-8">
        <Link
          href={chapter.link.href}
          className={[
            "group inline-flex items-center gap-2 px-4 py-2.5 border text-[13px] font-medium rounded-[4px] transition-colors",
            linkStyle,
          ].join(" ")}
        >
          {chapter.link.text}
          <span className="font-mono transition-transform group-hover:translate-x-0.5">
            →
          </span>
        </Link>
      </div>
    </motion.div>
  );

  return (
    <section
      ref={ref}
      className={[
        "relative w-full overflow-hidden border-t",
        bgClass,
        fgClass,
        borderClass,
      ].join(" ")}
    >
      {/* subtle dot grid on dark sections */}
      {isDark && (
        <div className="absolute inset-0 grid-bg pointer-events-none" aria-hidden />
      )}


      <div className="relative mx-auto max-w-[1240px] px-4 sm:px-6 w-full py-16 sm:py-24 md:py-36">
        <div className="w-full grid grid-cols-1 md:grid-cols-2 gap-10 md:gap-16 items-center">
          {chapter.logoSide === "left" ? (
            <>
              {logoBlock}
              {textBlock}
            </>
          ) : (
            <>
              {textBlock}
              {logoBlock}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
