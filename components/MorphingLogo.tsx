"use client";

/* eslint-disable @next/next/no-img-element */
import { useEffect, useState } from "react";

const HERO_SIZE = 420;
const HERO_Y_OFFSET = 80; // px below viewport center; raise/lower to taste
const NAV_SIZE = 150; // matches the static nav logo in Nav.tsx
const NAV_HEIGHT = 112; // h-28 in Tailwind
const NAV_TOP = (NAV_HEIGHT - NAV_SIZE) / 2; // vertically center the (oversized) logo in the nav
const MORPH_DISTANCE = 220;
const CONTAINER_MAX = 1240;
const SIDE_PADDING = 24; // matches Tailwind px-6

export default function MorphingLogo() {
  const [progress, setProgress] = useState(0);
  const [vw, setVw] = useState(1280);
  const [vh, setVh] = useState(900);

  useEffect(() => {
    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        setProgress(
          Math.min(1, Math.max(0, window.scrollY / MORPH_DISTANCE)),
        );
      });
    };
    const onResize = () => {
      setVw(window.innerWidth);
      setVh(window.innerHeight);
      onScroll();
    };
    onResize();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  // smoothstep ease
  const t = progress * progress * (3 - 2 * progress);

  const size = HERO_SIZE + (NAV_SIZE - HERO_SIZE) * t;

  // Vertical: hero center of viewport (+ offset) → nav top
  const heroTop = (vh - HERO_SIZE) / 2 + HERO_Y_OFFSET;
  const top = heroTop + (NAV_TOP - heroTop) * t;

  // Horizontal:
  //   hero state = right edge of max-w container minus the logo (right-aligned)
  //   nav  state = left edge of max-w container (left-aligned)
  const containerRightOffset = Math.max(
    SIDE_PADDING,
    (vw - CONTAINER_MAX) / 2 + SIDE_PADDING,
  );
  const heroLeft = vw - containerRightOffset - size;
  const navLeft = Math.max(
    SIDE_PADDING,
    (vw - CONTAINER_MAX) / 2 + SIDE_PADDING,
  );
  const left = heroLeft + (navLeft - heroLeft) * t;

  return (
    <div
      aria-hidden
      className="fixed z-[60] pointer-events-none"
      style={{
        top,
        left,
        width: size,
        height: size,
        willChange: "top, left, width, height",
      }}
    >
      <img
        src="/CPClub Logo.png"
        alt="CPC"
        className="w-full h-full object-contain"
        draggable={false}
      />
    </div>
  );
}
