"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import { Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, ResponsiveContainer } from "recharts";
import { supabase } from "@/lib/supabase";
import { uploadProfilePicture } from "@/lib/db";

interface Props {
  userId: string;
  userName: string;
  userEmail: string;
  userPhoto: string;
  level: string;
  cfHandle: string;
  cfRating: number;
  streak: number;
  totalSolved: number;
  refreshUserData: () => void;
  onClose: () => void;
}

export default function ProfileModal({ 
  userId, userName, userEmail, userPhoto, level, cfHandle, cfRating, streak, totalSolved, refreshUserData, onClose 
}: Props) {
  
  const [radarData, setRadarData] = useState<any[]>([]);
  const [loadingRadar, setLoadingRadar] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // 1. Fetch CF Submissions for Radar Chart
  useEffect(() => {
    if (!cfHandle) return;
    const fetchRadar = async () => {
      setLoadingRadar(true);
      try {
        const res = await fetch(`https://codeforces.com/api/user.status?handle=${cfHandle}`);
        const json = await res.json();
        if (json.status !== "OK") throw new Error("CF Fetch failed");
        
        const subs = json.result;
        const tagsCount: Record<string, number> = {};
        
        subs.forEach((sub: any) => {
          if (sub.verdict === "OK" && sub.problem?.tags) {
            sub.problem.tags.forEach((tag: string) => {
              // Ignore very common or broad tags if needed, or keep all
              tagsCount[tag] = (tagsCount[tag] || 0) + 1;
            });
          }
        });

        const sortedTags = Object.entries(tagsCount)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 6) // top 6 tags
          .map(([subject, count]) => {
            // Capitalize first letter of each word
            const formatted = subject.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
            return { subject: formatted, A: count, fullMark: Math.max(...Object.values(tagsCount)) };
          });
        
        // Ensure at least some default points to make a hexagon if they have 0 submissions
        if (sortedTags.length === 0) {
          setRadarData([
            { subject: "Greedy", A: 0, fullMark: 10 },
            { subject: "Math", A: 0, fullMark: 10 },
            { subject: "DP", A: 0, fullMark: 10 },
            { subject: "Graphs", A: 0, fullMark: 10 },
            { subject: "Implementation", A: 0, fullMark: 10 },
          ]);
        } else {
          setRadarData(sortedTags);
        }
      } catch (err) {
        console.error("Radar Fetch Error:", err);
      } finally {
        setLoadingRadar(false);
      }
    };
    fetchRadar();
  }, [cfHandle]);

  // 2. Dynamic Badges Generator
  const generatedBadges = useMemo(() => {
    const badges = [];

    // CF Rank Badge
    if (cfRating >= 1400) {
      badges.push({ id: 1, title: "Specialist", desc: "Reached Specialist on Codeforces", icon: "🌟", color: "bg-[#03A89E]/10 text-[#03A89E] border-[#03A89E]/20" });
    } else if (cfRating >= 1200) {
      badges.push({ id: 1, title: "Pupil", desc: "Reached Pupil on Codeforces", icon: "🟢", color: "bg-[#39B54A]/10 text-[#39B54A] border-[#39B54A]/20" });
    } else if (cfRating > 0) {
      badges.push({ id: 1, title: "Newbie", desc: "Placed on Codeforces Leaderboard", icon: "⚪", color: "bg-gray-400/10 text-gray-300 border-gray-400/20" });
    } else {
      badges.push({ id: 1, title: "Unrated", desc: "Link your CF handle to unlock", icon: "🔒", color: "bg-white/5 text-smoke/40 border-white/10 opacity-50" });
    }

    // Solved Badge
    if (totalSolved >= 100) {
      badges.push({ id: 2, title: "Century Solver", desc: "Solved 100+ problems", icon: "💯", color: "bg-[#0071BC]/10 text-[#29ABE2] border-[#0071BC]/20" });
    } else if (totalSolved >= 50) {
      badges.push({ id: 2, title: "Half Century", desc: "Solved 50+ problems", icon: "🚀", color: "bg-[#0071BC]/10 text-[#29ABE2] border-[#0071BC]/20" });
    } else if (totalSolved > 0) {
      badges.push({ id: 2, title: "First Blood", desc: "Solved your first problem", icon: "🩸", color: "bg-coral/10 text-coral border-coral/20" });
    } else {
      badges.push({ id: 2, title: "Solver", desc: "Solve problems to unlock", icon: "🔒", color: "bg-white/5 text-smoke/40 border-white/10 opacity-50" });
    }

    // Streak Badge
    if (streak >= 30) {
      badges.push({ id: 3, title: "30-Day Legend", desc: "Maintained a 30-day streak", icon: "🐉", color: "bg-purple-500/10 text-purple-400 border-purple-500/20" });
    } else if (streak >= 7) {
      badges.push({ id: 3, title: "7-Day Warrior", desc: "Maintained a 7-day streak", icon: "🔥", color: "bg-[#F7931E]/10 text-[#F7931E] border-[#F7931E]/20" });
    } else if (streak >= 3) {
      badges.push({ id: 3, title: "Consistent", desc: "Maintained a 3-day streak", icon: "⚡", color: "bg-[#F7931E]/10 text-[#F7931E] border-[#F7931E]/20" });
    } else {
      badges.push({ id: 3, title: "Streaker", desc: "Maintain a streak to unlock", icon: "🔒", color: "bg-white/5 text-smoke/40 border-white/10 opacity-50" });
    }

    // Level Badge
    badges.push({ id: 4, title: `${level} Active`, desc: `Currently studying in ${level}`, icon: "📚", color: "bg-indigo/10 text-indigo border-indigo/20" });

    return badges;
  }, [cfRating, streak, totalSolved, level]);

  // 3. Profile Picture Upload Handler
  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    const file = e.target.files[0];
    
    setUploadingImage(true);
    try {
      const photoUrl = await uploadProfilePicture(userId, file);
      
      // Update the DB
      const { error } = await supabase
        .from("students")
        .update({ photo_url: photoUrl })
        .eq("id", userId);
        
      if (error) throw error;
      
      refreshUserData();
    } catch (err: any) {
      console.error("Upload Error:", err);
      alert("Failed to upload profile picture. Error: " + (err.message || JSON.stringify(err)));
    } finally {
      setUploadingImage(false);
    }
  };

  return (
    <>
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[60]" onClick={onClose} />
      <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
        <div className="w-full max-w-[800px] max-h-[90vh] overflow-y-auto glass-card rounded-2xl shadow-[0_20px_60px_rgba(0,0,0,0.5)] custom-scrollbar animate-scale-in">
          {/* Header */}
          <div className="bg-gradient-to-r from-[#0071BC] to-[#2E3192] p-6 sm:p-8 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-[300px] h-[300px] bg-[#29ABE2]/[0.1] rounded-full blur-[80px] -translate-y-1/2 translate-x-1/3" />
            
            <button onClick={onClose} className="absolute top-4 right-4 w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors z-10">
              <svg className="w-4 h-4 text-white/70" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
            </button>

            <div className="flex flex-col sm:flex-row items-center sm:items-end gap-5 sm:gap-6 relative z-10">
              
              {/* Profile Image with Upload Overlay */}
              <div 
                className="relative group cursor-pointer"
                onClick={() => fileInputRef.current?.click()}
              >
                <div className="w-24 h-24 sm:w-32 sm:h-32 rounded-2xl bg-white/15 backdrop-blur-sm text-white flex items-center justify-center font-black text-[40px] sm:text-[56px] border-[4px] border-white/10 shadow-xl overflow-hidden relative">
                  {uploadingImage ? (
                    <div className="w-8 h-8 border-4 border-white/20 border-t-white rounded-full animate-spin"></div>
                  ) : userPhoto ? (
                    <img src={userPhoto} alt="Profile" className="w-full h-full object-cover" />
                  ) : (
                    userName?.charAt(0).toUpperCase()
                  )}
                </div>
                
                <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity rounded-2xl flex flex-col items-center justify-center gap-1 z-20">
                  <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                  <span className="text-[9px] font-bold text-white uppercase tracking-wider">Change</span>
                </div>
                
                <input 
                  type="file" 
                  accept="image/*" 
                  ref={fileInputRef} 
                  className="hidden" 
                  onChange={handleImageChange}
                />
              </div>

              <div className="text-center sm:text-left">
                <h2 className="text-[28px] sm:text-[36px] font-black text-white leading-tight tracking-tight">{userName}</h2>
                <p className="text-white/60 text-[14px] sm:text-[16px] font-medium">{userEmail}</p>
                <div className="flex items-center justify-center sm:justify-start gap-2 mt-3">
                  <span className="px-3 py-1 rounded-full bg-white/15 text-white text-[11px] font-bold border border-white/10">{level}</span>
                  <span className="px-3 py-1 rounded-full bg-coral/20 text-white text-[11px] font-bold border border-coral/30">C++</span>
                </div>
              </div>
            </div>
          </div>

          {/* Body */}
          <div className="p-6 sm:p-8 space-y-8">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              
              {/* Left Column: Topics */}
              <div className="glass-card rounded-2xl p-5 border border-white/[0.04]">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 rounded-lg bg-[#29ABE2]/10 flex items-center justify-center">
                    <svg className="w-4 h-4 text-[#29ABE2]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>
                  </div>
                  <h3 className="text-[15px] font-bold text-smoke">Strongest Topics</h3>
                </div>
                
                <div className="h-[240px] w-full flex items-center justify-center relative">
                  {loadingRadar ? (
                    <div className="w-8 h-8 border-4 border-[#0071BC]/20 border-t-[#0071BC] rounded-full animate-spin"></div>
                  ) : radarData.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <RadarChart cx="50%" cy="50%" outerRadius="70%" data={radarData}>
                        <PolarGrid stroke="rgba(255,255,255,0.1)" />
                        <PolarAngleAxis dataKey="subject" tick={{ fill: 'rgba(255,255,255,0.5)', fontSize: 10, fontWeight: 600 }} />
                        <PolarRadiusAxis angle={30} tick={false} axisLine={false} />
                        <Radar name="Topics" dataKey="A" stroke="#29ABE2" fill="#0071BC" fillOpacity={0.4} />
                      </RadarChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="text-smoke/30 text-[13px] font-medium text-center">
                      No Codeforces submissions found.<br/>Link your handle and start solving!
                    </div>
                  )}
                </div>
              </div>

              {/* Right Column: Achievements */}
              <div className="glass-card rounded-2xl p-5 border border-white/[0.04]">
                <div className="flex items-center gap-2 mb-6">
                  <div className="w-8 h-8 rounded-lg bg-[#F7931E]/10 flex items-center justify-center">
                    <svg className="w-4 h-4 text-[#F7931E]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" /></svg>
                  </div>
                  <h3 className="text-[15px] font-bold text-smoke">Achievements</h3>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  {generatedBadges.map(badge => (
                    <div key={badge.id} className={`p-3 rounded-xl border ${badge.color} bg-opacity-5 relative group overflow-hidden`}>
                      <div className="absolute top-0 right-0 w-12 h-12 bg-current opacity-[0.03] rounded-full blur-xl -translate-y-1/2 translate-x-1/2" />
                      <div className="text-[24px] mb-2">{badge.icon}</div>
                      <div className="font-bold text-[12px] text-smoke">{badge.title}</div>
                      <div className="text-[10px] text-current opacity-70 mt-0.5 line-clamp-2">{badge.desc}</div>
                    </div>
                  ))}
                </div>
              </div>

            </div>
          </div>
        </div>
      </div>
    </>
  );
}
