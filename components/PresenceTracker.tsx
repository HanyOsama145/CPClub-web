"use client";

import { useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { joinPresence } from "@/lib/presence";

// Announces this visitor on the shared presence channel with a coarse "kind"
// (guest / student / staff) — no identity is leaked.
export default function PresenceTracker() {
  useEffect(() => {
    let cancelled = false;
    (async () => {
      let kind: "guest" | "student" | "staff" = "guest";
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (session?.user) {
          const { data: staff } = await supabase.from("users").select("id").eq("id", session.user.id).maybeSingle();
          kind = staff ? "staff" : "student";
        }
      } catch { /* stay guest */ }
      if (!cancelled) joinPresence(kind);
    })();
    return () => { cancelled = true; };
  }, []);
  return null;
}
