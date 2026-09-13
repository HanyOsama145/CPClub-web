"use client";

import { useId } from "react";

// Game-style achievement medallion — pure SVG, scales crisply at any size.
// Tiers rise through bronze → silver → gold → platinum; Climber uses real
// Codeforces rank colors; Journey milestones are brand blue.

const METALS: Record<string, [string, string]> = {
  bronze: ["#E7A84E", "#A9682A"],
  silver: ["#E6ECF2", "#8A94A1"],
  gold: ["#FBE08A", "#C9922A"],
  plat: ["#E7FBFF", "#5FAFC6"],
  blue: ["#5BB6EE", "#0071BC"],
  cfPupil: ["#93E093", "#3FA83F"],
  cfSpec: ["#4FD4C4", "#189E90"],
  cfExp: ["#7E93FF", "#3B54E0"],
  cfCM: ["#E39BEE", "#B23FC2"],
};
const TIER_METAL: Record<number, string> = { 0: "blue", 1: "bronze", 2: "silver", 3: "gold", 4: "plat" };
const CLIMB_METAL: Record<number, string> = { 1: "cfPupil", 2: "cfSpec", 3: "cfExp", 4: "cfCM" };

function glyph(category: string, id?: string): React.ReactNode {
  if (category === "journey") {
    if (id === "journey_first_solve") // bullseye
      return (<><circle cx="12" cy="12" r="8.5" fill="none" stroke="#fff" strokeWidth="2" /><circle cx="12" cy="12" r="4.4" fill="none" stroke="#fff" strokeWidth="2" /><circle cx="12" cy="12" r="1.4" fill="#fff" /></>);
    if (id === "journey_linked_cf") // link
      return (<g fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round"><path d="M9.5 14.5l5-5" /><path d="M11 7.2l1.6-1.6a3.6 3.6 0 015.1 5.1L16 12.3" /><path d="M13 16.8l-1.6 1.6a3.6 3.6 0 01-5.1-5.1L8 11.7" /></g>);
    // welcome aboard — planted pennant flag
    return (<><path d="M7 3.2v17.6" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" /><path d="M8 4l9 2.4-9 2.4z" fill="#fff" /></>);
  }
  switch (category) {
    case "on_fire": // flame
      return (<path d="M13 2.4c.3 2.6-1.8 3.7-1.8 6.2 0 1 .7 1.9 1.7 1.9 1.4 0 1.9-1.3 1.7-2.7 1.6 1.1 2.6 3 2.6 5.1a5.2 5.2 0 11-9.4-3.1c.2 1 .9 1.8 1.9 2 0-2.6 1.3-3.9 3.3-9.4z" fill="#fff" />);
    case "solver": // check
      return (<path d="M4 12.5l5 5 11-11" fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />);
    case "finisher": // checkered flag
      return (<><path d="M6 3v18" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" /><path d="M6.5 4.2h11.3l-2.2 4 2.2 4H6.5z" fill="#fff" /><path d="M9 4.2h2.7v2.6H9zM14.4 6.8h2.7v2.7h-2.7zM11.7 6.8h2.7v2.6h-2.7z" fill="rgba(0,0,0,.30)" /></>);
    case "climber": // mountain
      return (<><path d="M3 19l6-9 3.2 4L15 9l6 10z" fill="#fff" /><circle cx="15" cy="6.6" r="1.9" fill="#fff" /></>);
    case "contender": // star
      return (<path d="M12 2.6l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 16.7 6.6 19.6l1-6.1L3.2 9.1l6.1-.9z" fill="#fff" />);
    case "sprinter": // lightning
      return (<path d="M13.5 2L5 13.6h5.2L9.4 22 19 9.9h-5.6z" fill="#fff" />);
    case "duelist": // crossed swords
      return (<g fill="none" stroke="#fff" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round"><path d="M4 4l9.5 9.5" /><path d="M20 4l-9.5 9.5" /><path d="M14.5 12.5l3 3 1.5-1.5-3-3z" fill="#fff" /><path d="M9.5 12.5l-3 3L5 14l3-3z" fill="#fff" /><path d="M8 18l2 2" /><path d="M16 18l-2 2" /></g>);
    default:
      return (<circle cx="12" cy="12" r="7" fill="#fff" />);
  }
}

export default function BadgeMedal({
  category, tier, id, size = 92, locked = false,
}: { category: string; tier: number; id?: string; size?: number; locked?: boolean }) {
  const uid = useId().replace(/:/g, "");
  const metalKey = category === "climber" ? (CLIMB_METAL[tier] || "bronze") : (TIER_METAL[tier] ?? "gold");
  const [hi, lo] = METALS[metalKey] || METALS.gold;
  const coinOnly = size < 44; // tiny badges skip the ribbon tails

  const w = size;
  const h = coinOnly ? size : Math.round(size * 1.18);

  return (
    <svg width={w} height={h} viewBox={coinOnly ? "8 4 84 80" : "0 0 100 116"} xmlns="http://www.w3.org/2000/svg"
      style={{ display: "block", filter: locked ? "grayscale(1)" : undefined, opacity: locked ? 0.5 : 1 }}
      role="img" aria-label={`${category} badge`}>
      <defs>
        <linearGradient id={`r${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={hi} /><stop offset="1" stopColor={lo} />
        </linearGradient>
      </defs>
      {!coinOnly && (<>
        <path d="M34 70 L24 104 L38 96 L44 108 L52 74 Z" fill={lo} />
        <path d="M66 70 L76 104 L62 96 L56 108 L48 74 Z" fill={hi} />
      </>)}
      <circle cx="50" cy="44" r="40" fill={`url(#r${uid})`} />
      <circle cx="50" cy="44" r="40" fill="none" stroke="rgba(255,255,255,.5)" strokeWidth="1.4" />
      <circle cx="50" cy="44" r="33.5" fill="none" stroke="rgba(0,0,0,.18)" strokeWidth="2" />
      <circle cx="50" cy="44" r="32" fill="#171d3f" />
      <circle cx="50" cy="44" r="32" fill="none" stroke="rgba(255,255,255,.06)" strokeWidth="1" />
      <path d="M20 30a34 34 0 0 1 60 0z" fill="rgba(255,255,255,.10)" />
      <g transform="translate(50 44) scale(1.5) translate(-12 -12)">{glyph(category, id)}</g>
    </svg>
  );
}
