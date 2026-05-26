"use client";

/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

const links = [
  { href: "/", label: "Home" },
  { href: "/levels", label: "Levels" },
  { href: "/events", label: "Events" },
  { href: "/join", label: "Join" },
  { href: "/contact", label: "Contact" },
];

export default function Nav() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header
      className="sticky top-0 z-40 border-b border-white/10 shadow-sm transition-all duration-300"
      style={{
        background: "rgba(22, 27, 57, 0.85)",
        backdropFilter: "blur(24px)",
        WebkitBackdropFilter: "blur(24px)",
      }}
    >
      {/* Mobile: flex row with logo left, hamburger right */}
      <div className="md:hidden mx-auto max-w-[1240px] px-4 sm:px-6 h-20 sm:h-24 flex items-center justify-between">
        <Link href="/" className="flex-shrink-0" aria-label="CPC home">
          <img
            src="/ric_white_cpc.png"
            alt="CPC"
            className="object-contain transition-transform duration-300 hover:scale-105 w-[140px] h-[75px] sm:w-[180px] sm:h-[97px]"
            draggable={false}
          />
        </Link>
        <button
          className="flex-shrink-0 w-11 h-11 grid place-items-center"
          onClick={() => setMobileOpen(!mobileOpen)}
          aria-label="Toggle menu"
        >
          {mobileOpen ? (
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" className="text-smoke">
              <line x1="4" y1="4" x2="16" y2="16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              <line x1="16" y1="4" x2="4" y2="16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          ) : (
            <div className="flex flex-col items-center justify-center gap-[5px]">
              <span className="block w-5 h-[2px] bg-smoke" />
              <span className="block w-5 h-[2px] bg-smoke" />
              <span className="block w-5 h-[2px] bg-smoke" />
            </div>
          )}
        </button>
      </div>

      {/* Desktop: 3-col grid with centered nav */}
      <div className="hidden md:grid mx-auto max-w-[1240px] px-6 h-32 grid-cols-[1fr_auto_1fr] items-center gap-6">
        <Link href="/" className="justify-self-start" aria-label="CPC home">
          <img
            src="/ric_white_cpc.png"
            alt="CPC"
            className="object-contain transition-transform duration-300 hover:scale-105 w-[260px] h-[140px]"
            draggable={false}
          />
        </Link>

        <nav className="flex items-center gap-1 justify-self-center">
          {links.map((l) => {
            const active =
              l.href === "/" ? pathname === "/" : pathname.startsWith(l.href);
            return (
              <Link
                key={l.href}
                href={l.href}
                className="relative px-4 py-2.5 text-[15px] font-medium tracking-wide transition-all rounded-full group overflow-hidden"
              >
                <span
                  className={
                    active
                      ? "text-smoke"
                      : "text-smoke/70 group-hover:text-smoke transition-colors"
                  }
                >
                  {l.label}
                </span>
                {active && (
                  <motion.span
                    layoutId="nav-active"
                    className="absolute inset-0 bg-white/10 rounded-full"
                    transition={{
                      type: "spring",
                      stiffness: 400,
                      damping: 30,
                    }}
                  />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Dashboard / Sign In link */}
        <div className="justify-self-end">
          <Link
            href="/signin"
            className="flex items-center gap-2 px-6 py-2.5 text-[14px] font-semibold tracking-wide text-[#161b39] bg-white hover:bg-white/90 rounded-full shadow-[0_0_15px_rgba(255,255,255,0.1)] hover:-translate-y-0.5 transition-all duration-300"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
            Sign In
          </Link>
        </div>
      </div>

      {/* Mobile menu */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.nav
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.25, 0.1, 0.25, 1] }}
            className="md:hidden overflow-hidden border-t border-smoke/10"
          >
            <div className="px-4 sm:px-6 py-4 flex flex-col gap-1">
              {links.map((l, i) => {
                const active =
                  l.href === "/" ? pathname === "/" : pathname.startsWith(l.href);
                return (
                  <motion.div
                    key={l.href}
                    initial={{ opacity: 0, x: -12 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.05, duration: 0.25 }}
                  >
                    <Link
                      href={l.href}
                      onClick={() => setMobileOpen(false)}
                      className={[
                        "block px-3 py-3 text-[16px] font-medium tracking-tight rounded-[4px] transition-colors",
                        active
                          ? "bg-smoke/10 text-smoke"
                          : "text-smoke/70 hover:text-smoke hover:bg-smoke/[0.06]",
                      ].join(" ")}
                    >
                      {l.label}
                    </Link>
                  </motion.div>
                );
              })}
              <motion.div
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: links.length * 0.05, duration: 0.25 }}
              >
                <Link
                  href="/signin"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center justify-center gap-2 px-3 py-3 mt-2 text-[16px] font-semibold tracking-wide text-[#161b39] bg-white rounded-full transition-all active:scale-95"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                  Sign In
                </Link>
              </motion.div>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
