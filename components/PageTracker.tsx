"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

// Fire-and-forget page-view ping on every route change.
export default function PageTracker() {
  const pathname = usePathname();
  useEffect(() => {
    if (!pathname) return;
    const t = setTimeout(() => {
      fetch("/api/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: pathname }),
        keepalive: true,
      }).catch(() => {});
    }, 300);
    return () => clearTimeout(t);
  }, [pathname]);
  return null;
}
