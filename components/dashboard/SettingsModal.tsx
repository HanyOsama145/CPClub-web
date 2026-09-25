"use client";

import React, { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/AuthContext";
import { useDialog } from "@/lib/DialogContext";
import { updateProfilePhoto, removeProfilePhoto } from "@/lib/db";

interface Props {
  onClose: () => void;
  /** Opens the ownership-verification challenge for a platform (student dashboard). */
  onVerify?: (platform: "codeforces" | "vjudge") => void;
}

export default function SettingsModal({ onClose, onVerify }: Props) {
  const { userProfile, refreshUserData } = useAuth();
  const { showSuccess, showError } = useDialog();
  const [activeTab, setActiveTab] = useState("profile");

  const [name, setName] = useState("");
  const [atcoderHandle, setAtcoderHandle] = useState("");
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // Security State
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // PvP invite privacy (students only)
  const [pvpInvites, setPvpInvites] = useState<"level" | "anyone" | "nobody">("level");
  const [savingPvp, setSavingPvp] = useState(false);

  const [loading, setLoading] = useState(false);

  // Coding handles are read-only here — they can only be set/changed by passing
  // the ownership challenge (Verify button), so nobody can silently claim a handle.
  const cfHandleVal = String(userProfile?.codeforces_handle || "");
  const vjHandleVal = String((userProfile as any)?.vjudge_handle || "");
  const cfVerified = !!(userProfile as any)?.cf_verified_at;
  const vjVerified = !!(userProfile as any)?.vj_verified_at;
  const isStudent = (userProfile as any)?.role === "student";

  useEffect(() => {
    if (userProfile) {
      setName(String(userProfile.name || ""));
      setAtcoderHandle(String(userProfile.atcoder_handle || ""));
      const pv = String((userProfile as any).pvp_invites || "level");
      setPvpInvites(pv === "anyone" || pv === "nobody" ? pv : "level");
    }
  }, [userProfile]);

  const savePvpInvites = async (value: "level" | "anyone" | "nobody") => {
    const prev = pvpInvites;
    setPvpInvites(value); setSavingPvp(true);
    try {
      const { error } = await supabase.from("students").update({ pvp_invites: value }).eq("id", userProfile?.id);
      if (error) throw error;
      showSuccess("Invite privacy updated.");
      refreshUserData();
    } catch (err: any) {
      setPvpInvites(prev);
      showError(err.message || "Failed to update invite privacy");
    } finally {
      setSavingPvp(false);
    }
  };

  const handleSaveProfile = async () => {
    setLoading(true);
    try {
      const { error } = await supabase
        .from(userProfile?.role === "student" ? "students" : "users")
        .update({ name })
        .eq('id', userProfile?.id);
      
      if (error) throw error;
      showSuccess("Profile updated successfully!");
      refreshUserData();
    } catch (err: any) {
      showError(err.message || "Failed to update profile");
    } finally {
      setLoading(false);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !userProfile?.id) return;
    
    setUploadingPhoto(true);
    try {
      await updateProfilePhoto(userProfile.id as string, (userProfile as any).role || "student", file);
      showSuccess("Profile picture updated!");
      refreshUserData();
    } catch (err: any) {
      showError(err.message || "Failed to update profile picture");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handlePhotoRemove = async () => {
    if (!userProfile?.id) return;
    setUploadingPhoto(true);
    try {
      await removeProfilePhoto(userProfile.id as string, (userProfile as any).role || "student");
      showSuccess("Profile picture removed!");
      refreshUserData();
    } catch (err: any) {
      showError(err.message || "Failed to remove profile picture");
    } finally {
      setUploadingPhoto(false);
    }
  };

  // AtCoder has no ownership challenge (it isn't used for rating/points), so it
  // stays directly editable. Codeforces & VJudge go through the Verify challenge.
  const handleSaveAtcoder = async () => {
    setLoading(true);
    try {
      const { error } = await supabase
        .from(userProfile?.role === "student" ? "students" : "users")
        .update({ atcoder_handle: atcoderHandle.trim() })
        .eq('id', userProfile?.id);
      if (error) throw error;
      showSuccess("AtCoder handle saved!");
      refreshUserData();
    } catch (err: any) {
      showError(err.message || "Failed to save AtCoder handle");
    } finally {
      setLoading(false);
    }
  };

  const handleSaveSecurity = async () => {
    setLoading(true);
    try {
      if (password) {
        if (password.length < 6) throw new Error("Password must be at least 6 characters");
        const { error: pwdError } = await supabase.auth.updateUser({ password });
        if (pwdError) throw pwdError;
      }

      showSuccess("Security preferences updated!");
      setPassword("");
      refreshUserData();
    } catch (err: any) {
      const m = err?.message || "Failed to update security settings";
      const friendly = /password/i.test(m) && /(contain|least one|weak|character|strength|requirement)/i.test(m)
        ? "Password too weak. Use at least 6 characters with an uppercase letter, a lowercase letter and a number."
        : m;
      showError(friendly);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[60]" onClick={onClose} />
      <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
        <div className="w-full max-w-[800px] h-[600px] flex overflow-hidden bg-white border border-onyx/10 rounded-2xl shadow-[0_20px_60px_rgba(0,0,0,0.5)] animate-scale-in">
          
          {/* Sidebar */}
          <div className="w-64 bg-onyx/[0.03] border-r border-onyx/10 flex flex-col">
            <div className="p-6 pb-2 border-b border-onyx/10">
              <h2 className="text-lg font-bold text-onyx">Settings</h2>
              <p className="text-xs text-onyx/60 mt-1">{userProfile?.email ? String(userProfile.email) : ""}</p>
            </div>
            
            <div className="flex-1 p-3 space-y-1">
              <button 
                onClick={() => setActiveTab("profile")}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-[13px] font-semibold transition-all ${activeTab === 'profile' ? 'bg-[#0071BC] text-white shadow-lg' : 'text-onyx/60 hover:text-onyx hover:bg-onyx/5'}`}
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>
                General Profile
              </button>
              
              <button 
                onClick={() => setActiveTab("handles")}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-[13px] font-semibold transition-all ${activeTab === 'handles' ? 'bg-[#0071BC] text-white shadow-lg' : 'text-onyx/60 hover:text-onyx hover:bg-onyx/5'}`}
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" /></svg>
                Linked Accounts
              </button>
              
              <button 
                onClick={() => setActiveTab("security")}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-[13px] font-semibold transition-all ${activeTab === 'security' ? 'bg-[#0071BC] text-white shadow-lg' : 'text-onyx/60 hover:text-onyx hover:bg-onyx/5'}`}
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>
                Security & Preferences
              </button>
            </div>
          </div>

          {/* Content Area */}
          <div className="flex-1 flex flex-col relative bg-white/[0.01]">
            <button onClick={onClose} className="absolute top-4 right-4 p-2 rounded-lg bg-onyx/5 hover:bg-onyx/10 text-onyx/50 hover:text-onyx transition-colors z-10">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
            </button>

            <div className="flex-1 p-8 overflow-y-auto custom-scrollbar">
              
              {activeTab === "profile" && (
                <div className="animate-fade-in space-y-6 max-w-md">
                  <div>
                    <h3 className="text-xl font-bold text-onyx mb-1">General Profile</h3>
                    <p className="text-sm text-onyx/60 mb-6">Update your personal information.</p>
                  </div>
                  
                  <div className="space-y-6">
                    <div>
                      <label className="block text-[11px] font-bold text-onyx/50 uppercase tracking-wider mb-3">Profile Picture</label>
                      <div className="flex items-center gap-4">
                        <div className="w-16 h-16 rounded-full overflow-hidden bg-onyx/5 border border-onyx/15 flex-shrink-0 flex items-center justify-center">
                          {uploadingPhoto ? (
                            <div className="w-5 h-5 border-2 border-white/20 border-t-white rounded-full animate-spin"></div>
                          ) : userProfile?.photo_url ? (
                            <img src={userProfile.photo_url} alt="Profile" className="w-full h-full object-cover" />
                          ) : (
                            <svg className="w-6 h-6 text-onyx/40" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>
                          )}
                        </div>
                        <div className="space-y-2">
                          <div className="flex items-center gap-2">
                            <label className="px-3 py-1.5 bg-onyx/5 hover:bg-onyx/10 border border-onyx/15 rounded-lg text-xs font-bold text-onyx cursor-pointer transition-colors">
                              Upload New
                              <input type="file" accept="image/*" className="hidden" onChange={handlePhotoUpload} disabled={uploadingPhoto} />
                            </label>
                            {userProfile?.photo_url && (
                              <button onClick={handlePhotoRemove} disabled={uploadingPhoto} className="px-3 py-1.5 bg-coral/10 hover:bg-coral/20 text-coral text-xs font-bold rounded-lg transition-colors disabled:opacity-50">
                                Remove
                              </button>
                            )}
                          </div>
                          <p className="text-[10px] text-onyx/50">Recommended: Square image, max 2MB.</p>
                        </div>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-onyx/50 uppercase tracking-wider mb-1.5">Full Name</label>
                      <input type="text" value={name} onChange={e => setName(e.target.value)} className="w-full px-4 py-2.5 bg-onyx/[0.03] border border-onyx/15 rounded-xl text-sm text-onyx focus:border-[#29ABE2] focus:bg-white transition-all outline-none" />
                    </div>
                  </div>

                  <button onClick={handleSaveProfile} disabled={loading} className="mt-8 px-6 py-2.5 bg-[#0071BC] text-white text-[13px] font-bold rounded-xl hover:bg-[#2E3192] transition-colors disabled:opacity-50">
                    {loading ? "Saving..." : "Save Profile"}
                  </button>
                </div>
              )}

              {activeTab === "handles" && (
                <div className="animate-fade-in space-y-6 max-w-md">
                  <div>
                    <h3 className="text-xl font-bold text-onyx mb-1">Linked Accounts</h3>
                    <p className="text-sm text-onyx/60 mb-6">Connect your coding profiles for the leaderboard.</p>
                  </div>

                  <div className="space-y-4">
                    {/* Codeforces — verify-gated */}
                    <div className="flex items-center gap-3 p-3.5 rounded-xl bg-onyx/[0.03] border border-onyx/10">
                      <img src="https://codeforces.org/s/0/favicon-32x32.png" alt="CF" className="w-6 h-6 flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-bold text-onyx truncate">{cfHandleVal || "Not linked"}</p>
                          {cfHandleVal && (cfVerified
                            ? <span className="text-[10px] font-bold text-[#39B54A] bg-[#39B54A]/10 px-1.5 py-0.5 rounded-md">Verified</span>
                            : <span className="text-[10px] font-bold text-[#F7931E] bg-[#F7931E]/10 px-1.5 py-0.5 rounded-md">Unverified</span>)}
                        </div>
                        <p className="text-[11px] text-onyx/50">Codeforces</p>
                      </div>
                      {isStudent && onVerify && (
                        <button onClick={() => { onClose(); onVerify("codeforces"); }} className="px-3.5 py-2 bg-[#0071BC] text-white text-[12px] font-bold rounded-lg hover:bg-[#2E3192] transition-colors flex-shrink-0">
                          {cfHandleVal ? (cfVerified ? "Change" : "Verify") : "Link"}
                        </button>
                      )}
                    </div>

                    {/* VJudge — verify-gated */}
                    <div className="flex items-center gap-3 p-3.5 rounded-xl bg-onyx/[0.03] border border-onyx/10">
                      <img src="https://vjudge.net/favicon.ico" alt="VJ" className="w-6 h-6 flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-bold text-onyx truncate">{vjHandleVal || "Not linked"}</p>
                          {vjHandleVal && (vjVerified
                            ? <span className="text-[10px] font-bold text-[#39B54A] bg-[#39B54A]/10 px-1.5 py-0.5 rounded-md">Verified</span>
                            : <span className="text-[10px] font-bold text-[#F7931E] bg-[#F7931E]/10 px-1.5 py-0.5 rounded-md">Unverified</span>)}
                        </div>
                        <p className="text-[11px] text-onyx/50">VJudge</p>
                      </div>
                      {isStudent && onVerify && (
                        <button onClick={() => { onClose(); onVerify("vjudge"); }} className="px-3.5 py-2 bg-[#39B54A] text-white text-[12px] font-bold rounded-lg hover:bg-[#2e9c3c] transition-colors flex-shrink-0">
                          {vjHandleVal ? (vjVerified ? "Change" : "Verify") : "Link"}
                        </button>
                      )}
                    </div>

                    {/* AtCoder — no ownership challenge, plain editable */}
                    <div>
                      <label className="block text-[11px] font-bold text-onyx/50 uppercase tracking-wider mb-1.5">AtCoder Handle</label>
                      <div className="flex items-center gap-2">
                        <div className="relative flex-1">
                          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                            <img src="https://img.atcoder.jp/assets/favicon.png" alt="AC" className="w-4 h-4 grayscale opacity-50" />
                          </div>
                          <input type="text" value={atcoderHandle} onChange={e => setAtcoderHandle(e.target.value)} className="w-full pl-10 pr-4 py-2.5 bg-onyx/[0.03] border border-onyx/15 rounded-xl text-sm text-onyx focus:border-[#0071BC] focus:bg-white transition-all outline-none" placeholder="tourist" />
                        </div>
                        <button onClick={handleSaveAtcoder} disabled={loading} className="px-4 py-2.5 bg-onyx/5 hover:bg-onyx/10 text-onyx text-[12px] font-bold rounded-xl transition-colors disabled:opacity-50 flex-shrink-0">
                          {loading ? "..." : "Save"}
                        </button>
                      </div>
                    </div>
                  </div>

                  <p className="text-[11px] text-onyx/50 leading-relaxed">
                    Codeforces &amp; VJudge require a quick ownership check (solve one problem) so nobody can claim someone else&rsquo;s handle. Changing a verified handle asks you to verify again.
                  </p>
                </div>
              )}

              {activeTab === "security" && (
                <div className="animate-fade-in space-y-6 max-w-md">
                  <div>
                    <h3 className="text-xl font-bold text-onyx mb-1">Security & Preferences</h3>
                    <p className="text-sm text-onyx/60 mb-6">Manage your password and notifications.</p>
                  </div>
                  
                  <div className="space-y-6">
                    <div className="space-y-4">
                      <label className="block text-[11px] font-bold text-onyx/50 uppercase tracking-wider">Change Password</label>
                      <div className="relative">
                        <input type={showPassword ? "text" : "password"} value={password} onChange={e => setPassword(e.target.value)} placeholder="Leave blank to keep current password" className="w-full pl-4 pr-11 py-2.5 bg-onyx/[0.03] border border-onyx/15 rounded-xl text-sm text-onyx focus:border-[#29ABE2] focus:bg-white transition-all outline-none" />
                        <button type="button" onClick={() => setShowPassword(v => !v)} aria-label={showPassword ? "Hide password" : "Show password"}
                          className="absolute inset-y-0 right-0 px-3 flex items-center text-onyx/40 hover:text-onyx transition-colors">
                          {showPassword ? (
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M3 3l18 18M10.6 10.6a2 2 0 002.8 2.8M9.9 4.2A9.1 9.1 0 0112 4c5 0 9 4.5 9 8a11 11 0 01-2.2 3.4M6.1 6.1A11 11 0 003 12c0 3.5 4 8 9 8 1.4 0 2.7-.3 3.9-.8" /></svg>
                          ) : (
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" /><circle cx="12" cy="12" r="3" /></svg>
                          )}
                        </button>
                      </div>
                      <p className="text-[10px] text-onyx/50 mt-1">Password must be at least 6 characters long.</p>
                    </div>
                  </div>

                  {isStudent && (
                    <div className="space-y-3 pt-6 border-t border-onyx/10">
                      <div>
                        <label className="block text-[11px] font-bold text-onyx/50 uppercase tracking-wider">PvP Arena — who can invite you</label>
                        <p className="text-[11px] text-onyx/50 mt-1">Control who may invite you to a Codeforces match.</p>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        {([
                          { v: "level", t: "My level", d: "Same-level only" },
                          { v: "anyone", t: "Anyone", d: "Any member" },
                          { v: "nobody", t: "Nobody", d: "No invites" },
                        ] as const).map((o) => (
                          <button key={o.v} disabled={savingPvp} onClick={() => savePvpInvites(o.v)}
                            className={`p-3 rounded-xl border text-left transition-all disabled:opacity-60 ${pvpInvites === o.v ? "border-[#0071BC] bg-[#0071BC]/[0.06] ring-1 ring-[#0071BC]/30" : "border-onyx/12 hover:border-onyx/25"}`}>
                            <div className={`text-[13px] font-bold ${pvpInvites === o.v ? "text-[#0071BC]" : "text-onyx"}`}>{o.t}</div>
                            <div className="text-[10px] text-onyx/50 mt-0.5 leading-tight">{o.d}</div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <button onClick={handleSaveSecurity} disabled={loading} className="mt-8 px-6 py-2.5 bg-[#0071BC] text-white text-[13px] font-bold rounded-xl hover:bg-[#2E3192] transition-colors disabled:opacity-50">
                    {loading ? "Saving..." : "Save Security"}
                  </button>
                </div>
              )}

            </div>
          </div>

        </div>
      </div>
    </>
  );
}
