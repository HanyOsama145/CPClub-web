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
      className="sticky top-0 z-40 border-b border-smoke/10"
      style={{
        background: "rgba(22, 27, 57, 0.82)",
        backdropFilter: "blur(16px) saturate(1.6)",
        WebkitBackdropFilter: "blur(16px) saturate(1.6)",
      }}
    >
      <div className="mx-auto max-w-[1240px] px-6 h-32 grid grid-cols-[1fr_auto_1fr] items-center gap-6">
        {/* LEFT -- logo */}
        <Link href="/" className="justify-self-start" aria-label="CPC home">
          <img
            src="/ric_white_cpc.png"
            alt="CPC"
            className="object-contain transition-transform duration-300 hover:scale-105"
            style={{ width: 260, height: 140 }}
            draggable={false}
          />
        </Link>

        {/* CENTER -- nav links (desktop) */}
        <nav className="hidden md:flex items-center gap-1 justify-self-center">
          {links.map((l) => {
            const active =
              l.href === "/" ? pathname === "/" : pathname.startsWith(l.href);
            return (
              <Link
                key={l.href}
                href={l.href}
                className="relative px-3.5 py-2 text-[15px] font-medium tracking-tight transition-colors rounded-[4px] group"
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
                    className="absolute inset-0 bg-smoke/10 rounded-[4px]"
                    transition={{
                      type: "spring",
                      stiffness: 380,
                      damping: 30,
                    }}
                  />
                )}
              </Link>
            );
          })}
        </nav>

        {/* RIGHT -- mobile menu button */}
        <div className="justify-self-end flex items-center">
          <button
            className="md:hidden w-10 h-10 flex flex-col items-center justify-center gap-1.5"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Toggle menu"
          >
            <motion.span
              className="block w-5 h-[1.5px] bg-smoke"
              animate={mobileOpen ? { rotate: 45, y: 4.5 } : { rotate: 0, y: 0 }}
              transition={{ duration: 0.2 }}
            />
            <motion.span
              className="block w-5 h-[1.5px] bg-smoke"
              animate={mobileOpen ? { opacity: 0 } : { opacity: 1 }}
              transition={{ duration: 0.15 }}
            />
            <motion.span
              className="block w-5 h-[1.5px] bg-smoke"
              animate={mobileOpen ? { rotate: -45, y: -4.5 } : { rotate: 0, y: 0 }}
              transition={{ duration: 0.2 }}
            />
          </button>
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
            <div className="px-6 py-4 flex flex-col gap-1">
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
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
