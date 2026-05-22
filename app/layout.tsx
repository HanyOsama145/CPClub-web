import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";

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

export const metadata: Metadata = {
  title: "CPClub",
  description:
    "The Competitive Programming Club at AAST Abu Qir — training students for ICPC, ECPC, and Codeforces rated rounds since 2022.",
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
        <Nav />
        <main className="flex-1">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
