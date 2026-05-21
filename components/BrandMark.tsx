/* eslint-disable @next/next/no-img-element */
type Props = {
  variant?: "light" | "dark"; // light = use on dark bg (inverted), dark = use on light bg (as-is)
  size?: number;
  className?: string;
};

// Real CPC logo from /public/CPClub Logo.png
// The PNG is black-on-transparent with significant whitespace.
// We render via <img> and invert it on dark surfaces.
export default function BrandMark({
  variant = "dark",
  size = 32,
  className = "",
}: Props) {
  return (
    <img
      src="/CPClub Logo.png"
      alt="CPC"
      width={size}
      height={size}
      style={{
        width: size,
        height: size,
        objectFit: "contain",
        filter: variant === "light" ? "invert(1) brightness(1.4)" : "none",
      }}
      className={className}
      draggable={false}
    />
  );
}
