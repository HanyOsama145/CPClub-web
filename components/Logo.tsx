type LogoProps = {
  mono?: boolean;
  size?: number;
};

// CPC node-graph wordmark. C, P, C sit as nodes connected by graph edges.
export default function Logo({ mono = false, size = 22 }: LogoProps) {
  const ink = mono ? "#F2F0EF" : "#161B39";
  const coral = "#F85858";
  const green = "#8FE945";

  return (
    <svg
      width={(size * 78) / 22}
      height={size}
      viewBox="0 0 78 22"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="CPC"
      role="img"
    >
      {/* graph edges between letter centers */}
      <line x1="9" y1="11" x2="39" y2="11" stroke={ink} strokeWidth="1" strokeDasharray="2 2.5" />
      <line x1="39" y1="11" x2="69" y2="11" stroke={ink} strokeWidth="1" strokeDasharray="2 2.5" />
      {/* outer node accents */}
      <circle cx="9" cy="3" r="1.6" fill={coral} />
      <circle cx="69" cy="3" r="1.6" fill={green} />

      {/* letters as nodes */}
      <text
        x="0"
        y="19"
        fontFamily="Rubik, sans-serif"
        fontWeight="900"
        fontSize="20"
        letterSpacing="-0.04em"
        fill={ink}
      >
        C
      </text>
      <text
        x="30"
        y="19"
        fontFamily="Rubik, sans-serif"
        fontWeight="900"
        fontSize="20"
        letterSpacing="-0.04em"
        fill={ink}
      >
        P
      </text>
      <text
        x="60"
        y="19"
        fontFamily="Rubik, sans-serif"
        fontWeight="900"
        fontSize="20"
        letterSpacing="-0.04em"
        fill={ink}
      >
        C
      </text>
    </svg>
  );
}
