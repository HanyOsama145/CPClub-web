import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import PageTracker from "@/components/PageTracker";
import PresenceTracker from "@/components/PresenceTracker";
import CountdownGate from "@/components/CountdownGate";

const rubik = localFont({
  src: [
    { path: "../public/fonts/rubik-v31-latin-regular.woff2", weight: "400", style: "normal" },
    { path: "../public/fonts/rubik-v31-latin-500.woff2", weight: "500", style: "normal" },
    { path: "../public/fonts/rubik-v31-latin-700.woff2", weight: "700", style: "normal" },
    { path: "../public/fonts/rubik-v31-latin-900.woff2", weight: "900", style: "normal" },
  ],
  variable: "--font-rubik",
  display: "swap",
});

const dmMono = localFont({
  src: [
    { path: "../public/fonts/dm-mono-v16-latin-regular.woff2", weight: "400", style: "normal" },
    { path: "../public/fonts/dm-mono-v16-latin-500.woff2", weight: "500", style: "normal" },
  ],
  variable: "--font-dm-mono",
  display: "swap",
});

const SITE_URL = "https://www.cpclub.dev";
const SITE_DESC =
  "The Competitive Programming Club at AAST Abu Qir — we train students in problem solving and algorithms, growing from their first solved problem toward ECPC and beyond.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "CPClub — Competitive Programming Club at AAST",
    template: "%s — CPClub",
  },
  description: SITE_DESC,
  keywords: [
    "competitive programming",
    "CPClub",
    "AAST",
    "ICPC",
    "ECPC",
    "Codeforces",
    "Arab Academy",
  ],
  openGraph: {
    type: "website",
    url: SITE_URL,
    siteName: "CPClub",
    title: "CPClub — Competitive Programming Club at AAST",
    description: SITE_DESC,
    // OG/Twitter image is the static app/opengraph-image.png (auto-applied).
  },
  twitter: {
    card: "summary_large_image",
    title: "CPClub — Competitive Programming Club at AAST",
    description: SITE_DESC,
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon-96x96.png", sizes: "96x96", type: "image/png" },
    ],
    apple: "/apple-touch-icon.png",
  },
  manifest: "/site.webmanifest",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${rubik.variable} ${dmMono.variable}`}>
      <body className="font-sans bg-smoke text-onyx min-h-dvh flex flex-col">
        <CountdownGate>
          {children}
          <PageTracker />
          <PresenceTracker />
        </CountdownGate>
      </body>
    </html>
  );
}
