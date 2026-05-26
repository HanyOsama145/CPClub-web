"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/lib/AuthContext";
import { supabase } from "@/lib/supabase";
import type { Notification, Task } from "@/lib/db";
import { markNotificationAsRead, markAllNotificationsAsRead, getUnreadCount, subscribeToAllTasks, subscribeToStudentAnnouncements, subscribeToTrainingSheets, getStudentSheetProgress, getStudentActivity, getSessions } from "@/lib/db";
import type { StudentAnnouncement, TrainingSheet, StudentSheetProgress, StudentActivity, Session } from "@/lib/db";
import { getExternalContests, ExternalContest } from "@/lib/contests";
import AnimatedCounter from "./AnimatedCounter";
import StudentCalendar from "./StudentCalendar";
import ActivityHeatmap from "./ActivityHeatmap";
import ProfileModal from "./ProfileModal";
import ProfilePage from "./ProfilePage";
import PreferencesModal from "./PreferencesModal";

// ─── Types ───────────────────────────────────────────────
interface SheetItem {
  id: string;
  name: string;
  topic: string;
  solved: number;
  total: number;
  link: string;
}

interface LeaderboardEntry {
  rank: number;
  name: string;
  handle: string;
  rating: number;
  solved: number;
  delta: number;
}

interface CalendarEvent {
  id: string;
  title: string;
  date: string;
  time: string;
  type: "lecture" | "contest" | "deadline";
  level?: string;
}

interface MaterialItem {
  id: string;
  title: string;
  type: "slides" | "recording" | "editorial" | "resource";
  topic: string;
  url: string;
  date: string;
}

// Mock data removed — all data is now fetched from the database

// ─── Component ───────────────────────────────────────────
export default function StudentDashboard() {
  const { user, userProfile, userName, logout, refreshUserData } = useAuth();
  const [activeTab, setActiveTab] = useState<"overview" | "sheets" | "calendar" | "materials" | "leaderboard" | "profile">("overview");
  const theme = "dark";
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showPreferences, setShowPreferences] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [calendarTasks, setCalendarTasks] = useState<Task[]>([]);
  const [calendarMonth, setCalendarMonth] = useState(new Date());
  const [selectedDay, setSelectedDay] = useState<{ day: number; tasks: Task[] } | null>(null);
  const [calendarLoading, setCalendarLoading] = useState(true);
  const [settingsForm, setSettingsForm] = useState({
    cf_handle: "",
    vjudge_handle: "",
    atcoder_handle: "",
  });
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [settingsMessage, setSettingsMessage] = useState<string | null>(null);

  // DB Data
  const [announcements, setAnnouncements] = useState<StudentAnnouncement[]>([]);
  const [sheets, setSheets] = useState<TrainingSheet[]>([]);
  const [sheetProgress, setSheetProgress] = useState<StudentSheetProgress[]>([]);
  const [activity, setActivity] = useState<StudentActivity[]>([]);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [leaderboard, setLeaderboard] = useState<any[]>([]);
  const [isSyncing, setIsSyncing] = useState(false);
  const [hasSyncedOnLoad, setHasSyncedOnLoad] = useState(false);

  // ─── Sync Progress ──────────────────────────────
  const handleSyncProgress = async () => {
    if (!userProfile?.id || isSyncing) return;
    setIsSyncing(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      await fetch('/api/sync-student', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session?.access_token || ""}`
        },
        body: JSON.stringify({ studentId: userProfile.id })
      });
      // Refetch progress
      const progress = await getStudentSheetProgress(String(userProfile.id));
      setSheetProgress(progress);
      const acts = await getStudentActivity(String(userProfile.id));
      setActivity(acts);
      if (refreshUserData) {
        await refreshUserData();
      }
    } catch (err) {
      console.error("Failed to sync progress:", err);
    } finally {
      setIsSyncing(false);
    }
  };

  useEffect(() => {
    if (userProfile?.id && !hasSyncedOnLoad) {
      setHasSyncedOnLoad(true);
      handleSyncProgress();
    }
  }, [userProfile?.id, hasSyncedOnLoad]);

  // ─── Fetch External Contests ──────────────────────────────
  const [externalContests, setExternalContests] = useState<ExternalContest[]>([]);
  useEffect(() => {
    getExternalContests().then(setExternalContests);
  }, []);

  // ─── Fetch notifications ──────────────────────────────
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    const fetchNotifs = async () => {
      const { data } = await supabase
        .from("notifications")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(20);
      if (!cancelled && data) setNotifications(data as Notification[]);
    };
    fetchNotifs();
    const interval = setInterval(fetchNotifs, 30000);
    return () => { cancelled = true; clearInterval(interval); };
  }, [user]);

  // ─── Fetch Data based on Student Level ───────────────────────────
  useEffect(() => {
    if (!userProfile) return;
    const level = String(userProfile.level || "Level 0");

    const unsubAnnouncements = subscribeToStudentAnnouncements(level, setAnnouncements);
    const unsubSheets = subscribeToTrainingSheets(level, setSheets);
    
    getSessions(level).then(setSessions);
    // Fetch leaderboard for this specific level only
    supabase
      .from("students")
      .select("id, name, codeforces_handle, points, photo_url")
      .eq("level", level)
      .order("points", { ascending: false })
      .limit(50)
      .then(({ data }) => setLeaderboard(data || []));
    
    if (userProfile.id) {
      const studentId = String(userProfile.id);
      getStudentSheetProgress(studentId).then(setSheetProgress);
      getStudentActivity(studentId).then(setActivity);
    }

    return () => {
      unsubAnnouncements();
      unsubSheets();
    };
  }, [userProfile]);

  useEffect(() => {
    setSettingsForm({
      cf_handle: userProfile.cf_handle ? String(userProfile.cf_handle) : "",
      vjudge_handle: userProfile.vjudge_handle ? String(userProfile.vjudge_handle) : "",
      atcoder_handle: userProfile.atcoder_handle ? String(userProfile.atcoder_handle) : "",
    });
  }, [userProfile]);

  const unreadCount = getUnreadCount(notifications);

  const refetchNotifications = async () => {
    if (!user) return;
    const { data } = await supabase
      .from("notifications")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(20);
    if (data) setNotifications(data as Notification[]);
  };

  const handleMarkRead = async (id: string) => {
    await markNotificationAsRead(id);
    await refetchNotifications();
  };

  const handleMarkAllRead = async () => {
    if (!user) return;
    await markAllNotificationsAsRead(user.id);
    await refetchNotifications();
  };

  const handleSaveSettings = async () => {
    if (!user) return;
    setSettingsSaving(true);
    setSettingsMessage(null);
    try {
      const { error } = await supabase
        .from("students")
        .update({
          codeforces_handle: settingsForm.cf_handle || null,
          vjudge_handle: settingsForm.vjudge_handle || null,
          atcoder_handle: settingsForm.atcoder_handle || null,
        })
        .eq("id", user.id);
      if (error) throw error;
      setSettingsMessage("Saved!");
      setTimeout(() => setSettingsMessage(null), 2000);
      handleSyncProgress();
    } catch {
      setSettingsMessage("Failed to save. Try again.");
    } finally {
      setSettingsSaving(false);
    }
  };

  // Derived stats
  const totalSolved = sheetProgress.reduce((a, p) => a + (p.solved_count || 0), 0);
  const totalProblems = sheets.reduce((a, s) => a + (s.total_problems || 0), 0);
  const sheetsCompleted = sheetProgress.filter(p => {
    const sheet = sheets.find(s => s.id === p.sheet_id);
    return sheet && p.solved_count >= sheet.total_problems;
  }).length;
  // Calculate True Consecutive Streak
  let currentStreak = 0;
  if (activity.length > 0) {
    const activeDates = activity
      .filter(a => a.solved_count > 0)
      .map(a => a.date)
      .sort((a, b) => new Date(b).getTime() - new Date(a).getTime());

    if (activeDates.length > 0) {
      const todayStr = new Date().toISOString().split('T')[0];
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const yesterdayStr = yesterday.toISOString().split('T')[0];

      if (activeDates[0] === todayStr || activeDates[0] === yesterdayStr) {
        currentStreak = 1;
        let currentDate = new Date(activeDates[0]);

        for (let i = 1; i < activeDates.length; i++) {
          const expectedDate = new Date(currentDate);
          expectedDate.setDate(expectedDate.getDate() - 1);
          const expectedStr = expectedDate.toISOString().split('T')[0];

          if (activeDates[i] === expectedStr) {
            currentStreak++;
            currentDate = expectedDate;
          } else if (activeDates[i] === activeDates[i-1]) {
            continue; // Ignore duplicates
          } else {
            break; // Streak broken
          }
        }
      }
    }
  }


  const cfRating = Number(userProfile?.points) || 0;
  const myRank = leaderboard.findIndex(s => s.id === userProfile.id) + 1 || "-";

  // Generate 364 days (52 weeks) of streak data
  const generatedStreakData = Array.from({ length: 364 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (363 - i));
    const dateStr = d.toISOString().split('T')[0];
    const act = activity.find(a => a.date === dateStr);
    return act ? act.solved_count : 0;
  });

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 17) return "Good afternoon";
    return "Good evening";
  };

  const getEventColor = (type: string) => {
    switch (type) {
      case "lecture": return { bg: "bg-[#0071BC]/10", text: "text-[#29ABE2]", dot: "bg-[#29ABE2]", border: "border-[#0071BC]/20" };
      case "contest": return { bg: "bg-coral/10", text: "text-coral", dot: "bg-coral", border: "border-coral/20" };
      case "deadline": return { bg: "bg-amber-500/10", text: "text-amber-400", dot: "bg-amber-400", border: "border-amber-500/20" };
      default: return { bg: "bg-white/5", text: "text-smoke/50", dot: "bg-smoke/30", border: "border-white/10" };
    }
  };

  const getStreakIntensity = (val: number) => {
    if (val === 0) return "bg-white/[0.04]";
    if (val <= 1) return "bg-[#39B54A]/20";
    if (val <= 3) return "bg-[#39B54A]/40";
    if (val <= 5) return "bg-[#39B54A]/60";
    return "bg-[#39B54A]/85";
  };

  const getTimeAgo = (dateStr: string) => {
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    return `${days}d ago`;
  };

  // ─── Calendar helpers ───────────────────────────────────
  const getDaysInMonth = (date: Date): (number | null)[] => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const days: (number | null)[] = [];
    for (let i = 0; i < firstDay; i++) days.push(null);
    for (let i = 1; i <= daysInMonth; i++) days.push(i);
    return days;
  };

  const getTasksForDate = (day: number | null): Task[] => {
    if (!day) return [];
    const dateStr = `${calendarMonth.getFullYear()}-${String(calendarMonth.getMonth() + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    return calendarTasks.filter((t) => t.deadline === dateStr);
  };

  const isTodayDate = (day: number | null): boolean => {
    if (!day) return false;
    const today = new Date();
    return day === today.getDate() && calendarMonth.getMonth() === today.getMonth() && calendarMonth.getFullYear() === today.getFullYear();
  };

  const getDiffDays = (deadline: string): number => {
    const d = new Date(deadline);
    d.setHours(23, 59, 59, 999);
    return Math.ceil((d.getTime() - Date.now()) / 86400000);
  };

  const getCalendarTaskColor = (task: Task): string => {
    if (task.status === "Approved" || task.status === "Complete") return "bg-[#39B54A]/20 text-[#39B54A] border border-[#39B54A]/30";
    if (!task.deadline) return "bg-[#0071BC]/20 text-[#29ABE2] border border-[#0071BC]/30";
    const diff = getDiffDays(task.deadline);
    if (diff <= 0) return "bg-coral/20 text-coral border border-coral/30";
    if (diff <= 2) return "bg-[#F7931E]/20 text-[#F7931E] border border-[#F7931E]/30";
    return "bg-[#0071BC]/20 text-[#29ABE2] border border-[#0071BC]/30";
  };

  const calendarDays = getDaysInMonth(calendarMonth);
  const calendarMonthName = calendarMonth.toLocaleDateString("en-US", { month: "long", year: "numeric" });

  const monthTasks = calendarTasks.filter((t) => {
    if (!t.deadline) return false;
    const d = new Date(t.deadline);
    return d.getMonth() === calendarMonth.getMonth() && d.getFullYear() === calendarMonth.getFullYear();
  });

  const upcomingWeekTasks = calendarTasks
    .filter((t) => {
      if (!t.deadline) return false;
      const diff = getDiffDays(t.deadline);
      return diff >= 0 && diff <= 7 && t.status !== "Approved" && t.status !== "Complete";
    })
    .sort((a, b) => new Date(a.deadline!).getTime() - new Date(b.deadline!).getTime());


  const isDark = true;

  // Theme-aware classes
  const t = {
    // Base
    bg: isDark ? "mesh-gradient" : "bg-[#F8F9FC]",
    text: isDark ? "text-smoke" : "text-gray-900",
    textMuted: isDark ? "text-smoke/40" : "text-gray-500",
    textFaint: isDark ? "text-smoke/20" : "text-gray-400",
    // Header
    header: isDark ? "glass border-b border-white/[0.06]" : "bg-white/80 backdrop-blur-xl border-b border-gray-200/60",
    headerGlow: isDark ? "after:absolute after:bottom-0 after:left-0 after:right-0 after:h-px after:bg-gradient-to-r after:from-transparent after:via-[#29ABE2]/30 after:to-transparent" : "",
    // Nav
    navActive: isDark ? "bg-[#0071BC] text-white shadow-lg shadow-[#0071BC]/25" : "bg-[#0071BC] text-white shadow-md shadow-[#0071BC]/20",
    navInactive: isDark ? "text-smoke/35 hover:text-smoke/70 hover:bg-white/[0.04]" : "text-gray-500 hover:text-gray-800 hover:bg-gray-100",
    // Cards
    card: isDark ? "glass-card" : "bg-white border border-gray-200/60 shadow-sm",
    cardHover: isDark ? "hover:bg-white/[0.03]" : "hover:shadow-md hover:border-gray-300/60",
    // Stat cards
    statBlue: isDark ? "stat-card-blue" : "bg-white border border-blue-100 shadow-sm",
    statGreen: isDark ? "stat-card-green" : "bg-white border border-green-100 shadow-sm",
    statOrange: isDark ? "stat-card-orange" : "bg-white border border-orange-100 shadow-sm",
    statRed: isDark ? "stat-card-red" : "bg-white border border-red-100 shadow-sm",
    // Hero
    hero: isDark
      ? "bg-gradient-to-br from-[#0071BC] via-[#2E3192] to-indigo"
      : "bg-gradient-to-br from-[#0071BC] via-[#2E3192] to-[#1a1f5e]",
    // Inputs
    input: isDark
      ? "bg-white/[0.04] border-white/[0.06] text-smoke placeholder:text-smoke/15 focus:border-[#29ABE2]/40"
      : "bg-gray-50 border-gray-200 text-gray-900 placeholder:text-gray-400 focus:border-[#0071BC]/40",
    // Dropdown
    dropdown: isDark ? "glass-card shadow-[0_10px_40px_rgba(0,0,0,0.5)]" : "bg-white border border-gray-200 shadow-xl",
    dropdownItem: isDark ? "text-smoke/90 hover:bg-white/[0.04]" : "text-gray-700 hover:bg-gray-50",
    dropdownDivider: isDark ? "bg-white/[0.05]" : "bg-gray-100",
    // Modal overlay
    overlay: isDark ? "bg-black/60" : "bg-black/30",
    // Progress bar bg
    progressBg: isDark ? "bg-white/[0.06]" : "bg-gray-100",
    // Table
    tableBorder: isDark ? "border-white/[0.06]" : "border-gray-100",
    tableRowHover: isDark ? "hover:bg-white/[0.02]" : "hover:bg-gray-50/80",
    tableRowAlt: isDark ? "divide-white/[0.02]" : "divide-gray-50",
  };

  const navItems = [
    { id: "overview", label: "Overview", icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zm10 0a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zm10 0a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" /></svg> },
    { id: "sheets", label: "Sheets", icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg> },
    { id: "calendar", label: "Schedule", icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg> },
    { id: "materials", label: "Materials", icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" /></svg> },
    { id: "leaderboard", label: "Leaderboard", icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" /></svg> },
    { id: "profile", label: "Profile", icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg> },
  ];

  return (
    <div className={`flex flex-col h-screen overflow-hidden ${t.bg} ${t.text} transition-colors duration-300`}>
      {/* ─── Profile Modal ─── */}
      {showProfileModal && (
        <ProfileModal 
          userId={user?.id || ""}
          userName={userName || "Student"} 
          userEmail={userProfile?.email ? String(userProfile.email) : ""} 
          userPhoto={userProfile?.photo_url ? String(userProfile.photo_url) : ""}
          level={String(userProfile?.level || "Level 0")} 
          cfHandle={userProfile?.codeforces_handle ? String(userProfile.codeforces_handle) : ""}
          cfRating={Number(userProfile?.points || 0)}
          streak={Number(userProfile?.streak || 0)}
          totalSolved={sheetProgress.reduce((a, p) => a + (p.solved_count || 0), 0)}
          refreshUserData={refreshUserData}
          onClose={() => setShowProfileModal(false)} 
        />
      )}

      {/* ─── Preferences Modal ─── */}
      {showPreferences && (
        <PreferencesModal 
          userEmail={userProfile?.email ? String(userProfile.email) : ""} 
          onClose={() => setShowPreferences(false)} 
        />
      )}

      {/* ─── Linked Accounts Modal ─── */}
      {showSettings && (
        <>
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[60]" onClick={() => setShowSettings(false)} />
          <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
            <div className="w-full max-w-[480px] glass-card rounded-2xl shadow-[0_20px_60px_rgba(0,0,0,0.5)] overflow-hidden animate-scale-in">
              {/* Header */}
              <div className="bg-gradient-to-r from-[#0071BC] to-[#2E3192] p-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-white/15 backdrop-blur-sm text-white flex items-center justify-center font-black text-[18px] border border-white/10">
                      {userName?.charAt(0).toUpperCase()}
                    </div>
                    <div className="text-white">
                      <h3 className="text-[16px] font-bold">{userName}</h3>
                      <p className="text-white/50 text-[12px]">{userProfile.email ? String(userProfile.email) : ""}</p>
                    </div>
                  </div>
                  <button onClick={() => setShowSettings(false)} className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors">
                    <svg className="w-4 h-4 text-white/70" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                  </button>
                </div>
                <div className="flex items-center gap-2 mt-3">
                  <span className="px-2.5 py-0.5 rounded-full bg-white/15 text-white/80 text-[10px] font-bold border border-white/10">{String(userProfile.level || "Level 0")}</span>
                  {userProfile.registration_number ? (
                    <span className="text-[10px] text-white/35 font-mono">{String(userProfile.registration_number)}</span>
                  ) : null}
                </div>
              </div>

              <div className="p-6 space-y-5">
                <p className="text-[12px] text-smoke/30">Link your competitive programming handles so coaches can track your progress.</p>

                {[
                  { label: "Codeforces Handle", key: "cf_handle" as const, placeholder: "e.g. tourist" },
                  { label: "Vjudge Handle", key: "vjudge_handle" as const, placeholder: "e.g. john_doe" },
                  { label: "AtCoder Handle", key: "atcoder_handle" as const, placeholder: "e.g. tourist" },
                ].map((field) => (
                  <div key={field.key}>
                    <label className="block text-[11px] font-bold text-smoke/30 uppercase tracking-wider mb-2">{field.label}</label>
                    <input
                      type="text"
                      value={settingsForm[field.key]}
                      onChange={(e) => setSettingsForm(prev => ({ ...prev, [field.key]: e.target.value }))}
                      placeholder={field.placeholder}
                      className="w-full px-4 py-3 bg-white/[0.04] border border-white/[0.06] rounded-xl text-[14px] text-smoke focus:outline-none focus:border-[#29ABE2]/40 focus:ring-2 focus:ring-[#0071BC]/10 placeholder:text-smoke/15 transition-all"
                    />
                  </div>
                ))}

                <div className="flex items-center gap-3 pt-3 border-t border-white/[0.06]">
                  <button
                    onClick={handleSaveSettings}
                    disabled={settingsSaving}
                    className="px-6 py-3 bg-[#0071BC] text-white text-[13px] font-bold rounded-xl hover:bg-[#29ABE2] transition-colors shadow-lg shadow-[#0071BC]/20 disabled:opacity-50"
                  >
                    {settingsSaving ? "Saving..." : "Save Changes"}
                  </button>
                  <button onClick={() => setShowSettings(false)} className="px-4 py-3 text-[13px] font-medium text-smoke/30 hover:text-smoke/60 transition-colors">Cancel</button>
                  {settingsMessage && (
                    <span className={`text-[12px] font-medium ${settingsMessage === "Saved!" ? "text-[#39B54A]" : "text-coral"}`}>
                      {settingsMessage}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* ─── Top Navigation ─── */}
      <header className={`${t.header} sticky top-0 z-50 relative ${t.headerGlow} transition-colors duration-300`}>
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 h-16 sm:h-20 flex items-center justify-between">
          <div className="flex items-center gap-4 sm:gap-8">
            <div className="flex items-center shrink-0">
              <img src="/Students.png" alt="CPCLUB Student" className="h-12 sm:h-16 w-auto max-w-[200px] sm:max-w-[320px] object-contain" />
            </div>

            <nav className="hidden md:flex items-center gap-1">
              {navItems.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as typeof activeTab)}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-[13px] font-semibold transition-all duration-200 ${
                    activeTab === tab.id ? t.navActive : t.navInactive
                  }`}
                >
                  {tab.icon}
                  {tab.label}
                </button>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden xl:flex items-center gap-1">
              <a href={userProfile.codeforces_handle ? `https://codeforces.com/profile/${userProfile.codeforces_handle}` : "https://codeforces.com"} target="_blank" rel="noopener noreferrer" className="px-2 py-1 rounded-md text-[10px] font-bold tracking-wide text-smoke/20 hover:text-[#29ABE2] hover:bg-[#0071BC]/10 transition-all flex items-center gap-1" title="Codeforces">
                <span className="text-[#29ABE2]/40">CF</span>
              </a>
              <a href={userProfile.vjudge_handle ? `https://vjudge.net/user/${userProfile.vjudge_handle}` : "https://vjudge.net"} target="_blank" rel="noopener noreferrer" className="px-2 py-1 rounded-md text-[10px] font-bold tracking-wide text-smoke/20 hover:text-[#39B54A] hover:bg-[#39B54A]/10 transition-all flex items-center gap-1" title="VJudge">
                <span className="text-[#39B54A]/40">VJ</span>
              </a>
              <a href={userProfile.atcoder_handle ? `https://atcoder.jp/users/${userProfile.atcoder_handle}` : "https://atcoder.jp"} target="_blank" rel="noopener noreferrer" className="px-2 py-1 rounded-md text-[10px] font-bold tracking-wide text-smoke/20 hover:text-[#F7931E] hover:bg-[#F7931E]/10 transition-all flex items-center gap-1" title="AtCoder">
                <span className="text-[#F7931E]/40">AC</span>
              </a>
            </div>

            <div className="w-px h-6 bg-white/[0.06] hidden xl:block" />

            <div className="relative">
              <button
                onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
                className="flex items-center gap-2.5 hover:bg-white/[0.04] rounded-lg px-2 py-1.5 transition-all"
              >
                <div className={`w-10 h-10 rounded-full bg-gradient-to-br from-[#29ABE2] to-[#0071BC] text-white flex items-center justify-center font-bold text-[14px] shadow-md shadow-[#0071BC]/25 ring-2 ${isDark ? "ring-[#0d1127]" : "ring-white"} overflow-hidden`}>
                  {userProfile?.photo_url ? (
                    <img src={String(userProfile.photo_url)} alt="Profile" className="w-full h-full object-cover" />
                  ) : (
                    userName?.charAt(0).toUpperCase()
                  )}
                </div>
                <span className={`hidden sm:block text-[13px] font-semibold ${t.textMuted}`}>{userName?.split(" ")[0]}</span>
                <svg className={`w-3.5 h-3.5 ${t.textFaint} hidden sm:block`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
              </button>

              {profileDropdownOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setProfileDropdownOpen(false)} />
                  <div className={`absolute right-0 mt-2 w-52 ${t.dropdown} rounded-xl py-1.5 z-50 animate-slideDown`}>
                    <div className={`px-4 py-2.5 border-b ${t.dropdownDivider} mb-1`}>
                      <p className={`text-[13px] font-bold ${isDark ? "text-smoke/90" : "text-gray-900"} truncate`}>{userName}</p>
                      <p className={`text-[11px] ${t.textFaint} truncate`}>{userProfile.email ? String(userProfile.email) : ""}</p>
                      <span className="inline-block mt-1.5 px-2 py-0.5 rounded-full bg-[#0071BC]/15 text-[#0071BC] text-[10px] font-bold tracking-wide">{String(userProfile.level || "LEVEL 0")}</span>
                    </div>
                    <button
                      onClick={() => { setShowProfileModal(true); setProfileDropdownOpen(false); }}
                      className={`w-full text-left px-4 py-2 text-[13px] ${t.dropdownItem} hover:text-[#0071BC] transition-colors flex items-center gap-2.5`}
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>
                      My Profile
                    </button>
                    <button
                      onClick={() => { setActiveTab("profile"); setProfileDropdownOpen(false); }}
                      className={`w-full text-left px-4 py-2 text-[13px] ${t.dropdownItem} hover:text-[#0071BC] transition-colors flex items-center gap-2.5`}
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                      Edit Profile
                    </button>
                    <button
                      onClick={() => { setShowSettings(true); setProfileDropdownOpen(false); }}
                      className={`w-full text-left px-4 py-2 text-[13px] ${t.dropdownItem} hover:text-[#0071BC] transition-colors flex items-center gap-2.5`}
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" /></svg>
                      Linked Accounts
                    </button>
                    <div className={`w-full h-px ${t.dropdownDivider} my-1`} />
                    <button
                      onClick={() => { setShowPreferences(true); setProfileDropdownOpen(false); }}
                      className={`w-full text-left px-4 py-2 text-[13px] ${t.dropdownItem} hover:text-[#0071BC] transition-colors flex items-center gap-2.5`}
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.066 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.573 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.066-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                      Preferences
                    </button>

                    <button
                      onClick={() => { logout(); setProfileDropdownOpen(false); }}
                      className="w-full text-left px-4 py-2 text-[13px] text-coral hover:bg-coral/5 transition-colors flex items-center gap-2.5"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" /></svg>
                      Sign Out
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Mobile nav */}
        <div className={`md:hidden border-t ${isDark ? "border-white/[0.04]" : "border-gray-200/60"} px-2 py-1.5 flex gap-1 overflow-x-auto`}>
          {navItems.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-semibold whitespace-nowrap transition-all ${
                activeTab === tab.id ? t.navActive : t.navInactive
              }`}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>
      </header>

      {/* ─── Main Content ─── */}
      <main className="relative z-[1] flex-1 w-full max-w-[1400px] mx-auto px-4 sm:px-6 py-6 sm:py-8 overflow-y-auto dashboard-area">

        {/* ════════════════════ CALENDAR TAB ════════════════════ */}
        {activeTab === "calendar" && (
          <div className="h-full w-full flex flex-col">
            <StudentCalendar sessions={sessions} sheets={sheets} externalContests={externalContests} theme={theme} />
          </div>
        )}

        {/* ════════════════════ OVERVIEW TAB ════════════════════ */}
        {activeTab === "overview" && (
          <div className="space-y-5 sm:space-y-6">
            {/* Greeting */}
            <div>
              <h1 className={`text-[24px] sm:text-[32px] font-black tracking-tight leading-tight ${t.text}`}>
                {getGreeting()}, {userName?.split(" ")[0]}
              </h1>
              <p className={`${t.textMuted} text-[13px] sm:text-[14px] mt-1`}>
                {String(userProfile.level || "Level 0")} &middot; {totalSolved} problems solved this season
              </p>
            </div>

            {/* ─── Stat Cards ─── */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              {[
                { label: "Solved", value: totalSolved, sub: `of ${totalProblems} problems`, color: "#0071BC", stat: t.statBlue, progress: totalProblems > 0 ? Math.round((totalSolved / totalProblems) * 100) : 0, icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" /> },
                { label: "Rating", value: cfRating, sub: cfRating > 0 ? "Codeforces" : "Unrated", color: "#39B54A", stat: t.statGreen, icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" /> },
                { label: "Streak", value: currentStreak, sub: `${currentStreak === 1 ? "day" : "days"} in a row`, color: "#F7931E", stat: t.statOrange, icon: <><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 18.657A8 8 0 016.343 7.343S7 9 9 10c0-2 .5-5 2.986-7C14 5 16.09 5.777 17.656 7.343A7.975 7.975 0 0120 13a7.975 7.975 0 01-2.343 5.657z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.879 16.121A3 3 0 1012.015 11L11 14H9c0 .768.293 1.536.879 2.121z" /></> },
                { label: "Sheets", value: sheetsCompleted, sub: `${sheets.length - sheetsCompleted} remaining`, color: "#F85858", stat: t.statRed, suffix: `/${sheets.length}`, icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /> },
              ].map((s, i) => (
                <div key={i} className={`group ${isDark ? s.stat : s.stat} rounded-2xl p-4 sm:p-5 transition-all duration-200 hover:-translate-y-0.5`}>
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ backgroundColor: `${s.color}15` }}>
                      <svg className="w-4 h-4" style={{ color: s.color }} fill="none" stroke="currentColor" viewBox="0 0 24 24">{s.icon}</svg>
                    </div>
                    <span className={`text-[11px] font-semibold ${t.textFaint} uppercase tracking-wider`}>{s.label}</span>
                  </div>
                  <div className={`text-[28px] sm:text-[32px] font-black ${t.text} leading-none`}>
                    {s.label === "Rating" && cfRating === 0 ? (
                      <span className={`text-xl ${t.textMuted}`}>Unrated</span>
                    ) : (
                      <><AnimatedCounter value={s.value} />{s.suffix && <span className={`text-[18px] font-bold ${t.textFaint}`}>{s.suffix}</span>}</>
                    )}
                  </div>
                  <div className={`text-[11px] ${t.textFaint} mt-1.5`}>{s.sub}</div>
                  {s.progress !== undefined && s.progress > 0 && (
                    <div className={`mt-3 w-full ${t.progressBg} rounded-full h-1.5`}>
                      <div className="h-1.5 rounded-full transition-all duration-1000" style={{ width: `${s.progress}%`, backgroundColor: s.color }} />
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* ─── Main Bento: 2/3 + 1/3 ─── */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-5">

              {/* Left Column */}
              <div className="lg:col-span-2 flex flex-col gap-4 sm:gap-5">

                {/* Next Session Hero */}
                <div className="relative bg-gradient-to-br from-[#0071BC] via-[#2E3192] to-indigo text-white rounded-2xl p-6 sm:p-8 overflow-hidden group hover:shadow-[0_12px_40px_rgba(0,113,188,0.3)] transition-all duration-300">
                  <div className="absolute top-0 right-0 w-[350px] h-[350px] bg-[#29ABE2]/[0.08] rounded-full blur-[80px] -translate-y-1/2 translate-x-1/4" />
                  <div className="absolute bottom-0 left-0 w-[250px] h-[250px] bg-[#00A99D]/[0.06] rounded-full blur-[60px] translate-y-1/3 -translate-x-1/3" />

                  <div className="relative z-10">
                    <div className="flex items-center gap-2 mb-5">
                      <div className="relative flex h-2.5 w-2.5">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#39B54A] opacity-75" />
                        <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#39B54A]" />
                      </div>
                      <span className="text-[11px] text-white/50 uppercase tracking-[0.15em] font-bold">Next Session</span>
                    </div>

                    {(() => {
                      const upcomingSession = sessions.find(s => new Date(s.session_date).getTime() >= Date.now() - 86400000);
                      if (!upcomingSession) {
                        return (
                          <div className="flex items-center gap-6 py-2">
                            <div className="w-14 h-14 rounded-2xl bg-white/[0.08] border border-white/[0.06] flex items-center justify-center shrink-0">
                              <svg className="w-7 h-7 text-white/30" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                            </div>
                            <div>
                              <h3 className="text-[20px] sm:text-[22px] font-bold tracking-tight text-white/60">No upcoming sessions</h3>
                              <p className="text-white/30 text-[13px] mt-0.5">Check the <button onClick={() => setActiveTab("calendar")} className="text-white/50 underline underline-offset-2 hover:text-white/70 transition-colors">schedule</button> for past events</p>
                            </div>
                          </div>
                        );
                      }
                      
                      const d = new Date(upcomingSession.session_date);
                      return (
                        <>
                          <h3 className="text-[24px] sm:text-[28px] font-black tracking-tight mb-6">{upcomingSession.title}</h3>

                          <div className="flex flex-wrap gap-6">
                            {[
                              { icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />, label: "Date", value: d.toLocaleDateString("en-US", { weekday: 'long', day: 'numeric', month: 'short' }) },
                              { icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />, label: "Time", value: d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) },
                              { icon: <><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" /></>, label: "Room", value: upcomingSession.room_number || "TBA" },
                            ].map((item, i) => (
                              <div key={i} className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-lg bg-white/[0.08] flex items-center justify-center">
                                  <svg className="w-5 h-5 text-white/65" fill="none" stroke="currentColor" viewBox="0 0 24 24">{item.icon}</svg>
                                </div>
                                <div>
                                  <div className="text-[10px] font-bold text-white/30 uppercase tracking-wider">{item.label}</div>
                                  <div className="text-[13px] font-semibold text-white/90">{item.value}</div>
                                </div>
                              </div>
                            ))}
                          </div>
                        </>
                      );
                    })()}
                  </div>
                </div>

                {/* Streak Heatmap */}
                <ActivityHeatmap activity={activity} theme={theme} />

                {/* Training Sheets Preview */}
                <div className={`${t.card} rounded-2xl p-5 sm:p-6 ${t.cardHover} transition-all duration-200`}>
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-lg bg-[#0071BC]/12 flex items-center justify-center">
                        <svg className="w-3.5 h-3.5 text-[#29ABE2]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                      </div>
                      <h3 className={`text-[14px] font-bold ${t.text}`}>Training Sheets</h3>
                    </div>
                    <button onClick={() => setActiveTab("sheets")} className="text-[12px] font-bold text-[#29ABE2] hover:underline">View All &rarr;</button>
                  </div>
                  <div className="space-y-3">
                    {sheets.slice(0, 3).map((sheet) => {
                      const prog = sheetProgress.find(p => p.sheet_id === sheet.id);
                      const solved = prog ? prog.solved_count : 0;
                      const total = sheet.total_problems || 1;
                      const pct = Math.min(100, Math.round((solved / total) * 100));
                      return (
                        <div key={sheet.id} className="flex items-center gap-4 group cursor-pointer" onClick={() => window.open(sheet.link, "_blank")}>
                          <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-[12px] font-black shrink-0 ${pct === 100 ? "bg-[#39B54A]/12 text-[#39B54A]" : isDark ? "bg-white/[0.04] text-smoke/25" : "bg-gray-100 text-gray-400"}`}>
                            {pct === 100 ? <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" /></svg> : `${pct}%`}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className={`text-[13px] font-bold ${t.text} truncate group-hover:text-[#0071BC] transition-colors`}>{sheet.name}</div>
                            <div className={`text-[11px] ${t.textFaint}`}>{sheet.topic} &middot; {solved}/{total}</div>
                          </div>
                          <div className={`w-20 ${t.progressBg} rounded-full h-1.5 hidden sm:block`}>
                            <div className={`h-1.5 rounded-full transition-all ${pct === 100 ? "bg-[#39B54A]" : pct > 50 ? "bg-[#0071BC]" : isDark ? "bg-white/15" : "bg-gray-300"}`} style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Right Sidebar */}
              <div className="flex flex-col gap-4 sm:gap-5">

                {/* Announcements */}
                <div className={`${t.card} rounded-2xl p-5 sm:p-6 ${t.cardHover} transition-all duration-200`}>
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-lg bg-coral/12 flex items-center justify-center">
                        <svg className="w-3.5 h-3.5 text-coral" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5.882V19.24a1.76 1.76 0 01-3.417.592l-2.147-6.15M18 13a3 3 0 100-6M5.436 13.683A4.001 4.001 0 017 6h1.832c4.1 0 7.625-1.234 9.168-3v14c-1.543-1.766-5.067-3-9.168-3H7a3.988 3.988 0 01-1.564-.317z" /></svg>
                      </div>
                      <h3 className={`text-[14px] font-bold ${t.text}`}>Announcements</h3>
                      {unreadCount > 0 && (
                        <span className="min-w-[18px] h-[18px] rounded-full bg-coral text-white text-[10px] font-bold flex items-center justify-center px-1">{unreadCount}</span>
                      )}
                    </div>
                    {unreadCount > 0 && (
                      <button onClick={handleMarkAllRead} className="text-[10px] font-bold text-smoke/20 hover:text-[#29ABE2] transition-colors">Mark read</button>
                    )}
                  </div>
                  <div className="space-y-2.5">
                    {announcements.length === 0 ? (
                      <div className="text-center py-6">
                        <div className="w-10 h-10 rounded-full bg-white/[0.03] flex items-center justify-center mx-auto mb-2">
                          <svg className="w-5 h-5 text-smoke/10" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" /></svg>
                        </div>
                        <p className="text-[11px] text-smoke/15">No announcements yet</p>
                      </div>
                    ) : (
                      announcements.slice(0, 4).map((ann) => (
                        <div
                          key={ann.id}
                          className="group p-3 rounded-xl transition-all cursor-pointer bg-[#0071BC]/[0.08] border border-[#0071BC]/20 hover:bg-[#0071BC]/[0.12]"
                        >
                          <div className="flex items-center gap-2 mb-1">
                            <div className="w-1.5 h-1.5 rounded-full bg-[#29ABE2] shrink-0" />
                            <span className="text-[10px] text-smoke/15">{ann.created_at ? getTimeAgo(ann.created_at) : ""}</span>
                          </div>
                          <h4 className="text-[12px] font-bold truncate text-smoke/80 group-hover:text-[#29ABE2] transition-colors">{ann.title}</h4>
                          <p className="text-[11px] text-smoke/20 line-clamp-2 mt-0.5">{ann.content}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Upcoming Schedule */}
                <div className={`${t.card} rounded-2xl p-5 sm:p-6 ${t.cardHover} transition-all duration-200`}>
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-lg bg-[#0071BC]/12 flex items-center justify-center">
                        <svg className="w-3.5 h-3.5 text-[#29ABE2]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                      </div>
                      <h3 className={`text-[14px] font-bold ${t.text}`}>Upcoming</h3>
                    </div>
                    <button onClick={() => setActiveTab("calendar")} className="text-[11px] font-bold text-[#29ABE2] hover:underline">All &rarr;</button>
                  </div>
                  <div className="space-y-2">
                    {(() => {
                      const sessionEvents = sessions.map(s => ({
                        id: s.id,
                        title: s.title,
                        date: s.session_date,
                        time: new Date(s.session_date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                        type: s.session_type.toLowerCase() === "contest" ? "contest" : "lecture"
                      }));
                      const sheetEvents = sheets.filter(s => s.deadline).map(s => ({
                        id: s.id + "-deadline",
                        title: `Deadline: ${s.name}`,
                        date: s.deadline!,
                        time: new Date(s.deadline!).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                        type: "deadline"
                      }));
                      const extEvents = externalContests.map(c => ({
                        id: c.id,
                        title: c.title,
                        date: c.date,
                        time: c.time,
                        type: c.type
                      }));
                      const allEvents = [...sessionEvents, ...sheetEvents, ...extEvents]
                        .filter(e => new Date(e.date).getTime() >= Date.now() - 86400000)
                        .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
                        .slice(0, 4);
                        
                      return allEvents.map((ev) => {
                        let c = getEventColor(ev.type);
                        if (ev.type === "codeforces") c = { bg: "bg-[#1f8acb]/10", border: "border-[#1f8acb]/20", dot: "bg-[#1f8acb]", text: "text-[#1f8acb]" };
                        if (ev.type === "atcoder") c = { bg: "bg-gray-800", border: "border-gray-600", dot: "bg-white", text: "text-white" };

                        return (
                          <div key={ev.id} className={`flex items-center gap-3 p-3 rounded-xl ${c.bg} border ${c.border} transition-all hover:-translate-y-0.5`}>
                            <div className={`w-2 h-2 rounded-full ${c.dot} shrink-0`} />
                            <div className="min-w-0 flex-1">
                              <div className={`text-[12px] font-bold ${c.text} truncate`}>{ev.title}</div>
                              <div className="text-[10px] text-smoke/20">{new Date(ev.date).toLocaleDateString("en-US", { month: "short", day: "numeric" })} &middot; {ev.time}</div>
                            </div>
                          </div>
                        );
                      });
                    })()}
                  </div>
                </div>

                {/* Leaderboard Snippet */}
                <div className={`${t.card} rounded-2xl p-5 sm:p-6 ${t.cardHover} transition-all duration-200`}>
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-lg bg-[#F7931E]/12 flex items-center justify-center">
                        <svg className="w-3.5 h-3.5 text-[#F7931E]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" /></svg>
                      </div>
                      <h3 className={`text-[14px] font-bold ${t.text}`}>Your Rank</h3>
                    </div>
                    <button onClick={() => setActiveTab("leaderboard")} className="text-[11px] font-bold text-[#29ABE2] hover:underline">Full Board &rarr;</button>
                  </div>
                  <div className={`flex items-center gap-4 p-4 rounded-xl ${isDark ? "bg-gradient-to-r from-[#0071BC]/10 to-[#2E3192]/5 border border-[#0071BC]/15" : "bg-blue-50 border border-blue-100"}`}>
                    <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#29ABE2] to-[#0071BC] text-white flex items-center justify-center text-[18px] font-black shadow-md shadow-[#0071BC]/20">#{myRank}</div>
                    <div>
                      <div className={`text-[14px] font-bold ${t.text}`}>{userName}</div>
                      <div className={`text-[11px] ${t.textFaint}`}>Rating: {cfRating} &middot; {totalSolved} solved</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ════════════════════ SHEETS TAB ════════════════════ */}
        {activeTab === "sheets" && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h1 className={`text-[24px] sm:text-[28px] font-black tracking-tight ${t.text}`}>Training Sheets</h1>
                <p className={`${t.textMuted} text-[14px] mt-1`}>{sheetsCompleted} of {sheets.length} sheets completed &middot; {totalSolved} total problems solved</p>
              </div>
              <button 
                onClick={handleSyncProgress}
                disabled={isSyncing}
                className="flex items-center justify-center gap-2 px-5 py-2.5 bg-[#0071BC] text-white rounded-xl font-bold text-[13px] hover:bg-[#29ABE2] transition-colors disabled:opacity-50 shrink-0 shadow-lg shadow-[#0071BC]/20"
              >
                <svg className={`w-4 h-4 ${isSyncing ? "animate-spin" : ""}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
                {isSyncing ? "Syncing Progress..." : "Sync VJudge Progress"}
              </button>
            </div>

            <div className="grid gap-4">
              {sheets.map((sheet) => {
                const prog = sheetProgress.find(p => p.sheet_id === sheet.id);
                const solved = prog ? prog.solved_count : 0;
                const total = sheet.total_problems || 1;
                const pct = Math.min(100, Math.round((solved / total) * 100));
                const isComplete = pct === 100;
                return (
                  <div key={sheet.id} className={`${t.card} rounded-2xl p-4 sm:p-5 group ${t.cardHover} transition-all duration-200 relative hover:-translate-y-0.5`}>
                    {sheet.vjudge_contest_id && (
                      <div className="absolute top-0 right-0 translate-x-2 -translate-y-2">
                        <span className="px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider bg-gradient-to-r from-emerald-500/20 to-emerald-400/10 text-emerald-400 border border-emerald-500/20 shadow-lg backdrop-blur-md">VJudge Group</span>
                      </div>
                    )}
                    {sheet.codeforces_contest_id && (
                      <div className="absolute top-0 right-0 translate-x-2 -translate-y-2">
                        <span className="px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider bg-gradient-to-r from-blue-500/20 to-blue-400/10 text-blue-400 border border-blue-500/20 shadow-lg backdrop-blur-md">Codeforces Group</span>
                      </div>
                    )}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4 mt-1">
                      <div className="flex items-center gap-4 cursor-pointer" onClick={() => window.open(sheet.link, "_blank")}>
                        <div className={`w-12 h-12 rounded-xl flex items-center justify-center text-[14px] font-black shrink-0 transition-colors ${isComplete ? "bg-[#39B54A]/20 text-[#39B54A]" : "bg-white/[0.04] text-smoke/25 group-hover:bg-[#0071BC]/10 group-hover:text-[#29ABE2]"}`}>
                          {isComplete ? <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" /></svg> : `${pct}%`}
                        </div>
                        <div>
                          <h3 className={`text-[15px] font-bold ${t.text} group-hover:text-[#0071BC] transition-colors`}>{sheet.name}</h3>
                          <p className={`text-[12px] ${t.textFaint}`}>{sheet.topic}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className={`text-[20px] font-black ${t.text}`}>{solved}<span className={t.textFaint}>/{total}</span></div>
                        <div className={`text-[11px] font-bold ${isComplete ? "text-[#39B54A]" : t.textFaint}`}>{isComplete ? "Completed" : `${total - solved} remaining`}</div>
                      </div>
                    </div>
                    <div className="w-full bg-white/[0.06] rounded-full h-2.5 overflow-hidden">
                      <div className={`h-2.5 rounded-full transition-all duration-700 relative ${isComplete ? "bg-gradient-to-r from-[#39B54A] to-[#39B54A]/70" : pct > 50 ? "bg-gradient-to-r from-[#0071BC] to-[#29ABE2]" : "bg-gradient-to-r from-white/10 to-white/20"}`} style={{ width: `${pct}%` }}>
                        {pct > 0 && <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent animate-[shimmer_2s_infinite]" style={{ backgroundSize: '200% 100%' }} />}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}


        {/* ════════════════════ LEADERBOARD TAB ════════════════════ */}
        {activeTab === "leaderboard" && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h1 className={`text-[24px] sm:text-[28px] font-black tracking-tight ${t.text}`}>Leaderboard</h1>
                <p className={`${t.textMuted} text-[14px] mt-1`}>Sorted by Codeforces Rating &middot; Your rank: #{myRank}</p>
              </div>
            </div>

            {(() => {
              const top3 = [leaderboard[1], leaderboard[0], leaderboard[2]];
              
              return (
                <>
                  {/* Top 3 Podium */}
                  <div className="grid grid-cols-3 gap-3 sm:gap-4 max-w-2xl mx-auto">
                    {top3.map((entry, idx) => {
                      if (!entry) return <div key={`empty-${idx}`} />;
                      const heights = ["h-28", "h-36", "h-24"];
                      const colors = [
                        "from-gray-400 to-gray-500",
                        "from-amber-300 to-amber-500",
                        "from-amber-700 to-amber-900"
                      ];
                      const bgScale = ["scale-95 opacity-50", "scale-110 opacity-100 shadow-[0_0_40px_rgba(251,191,36,0.3)]", "scale-90 opacity-40"];
                      const ringColors = ["ring-gray-400/50", "ring-amber-400 border-[3px] border-amber-200", "ring-amber-800/50"];
                      
                      return (
                        <div key={entry.id || idx} className="flex flex-col items-center justify-end relative z-10 group">
                          <div className="flex flex-col items-center mb-3">
                            <div className={`w-12 h-12 sm:w-16 sm:h-16 rounded-full bg-dark-elevated shadow-xl overflow-hidden mb-2 ${ringColors[idx]} transition-transform duration-500 group-hover:-translate-y-2 relative`}>
                              <div className="absolute inset-0 bg-gradient-to-br from-[#0071BC]/20 to-[#29ABE2]/20 flex items-center justify-center font-black text-xl text-smoke">
                                {entry.photo_url ? (
                                  <img src={entry.photo_url} alt={entry.name} className="w-full h-full object-cover" />
                                ) : (
                                  entry.name.charAt(0).toUpperCase()
                                )}
                              </div>
                            </div>
                            <span className="text-[12px] sm:text-[14px] font-bold text-smoke text-center line-clamp-1 w-full max-w-[100px]">{entry.name}</span>
                            <span className="text-[10px] sm:text-[12px] font-mono font-medium text-amber-400">{entry.points || "Unrated"}</span>
                          </div>
                          
                          <div className={`w-full ${heights[idx]} bg-gradient-to-t ${colors[idx]} rounded-t-xl relative overflow-hidden flex items-start justify-center pt-2 sm:pt-4 ${bgScale[idx]}`}>
                            <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] mix-blend-overlay opacity-20" />
                            <span className="text-xl sm:text-2xl font-black text-white/90 drop-shadow-md">
                              {idx === 0 ? "2" : idx === 1 ? "1" : "3"}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Full Table */}
                  <div className={`${t.card} rounded-2xl overflow-hidden mt-8`}>
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead>
                          <tr className={`border-b ${t.tableBorder}`}>
                            <th className={`text-left px-5 py-3 text-[10px] font-bold ${t.textFaint} uppercase tracking-wider w-12`}>#</th>
                            <th className={`text-left px-5 py-3 text-[10px] font-bold ${t.textFaint} uppercase tracking-wider`}>Name</th>
                            <th className={`text-left px-5 py-3 text-[10px] font-bold ${t.textFaint} uppercase tracking-wider hidden sm:table-cell`}>Handle</th>
                            <th className={`text-right px-5 py-3 text-[10px] font-bold ${t.textFaint} uppercase tracking-wider`}>Rating</th>
                          </tr>
                        </thead>
                        <tbody className={`divide-y ${t.tableRowAlt}`}>
                          {leaderboard.map((student: any, idx: number) => {
                            const isMe = student.id === userProfile.id;
                            return (
                              <tr key={student.id} className={`${t.tableRowHover} transition-colors ${isMe ? (isDark ? 'bg-[#0071BC]/5' : 'bg-blue-50') : ''}`}>
                                <td className="px-5 py-4">
                                  <span className={`text-[13px] font-black ${idx < 3 ? 'text-amber-400' : 'text-smoke/30'}`}>
                                    #{idx + 1}
                                  </span>
                                </td>
                                <td className="px-5 py-4">
                                  <div className="flex items-center gap-3">
                                    <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold overflow-hidden ${isMe ? 'bg-[#0071BC]/20 text-[#29ABE2]' : 'bg-dark-bg text-smoke/50'}`}>
                                      {student.photo_url ? (
                                        <img src={student.photo_url} alt={student.name} className="w-full h-full object-cover" />
                                      ) : (
                                        student.name.charAt(0).toUpperCase()
                                      )}
                                    </div>
                                    <span className={`text-[13px] font-bold ${isMe ? 'text-[#0071BC]' : t.text}`}>
                                      {student.name} {isMe && "(You)"}
                                    </span>
                                  </div>
                                </td>
                                <td className={`px-5 py-4 hidden sm:table-cell text-[12px] font-medium ${t.textMuted}`}>
                                  {student.codeforces_handle || "—"}
                                </td>
                                <td className="px-5 py-4 text-right">
                                  <span className={`text-[13px] font-mono font-bold ${student.points > 0 ? 'text-amber-400' : 'text-smoke/20'}`}>
                                    {student.points || "Unrated"}
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              );
            })()}
          </div>
        )}

        {/* ════════════════════ MATERIALS TAB ════════════════════ */}
        {activeTab === "materials" && (
          <div className="space-y-6">
            <div>
              <h1 className={`text-[24px] sm:text-[28px] font-black tracking-tight ${t.text}`}>Materials</h1>
              <p className={`${t.textMuted} text-[14px] mt-1`}>Lecture slides, recordings, editorials, and resources for {String(userProfile.level || "Level 0")}</p>
            </div>

            {/* Coming Soon State */}
            <div className={`${t.card} rounded-2xl p-8 sm:p-12 text-center`}>
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#0071BC]/20 to-[#2E3192]/20 flex items-center justify-center mx-auto mb-5 border border-[#0071BC]/10">
                <svg className="w-8 h-8 text-[#29ABE2]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" /></svg>
              </div>
              <h3 className={`text-[18px] font-bold ${t.text} mb-2`}>Materials Coming Soon</h3>
              <p className={`${t.textMuted} text-[14px] max-w-md mx-auto leading-relaxed`}>
                Lecture slides, video recordings, problem editorials, and curated resources will appear here once your coaches start uploading them.
              </p>
              <div className="flex items-center justify-center gap-4 mt-6">
                {[
                  { icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />, label: "Slides", color: "text-[#29ABE2]" },
                  { icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />, label: "Recordings", color: "text-[#39B54A]" },
                  { icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />, label: "Editorials", color: "text-[#F7931E]" },
                  { icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />, label: "Resources", color: "text-coral" },
                ].map((item, i) => (
                  <div key={i} className={`flex flex-col items-center gap-1.5 p-3 rounded-xl ${isDark ? "bg-white/[0.03] border border-white/[0.04]" : "bg-gray-50 border border-gray-100"}`}>
                    <svg className={`w-5 h-5 ${item.color}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">{item.icon}</svg>
                    <span className={`text-[10px] font-bold ${t.textFaint} uppercase tracking-wider`}>{item.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ════════════════════ PROFILE TAB ════════════════════ */}
        {activeTab === "profile" && (
          <ProfilePage />
        )}

      </main>
    </div>
  );
}
