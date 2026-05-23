"use client";

import { useState, useEffect } from "react";
import { getSiteConfig, updateSiteConfig, SiteConfig } from "@/lib/db";
import { useAuth } from "@/lib/AuthContext";

export default function AdminSettings() {
  const { user } = useAuth();
  const [config, setConfig] = useState<SiteConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    async function fetchConfig() {
      if (user?.role === "admin") {
        const data = await getSiteConfig();
        if (data) setConfig(data);
      }
      setLoading(false);
    }
    fetchConfig();
  }, [user]);

  if (user?.role !== "admin") return null;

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
      <div className="bg-white border border-onyx/10 rounded-[6px] p-6 mb-8">
        <h2 className="text-[18px] font-black tracking-tight mb-4 flex items-center gap-2">
          ⚙️ Site Settings
        </h2>
        <div className="animate-pulse flex space-x-4">
          <div className="flex-1 space-y-4 py-1">
            <div className="h-4 bg-smoke/40 rounded w-3/4"></div>
            <div className="space-y-2">
              <div className="h-4 bg-smoke/40 rounded"></div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white border border-onyx/10 rounded-[6px] p-6 mb-8">
      <h2 className="text-[18px] font-black tracking-tight mb-6 flex items-center gap-2">
        ⚙️ Site Settings <span className="text-xs font-mono bg-coral/10 text-coral px-2 py-1 rounded">SUPER ADMIN ONLY</span>
      </h2>

      {message && (
        <div className={`mb-6 p-4 rounded-[4px] text-sm font-medium ${message.type === 'success' ? 'bg-[#E8F5E9] text-[#2E7D32]' : 'bg-[#FFEBEE] text-[#C62828]'}`}>
          {message.text}
        </div>
      )}

      {config ? (
        <div className="space-y-6 max-w-lg">
          <div className="flex items-center justify-between p-4 border border-onyx/10 rounded-[4px] bg-smoke/20">
            <div>
              <div className="font-bold text-[14px]">Registration Status</div>
              <div className="text-[13px] text-onyx/60 mt-1">
                Open or close the main registration form on the public site.
              </div>
            </div>
            <button
              onClick={handleToggleRegistration}
              disabled={updating}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                config.registration_open ? 'bg-indigo' : 'bg-onyx/20'
              } ${updating ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  config.registration_open ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          <form onSubmit={handleUpdateSeason} className="p-4 border border-onyx/10 rounded-[4px] bg-smoke/20">
            <div className="font-bold text-[14px] mb-1">Current Season</div>
            <div className="text-[13px] text-onyx/60 mb-3">
              This label is sent to the Google Sheet when students register.
            </div>
            <div className="flex gap-3">
              <input 
                name="season"
                defaultValue={config.season}
                required
                className="flex-1 px-3 py-2 border border-onyx/20 rounded-[4px] text-[14px] focus:outline-none focus:border-indigo"
              />
              <button 
                type="submit" 
                disabled={updating}
                className="px-4 py-2 bg-onyx text-white rounded-[4px] text-[13px] font-bold hover:bg-indigo transition-colors disabled:opacity-50"
              >
                Update Season
              </button>
            </div>
          </form>
        </div>
      ) : (
        <div className="text-[14px] text-onyx/60">
          Site config could not be loaded. Please ensure the site_config table exists in Supabase.
        </div>
      )}
    </div>
  );
}
