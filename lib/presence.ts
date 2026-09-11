"use client";

import { supabase } from "./supabase";

// A single shared realtime presence channel per browser tab.
// Both PresenceTracker (which announces "I'm here") and AdminAnalytics
// (which reads who's online) use this — never two subscriptions to the
// same channel, which Supabase forbids.

type Kind = "guest" | "student" | "staff";

let channel: ReturnType<typeof supabase.channel> | null = null;
let state: Record<string, { kind?: string }[]> = {};
const listeners = new Set<() => void>();

/** Join the presence channel once per tab, announcing our coarse role. */
export function joinPresence(kind: Kind) {
  if (channel) return;
  const key = crypto.randomUUID();
  channel = supabase.channel("online-presence", { config: { presence: { key } } });
  const sync = () => {
    state = (channel!.presenceState() as Record<string, { kind?: string }[]>) || {};
    listeners.forEach((l) => l());
  };
  channel
    .on("presence", { event: "sync" }, sync)
    .on("presence", { event: "join" }, sync)
    .on("presence", { event: "leave" }, sync)
    .subscribe(async (status) => {
      if (status === "SUBSCRIBED") {
        try { await channel!.track({ kind, at: Date.now() }); } catch { /* ignore */ }
      }
    });
}

/** Current online counts, derived from presence state. */
export function getPresenceCounts() {
  let total = 0, students = 0, staff = 0, guests = 0;
  Object.values(state).forEach((arr) =>
    arr.forEach((p) => {
      total++;
      if (p.kind === "student") students++;
      else if (p.kind === "staff") staff++;
      else guests++;
    })
  );
  return { total, students, staff, guests };
}

/** Subscribe to presence changes; returns an unsubscribe function. */
export function onPresenceChange(cb: () => void) {
  listeners.add(cb);
  return () => { listeners.delete(cb); };
}
