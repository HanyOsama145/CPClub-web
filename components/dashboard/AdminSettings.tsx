"use client";

import { useState, useEffect } from "react";
import { getSiteConfig, updateSiteConfig, SiteConfig } from "@/lib/db";
import { useAuth } from "@/lib/AuthContext";

export default function AdminSettings() {
  const { userProfile } = useAuth();
  const [config, setConfig] = useState<SiteConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    async function fetchConfig() {
      if (userProfile?.is_super_admin) {
        const data = await getSiteConfig();
        if (data) setConfig(data);
      }
      setLoading(false);
    }
    fetchConfig();
  }, [userProfile]);

  if (!userProfile?.is_super_admin) return null;

  const handleToggleRegistration = async () => {
    if (!config) return;
    setUpdating(true);
    setMessage(null);
    try {
      const updated = await updateSiteConfig({ registration_open: !config.registration_open });
      if (updated) {
        setConfig(updated);
        setMessage({ type: "success", text: `Registration is now ${updated.registration_open ? 'OPEN' : 'CLOSED'}` });
      }
    } catch (error) {
      setMessage({ type: "error", text: "Failed to update registration status." });
    }
    setUpdating(false);
  };

  const handleUpdateSeason = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!config) return;
    setUpdating(true);
    setMessage(null);
    
    const formData = new FormData(e.currentTarget);
    const newSeason = formData.get("season") as string;
    
    try {
      const updated = await updateSiteConfig({ season: newSeason });
      if (updated) {
        setConfig(updated);
        setMessage({ type: "success", text: "Season updated successfully." });
      }
    } catch (error) {
      setMessage({ type: "error", text: "Failed to update season." });
    }
    setUpdating(false);
  };

  if (loading) {
    return (
      <div className="glass-card border border-dark-border/40 rounded-2xl p-6 mb-8 animate-fade-in">
        <h2 className="text-xl font-bold tracking-tight mb-4 flex items-center gap-2 text-dark-text">
          ⚙️ Site Settings
        </h2>
        <div className="animate-pulse flex space-x-4">
          <div className="flex-1 space-y-4 py-1">
            <div className="h-4 bg-dark-border/40 rounded w-3/4"></div>
            <div className="space-y-2">
              <div className="h-4 bg-dark-border/40 rounded"></div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="glass-card border border-dark-border/40 rounded-2xl p-6 mb-8 animate-fade-in">
      <h2 className="text-xl font-bold tracking-tight mb-6 flex items-center gap-2 text-dark-text">
        ⚙️ Site Settings <span className="text-xs font-mono bg-coral/10 text-coral px-2 py-1 rounded border border-coral/20">SUPER ADMIN ONLY</span>
      </h2>

      {message && (
        <div className={`mb-6 p-4 rounded-xl text-sm font-medium border ${message.type === 'success' ? 'bg-[#E8F5E9]/10 text-[#4CAF50] border-[#4CAF50]/20' : 'bg-[#FFEBEE]/10 text-[#EF5350] border-[#EF5350]/20'}`}>
          {message.text}
        </div>
      )}

      {config ? (
        <div className="space-y-6 max-w-lg">
          <div className="flex items-center justify-between p-5 border border-dark-border/40 rounded-xl bg-dark-elevated/30 hover:bg-dark-elevated/50 transition-colors">
            <div>
              <div className="font-semibold text-sm text-dark-text">Registration Status</div>
              <div className="text-xs text-dark-muted mt-1">
                Open or close the main registration form on the public site.
              </div>
            </div>
            <button
              onClick={handleToggleRegistration}
              disabled={updating}
              className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors focus:outline-none ${
                config.registration_open ? 'bg-primary' : 'bg-dark-border/60'
              } ${updating ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
                  config.registration_open ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          <div className="p-5 border border-dark-border/40 rounded-xl bg-dark-elevated/30">
            <div className="font-semibold text-sm text-dark-text mb-1">Current Season</div>
            <div className="text-xs text-dark-muted mb-4">
              This label is sent to the Google Sheet when students register.
            </div>
            
            <form onSubmit={handleUpdateSeason} className="flex gap-3">
              <input 
                type="text" 
                name="season" 
                defaultValue={config.season}
                required
                className="flex-1 bg-dark-bg/50 border border-dark-border focus:border-primary/50 text-dark-text text-sm rounded-xl px-4 py-2.5 outline-none transition-all placeholder-dark-muted/50"
              />
              <button 
                type="submit"
                disabled={updating}
                className="bg-primary hover:bg-primary/90 text-dark-bg font-semibold text-sm px-5 py-2.5 rounded-xl transition-all disabled:opacity-50"
              >
                {updating ? 'Saving...' : 'Update Season'}
              </button>
            </form>
          </div>
        </div>
      ) : (
        <div className="text-sm text-dark-muted p-4 bg-dark-elevated/20 rounded-xl border border-dark-border/30">
          Site config could not be loaded. Please ensure the site_config table exists in Supabase.
        </div>
      )}
    </div>
  );
}
