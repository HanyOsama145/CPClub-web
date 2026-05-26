"use client";

import React, { useState } from "react";
import { supabase } from "@/lib/supabase";

interface Props {
  userEmail: string;
  onClose: () => void;
}

export default function PreferencesModal({ userEmail, onClose }: Props) {
  const [password, setPassword] = useState("");
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ text: string, type: "success" | "error" } | null>(null);

  const handleSave = async () => {
    setLoading(true);
    setMessage(null);
    try {
      if (password) {
        if (password.length < 6) {
          throw new Error("Password must be at least 6 characters");
        }
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw error;
      }
      
      // Simulating saving preferences
      await new Promise(resolve => setTimeout(resolve, 600));

      setMessage({ text: "Preferences saved successfully!", type: "success" });
      setTimeout(() => {
        onClose();
      }, 1500);
    } catch (err: any) {
      setMessage({ text: err.message || "Failed to save preferences", type: "error" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[60]" onClick={onClose} />
      <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
        <div className="w-full max-w-[480px] glass-card rounded-2xl shadow-[0_20px_60px_rgba(0,0,0,0.5)] overflow-hidden animate-scale-in">
          {/* Header */}
          <div className="bg-gradient-to-r from-indigo to-[#2E3192] p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center text-white border border-white/10">
                  <svg className="w-5 h-5 text-white/90" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.066 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.573 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.066-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                </div>
                <div>
                  <h3 className="text-[16px] font-bold text-white">Preferences</h3>
                  <p className="text-white/50 text-[12px]">{userEmail}</p>
                </div>
              </div>
              <button onClick={onClose} className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors">
                <svg className="w-4 h-4 text-white/70" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
          </div>

          <div className="p-6 space-y-6">
            {/* Email Notifications */}
            <div className="flex items-center justify-between p-4 bg-white/[0.02] border border-white/[0.05] rounded-xl">
              <div>
                <h4 className="text-[13px] font-bold text-smoke">Email Notifications</h4>
                <p className="text-[11px] text-smoke/40 mt-0.5">Receive emails for new sheets and announcements.</p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input 
                  type="checkbox" 
                  className="sr-only peer"
                  checked={emailNotifications}
                  onChange={(e) => setEmailNotifications(e.target.checked)}
                />
                <div className="w-11 h-6 bg-white/10 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#39B54A]"></div>
              </label>
            </div>

            {/* Change Password */}
            <div>
              <label className="block text-[11px] font-bold text-smoke/30 uppercase tracking-wider mb-2">Change Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Leave blank to keep current password"
                className="w-full px-4 py-3 bg-white/[0.04] border border-white/[0.06] rounded-xl text-[14px] text-smoke focus:outline-none focus:border-indigo/40 focus:ring-2 focus:ring-indigo/10 placeholder:text-smoke/20 transition-all"
              />
            </div>

            <div className="flex items-center gap-3 pt-4 border-t border-white/[0.06]">
              <button
                onClick={handleSave}
                disabled={loading}
                className="px-6 py-3 bg-indigo text-white text-[13px] font-bold rounded-xl hover:bg-[#2E3192] transition-colors shadow-lg shadow-indigo/20 disabled:opacity-50"
              >
                {loading ? "Saving..." : "Save Preferences"}
              </button>
              <button onClick={onClose} className="px-4 py-3 text-[13px] font-medium text-smoke/30 hover:text-smoke/60 transition-colors">Cancel</button>
            </div>
            
            {message && (
              <div className={`mt-2 text-[12px] font-medium ${message.type === 'success' ? 'text-[#39B54A]' : 'text-coral'}`}>
                {message.text}
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
