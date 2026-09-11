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
        // Dashboard / CPC brand colors
        primary: {
          DEFAULT: '#0071BC',
          dark: '#2E3192',
          navy: '#1B1464',
          light: '#29ABE2',
        },
        secondary: {
          DEFAULT: '#29ABE2',
          cyan: '#29ABE2',
          teal: '#00A99D',
          green: '#39B54A',
        },
        accent: {
          DEFAULT: '#ED1C24',
          red: '#ED1C24',
          orange: '#F15A24',
          yellow: '#FCEE21',
        },
        success: {
          DEFAULT: '#39B54A',
          light: '#E8F5E9',
        },
        warning: {
          DEFAULT: '#F7931E',
          light: '#FFF3E0',
        },
        error: {
          DEFAULT: '#ED1C24',
          light: '#FFEBEE',
        },
        dark: {
          bg: '#080c1f',
          card: '#0f1328',
          elevated: '#161b35',
          border: '#1e2445',
          text: '#EEF0F6',
          muted: '#AAB2C8',
        },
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
      boxShadow: {
        'glow-sm': '0 0 15px rgba(0, 113, 188, 0.1)',
        'glow-md': '0 0 30px rgba(0, 113, 188, 0.15), 0 0 60px rgba(0, 113, 188, 0.05)',
        'glow-lg': '0 0 40px rgba(0, 113, 188, 0.2), 0 0 80px rgba(41, 171, 226, 0.1)',
        'card': '0 4px 24px -2px rgba(0, 0, 0, 0.3)',
        'card-hover': '0 8px 40px -4px rgba(0, 0, 0, 0.4), 0 0 0 1px rgba(255, 255, 255, 0.05)',
      },
      backgroundImage: {
        'gradient-primary': 'linear-gradient(135deg, #0071BC 0%, #2E3192 100%)',
        'gradient-secondary': 'linear-gradient(135deg, #29ABE2 0%, #00A99D 100%)',
      },
    },
  },
  plugins: [],
};
export default config;
