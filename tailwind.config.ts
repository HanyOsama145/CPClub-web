import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        coral: "#F85858",
        green: "#8FE945",
        azure: "#3F5AD0",
        indigo: "#161B39",
        onyx: "#0B0C0B",
        smoke: "#F2F0EF",
      },
      fontFamily: {
        sans: ["var(--font-rubik)", "system-ui", "sans-serif"],
        mono: ["var(--font-dm-mono)", "ui-monospace", "monospace"],
      },
      borderRadius: {
        DEFAULT: "4px",
        sm: "2px",
        md: "6px",
        lg: "8px",
      },
      letterSpacing: {
        tightest: "-0.04em",
        tighter2: "-0.03em",
      },
    },
  },
  plugins: [],
};
export default config;
