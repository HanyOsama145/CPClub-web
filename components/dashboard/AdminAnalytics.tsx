"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/AuthContext";
import { joinPresence, getPresenceCounts, onPresenceChange } from "@/lib/presence";

interface Summary {
  registered_students: number;
  coaches: number;
  active_members: number;
  views_total: number;
  views_today: number;
  views_7d: number;
  views_30d: number;
  unique_7d: number;
  unique_30d: number;
  daily: { d: string; views: number; visitors: number }[];
  top_pages: { path: string; views: number }[];
  top_countries: { country: string; views: number }[];
}
interface Online { total: number; students: number; staff: number; guests: number; }

export default function AdminAnalytics() {
  const { userProfile } = useAuth();
  const isSuperAdmin = userProfile?.is_super_admin === true;

  const [summary, setSummary] = useState<Summary | null>(null);
  const [online, setOnline] = useState<Online>({ total: 0, students: 0, staff: 0, guests: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    const { data, error: err } = await supabase.rpc("admin_analytics");
    if (err) setError(err.message);
    else setSummary(data as Summary);
    setLoading(false);
  };

  useEffect(() => {
    if (!isSuperAdmin) { setLoading(false); return; }
    load();
    const iv = setInterval(load, 30000); // refresh traffic numbers every 30s

    // Live presence — read from the single shared channel (PresenceTracker owns it).
    joinPresence("staff");
    const recount = () => setOnline(getPresenceCounts());
    recount();
    const off = onPresenceChange(recount);

    return () => { clearInterval(iv); off(); };
  }, [isSuperAdmin]);

  const maxDaily = useMemo(() => Math.max(1, ...(summary?.daily.map(d => d.views) || [1])), [summary]);

  if (!isSuperAdmin) {
    return (
      <div className="p-8 flex items-center justify-center">
        <div className="text-center p-8 glass-card border border-error/20 rounded-2xl max-w-md">
          <div className="text-3xl mb-3">🔒</div>
          <h2 className="text-xl font-bold text-dark-text mb-2">Super Admins only</h2>
          <p className="text-dark-muted">Website analytics are restricted to super admins.</p>
        </div>
      </div>
    );
  }

  const Stat = ({ label, value, sub, accent }: { label: string; value: React.ReactNode; sub?: string; accent?: string }) => (
    <div className="glass-card border border-dark-border/40 rounded-2xl p-5">
      <div className="text-[11px] text-dark-muted uppercase tracking-wider font-bold">{label}</div>
      <div className={`text-[28px] font-black mt-1.5 leading-none ${accent ? "" : "text-dark-text"}`} style={accent ? { color: accent } : undefined}>{value}</div>
      {sub && <div className="text-[11px] text-dark-muted mt-1.5">{sub}</div>}
    </div>
  );

  return (
    <div className="p-6 md:p-8 max-w-6xl mx-auto space-y-8">
      <div>
        <h1 className="text-3xl font-black text-dark-text tracking-tight mb-2">Analytics</h1>
        <p className="text-dark-muted">Live presence, registrations, and website traffic. Super-admin only.</p>
      </div>

      {error && <div className="p-3 rounded-lg text-sm bg-error/10 text-error border border-error/20">{error}</div>}

      {/* Live now */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <span className="relative flex h-2.5 w-2.5"><span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-success opacity-75" /><span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-success" /></span>
          <h2 className="text-lg font-bold text-dark-text">Online right now</h2>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="glass-card border border-dark-border/40 rounded-2xl p-5">
            <div className="text-[11px] text-dark-muted uppercase tracking-wider font-bold">On the site</div>
            <div className="text-[32px] font-black mt-1.5 leading-none text-success">{online.total}</div>
            <div className="text-[11px] text-dark-muted mt-1.5">people right now</div>
          </div>
          <Stat label="Students online" value={online.students} accent="#29ABE2" />
          <Stat label="Staff online" value={online.staff} accent="#F7931E" />
          <Stat label="Guests online" value={online.guests} />
        </div>
      </div>

      {/* Registrations */}
      <div>
        <h2 className="text-lg font-bold text-dark-text mb-3">Registrations</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
          <Stat label="Registered students" value={loading ? "…" : summary?.registered_students ?? 0} accent="#29ABE2" />
          <Stat label="Active members (season)" value={loading ? "…" : summary?.active_members ?? 0} accent="#39B54A" />
          <Stat label="Coaches & admins" value={loading ? "…" : summary?.coaches ?? 0} accent="#F7931E" />
        </div>
      </div>

      {/* Traffic */}
      <div>
        <h2 className="text-lg font-bold text-dark-text mb-3">Website traffic</h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-4">
          <Stat label="Views today" value={loading ? "…" : summary?.views_today ?? 0} accent="#29ABE2" />
          <Stat label="Views (7 days)" value={loading ? "…" : summary?.views_7d ?? 0} />
          <Stat label="Unique visitors (7d)" value={loading ? "…" : summary?.unique_7d ?? 0} accent="#39B54A" />
          <Stat label="Total views (all time)" value={loading ? "…" : summary?.views_total ?? 0} />
        </div>

        {/* 14-day chart */}
        <div className="glass-card border border-dark-border/40 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-dark-text">Last 14 days</h3>
            <div className="text-[11px] text-dark-muted">{summary?.unique_30d ?? 0} unique visitors in 30 days</div>
          </div>
          <div className="flex items-stretch gap-1.5 h-40">
            {(summary?.daily || []).map((d, i) => (
              <div key={i} className="flex-1 h-full flex flex-col group">
                {/* Bar track fills the column height so the bar's % scales correctly */}
                <div className="flex-1 flex items-end min-h-0">
                  <div
                    className="w-full rounded-t-md bg-[#0071BC] group-hover:bg-[#29ABE2] transition-colors relative"
                    style={{ height: `${Math.max((d.views / maxDaily) * 100, d.views > 0 ? 6 : 0)}%` }}
                  >
                    <div className="absolute -top-6 left-1/2 -translate-x-1/2 text-[10px] font-bold text-dark-text opacity-0 group-hover:opacity-100 whitespace-nowrap">{d.views}</div>
                  </div>
                </div>
                <span className="mt-1.5 text-center text-[9px] text-dark-muted whitespace-nowrap">{d.d.split(" ")[1]}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Top pages + countries */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-4">
          <div className="glass-card border border-dark-border/40 rounded-2xl p-5">
            <h3 className="text-sm font-bold text-dark-text mb-3">Top pages (30 days)</h3>
            <div className="space-y-2">
              {(summary?.top_pages || []).length === 0 && <div className="text-[13px] text-dark-muted">No data yet.</div>}
              {(summary?.top_pages || []).map((p) => (
                <div key={p.path} className="flex items-center justify-between text-[13px]">
                  <span className="text-dark-text font-medium truncate mr-3">{p.path}</span>
                  <span className="text-dark-muted font-bold shrink-0">{p.views}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="glass-card border border-dark-border/40 rounded-2xl p-5">
            <h3 className="text-sm font-bold text-dark-text mb-3">Top countries (30 days)</h3>
            <div className="space-y-2">
              {(summary?.top_countries || []).length === 0 && <div className="text-[13px] text-dark-muted">No data yet.</div>}
              {(summary?.top_countries || []).map((c) => (
                <div key={c.country} className="flex items-center justify-between text-[13px]">
                  <span className="text-dark-text font-medium">{c.country}</span>
                  <span className="text-dark-muted font-bold">{c.views}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <p className="text-[11px] text-dark-muted">Traffic refreshes every 30s · presence updates live. No IP addresses are stored.</p>
    </div>
  );
}
