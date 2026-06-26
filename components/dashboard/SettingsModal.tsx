"use client";

import React, { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/AuthContext";
import { useDialog } from "@/lib/DialogContext";
import { updateProfilePhoto, removeProfilePhoto } from "@/lib/db";

interface Props {
  onClose: () => void;
}

export default function SettingsModal({ onClose }: Props) {
  const { userProfile, refreshUserData } = useAuth();
  const { showSuccess, showError } = useDialog();
  const [activeTab, setActiveTab] = useState("profile");
  
  const [name, setName] = useState("");
  const [cfHandle, setCfHandle] = useState("");
  const [atcoderHandle, setAtcoderHandle] = useState("");
  const [vjudgeHandle, setVjudgeHandle] = useState("");
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // Security State
  const [password, setPassword] = useState("");
  
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (userProfile) {
      setName(String(userProfile.name || ""));
      setCfHandle(String(userProfile.codeforces_handle || ""));
      setAtcoderHandle(String(userProfile.atcoder_handle || ""));
      setVjudgeHandle(String((userProfile as any).vjudge_handle || ""));
    }
  }, [userProfile]);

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

  const handleSaveHandles = async () => {
    // Validate Codeforces Handle
    if (cfHandle.trim()) {
      setLoading(true);
      try {
        const res = await fetch(`https://codeforces.com/api/user.info?handles=${cfHandle.trim()}`);
        const data = await res.json();
        if (data.status !== "OK") {
          showError("Invalid Codeforces handle. Please check and try again.");
          setLoading(false);
          return;
        }
      } catch (err) {
        showError("Could not verify Codeforces handle right now.");
        setLoading(false);
        return;
      }
    }

    setLoading(true);
    try {
      const { error } = await supabase
        .from(userProfile?.role === "student" ? "students" : "users")
        .update({ 
          codeforces_handle: cfHandle.trim(),
          atcoder_handle: atcoderHandle.trim(),
          vjudge_handle: vjudgeHandle.trim()
        })
        .eq('id', userProfile?.id);
      
      if (error) throw error;
      showSuccess("Handles updated successfully!");
      refreshUserData();
    } catch (err: any) {
      showError(err.message || "Failed to update handles");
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
      showError(err.message || "Failed to update security settings");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[60]" onClick={onClose} />
      <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
        <div className="w-full max-w-[800px] h-[600px] flex overflow-hidden glass-card rounded-2xl shadow-[0_20px_60px_rgba(0,0,0,0.5)] animate-scale-in">
          
          {/* Sidebar */}
          <div className="w-64 bg-black/20 border-r border-white/5 flex flex-col">
            <div className="p-6 pb-2 border-b border-white/5">
              <h2 className="text-lg font-bold text-white">Settings</h2>
              <p className="text-xs text-smoke/50 mt-1">{userProfile?.email ? String(userProfile.email) : ""}</p>
            </div>
            
            <div className="flex-1 p-3 space-y-1">
              <button 
                onClick={() => setActiveTab("profile")}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-[13px] font-semibold transition-all ${activeTab === 'profile' ? 'bg-[#0071BC] text-white shadow-lg' : 'text-smoke/60 hover:text-white hover:bg-white/5'}`}
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>
                General Profile
              </button>
              
              <button 
                onClick={() => setActiveTab("handles")}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-[13px] font-semibold transition-all ${activeTab === 'handles' ? 'bg-[#0071BC] text-white shadow-lg' : 'text-smoke/60 hover:text-white hover:bg-white/5'}`}
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" /></svg>
                Linked Accounts
              </button>
              
              <button 
                onClick={() => setActiveTab("security")}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-[13px] font-semibold transition-all ${activeTab === 'security' ? 'bg-[#0071BC] text-white shadow-lg' : 'text-smoke/60 hover:text-white hover:bg-white/5'}`}
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>
                Security & Preferences
              </button>
            </div>
          </div>

          {/* Content Area */}
          <div className="flex-1 flex flex-col relative bg-white/[0.01]">
            <button onClick={onClose} className="absolute top-4 right-4 p-2 rounded-lg bg-white/5 hover:bg-white/10 text-white/50 hover:text-white transition-colors z-10">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
            </button>

            <div className="flex-1 p-8 overflow-y-auto custom-scrollbar">
              
              {activeTab === "profile" && (
                <div className="animate-fade-in space-y-6 max-w-md">
                  <div>
                    <h3 className="text-xl font-bold text-white mb-1">General Profile</h3>
                    <p className="text-sm text-smoke/50 mb-6">Update your personal information.</p>
                  </div>
                  
                  <div className="space-y-6">
                    <div>
                      <label className="block text-[11px] font-bold text-smoke/40 uppercase tracking-wider mb-3">Profile Picture</label>
                      <div className="flex items-center gap-4">
                        <div className="w-16 h-16 rounded-full overflow-hidden bg-white/5 border border-white/10 flex-shrink-0 flex items-center justify-center">
                          {uploadingPhoto ? (
                            <div className="w-5 h-5 border-2 border-white/20 border-t-white rounded-full animate-spin"></div>
                          ) : userProfile?.photo_url ? (
                            <img src={userProfile.photo_url} alt="Profile" className="w-full h-full object-cover" />
                          ) : (
                            <svg className="w-6 h-6 text-smoke/30" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>
                          )}
                        </div>
                        <div className="space-y-2">
                          <div className="flex items-center gap-2">
                            <label className="px-3 py-1.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-xs font-bold text-smoke cursor-pointer transition-colors">
                              Upload New
                              <input type="file" accept="image/*" className="hidden" onChange={handlePhotoUpload} disabled={uploadingPhoto} />
                            </label>
                            {userProfile?.photo_url && (
                              <button onClick={handlePhotoRemove} disabled={uploadingPhoto} className="px-3 py-1.5 bg-coral/10 hover:bg-coral/20 text-coral text-xs font-bold rounded-lg transition-colors disabled:opacity-50">
                                Remove
                              </button>
                            )}
                          </div>
                          <p className="text-[10px] text-smoke/40">Recommended: Square image, max 2MB.</p>
                        </div>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-smoke/40 uppercase tracking-wider mb-1.5">Full Name</label>
                      <input type="text" value={name} onChange={e => setName(e.target.value)} className="w-full px-4 py-2.5 bg-white/[0.03] border border-white/10 rounded-xl text-sm text-smoke focus:border-[#29ABE2] focus:bg-white/[0.05] transition-all outline-none" />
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
                    <h3 className="text-xl font-bold text-white mb-1">Linked Accounts</h3>
                    <p className="text-sm text-smoke/50 mb-6">Connect your coding profiles for the leaderboard.</p>
                  </div>
                  
                  <div className="space-y-5">
                    <div>
                      <label className="block text-[11px] font-bold text-smoke/40 uppercase tracking-wider mb-1.5">Codeforces Handle</label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                          <img src="https://codeforces.org/s/0/favicon-32x32.png" alt="CF" className="w-4 h-4 grayscale opacity-50" />
                        </div>
                        <input type="text" value={cfHandle} onChange={e => setCfHandle(e.target.value)} className="w-full pl-10 pr-4 py-2.5 bg-white/[0.03] border border-white/10 rounded-xl text-sm text-smoke focus:border-[#0071BC] focus:bg-white/[0.05] transition-all outline-none" placeholder="tourist" />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-smoke/40 uppercase tracking-wider mb-1.5">VJudge Handle</label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                          <img src="https://vjudge.net/favicon.ico" alt="VJ" className="w-4 h-4 grayscale opacity-50" />
                        </div>
                        <input type="text" value={vjudgeHandle} onChange={e => setVjudgeHandle(e.target.value)} className="w-full pl-10 pr-4 py-2.5 bg-white/[0.03] border border-white/10 rounded-xl text-sm text-smoke focus:border-[#39B54A] focus:bg-white/[0.05] transition-all outline-none" placeholder="vjudge_user" />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-smoke/40 uppercase tracking-wider mb-1.5">AtCoder Handle</label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                          <img src="https://img.atcoder.jp/assets/favicon.png" alt="AC" className="w-4 h-4 grayscale opacity-50" />
                        </div>
                        <input type="text" value={atcoderHandle} onChange={e => setAtcoderHandle(e.target.value)} className="w-full pl-10 pr-4 py-2.5 bg-white/[0.03] border border-white/10 rounded-xl text-sm text-smoke focus:border-white focus:bg-white/[0.05] transition-all outline-none" placeholder="tourist" />
                      </div>
                    </div>
                  </div>

                  <button onClick={handleSaveHandles} disabled={loading} className="mt-8 px-6 py-2.5 bg-[#0071BC] text-white text-[13px] font-bold rounded-xl hover:bg-[#2E3192] transition-colors disabled:opacity-50">
                    {loading ? "Saving..." : "Save Handles"}
                  </button>
                </div>
              )}

              {activeTab === "security" && (
                <div className="animate-fade-in space-y-6 max-w-md">
                  <div>
                    <h3 className="text-xl font-bold text-white mb-1">Security & Preferences</h3>
                    <p className="text-sm text-smoke/50 mb-6">Manage your password and notifications.</p>
                  </div>
                  
                  <div className="space-y-6">
                    <div className="space-y-4">
                      <label className="block text-[11px] font-bold text-smoke/40 uppercase tracking-wider">Change Password</label>
                      <input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Leave blank to keep current password" className="w-full px-4 py-2.5 bg-white/[0.03] border border-white/10 rounded-xl text-sm text-smoke focus:border-[#29ABE2] focus:bg-white/[0.05] transition-all outline-none" />
                      <p className="text-[10px] text-smoke/40 mt-1">Password must be at least 6 characters long.</p>
                    </div>
                  </div>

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
