"use client";

import { useState, useEffect, useRef } from "react";
import { useAuth } from "@/lib/AuthContext";
import { supabase } from "@/lib/supabase";
import type { Notification, Task } from "@/lib/db";
import { markNotificationAsRead, markAllNotificationsAsRead, getUnreadCount, subscribeToAllTasks, subscribeToStudentAnnouncements, subscribeToTrainingSheets, getStudentSheetProgress, getStudentActivity, getSessions } from "@/lib/db";
import type { StudentAnnouncement, TrainingSheet, StudentSheetProgress, StudentActivity, Session } from "@/lib/db";
import { getExternalContests, ExternalContest } from "@/lib/contests";
import AnimatedCounter from "./AnimatedCounter";
import StudentCalendar from "./StudentCalendar";
import ActivityHeatmap from "./ActivityHeatmap";
import SettingsModal from "./SettingsModal";
import PvpArena from "./PvpArena";
import PracticeHub from "./PracticeHub";
import LearnHub from "./LearnHub";
import DriveUI from "./DriveUI";
import ProfilePage from "./ProfilePage";
import SpotlightTour, { TourStep } from "./SpotlightTour";
import Celebration from "./Celebration";
import BadgeMedal from "./BadgeMedal";
import BadgeCelebration from "./BadgeCelebration";
import { fetchSignedVjudge, vjStatusUrl, vjRankUrl, vjSolveDetailUrl } from "@/lib/vjudgeShared";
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
  const [activeTab, setActiveTab] = useState<"overview" | "sheets" | "practice" | "learn" | "calendar" | "materials" | "leaderboard" | "pvp" | "profile">("overview");
  // ─── Dashboard theme ──────────────────────────────────────
  // "light" = matches the public website · "dark" = premium-dark (original).
  // This single value drives the whole dashboard (shell + subcomponents).
  const theme = "light" as "light" | "dark";
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [profileView, setProfileView] = useState<"profile" | "badges">("profile");
  // Rings render "empty" for the first paint, then animate to their value (draw-on).
  const [ringsDrawn, setRingsDrawn] = useState(false);
  useEffect(() => { const r = requestAnimationFrame(() => setRingsDrawn(true)); return () => cancelAnimationFrame(r); }, []);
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

  // ─── Badges & all-platform stats (computed server-side; students can only toggle visibility) ───
  type AchievementDef = { id: string; category: string; tier: number; name: string; description: string; icon: string; threshold: number | null; prize: string | null; sort_order: number };
  type EarnedBadge = { student_id: string; achievement_id: string; earned_at: string; visible: boolean; showcase_order: number | null };
  type StudentStats = { total_solved: number; cf_solved: number; vj_solved: number; current_streak: number; longest_streak: number };
  const [achievementDefs, setAchievementDefs] = useState<AchievementDef[]>([]);
  const [earnedBadges, setEarnedBadges] = useState<EarnedBadge[]>([]);
  const [celebrateQueue, setCelebrateQueue] = useState<AchievementDef[]>([]);
  const seenBadgeIdsRef = useRef<Set<string> | null>(null);
  const [stats, setStats] = useState<StudentStats | null>(null);

  // ─── Membership (per season; admins activate; "you keep what you joined for") ───
  type SeasonConfig = { season: string; season_start: string | null; season_end: string | null; registration_open?: boolean };
  const [ownedSeasons, setOwnedSeasons] = useState<string[]>([]);
  const [seasonConfig, setSeasonConfig] = useState<SeasonConfig | null>(null);
  const [membershipLoaded, setMembershipLoaded] = useState(false);

  const fetchMembership = async (studentId: string) => {
    const [{ data: m }, { data: c }] = await Promise.all([
      supabase.from("student_memberships").select("season").eq("student_id", studentId),
      supabase.from("site_config").select("season, season_start, season_end, registration_open").eq("id", 1).maybeSingle(),
    ]);
    setOwnedSeasons((m || []).map((r: any) => String(r.season)));
    setSeasonConfig((c as SeasonConfig) || null);
    setMembershipLoaded(true);
  };

  // ─── Onboarding: intro tour + handle verification state ───
  const [introOpen, setIntroOpen] = useState(false);
  const [introStep, setIntroStep] = useState(0);
  const [introAutoChecked, setIntroAutoChecked] = useState(false);
  const [verifyPlatform, setVerifyPlatform] = useState<"codeforces" | "vjudge" | null>(null);
  const [verifyHandle, setVerifyHandle] = useState("");
  const [verifyChallenge, setVerifyChallenge] = useState<{ problem: string; url: string; expiresAt: number } | null>(null);
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [verifyMsg, setVerifyMsg] = useState<string | null>(null);

  // Show the intro once per account (first login), after we know the membership
  // state. Only for members — non-members see the "join us" panel instead of the
  // dashboard the tour points at, so the spotlight would have nothing to target.
  useEffect(() => {
    if (!userProfile?.id || !membershipLoaded || introAutoChecked) return;
    setIntroAutoChecked(true);
    if (ownedSeasons.length === 0) return; // not a member yet — skip the tour
    if (!userProfile.intro_seen_at) {
      setIntroStep(0);
      setIntroOpen(true);
    }
  }, [userProfile?.id, userProfile?.intro_seen_at, membershipLoaded, introAutoChecked, ownedSeasons.length]);

  const fetchBadges = async (studentId: string) => {
    const [{ data: defs }, { data: earned }, { data: st }] = await Promise.all([
      supabase.from("achievements").select("*").order("sort_order"),
      supabase.from("student_achievements").select("student_id, achievement_id, earned_at, visible, showcase_order"),
      supabase.from("student_stats").select("total_solved, cf_solved, vj_solved, current_streak, longest_streak").eq("student_id", studentId).maybeSingle(),
    ]);
    const defsList = (defs as AchievementDef[]) || [];
    const earnedList = (earned as EarnedBadge[]) || [];
    setAchievementDefs(defsList);
    setEarnedBadges(earnedList);
    setStats((st as StudentStats | null) || null);

    // Celebrate badges earned since the last check (never on the very first load).
    const myIds = new Set(earnedList.filter(b => b.student_id === studentId).map(b => b.achievement_id));
    if (seenBadgeIdsRef.current === null) {
      seenBadgeIdsRef.current = myIds; // baseline
    } else {
      const fresh = [...myIds].filter(id => !seenBadgeIdsRef.current!.has(id));
      seenBadgeIdsRef.current = myIds;
      if (fresh.length) {
        const newDefs = fresh
          .map(id => defsList.find(d => d.id === id))
          .filter((d): d is AchievementDef => !!d)
          .sort((a, b) => a.sort_order - b.sort_order);
        if (newDefs.length) setCelebrateQueue(q => [...q, ...newDefs]);
      }
    }
  };

  // Showcase: a student features up to 3 earned badges; only those are shown to others.
  const MAX_SHOWCASE = 3;
  const myShowcased = () =>
    earnedBadges.filter(b => b.student_id === String(userProfile?.id) && b.showcase_order != null);

  // Add a badge to the next free showcase slot, or remove it if already showcased.
  const toggleShowcase = async (achievementId: string) => {
    if (!userProfile?.id) return;
    const me = String(userProfile.id);
    const current = earnedBadges.find(b => b.student_id === me && b.achievement_id === achievementId);
    if (!current) return;
    let next: number | null = null;
    if (current.showcase_order == null) {
      const used = new Set(myShowcased().map(b => b.showcase_order));
      const free = [1, 2, 3].find(n => !used.has(n));
      if (!free) return; // showcase is full
      next = free;
    }
    setEarnedBadges(prev => prev.map(b => (b.student_id === me && b.achievement_id === achievementId ? { ...b, showcase_order: next } : b)));
    const { error } = await supabase
      .from("student_achievements")
      .update({ showcase_order: next })
      .eq("student_id", me)
      .eq("achievement_id", achievementId);
    if (error) await fetchBadges(me); // server rejected (e.g. limit) — resync to truth
  };

  // Showcased badges for any student, in slot order (leaderboard + profile).
  // RLS guarantees other students' non-showcased badges never reach the client.
  const badgesFor = (studentId: string): AchievementDef[] =>
    earnedBadges
      .filter(b => b.student_id === studentId && b.showcase_order != null)
      .sort((a, b) => (a.showcase_order ?? 9) - (b.showcase_order ?? 9))
      .map(b => achievementDefs.find(d => d.id === b.achievement_id))
      .filter((d): d is AchievementDef => !!d)
      .slice(0, MAX_SHOWCASE);

  // Membership flags. Until loaded, assume member so nothing flashes locked.
  const currentSeason = seasonConfig?.season || "";
  const hasAnyMembership = !membershipLoaded || ownedSeasons.length > 0;
  const isCurrentMember = !membershipLoaded || (!!currentSeason && ownedSeasons.includes(currentSeason));
  const showJoin = membershipLoaded && ownedSeasons.length === 0;

  // Encouraging "join the club" experience for students who haven't joined yet.
  // Deliberately no fee/payment language — this is an invitation.
  const renderJoinPanel = (context: "overview" | "sheets" | "practice" | "learn" | "materials" | "leaderboard" | "pvp" | "badges") => {
    const first = userName?.split(" ")[0] || "there";
    const start = seasonConfig?.season_start ? new Date(seasonConfig.season_start + "T00:00:00") : null;
    const startsSoon = !!start && start.getTime() > Date.now();
    const startLabel = start ? start.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }) : null;
    const what: Record<typeof context, string> = {
      overview: "", sheets: "Training sheets", practice: "Practice recommendations", learn: "Learn lessons", materials: "Lecture materials", leaderboard: "The leaderboard", pvp: "PvP duels", badges: "Badges & achievements",
    };
    // Locked tabs get a compact pointer back to the one invitation on the Overview.
    if (context !== "overview") {
      return (
        <div className={`${t.card} rounded-2xl p-8 text-center max-w-xl mx-auto`}>
          <div className="text-[40px] leading-none mb-3">🔒</div>
          <h2 className={`text-[20px] font-black tracking-tight ${t.text}`}>{what[context]} unlock when you join</h2>
          <p className={`text-[13px] ${t.textMuted} mt-2 max-w-[44ch] mx-auto leading-relaxed`}>Part of the training experience for club members.</p>
          <button onClick={() => setActiveTab("overview")} className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0071BC] text-white text-[13px] font-bold hover:bg-[#1a86d0] transition-colors">
            See what you get &rarr;
          </button>
        </div>
      );
    }

    return (
      <div className="space-y-5 sm:space-y-6">
        <div className={`${t.card} rounded-2xl p-6 sm:p-8 relative overflow-hidden`}>
          <div className="absolute -top-24 -right-24 w-80 h-80 rounded-full bg-[#29ABE2]/[0.08] blur-3xl pointer-events-none" aria-hidden />
          <div className="absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-[#39B54A]/[0.06] blur-3xl pointer-events-none" aria-hidden />
          <div className="relative">
            <div className="text-[11px] font-bold tracking-[0.15em] text-[#29ABE2] mb-3">CPCLUB &middot; {currentSeason ? `SEASON ${currentSeason}` : "NEW SEASON"}</div>
            <h1 className={`text-[26px] sm:text-[34px] font-black tracking-tight leading-[1.05] ${t.text}`}>
              What are you waiting for, {first}?<br />
              <span className="text-[#29ABE2]">Join us this season.</span>
            </h1>
            <p className={`text-[14px] ${t.textMuted} mt-4 max-w-[56ch] leading-relaxed`}>
              {startsSoon && startLabel ? `The new season kicks off ${startLabel}. ` : "The season is underway. "}
              Train with our coaches, solve real problems, climb the leaderboard, and earn badges along the way — growing from your first solved problem toward ECPC and beyond.
            </p>

            <div className="mt-7 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {[
                { icon: "🎯", title: "Structured training", body: "Three levels that take you from your first loop to advanced algorithms." },
                { icon: "📅", title: "Weekly sessions", body: "Lectures and upsolving sessions led by experienced coaches." },
                { icon: "🏆", title: "Real practice", body: "Regular practice contests that build toward ECPC and beyond." },
                { icon: "🤝", title: "A team behind you", body: "Mentorship, feedback, and people chasing the same goals as you." },
              ].map(f => (
                <div key={f.title} className="rounded-xl p-4 bg-onyx/[0.04] border border-onyx/[0.06]">
                  <div className="text-[24px] leading-none mb-2.5">{f.icon}</div>
                  <div className={`text-[13px] font-bold ${t.text}`}>{f.title}</div>
                  <div className={`text-[12px] ${t.textMuted} mt-1 leading-snug`}>{f.body}</div>
                </div>
              ))}
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              {seasonConfig?.registration_open ? (
                <a href="/join" className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0071BC] text-white text-[13px] font-bold hover:bg-[#1a86d0] transition-colors">
                  Register for this season &rarr;
                </a>
              ) : (
                <span className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-onyx/[0.05] border border-onyx/[0.08] text-[13px] font-bold text-onyx/70">
                  🔒 Registration is closed for now
                </span>
              )}
              <button onClick={() => setActiveTab("calendar")} className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-onyx/[0.10] text-[13px] font-bold ${t.textMuted} hover:text-[#29ABE2] hover:border-[#29ABE2]/40 transition-colors`}>
                See the schedule
              </button>
              <span className={`text-[12px] ${t.textFaint}`}>
                {seasonConfig?.registration_open
                  ? "Secure your spot for the season."
                  : "Hang tight — we’ll open registration again for the next season."}
              </span>
            </div>
          </div>
        </div>

        {context === "overview" && (
          <div className={`${t.card} rounded-2xl p-5 flex items-center justify-between gap-4 flex-wrap`}>
            <div>
              <div className={`text-[13px] font-bold ${t.text}`}>Announcements and the schedule are open to everyone</div>
              <div className={`text-[12px] ${t.textMuted} mt-0.5`}>Keep an eye on them while you decide — sessions and contests are posted there.</div>
            </div>
            <button onClick={() => setActiveTab("calendar")} className="text-[12px] font-bold text-[#29ABE2] hover:underline">Open schedule &rarr;</button>
          </div>
        )}
      </div>
    );
  };

  // ─── Sync Progress ──────────────────────────────
  // VJudge blocks our server, so the browser fetches the VJudge pages through the
  // club's Worker (which signs them) and sends them with the sync request. The
  // server checks each signature, so the data can't be faked. Codeforces is
  // still fetched by the server.
  const collectSignedVjudge = async () => {
    // Level 0 doesn't use VJudge, so don't make them wait on VJudge requests.
    if (String(userProfile?.level || "Level 0") === "Level 0") return {};
    try {
      const handle = String(userProfile?.vjudge_handle || "").trim() || String(userProfile?.codeforces_handle || "").trim();
      const { data: vjSheets } = await supabase.from("training_sheets").select("vjudge_contest_id").not("vjudge_contest_id", "is", null);
      const ids = Array.from(new Set((vjSheets || []).map((s) => String(s.vjudge_contest_id))));
      const [status, solve, ...ranks] = await Promise.all([
        handle ? fetchSignedVjudge(vjStatusUrl(handle, 100)) : Promise.resolve(null),
        handle ? fetchSignedVjudge(vjSolveDetailUrl(handle)) : Promise.resolve(null),
        ...ids.map((id) => fetchSignedVjudge(vjRankUrl(id))),
      ]);
      return { status, solve, ranks: ranks.filter(Boolean) };
    } catch {
      return {};
    }
  };

  const handleSyncProgress = async () => {
    if (!userProfile?.id || isSyncing) return;
    setIsSyncing(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const vjudge = await collectSignedVjudge();
      await fetch('/api/sync-student', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session?.access_token || ""}`
        },
        body: JSON.stringify({ studentId: userProfile.id, vjudge })
      });
      // Refetch progress
      const progress = await getStudentSheetProgress(String(userProfile.id));
      setSheetProgress(progress);
      const acts = await getStudentActivity(String(userProfile.id));
      setActivity(acts);
      // The sync may have awarded new badges / refreshed all-platform stats.
      await fetchBadges(String(userProfile.id));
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
      .from("leaderboard") // view: current-season members only, safe columns only
      .select("id, name, codeforces_handle, points, season_points, pvp_wins, photo_url")
      .eq("level", level)
      .order("season_points", { ascending: false })
      .limit(50)
      .then(({ data }) => setLeaderboard(data || []));
    
    if (userProfile.id) {
      const studentId = String(userProfile.id);
      getStudentSheetProgress(studentId).then(setSheetProgress);
      getStudentActivity(studentId).then(setActivity);
      fetchBadges(studentId);
      fetchMembership(studentId);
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

  // Derived stats — only the sheets currently shown, each capped at its total,
  // so the header never disagrees with the per-sheet rings.
  const totalProblems = sheets.reduce((a, s) => a + (s.total_problems || 0), 0);
  const totalSolved = sheets.reduce((a, s) => {
    const p = sheetProgress.find(pp => pp.sheet_id === s.id);
    return a + Math.min(p?.solved_count || 0, s.total_problems || 0);
  }, 0);
  const sheetsCompleted = sheets.filter(s => {
    const p = sheetProgress.find(pp => pp.sheet_id === s.id);
    return !!p && s.total_problems > 0 && p.solved_count >= s.total_problems;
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

  // Codeforces rank tier — drives the rating ring in the overview hero.
  const CF_TIERS = [
    { name: "Newbie", min: 0, color: "#9CA3AF" },
    { name: "Pupil", min: 1200, color: "#39B54A" },
    { name: "Specialist", min: 1400, color: "#29ABE2" },
    { name: "Expert", min: 1600, color: "#378ADD" },
    { name: "Candidate Master", min: 1900, color: "#AA66DD" },
    { name: "Master", min: 2100, color: "#F7931E" },
    { name: "Grandmaster", min: 2400, color: "#F85858" },
  ];
  const tierIdx = cfRating > 0 ? CF_TIERS.reduce((acc, tr, i) => (cfRating >= tr.min ? i : acc), 0) : -1;
  const tier = tierIdx >= 0 ? CF_TIERS[tierIdx] : null;

  // Celebrate real progress: fire confetti when the streak, rank tier, or badge
  // count goes UP versus what we last saw for this student (stored per-device).
  useEffect(() => {
    if (!membershipLoaded || !userProfile?.id) return;
    const me = String(userProfile.id);
    const myBadges = earnedBadges.filter((b) => b.student_id === me).length;
    const snap = { streak: currentStreak, tier: tierIdx, badges: myBadges };
    const key = `cpc_ms_${me}`;
    try {
      const prevRaw = localStorage.getItem(key);
      if (prevRaw) {
        const prev = JSON.parse(prevRaw);
        if (snap.streak > prev.streak || snap.tier > prev.tier || snap.badges > prev.badges) {
          window.dispatchEvent(new CustomEvent("cpc:celebrate"));
        }
      }
      localStorage.setItem(key, JSON.stringify(snap));
    } catch { /* localStorage blocked — skip */ }
  }, [membershipLoaded, userProfile?.id, currentStreak, tierIdx, earnedBadges]);
  const nextTier = tierIdx >= 0 && tierIdx < CF_TIERS.length - 1 ? CF_TIERS[tierIdx + 1] : null;
  const tierProgress = tier && nextTier
    ? Math.min(1, Math.max(0, (cfRating - tier.min) / (nextTier.min - tier.min)))
    : tier ? 1 : 0;
  const ratingToGo = nextTier ? Math.max(0, nextTier.min - cfRating) : 0;
  // Tier lookup for any rating — used to color the leaderboard by Codeforces rank.
  const tierFor = (r: number) => (r > 0 ? CF_TIERS.reduce((acc, tr) => (r >= tr.min ? tr : acc), CF_TIERS[0]) : null);

  // Problems solved in the last 7 days.
  const solvedThisWeek = (() => {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - 7);
    return activity
      .filter(a => new Date(a.date) >= cutoff)
      .reduce((s, a) => s + (a.solved_count || 0), 0);
  })();

  // "Upcoming" means from the start of today — includes today's session even if
  // it already ran, but never yesterday's.
  const startOfTodayMs = (() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  })();

  const getEventColor = (type: string) => {
    switch (type) {
      case "lecture": return { bg: "bg-[#0071BC]/10", text: "text-[#0071BC]", dot: "bg-[#0071BC]", border: "border-[#0071BC]/20" };
      case "contest": return { bg: "bg-coral/10", text: "text-coral", dot: "bg-coral", border: "border-coral/20" };
      case "deadline": return { bg: "bg-amber-500/10", text: "text-amber-600", dot: "bg-amber-500", border: "border-amber-500/20" };
      default: return { bg: "bg-onyx/5", text: "text-onyx/50", dot: "bg-onyx/30", border: "border-onyx/10" };
    }
  };

  const getStreakIntensity = (val: number) => {
    if (val === 0) return "bg-onyx/[0.04]";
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


  // Derived from the single `theme` control above — flip that to revert.
  const isDark = theme === "dark";

  // Theme-aware classes. The light branch mirrors the public site's palette:
  // smoke #F2F0EF background, onyx text, white cards with onyx/10 borders,
  // brand blue (#0071BC) + coral accents.
  const t = {
    // Base
    bg: isDark ? "mesh-gradient" : "bg-[#F2F0EF]",
    text: isDark ? "text-smoke" : "text-onyx",
    textMuted: isDark ? "text-smoke/60" : "text-onyx/60",
    textFaint: isDark ? "text-smoke/40" : "text-onyx/45",
    // Header — light, blends into the light dashboard body
    header: isDark ? "glass border-b border-white/[0.06]" : "bg-white/95 backdrop-blur-xl border-b border-onyx/10",
    headerGlow: "",
    // Nav
    navActive: isDark ? "bg-[#0071BC] text-white shadow-lg shadow-[#0071BC]/25" : "bg-[#0071BC] text-white shadow-sm shadow-[#0071BC]/20",
    navInactive: isDark ? "text-smoke/35 hover:text-smoke/70 hover:bg-onyx/[0.04]" : "text-onyx/50 hover:text-onyx hover:bg-onyx/[0.05]",
    // Cards
    card: isDark ? "glass-card" : "bg-white border border-onyx/10 shadow-sm",
    cardHover: isDark ? "hover:bg-onyx/[0.03]" : "hover:shadow-md hover:border-onyx/20",
    // Stat cards
    statBlue: isDark ? "stat-card-blue" : "bg-white border border-[#0071BC]/20 shadow-sm",
    statGreen: isDark ? "stat-card-green" : "bg-white border border-[#39B54A]/25 shadow-sm",
    statOrange: isDark ? "stat-card-orange" : "bg-white border border-[#F7931E]/25 shadow-sm",
    statRed: isDark ? "stat-card-red" : "bg-white border border-[#F85858]/25 shadow-sm",
    // Hero — a dark brand band, on-brand with the public site's indigo hero
    hero: isDark
      ? "bg-gradient-to-br from-[#0071BC] via-[#2E3192] to-indigo"
      : "bg-gradient-to-br from-[#0071BC] via-[#2E3192] to-indigo",
    // Inputs
    input: isDark
      ? "bg-onyx/[0.04] border-onyx/[0.06] text-smoke placeholder:text-smoke/40 focus:border-[#29ABE2]/40"
      : "bg-white border-onyx/15 text-onyx placeholder:text-onyx/40 focus:border-[#0071BC]/50",
    // Dropdown
    dropdown: isDark ? "glass-card shadow-[0_10px_40px_rgba(0,0,0,0.5)]" : "bg-white border border-onyx/10 shadow-xl",
    dropdownItem: isDark ? "text-smoke/90 hover:bg-onyx/[0.04]" : "text-onyx/80 hover:bg-onyx/[0.04]",
    dropdownDivider: isDark ? "bg-onyx/[0.05]" : "bg-onyx/10",
    // Modal overlay
    overlay: isDark ? "bg-black/60" : "bg-onyx/30",
    // Progress bar bg
    progressBg: isDark ? "bg-onyx/[0.06]" : "bg-onyx/[0.08]",
    // Table
    tableBorder: isDark ? "border-onyx/[0.06]" : "border-onyx/10",
    tableRowHover: isDark ? "hover:bg-onyx/[0.02]" : "hover:bg-onyx/[0.03]",
    tableRowAlt: isDark ? "divide-onyx/[0.02]" : "divide-onyx/[0.06]",
  };

  // SVG progress-ring colors (inline SVG can't use Tailwind classes).
  const ringTrack = isDark ? "rgba(255,255,255,0.08)" : "rgba(11,12,11,0.10)";
  const ringText = isDark ? "#F2F0EF" : "#0B0C0B";
  const ringSub = isDark ? "rgba(242,240,239,0.45)" : "rgba(11,12,11,0.50)";

  // ─── Onboarding helpers ───
  const finishIntro = async () => {
    setIntroOpen(false);
    if (!userProfile?.id || userProfile.intro_seen_at) return;
    await supabase.from("students").update({ intro_seen_at: new Date().toISOString() }).eq("id", String(userProfile.id));
    if (refreshUserData) await refreshUserData();
  };

  const authJsonHeaders = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    return { "Content-Type": "application/json", Authorization: `Bearer ${session?.access_token || ""}` };
  };

  const openVerify = (platform: "codeforces" | "vjudge") => {
    setVerifyPlatform(platform);
    setVerifyHandle(String((platform === "codeforces" ? userProfile?.codeforces_handle : userProfile?.vjudge_handle) || ""));
    setVerifyChallenge(null);
    setVerifyMsg(null);
  };

  const startVerify = async () => {
    if (!verifyPlatform) return;
    setVerifyBusy(true);
    setVerifyMsg(null);
    try {
      const res = await fetch("/api/verify-handle", { method: "POST", headers: await authJsonHeaders(), body: JSON.stringify({ action: "start", platform: verifyPlatform, handle: verifyHandle.trim() }) });
      const j = await res.json();
      if (!res.ok) { setVerifyMsg(j.error || "Could not start verification."); return; }
      setVerifyHandle(j.handle || verifyHandle.trim());
      setVerifyChallenge({ problem: j.problem, url: j.url, expiresAt: Date.now() + (j.expiresInMin || 15) * 60000 });
    } catch {
      setVerifyMsg("Network error — try again.");
    } finally {
      setVerifyBusy(false);
    }
  };

  const checkVerify = async () => {
    if (!verifyPlatform) return;
    setVerifyBusy(true);
    setVerifyMsg(null);
    try {
      // VJudge blocks our server: fetch the student's recent submissions here
      // through the Worker, which signs them so the server can trust them.
      const signed = verifyPlatform === "vjudge" && verifyHandle.trim()
        ? await fetchSignedVjudge(vjStatusUrl(verifyHandle.trim(), 30))
        : null;
      const res = await fetch("/api/verify-handle", { method: "POST", headers: await authJsonHeaders(), body: JSON.stringify({ action: "check", platform: verifyPlatform, signed }) });
      const j = await res.json();
      if (j.verified) {
        setVerifyMsg("Verified ✓ — your handle is confirmed.");
        if (refreshUserData) await refreshUserData();
        setTimeout(() => { setVerifyPlatform(null); setVerifyChallenge(null); }, 1400);
      } else if (j.expired) {
        setVerifyChallenge(null);
        setVerifyMsg(j.message || "That challenge expired — start again.");
      } else {
        setVerifyMsg(j.message || j.error || "Not found yet — submit and try again.");
      }
    } catch {
      setVerifyMsg("Network error — try again.");
    } finally {
      setVerifyBusy(false);
    }
  };

  // Getting-started checklist (shown on the Overview until everything is done).
  const cfVerified = !!userProfile?.cf_verified_at;
  const vjVerified = !!userProfile?.vj_verified_at;
  const firstSyncDone = !!stats || activity.length > 0;
  // Level 0 trains on Codeforces only, so VJudge isn't part of their setup.
  const usesVjudge = String(userProfile?.level || "Level 0") !== "Level 0";
  const checklist = [
    { id: "cf", label: "Link & verify your Codeforces handle", done: cfVerified, cta: userProfile?.codeforces_handle ? "Verify" : "Link", action: () => openVerify("codeforces") },
    ...(usesVjudge ? [{ id: "vj", label: "Link & verify your VJudge username", done: vjVerified, cta: userProfile?.vjudge_handle ? "Verify" : "Link", action: () => openVerify("vjudge") }] : []),
    { id: "sync", label: "Run your first progress sync", done: firstSyncDone, cta: isSyncing ? "Syncing..." : "Sync now", action: () => { void handleSyncProgress(); } },
    { id: "showcase", label: "Showcase a badge on your profile", done: myShowcased().length > 0, cta: "Pick badges", action: () => { setActiveTab("profile"); setProfileView("badges"); } },
  ];
  const checklistDone = checklist.filter(c => c.done).length;
  const showChecklist = membershipLoaded && !showJoin && checklistDone < checklist.length;

  // Spotlight tour steps — each points at a real element on the page.
  const tourSteps: TourStep[] = [
    { title: `Welcome to CPClub, ${userName?.split(" ")[0] || "there"}!`, body: "Quick 30-second tour of your dashboard. You can reopen it any time from your avatar menu → Show intro." },
    { target: '[data-tour="rating"]', title: "Your rating ring", body: "This tracks your Codeforces rating and how far you are from the next rank. It fills up as you climb." },
    { target: '[data-tour="streak"]', title: "Streak & weekly solves", body: "Solve at least one problem a day to keep your streak alive. Both count across Codeforces and VJudge." },
    ...(showChecklist ? [{ target: '[data-tour="getting-started"]', title: "Start here", body: "Link and verify your handles, then run your first sync — this is what makes your progress, streaks, and badges actually count." } as TourStep] : []),
    { target: '[data-tour="quick-tiles"]', title: "Your quick stats", body: "At a glance: your rank in your level, your next scheduled session, and how much of the season's problems you've solved." },
    { target: '[data-tour="heatmap"]', title: "Activity heatmap", body: "Every square is a day — greener means more solved. It's the clearest picture of how consistent you've been all year." },
    { target: '[data-tour="sheets-preview"]', title: "Sheet progress", body: "A snapshot of your training sheets with a progress ring for each. Click any to jump straight into it." },
    { target: '[data-tour="announcements"]', title: "Announcements & what's next", body: "Coach announcements and your upcoming sessions, contests, and deadlines — right here so you never miss one." },
    { target: '[data-tour="nav-sheets"]', title: "Training sheets", body: "That was your Overview. Use these tabs to go deeper — Sheets is your full weekly practice, and it syncs automatically." },
    { target: '[data-tour="nav-learn"]', title: "Learn — new!", body: "Animated, line-by-line walkthroughs of every topic in your level: arrays, recursion trees, graphs and DP tables you can even run on your own input. Perfect for when you can't picture how the code works." },
    { target: '[data-tour="nav-practice"]', title: "Practice — new!", body: "Live problem recommendations and topic-mastery bars, pulled straight from your Codeforces account. It always knows what to give you next." },
    { target: '[data-tour="nav-pvp"]', title: "PvP Arena — new!", body: "Start or join a live match — invite one or several clubmates to race through the same Codeforces problems. Whoever solves the most, fastest, tops the arena board. Open it for a quick how-it-works demo." },
    { target: '[data-tour="nav-calendar"]', title: "Schedule", body: "Sessions, contests, and sheet deadlines all live here — with a reminder on session days." },
    { target: '[data-tour="nav-leaderboard"]', title: "Leaderboard", body: "See how you rank against everyone in your level, colored by Codeforces tier." },
    { target: '[data-tour="nav-materials"]', title: "Materials", body: "Lecture slides, recordings, and editorials for your level, all in one place." },
    { target: '[data-tour="profile-menu"]', title: "Profile & badges", body: "Open this menu for your Profile and Badges. Earn badges for streaks, solving, and climbing — then showcase your best three.", onBeforeStep: () => setProfileDropdownOpen(false) },
    { title: "You're all set 🎉", body: "That's the tour. Start with the Getting started checklist, and go solve something!" },
  ];

  const navItems = [
    { id: "overview", label: "Overview", icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zm10 0a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zm10 0a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" /></svg> },
    { id: "sheets", label: "Sheets", icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg> },
    { id: "practice", label: "Practice", icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg> },
    { id: "learn", label: "Learn", icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d="M22 10L12 5 2 10l10 5 10-5z" /><path d="M6 12v5c0 1 2.5 2.5 6 2.5s6-1.5 6-2.5v-5" /><path d="M22 10v6" /></svg> },
    { id: "calendar", label: "Schedule", icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg> },
    { id: "materials", label: "Materials", icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" /></svg> },
    { id: "pvp", label: "PvP", icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><polyline points="14.5 17.5 3 6 3 3 6 3 17.5 14.5" /><line x1="13" y1="19" x2="19" y2="13" /><line x1="16" y1="16" x2="20" y2="20" /><line x1="19" y1="21" x2="21" y2="19" /><polyline points="14.5 6.5 18 3 21 3 21 6 17.5 9.5" /><line x1="5" y1="14" x2="9" y2="18" /><line x1="7" y1="17" x2="4" y2="20" /><line x1="3" y1="19" x2="5" y2="21" /></svg> },
    { id: "leaderboard", label: "Leaderboard", icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" /></svg> },
  ];

  return (
    <div className={`flex flex-col h-screen overflow-hidden ${t.bg} ${t.text} transition-colors duration-300`}>
      {/* ─── Settings Modal ─── */}
      {showSettings && <SettingsModal onClose={() => setShowSettings(false)} onVerify={(p) => openVerify(p)} />}

      {/* ─── Top Navigation ─── */}
      <header className={`${t.header} sticky top-0 z-50 relative ${t.headerGlow} transition-colors duration-300`}>
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 sm:h-20 flex items-center justify-between">
          <div className="flex items-center gap-4 sm:gap-8">
            <div className="flex items-center shrink-0">
              <img src="/CPClub.png" alt="CPCLUB Students" className="h-8 sm:h-9 w-auto max-w-[160px] sm:max-w-[220px] object-contain" />
            </div>

            <nav className="hidden md:flex items-center gap-1">
              {navItems.map((tab) => (
                <button
                  key={tab.id}
                  data-tour={`nav-${tab.id}`}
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
              <a href={userProfile.codeforces_handle ? `https://codeforces.com/profile/${userProfile.codeforces_handle}` : "https://codeforces.com"} target="_blank" rel="noopener noreferrer" className="px-2 py-1 rounded-md text-[10px] font-bold tracking-wide text-onyx/50 hover:text-[#29ABE2] hover:bg-[#0071BC]/10 transition-all flex items-center gap-1" title="Codeforces">
                <span className="text-[#29ABE2]/40">CF</span>
              </a>
              <a href={userProfile.vjudge_handle ? `https://vjudge.net/user/${userProfile.vjudge_handle}` : "https://vjudge.net"} target="_blank" rel="noopener noreferrer" className="px-2 py-1 rounded-md text-[10px] font-bold tracking-wide text-onyx/50 hover:text-[#39B54A] hover:bg-[#39B54A]/10 transition-all flex items-center gap-1" title="VJudge">
                <span className="text-[#39B54A]/40">VJ</span>
              </a>
              <a href={userProfile.atcoder_handle ? `https://atcoder.jp/users/${userProfile.atcoder_handle}` : "https://atcoder.jp"} target="_blank" rel="noopener noreferrer" className="px-2 py-1 rounded-md text-[10px] font-bold tracking-wide text-onyx/50 hover:text-[#F7931E] hover:bg-[#F7931E]/10 transition-all flex items-center gap-1" title="AtCoder">
                <span className="text-[#F7931E]/40">AC</span>
              </a>
            </div>

            <div className="w-px h-6 bg-onyx/[0.06] hidden xl:block" />

            <div className="relative">
              <button
                data-tour="profile-menu"
                onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
                className="flex items-center gap-2.5 hover:bg-onyx/[0.04] rounded-lg px-2 py-1.5 transition-all"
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
                      onClick={() => { setActiveTab("profile"); setProfileView("profile"); setProfileDropdownOpen(false); }}
                      className={`w-full text-left px-4 py-2 text-[13px] ${t.dropdownItem} hover:text-[#0071BC] transition-colors flex items-center gap-2.5`}
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>
                      Profile
                    </button>
                    <button
                      onClick={() => { setActiveTab("profile"); setProfileView("badges"); setProfileDropdownOpen(false); }}
                      className={`w-full text-left px-4 py-2 text-[13px] ${t.dropdownItem} hover:text-[#0071BC] transition-colors flex items-center gap-2.5`}
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><circle cx="12" cy="8" r="6" /><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11" /></svg>
                      <span className="flex-1">Badges</span>
                      {(() => { const n = earnedBadges.filter(b => b.student_id === String(userProfile?.id)).length; return n > 0 ? <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-[#29ABE2]/15 text-[#29ABE2]">{n}</span> : null; })()}
                    </button>
                    {!showJoin && (
                      <button
                        onClick={() => { setIntroStep(0); setIntroOpen(true); setProfileDropdownOpen(false); }}
                        className={`w-full text-left px-4 py-2 text-[13px] ${t.dropdownItem} hover:text-[#0071BC] transition-colors flex items-center gap-2.5`}
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                        Show intro
                      </button>
                    )}
                    <button
                      onClick={() => { setShowSettings(true); setProfileDropdownOpen(false); }}
                      className={`w-full text-left px-4 py-2 text-[13px] ${t.dropdownItem} hover:text-[#0071BC] transition-colors flex items-center gap-2.5`}
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.066 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.573 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.066-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                      Settings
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
        <div className={`md:hidden border-t ${isDark ? "border-onyx/[0.04]" : "border-gray-200/60"} px-2 py-1.5 flex gap-1 overflow-x-auto`}>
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
      <main className="relative z-[1] flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 py-6 sm:py-8 overflow-y-auto dashboard-area">

      {!membershipLoaded ? (
        <div className="h-full w-full flex items-center justify-center py-24">
          <div className="w-10 h-10 rounded-full border-4 border-[#0071BC]/20 border-t-[#0071BC] animate-spin" />
        </div>
      ) : (
        <div key={activeTab} className="tab-fade h-full">
        {/* ════════════════════ CALENDAR TAB ════════════════════ */}
        {activeTab === "calendar" && (
          <div className="h-full w-full flex flex-col">
            <StudentCalendar sessions={sessions} sheets={sheets} externalContests={externalContests} theme={theme} />
          </div>
        )}

        {/* ════════════════════ OVERVIEW TAB ════════════════════ */}
        {activeTab === "overview" && showJoin && renderJoinPanel("overview")}

        {activeTab === "overview" && !showJoin && (
          <div className="space-y-5 sm:space-y-6">

            {/* Past member, new season started — a warm invite back, not a lock */}
            {membershipLoaded && !isCurrentMember && (
              <div className={`${t.card} rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-4 flex-wrap border-[#29ABE2]/30`}>
                <div className="flex items-center gap-3">
                  <span className="text-[24px] leading-none">👋</span>
                  <div>
                    <div className={`text-[14px] font-bold ${t.text}`}>Welcome back — season {currentSeason} has started</div>
                    <div className={`text-[12px] ${t.textMuted} mt-0.5`}>You keep everything from your past seasons. Rejoin this season to compete on the leaderboard and get the new sheets.</div>
                  </div>
                </div>
                <a href="/contact" className="text-[12px] font-bold px-4 py-2 rounded-xl bg-[#0071BC] text-white hover:bg-[#1a86d0] transition-colors">Rejoin this season &rarr;</a>
              </div>
            )}

            {/* ═══ Getting started (until complete) ═══ */}
            {showChecklist && (
              <div data-tour="getting-started" className={`${t.card} rounded-2xl p-5 sm:p-6`}>
                <div className="flex items-center justify-between gap-4 mb-4">
                  <div>
                    <h3 className={`text-[15px] font-bold ${t.text}`}>Getting started</h3>
                    <p className={`text-[12px] ${t.textMuted} mt-0.5`}>Set up your account so your progress, streaks, and badges actually count.</p>
                  </div>
                  <span className="text-[13px] font-black text-[#29ABE2] shrink-0">{checklistDone}/{checklist.length}</span>
                </div>
                <div className={`w-full ${t.progressBg} rounded-full h-1.5 mb-4 overflow-hidden`}>
                  <div className="h-full bg-[#39B54A] rounded-full transition-all duration-700" style={{ width: `${(checklistDone / checklist.length) * 100}%` }} />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {checklist.map(item => (
                    <div key={item.id} className={`flex items-center gap-3 p-3 rounded-xl border ${item.done ? "bg-[#39B54A]/[0.06] border-[#39B54A]/25" : "bg-onyx/[0.03] border-onyx/[0.06]"}`}>
                      <div className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 text-[13px] font-black ${item.done ? "bg-[#39B54A] text-white" : "bg-onyx/[0.06] text-onyx/30"}`}>
                        {item.done ? "✓" : ""}
                      </div>
                      <div className={`flex-1 min-w-0 text-[13px] font-bold ${item.done ? `${t.textMuted} line-through` : t.text}`}>{item.label}</div>
                      {!item.done && (
                        <button onClick={item.action} className="text-[12px] font-bold px-3 py-1.5 rounded-lg bg-[#0071BC] text-white hover:bg-[#1a86d0] transition-colors shrink-0">{item.cta}</button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ═══ Hero band: identity · rating ring · streak ═══ */}
            <div className={`${t.card} rounded-2xl p-5 sm:p-6 relative overflow-hidden`}>
              <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-[#29ABE2]/[0.06] blur-3xl pointer-events-none" aria-hidden />
              <div className="relative flex flex-col md:flex-row md:items-center gap-6">
                {/* Identity */}
                <div className="flex items-center gap-4 flex-1 min-w-0">
                  <div className="w-14 h-14 rounded-2xl overflow-hidden shrink-0 bg-gradient-to-br from-[#29ABE2] to-[#0071BC] flex items-center justify-center text-white text-[20px] font-black shadow-lg shadow-[#0071BC]/25">
                    {userProfile?.photo_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={String(userProfile.photo_url)} alt="" className="w-full h-full object-cover" />
                    ) : (
                      (userName || "S").split(" ").map((n: string) => n[0]).join("").toUpperCase().slice(0, 2)
                    )}
                  </div>
                  <div className="min-w-0">
                    <h1 className={`text-[20px] sm:text-[22px] font-black tracking-tight leading-tight ${t.text} truncate`}>
                      {getGreeting()}, {userName?.split(" ")[0]}
                    </h1>
                    <div className="flex flex-wrap items-center gap-2 mt-1.5">
                      {tier ? (
                        <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-md" style={{ backgroundColor: `${tier.color}26`, color: tier.color }}>{tier.name}</span>
                      ) : (
                        <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-md bg-onyx/[0.06] ${t.textMuted}`}>Unrated</span>
                      )}
                      {stats ? (
                        <span className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] ${t.textMuted}`}>
                          <span>{String(userProfile?.level || "Level 0")}</span>
                          <span className={t.textFaint}>&middot;</span>
                          <span title="Unique problems solved on Codeforces (per the official Codeforces API).">
                            <b className={t.text}>{stats.cf_solved}</b> on Codeforces
                          </span>
                          <span className={t.textFaint}>&middot;</span>
                          <span title="Unique problems solved across Codeforces and VJudge, de-duplicated so shared problems aren't counted twice.">
                            <b className={t.text}>{stats.total_solved}</b> across all judges
                          </span>
                        </span>
                      ) : (
                        <span className={`text-[12px] ${t.textMuted}`}>{String(userProfile?.level || "Level 0")} &middot; {totalSolved} solved this season</span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Rating ring */}
                <div data-tour="rating" className="flex items-center gap-4 md:px-6 md:border-x border-onyx/[0.06]">
                  <svg width="84" height="84" viewBox="0 0 84 84" className="shrink-0" role="img" aria-label={`Rating ${cfRating || "unrated"}`}>
                    <circle cx="42" cy="42" r="34" fill="none" stroke={ringTrack} strokeWidth="8" />
                    <circle cx="42" cy="42" r="34" fill="none" stroke={tier ? tier.color : "#6B7280"} strokeWidth="8" strokeLinecap="round"
                      strokeDasharray="213.6" strokeDashoffset={213.6 * (1 - (ringsDrawn ? tierProgress : 0))} transform="rotate(-90 42 42)"
                      style={{ transition: "stroke-dashoffset 1.1s cubic-bezier(0.22,1,0.36,1)" }} />
                    <text x="42" y="40" textAnchor="middle" fill={ringText} fontSize="18" fontWeight="800" fontFamily="inherit">{cfRating > 0 ? <AnimatedCounter value={cfRating} /> : "—"}</text>
                    <text x="42" y="55" textAnchor="middle" fill={ringSub} fontSize="9" fontFamily="inherit">rating</text>
                  </svg>
                  <div>
                    <div className={`text-[11px] ${t.textMuted}`}>Next rank</div>
                    <div className="text-[14px] font-bold mt-0.5" style={{ color: nextTier ? nextTier.color : "#F2F0EF" }}>{nextTier ? nextTier.name : tier ? "Max rank" : "Pupil"}</div>
                    <div className={`text-[11px] ${t.textFaint} mt-0.5`}>{cfRating > 0 ? (nextTier ? `${ratingToGo} to go` : "You're at the top") : "Link your Codeforces"}</div>
                  </div>
                </div>

                {/* Streak + this week */}
                <div data-tour="streak" className="flex gap-6 sm:gap-8">
                  <div className="text-center">
                    <div className="flex items-center justify-center gap-1.5 text-[24px] font-black text-[#F7931E] leading-none">
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 18.657A8 8 0 016.343 7.343S7 9 9 10c0-2 .5-5 2.986-7C14 5 16.09 5.777 17.656 7.343A7.975 7.975 0 0120 13a7.975 7.975 0 01-2.343 5.657z" /></svg>
                      <AnimatedCounter value={currentStreak} />
                    </div>
                    <div className={`text-[11px] ${t.textMuted} mt-1.5`}>Day streak</div>
                  </div>
                  <div className="text-center">
                    <div className="text-[24px] font-black text-[#39B54A] leading-none"><AnimatedCounter value={solvedThisWeek} /></div>
                    <div className={`text-[11px] ${t.textMuted} mt-1.5`}>This week</div>
                  </div>
                </div>
              </div>
            </div>

            {/* ═══ Quick tiles: rank · next session · season progress ═══ */}
            <div data-tour="quick-tiles" className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-5">
              {/* Rank */}
              <div className={`${t.card} rounded-2xl p-5 flex items-center gap-4`}>
                <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#29ABE2] to-[#0071BC] text-white flex items-center justify-center text-[15px] font-black shrink-0 shadow-md shadow-[#0071BC]/25">#{typeof myRank === "number" ? <AnimatedCounter value={myRank} /> : myRank}</div>
                <div className="min-w-0">
                  <div className={`text-[11px] ${t.textMuted}`}>Your rank</div>
                  <div className={`text-[15px] font-bold ${t.text} leading-tight`}>
                    {typeof myRank === "number" && leaderboard.length > 1
                      ? `Top ${Math.max(1, Math.round((myRank / leaderboard.length) * 100))}%`
                      : typeof myRank === "number" ? "Leading your level" : "Unranked"}
                  </div>
                  <button onClick={() => setActiveTab("leaderboard")} className="text-[11px] font-bold text-[#29ABE2] hover:underline mt-0.5">of {leaderboard.length} &middot; Full board &rarr;</button>
                </div>
              </div>

              {/* Next session */}
              <div className={`${t.card} rounded-2xl p-5 flex items-center gap-4`}>
                <div className="w-12 h-12 rounded-xl bg-[#0071BC]/15 text-[#29ABE2] flex items-center justify-center shrink-0">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                </div>
                <div className="min-w-0 flex-1">
                  <div className={`text-[11px] ${t.textMuted}`}>Next session</div>
                  {(() => {
                    // Soonest upcoming session (sessions arrive newest-first, so sort ascending here).
                    const upcoming = [...sessions]
                      .filter(s => new Date(s.session_date).getTime() >= startOfTodayMs)
                      .sort((a, b) => new Date(a.session_date).getTime() - new Date(b.session_date).getTime())[0];
                    if (!upcoming) return (
                      <>
                        <div className={`text-[15px] font-bold ${t.text} leading-tight`}>Nothing scheduled</div>
                        <button onClick={() => setActiveTab("calendar")} className="text-[11px] font-bold text-[#29ABE2] hover:underline mt-0.5">Open schedule &rarr;</button>
                      </>
                    );
                    const d = new Date(upcoming.session_date);
                    return (
                      <>
                        <div className={`text-[15px] font-bold ${t.text} leading-tight truncate`}>{upcoming.title}</div>
                        <div className={`text-[11px] ${t.textFaint} mt-0.5 truncate`}>
                          {d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })} &middot; {d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} &middot; {upcoming.room_number || "TBA"}
                        </div>
                      </>
                    );
                  })()}
                </div>
              </div>

              {/* Season progress */}
              <div className={`${t.card} rounded-2xl p-5 flex items-center gap-4`}>
                <svg width="48" height="48" viewBox="0 0 48 48" className="shrink-0">
                  <circle cx="24" cy="24" r="19" fill="none" stroke={ringTrack} strokeWidth="6" />
                  <circle cx="24" cy="24" r="19" fill="none" stroke="#39B54A" strokeWidth="6" strokeLinecap="round" strokeDasharray="119.4" strokeDashoffset={119.4 * (1 - (ringsDrawn && totalProblems > 0 ? Math.min(1, totalSolved / totalProblems) : 0))} transform="rotate(-90 24 24)" style={{ transition: "stroke-dashoffset 1.1s cubic-bezier(0.22,1,0.36,1)" }} />
                  <text x="24" y="28" textAnchor="middle" fill={ringText} fontSize="11" fontWeight="800" fontFamily="inherit">{totalProblems > 0 ? Math.min(100, Math.round((totalSolved / totalProblems) * 100)) : 0}%</text>
                </svg>
                <div className="min-w-0">
                  <div className={`text-[11px] ${t.textMuted}`}>Season progress</div>
                  <div className={`text-[15px] font-bold ${t.text} leading-tight`}><AnimatedCounter value={totalSolved} /> <span className={`text-[12px] font-medium ${t.textFaint}`}>/ {totalProblems} problems</span></div>
                  <div className={`text-[11px] ${t.textFaint} mt-0.5`}>{sheetsCompleted}/{sheets.length} sheets done</div>
                </div>
              </div>
            </div>

            {/* ═══ Row: Activity heatmap (2/3) · Announcements (1/3) ═══ */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-5 items-stretch">
              <div data-tour="heatmap" className="lg:col-span-2 min-w-0">
                <ActivityHeatmap activity={activity} theme={theme} />
              </div>

              {/* Announcements — up top where you'll see them */}
              <div data-tour="announcements" className={`${t.card} rounded-2xl p-5 sm:p-6 flex flex-col min-h-0`}>
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <svg className="w-4 h-4 text-coral" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5.882V19.24a1.76 1.76 0 01-3.417.592l-2.147-6.15M18 13a3 3 0 100-6M5.436 13.683A4.001 4.001 0 017 6h1.832c4.1 0 7.625-1.234 9.168-3v14c-1.543-1.766-5.067-3-9.168-3H7a3.988 3.988 0 01-1.564-.317z" /></svg>
                    <h3 className={`text-[14px] font-bold ${t.text}`}>Announcements</h3>
                    {unreadCount > 0 && <span className="min-w-[18px] h-[18px] rounded-full bg-coral text-white text-[10px] font-bold flex items-center justify-center px-1">{unreadCount}</span>}
                  </div>
                  {unreadCount > 0 && <button onClick={handleMarkAllRead} className={`text-[10px] font-bold ${t.textFaint} hover:text-[#29ABE2] transition-colors`}>Mark read</button>}
                </div>
                <div className="space-y-2 flex-1 overflow-y-auto custom-scrollbar pr-1">
                  {announcements.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-full min-h-[160px] text-center">
                      <div className="w-10 h-10 rounded-full bg-onyx/[0.04] flex items-center justify-center mb-2">
                        <svg className={`w-5 h-5 ${t.textFaint}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" /></svg>
                      </div>
                      <p className={`text-[12px] ${t.textFaint}`}>No announcements yet</p>
                    </div>
                  ) : announcements.slice(0, 6).map((ann) => (
                    <div key={ann.id} className="group p-3 rounded-xl bg-onyx/[0.03] border border-onyx/[0.05] hover:border-[#0071BC]/30 transition-colors cursor-pointer">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <h4 className={`text-[12px] font-bold truncate ${t.text} group-hover:text-[#29ABE2] transition-colors`}>{ann.title}</h4>
                        <span className={`text-[10px] ${t.textFaint} shrink-0`}>{ann.created_at ? getTimeAgo(ann.created_at) : ""}</span>
                      </div>
                      <p className={`text-[11px] ${t.textMuted} line-clamp-2`}>{ann.content}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* ═══ Row: Training sheets (2/3) · Upcoming (1/3) ═══ */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-5 items-stretch">
              {/* Training sheets — progress rings */}
              <div data-tour="sheets-preview" className={`lg:col-span-2 ${t.card} rounded-2xl p-5 sm:p-6`}>
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <svg className="w-4 h-4 text-[#29ABE2]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                    <h3 className={`text-[14px] font-bold ${t.text}`}>Training sheets</h3>
                    <span className={`text-[11px] ${t.textFaint}`}>{sheetsCompleted}/{sheets.length} done</span>
                  </div>
                  <button onClick={() => setActiveTab("sheets")} className="text-[12px] font-bold text-[#29ABE2] hover:underline">View all &rarr;</button>
                </div>
                {sheets.length === 0 ? (
                  <div className={`text-[13px] ${t.textFaint} py-4 text-center`}>No sheets assigned yet</div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {sheets.slice(0, 4).map((sheet) => {
                      const prog = sheetProgress.find(p => p.sheet_id === sheet.id);
                      const solved = prog ? prog.solved_count : 0;
                      const total = sheet.total_problems || 1;
                      const pct = Math.min(100, Math.round((solved / total) * 100));
                      const color = pct === 100 ? "#39B54A" : pct >= 50 ? "#F7931E" : "#29ABE2";
                      return (
                        <button key={sheet.id} onClick={() => window.open(sheet.link, "_blank", "noopener,noreferrer")}
                          className="flex items-center gap-3 p-3.5 rounded-xl bg-onyx/[0.03] border border-onyx/[0.05] hover:border-[#0071BC]/40 hover:bg-onyx/[0.05] transition-all text-left">
                          <svg width="52" height="52" viewBox="0 0 52 52" className="shrink-0">
                            <circle cx="26" cy="26" r="21" fill="none" stroke={ringTrack} strokeWidth="6" />
                            <circle cx="26" cy="26" r="21" fill="none" stroke={color} strokeWidth="6" strokeLinecap="round" strokeDasharray="131.9" strokeDashoffset={131.9 * (1 - pct / 100)} transform="rotate(-90 26 26)" style={{ transition: "stroke-dashoffset 1s ease-out" }} />
                            <text x="26" y="30" textAnchor="middle" fill={ringText} fontSize="11" fontWeight="800" fontFamily="inherit">{pct}%</text>
                          </svg>
                          <div className="min-w-0">
                            <div className={`text-[13px] font-bold ${t.text} truncate`}>{sheet.name}</div>
                            <div className={`text-[11px] ${t.textFaint} mt-0.5`}>{sheet.topic} &middot; {solved} / {total}</div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Upcoming */}
              <div className={`${t.card} rounded-2xl p-5 sm:p-6 flex flex-col`}>
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <svg className="w-4 h-4 text-[#29ABE2]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                    <h3 className={`text-[14px] font-bold ${t.text}`}>Upcoming</h3>
                  </div>
                  <button onClick={() => setActiveTab("calendar")} className="text-[11px] font-bold text-[#29ABE2] hover:underline">All &rarr;</button>
                </div>
                <div className="space-y-2 flex-1">
                  {(() => {
                    const sessionEvents = sessions.map(s => ({ id: s.id, title: s.title, date: s.session_date, time: new Date(s.session_date).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }), type: s.session_type.toLowerCase() === "contest" ? "contest" : "lecture" }));
                    const sheetEvents = sheets.filter(s => s.deadline).map(s => ({ id: s.id + "-deadline", title: `Deadline: ${s.name}`, date: s.deadline!, time: new Date(s.deadline!).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }), type: "deadline" }));
                    const extEvents = externalContests.map(c => ({ id: c.id, title: c.title, date: c.date, time: c.time, type: c.type }));
                    const allEvents = [...sessionEvents, ...sheetEvents, ...extEvents]
                      .filter(e => new Date(e.date).getTime() >= startOfTodayMs)
                      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
                      .slice(0, 5);
                    if (allEvents.length === 0) return (
                      <div className="flex flex-col items-center justify-center h-full min-h-[120px] text-center">
                        <p className={`text-[12px] ${t.textFaint}`}>Nothing scheduled</p>
                      </div>
                    );
                    return allEvents.map((ev) => {
                      let c = getEventColor(ev.type);
                      if (ev.type === "codeforces") c = { bg: "bg-[#1f8acb]/10", border: "border-[#1f8acb]/20", dot: "bg-[#1f8acb]", text: "text-[#1f8acb]" };
                      if (ev.type === "atcoder") c = { bg: "bg-onyx/[0.05]", border: "border-onyx/[0.10]", dot: "bg-onyx/60", text: "text-onyx" };
                      return (
                        <div key={ev.id} className={`flex items-center gap-3 p-3 rounded-xl ${c.bg} border ${c.border}`}>
                          <div className={`w-2 h-2 rounded-full ${c.dot} shrink-0`} />
                          <div className="min-w-0 flex-1">
                            <div className={`text-[12px] font-bold ${c.text} truncate`}>{ev.title}</div>
                            <div className={`text-[10px] ${t.textFaint}`}>{new Date(ev.date).toLocaleDateString("en-US", { month: "short", day: "numeric" })} &middot; {ev.time}</div>
                          </div>
                        </div>
                      );
                    });
                  })()}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ════════════════════ SHEETS TAB ════════════════════ */}
        {activeTab === "sheets" && showJoin && renderJoinPanel("sheets")}
        {activeTab === "sheets" && !showJoin && (
          <div className="space-y-5 sm:space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <h1 className={`text-[24px] sm:text-[28px] font-black tracking-tight ${t.text}`}>Training sheets</h1>
                <p className={`${t.textMuted} text-[13px] mt-1`}>{sheetsCompleted} of {sheets.length} completed &middot; {totalSolved} problems solved</p>
              </div>
              <button
                onClick={handleSyncProgress}
                disabled={isSyncing}
                className="flex items-center justify-center gap-2 px-4 py-2.5 bg-[#0071BC] text-white rounded-xl font-bold text-[13px] hover:bg-[#1a86d0] transition-colors disabled:opacity-50 shrink-0"
              >
                <svg className={`w-4 h-4 ${isSyncing ? "animate-spin" : ""}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
                {isSyncing ? "Syncing..." : "Sync progress"}
              </button>
            </div>

            {/* Summary strip */}
            <div className="grid grid-cols-3 gap-3 sm:gap-4">
              <div className={`${t.card} rounded-2xl p-4 sm:p-5`}>
                <div className={`text-[11px] ${t.textMuted}`}>Completed</div>
                <div className={`text-[24px] font-black ${t.text} leading-none mt-1.5`}>{sheetsCompleted}<span className={`text-[14px] font-bold ${t.textFaint}`}>/{sheets.length}</span></div>
              </div>
              <div className={`${t.card} rounded-2xl p-4 sm:p-5`}>
                <div className={`text-[11px] ${t.textMuted}`}>Problems solved</div>
                <div className={`text-[24px] font-black ${t.text} leading-none mt-1.5`}>{totalSolved}<span className={`text-[14px] font-bold ${t.textFaint}`}>/{totalProblems}</span></div>
              </div>
              <div className={`${t.card} rounded-2xl p-4 sm:p-5 flex items-center gap-3`}>
                <svg width="44" height="44" viewBox="0 0 44 44" className="shrink-0">
                  <circle cx="22" cy="22" r="17" fill="none" stroke={ringTrack} strokeWidth="5" />
                  <circle cx="22" cy="22" r="17" fill="none" stroke="#39B54A" strokeWidth="5" strokeLinecap="round" strokeDasharray="106.8" strokeDashoffset={106.8 * (1 - (totalProblems > 0 ? Math.min(1, totalSolved / totalProblems) : 0))} transform="rotate(-90 22 22)" style={{ transition: "stroke-dashoffset 1s ease-out" }} />
                </svg>
                <div>
                  <div className={`text-[11px] ${t.textMuted}`}>Overall</div>
                  <div className={`text-[20px] font-black ${t.text} leading-none mt-1`}>{totalProblems > 0 ? Math.min(100, Math.round((totalSolved / totalProblems) * 100)) : 0}%</div>
                </div>
              </div>
            </div>

            {/* Sheet cards */}
            {sheets.length === 0 ? (
              <div className={`${t.card} rounded-2xl py-16 text-center`}>
                <div className="w-12 h-12 rounded-full bg-onyx/[0.04] flex items-center justify-center mx-auto mb-3">
                  <svg className={`w-6 h-6 ${t.textFaint}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                </div>
                <p className={`text-[14px] font-bold ${t.text}`}>No sheets yet</p>
                <p className={`text-[12px] ${t.textFaint} mt-1`}>Your coach hasn&apos;t assigned any training sheets for your level.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
                {sheets.map((sheet) => {
                  const prog = sheetProgress.find(p => p.sheet_id === sheet.id);
                  const solved = prog ? prog.solved_count : 0;
                  const total = sheet.total_problems || 1;
                  const pct = Math.min(100, Math.round((solved / total) * 100));
                  const isComplete = pct === 100;
                  const color = isComplete ? "#39B54A" : pct >= 50 ? "#F7931E" : "#29ABE2";
                  const platform = sheet.vjudge_contest_id ? "VJudge" : sheet.codeforces_contest_id ? "Codeforces" : null;
                  return (
                    <div key={sheet.id} className={`${t.card} rounded-2xl p-5 flex flex-col ${t.cardHover} transition-all duration-200 hover:-translate-y-0.5`}>
                      <div className="flex items-start gap-4">
                        <svg width="56" height="56" viewBox="0 0 56 56" className="shrink-0">
                          <circle cx="28" cy="28" r="22" fill="none" stroke={ringTrack} strokeWidth="6" />
                          <circle cx="28" cy="28" r="22" fill="none" stroke={color} strokeWidth="6" strokeLinecap="round" strokeDasharray="138.2" strokeDashoffset={138.2 * (1 - pct / 100)} transform="rotate(-90 28 28)" style={{ transition: "stroke-dashoffset 1s ease-out" }} />
                          {isComplete ? (
                            <path d="M19 28l6 6 12-12" fill="none" stroke="#39B54A" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                          ) : (
                            <text x="28" y="32" textAnchor="middle" fill={ringText} fontSize="12" fontWeight="800" fontFamily="inherit">{pct}%</text>
                          )}
                        </svg>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <h3 className={`text-[15px] font-bold ${t.text} truncate`}>{sheet.name}</h3>
                              <p className={`text-[12px] ${t.textFaint} truncate`}>{sheet.topic}</p>
                            </div>
                            {platform && (
                              <span className={`shrink-0 px-2 py-0.5 rounded-md text-[10px] font-bold ${platform === "VJudge" ? "bg-[#39B54A]/15 text-[#39B54A]" : "bg-[#0071BC]/15 text-[#29ABE2]"}`}>{platform}</span>
                            )}
                          </div>
                          <div className="mt-3 flex items-center justify-between">
                            <span className={`text-[18px] font-black ${t.text} leading-none`}>{solved}<span className={`text-[13px] font-bold ${t.textFaint}`}>/{total}</span></span>
                            <span className="text-[11px] font-bold" style={{ color: isComplete ? "#39B54A" : undefined }}>
                              {isComplete ? "Completed" : <span className={t.textFaint}>{total - solved} remaining</span>}
                            </span>
                          </div>
                          <div className={`mt-2 w-full ${t.progressBg} rounded-full h-1.5 overflow-hidden`}>
                            <div className="h-full rounded-full transition-all duration-700" style={{ width: `${pct}%`, backgroundColor: color }} />
                          </div>
                        </div>
                      </div>
                      <button
                        onClick={() => window.open(sheet.link, "_blank", "noopener,noreferrer")}
                        className={`mt-4 w-full py-2 rounded-xl text-[12px] font-bold border border-onyx/[0.08] ${t.textMuted} hover:text-[#29ABE2] hover:border-[#0071BC]/40 hover:bg-[#0071BC]/[0.06] transition-colors`}
                      >
                        Open sheet &rarr;
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}


        {/* ════════════════════ LEADERBOARD TAB ════════════════════ */}
        {activeTab === "leaderboard" && showJoin && renderJoinPanel("leaderboard")}
        {activeTab === "leaderboard" && !showJoin && (
          <div className="space-y-5 sm:space-y-6">
            <div>
              <h1 className={`text-[24px] sm:text-[28px] font-black tracking-tight ${t.text}`}>Leaderboard</h1>
              <p className={`${t.textMuted} text-[13px] mt-1`}>{String(userProfile.level || "Level 0")} &middot; ranked by season score &middot; you&apos;re #{myRank} of {leaderboard.length}</p>
            </div>

            {leaderboard.length === 0 ? (
              <div className={`${t.card} rounded-2xl py-16 text-center`}>
                <p className={`text-[14px] font-bold ${t.text}`}>No rankings yet</p>
                <p className={`text-[12px] ${t.textFaint} mt-1`}>Standings appear once students in your level link a Codeforces handle.</p>
              </div>
            ) : (
              <>
                {/* Podium — top 3 */}
                <div className="grid grid-cols-3 gap-3 sm:gap-4 items-end">
                  {[leaderboard[1], leaderboard[0], leaderboard[2]].map((entry: any, idx: number) => {
                    if (!entry) return <div key={`empty-${idx}`} />;
                    const place = idx === 0 ? 2 : idx === 1 ? 1 : 3;
                    const accent = place === 1 ? "#F7931E" : place === 2 ? "#B8C0CC" : "#C98B5A";
                    const tr = tierFor(Number(entry.points) || 0);
                    const isMe = entry.id === userProfile.id;
                    return (
                      <div
                        key={entry.id || idx}
                        className={`${t.card} rounded-2xl p-4 sm:p-5 flex flex-col items-center text-center ${place === 1 ? "sm:pb-7" : ""} ${isMe ? "ring-1 ring-[#0071BC]/50" : ""}`}
                      >
                        <div className="w-8 h-8 rounded-full flex items-center justify-center text-[12px] font-black mb-3" style={{ backgroundColor: `${accent}26`, color: accent }}>{place}</div>
                        <div className={`${place === 1 ? "w-16 h-16 sm:w-20 sm:h-20" : "w-14 h-14 sm:w-16 sm:h-16"} rounded-full overflow-hidden bg-gradient-to-br from-[#0071BC]/30 to-[#29ABE2]/30 flex items-center justify-center font-black text-xl text-onyx`} style={{ border: `2px solid ${accent}` }}>
                          {entry.photo_url ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={entry.photo_url} alt={entry.name} className="w-full h-full object-cover" />
                          ) : (
                            entry.name.charAt(0).toUpperCase()
                          )}
                        </div>
                        <div className={`mt-3 text-[13px] sm:text-[14px] font-bold ${t.text} truncate w-full`}>{entry.name}{isMe ? " (You)" : ""}</div>
                        {/* Game-style showcase medallions */}
                        <div className="flex items-center justify-center gap-1.5 mt-2.5 min-h-[32px]">
                          {badgesFor(entry.id).map(b => (
                            <span key={b.id} title={`${b.name} — ${b.description}`} className="inline-flex drop-shadow-sm">
                              <BadgeMedal category={b.category} tier={b.tier} id={b.id} size={32} />
                            </span>
                          ))}
                        </div>
                        <div className={`text-[17px] font-black mt-0.5 ${t.text}`}>{Number(entry.season_points || 0).toLocaleString()}<span className={`text-[10px] font-bold ${t.textFaint} ml-1`}>pts</span></div>
                        <div className="text-[10px] font-bold mt-0.5 flex items-center justify-center gap-1.5">
                          {tr ? <span style={{ color: tr.color }}>{tr.name} {entry.points}</span> : <span className={t.textFaint}>Unrated</span>}
                          {Number(entry.pvp_wins) > 0 && <span className="text-[#0071BC]">· ⚔{entry.pvp_wins}</span>}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Full table */}
                <div className={`${t.card} rounded-2xl overflow-hidden`}>
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr className={`border-b ${t.tableBorder}`}>
                          <th className={`text-left px-5 py-3 text-[10px] font-bold ${t.textFaint} uppercase tracking-wider w-14`}>#</th>
                          <th className={`text-left px-5 py-3 text-[10px] font-bold ${t.textFaint} uppercase tracking-wider`}>Student</th>
                          <th className={`text-left px-5 py-3 text-[10px] font-bold ${t.textFaint} uppercase tracking-wider hidden sm:table-cell`}>Handle</th>
                          <th className={`text-left px-5 py-3 text-[10px] font-bold ${t.textFaint} uppercase tracking-wider hidden md:table-cell`}>Rank</th>
                          <th className={`text-center px-3 py-3 text-[10px] font-bold ${t.textFaint} uppercase tracking-wider hidden sm:table-cell`}>PvP</th>
                          <th className={`text-right px-5 py-3 text-[10px] font-bold ${t.textFaint} uppercase tracking-wider`}>Score</th>
                        </tr>
                      </thead>
                      <tbody className={`divide-y ${t.tableRowAlt}`}>
                        {leaderboard.map((student: any, idx: number) => {
                          const isMe = student.id === userProfile.id;
                          const tr = tierFor(Number(student.points) || 0);
                          const placeColor = idx === 0 ? "#F7931E" : idx === 1 ? "#B8C0CC" : idx === 2 ? "#C98B5A" : undefined;
                          return (
                            <tr key={student.id} className={`${t.tableRowHover} transition-colors ${isMe ? "bg-[#0071BC]/10" : ""}`}>
                              <td className="px-5 py-3.5">
                                <span className={`text-[13px] font-black ${placeColor ? "" : t.textFaint}`} style={placeColor ? { color: placeColor } : undefined}>#{idx + 1}</span>
                              </td>
                              <td className="px-5 py-3.5">
                                <div className="flex items-center gap-3">
                                  <div className={`w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold overflow-hidden shrink-0 ${isMe ? "bg-[#0071BC]/20 text-[#0071BC]" : "bg-onyx/[0.06] text-onyx/60"}`}>
                                    {student.photo_url ? (
                                      // eslint-disable-next-line @next/next/no-img-element
                                      <img src={student.photo_url} alt={student.name} className="w-full h-full object-cover" />
                                    ) : (
                                      student.name.charAt(0).toUpperCase()
                                    )}
                                  </div>
                                  <span className={`text-[13px] font-bold ${isMe ? "text-[#29ABE2]" : t.text}`}>
                                    {student.name}{isMe ? " (You)" : ""}
                                  </span>
                                  <span className="flex items-center gap-1">
                                    {badgesFor(student.id).slice(0, 4).map(b => <span key={b.id} title={b.name} className="inline-flex"><BadgeMedal category={b.category} tier={b.tier} id={b.id} size={20} /></span>)}
                                  </span>
                                </div>
                              </td>
                              <td className={`px-5 py-3.5 hidden sm:table-cell text-[12px] font-mono ${t.textMuted}`}>{student.codeforces_handle || "—"}</td>
                              <td className="px-5 py-3.5 hidden md:table-cell">
                                {tr ? (
                                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-md" style={{ backgroundColor: `${tr.color}26`, color: tr.color }}>{tr.name}</span>
                                ) : (
                                  <span className={`text-[10px] ${t.textFaint}`}>Unrated</span>
                                )}
                              </td>
                              <td className="px-3 py-3.5 text-center hidden sm:table-cell">
                                {Number(student.pvp_wins) > 0
                                  ? <span className="text-[11px] font-bold text-[#0071BC]">⚔ {student.pvp_wins}</span>
                                  : <span className={t.textFaint}>—</span>}
                              </td>
                              <td className="px-5 py-3.5 text-right">
                                <span className={`text-[14px] font-black ${t.text}`}>{Number(student.season_points || 0).toLocaleString()}</span>
                                <span className={`block text-[10px] font-mono ${t.textFaint}`}>{student.points ? `${student.points} cf` : "unrated"}</span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* ════════════════════ MATERIALS TAB ════════════════════ */}
        {activeTab === "materials" && showJoin && renderJoinPanel("materials")}
        {activeTab === "materials" && !showJoin && (
          <div className="space-y-5 sm:space-y-6">
            <div>
              <h1 className={`text-[24px] sm:text-[28px] font-black tracking-tight ${t.text}`}>Materials</h1>
              <p className={`${t.textMuted} text-[13px] mt-1`}>Slides, recordings, editorials, and resources for {String(userProfile.level || "Level 0")}</p>
            </div>
            <DriveUI isCoach={false} userLevel={String(userProfile.level || "Level 0")} />
          </div>
        )}
        {/* ════════════════════ LEARN TAB ════════════════════ */}
        {activeTab === "learn" && showJoin && renderJoinPanel("learn")}
        {activeTab === "learn" && !showJoin && <LearnHub level={String(userProfile.level || "Level 0")} />}

        {/* ════════════════════ PRACTICE TAB ════════════════════ */}
        {activeTab === "practice" && showJoin && renderJoinPanel("practice")}
        {activeTab === "practice" && !showJoin && (
          <PracticeHub handle={userProfile.codeforces_handle ? String(userProfile.codeforces_handle) : null} cfRating={Number(userProfile.points) || 0} />
        )}

        {/* ════════════════════ PVP TAB ════════════════════ */}
        {activeTab === "pvp" && showJoin && renderJoinPanel("pvp")}
        {activeTab === "pvp" && !showJoin && <PvpArena />}

        {/* ════════════════════ PROFILE TAB ════════════════════ */}
        {activeTab === "profile" && (
          <div className="space-y-5 sm:space-y-6">
            {profileView === "profile" ? (
              <ProfilePage />
            ) : showJoin ? (
              renderJoinPanel("badges")
            ) : (
              (() => {
                const me = String(userProfile?.id);
                const isEarned = (id: string) => earnedBadges.some(b => b.student_id === me && b.achievement_id === id);
                const earnedDefs = achievementDefs.filter(d => isEarned(d.id));
                const lockedDefs = achievementDefs.filter(d => !isEarned(d.id));
                return (
                  <div className="space-y-5 sm:space-y-6">
                    {/* Earned badges */}
                    <div className={`${t.card} rounded-2xl p-5 sm:p-6`}>
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                        <div className="flex items-center gap-2">
                          <svg className="w-[18px] h-[18px] text-[#F7931E]" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><circle cx="12" cy="8" r="6" /><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11" /></svg>
                          <h3 className={`text-[14px] font-bold ${t.text}`}>Earned badges</h3>
                          <span className={`text-[11px] ${t.textFaint}`}>{earnedDefs.length}/{achievementDefs.length}</span>
                        </div>
                        <span className={`text-[12px] ${t.textMuted}`}>
                          Showcase up to 3 badges (★) — they appear on your profile and the leaderboard &middot;{" "}
                          <span className="font-bold text-[#F7931E]">{myShowcased().length}/{MAX_SHOWCASE} showcased</span>
                        </span>
                      </div>
                      {earnedDefs.length === 0 ? (
                        <div className="text-center py-10">
                          <svg className="w-9 h-9 mx-auto mb-2 text-onyx/25" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><circle cx="12" cy="8" r="6" /><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11" /></svg>
                          <p className={`text-[13px] font-bold ${t.text}`}>No badges yet</p>
                          <p className={`text-[12px] ${t.textFaint} mt-1`}>Solve problems, keep a streak, and finish sheets — badges unlock on your next progress sync.</p>
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                          {earnedDefs.map((d) => {
                            const mine = earnedBadges.find(b => b.student_id === me && b.achievement_id === d.id);
                            const slot = mine?.showcase_order ?? null;
                            const showcaseFull = slot == null && myShowcased().length >= MAX_SHOWCASE;
                            return (
                              <div key={d.id} title={d.description} className="relative rounded-xl p-5 border bg-onyx/[0.05] border-[#29ABE2]/40 text-center">
                                <div className="flex justify-center"><BadgeMedal category={d.category} tier={d.tier} id={d.id} size={80} /></div>
                                <div className={`text-[14px] font-bold mt-2.5 truncate ${t.text}`}>{d.name}</div>
                                <div className={`text-[12px] ${t.textMuted} mt-1 line-clamp-2 leading-snug`}>{d.description}</div>
                                {mine?.earned_at && (
                                  <div className={`text-[11px] ${t.textFaint} mt-2`}>Earned {new Date(mine.earned_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</div>
                                )}
                                {d.prize && <div className="text-[11px] mt-1.5 text-[#F7931E]/80 line-clamp-1">{d.prize}</div>}
                                <button
                                  type="button"
                                  onClick={() => toggleShowcase(d.id)}
                                  disabled={showcaseFull}
                                  title={slot != null ? `Showcased in slot ${slot} — click to remove` : showcaseFull ? "Showcase is full (3/3) — remove one first" : "Showcase this badge on your profile and the leaderboard"}
                                  className={`absolute top-2 right-2 h-9 px-2.5 rounded-lg flex items-center gap-1 text-[14px] font-bold transition-colors ${
                                    slot != null
                                      ? "bg-[#F7931E]/20 text-[#F7931E] hover:bg-[#F7931E]/30"
                                      : showcaseFull
                                        ? "bg-onyx/[0.04] text-onyx/30 cursor-not-allowed"
                                        : "bg-onyx/[0.06] text-onyx/60 hover:bg-[#F7931E]/15 hover:text-[#F7931E]"
                                  }`}
                                >
                                  {slot != null ? `★ ${slot}` : "☆"}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Still to unlock */}
                    {lockedDefs.length > 0 && (
                      <div className={`${t.card} rounded-2xl p-5 sm:p-6`}>
                        <div className="flex items-center gap-2 mb-4">
                          <h3 className={`text-[14px] font-bold ${t.text}`}>Still to unlock</h3>
                          <span className={`text-[11px] ${t.textFaint}`}>{lockedDefs.length}</span>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                          {lockedDefs.map((d) => (
                            <div key={d.id} title={d.description} className="rounded-xl p-5 border bg-onyx/[0.02] border-onyx/[0.05] opacity-45 text-center">
                              <div className="flex justify-center"><BadgeMedal category={d.category} tier={d.tier} id={d.id} size={74} locked /></div>
                              <div className={`text-[14px] font-bold mt-2.5 truncate ${t.text}`}>{d.name}</div>
                              <div className={`text-[12px] ${t.textMuted} mt-1 line-clamp-2 leading-snug`}>{d.description}</div>
                              {d.prize && <div className="text-[11px] mt-1.5 text-[#F7931E]/70 line-clamp-1">{d.prize}</div>}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()
            )}
          </div>
        )}
        </div>
      )}

      </main>

      {/* ═══ Handle verification modal ═══ */}
      {verifyPlatform && (
        <div className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => { if (!verifyBusy) setVerifyPlatform(null); }}>
          <div className={`${t.card} rounded-2xl w-full max-w-md p-6`} onClick={e => e.stopPropagation()}>
            <h3 className={`text-[18px] font-black tracking-tight ${t.text}`}>Verify your {verifyPlatform === "codeforces" ? "Codeforces" : "VJudge"} account</h3>
            <p className={`text-[12px] ${t.textMuted} mt-1`}>We confirm the account is really yours so your progress and badges count.</p>

            {!verifyChallenge ? (
              <>
                <label className={`block text-[11px] font-bold ${t.textFaint} uppercase tracking-wider mt-5 mb-1.5`}>{verifyPlatform === "codeforces" ? "Codeforces handle" : "VJudge username"}</label>
                <input
                  value={verifyHandle}
                  onChange={e => setVerifyHandle(e.target.value)}
                  placeholder={verifyPlatform === "codeforces" ? "e.g. tourist" : "your VJudge username"}
                  className={`w-full rounded-xl px-4 py-2.5 text-[14px] border ${t.input} outline-none transition-colors`}
                />
                {verifyMsg && <p className="text-[12px] text-coral mt-2">{verifyMsg}</p>}
                <div className="mt-5 flex gap-2 justify-end">
                  <button onClick={() => setVerifyPlatform(null)} className={`px-4 py-2 rounded-xl text-[13px] font-bold ${t.textMuted} hover:text-onyx`}>Cancel</button>
                  <button onClick={startVerify} disabled={verifyBusy || !verifyHandle.trim()} className="px-4 py-2 rounded-xl text-[13px] font-bold bg-[#0071BC] text-white hover:bg-[#1a86d0] disabled:opacity-50 transition-colors">
                    {verifyBusy ? "Checking..." : "Continue"}
                  </button>
                </div>
              </>
            ) : (
              <>
                <ol className={`mt-5 space-y-3 text-[13px] ${t.text}`}>
                  {[
                    <>Open <a href={verifyChallenge.url} target="_blank" rel="noopener noreferrer" className="text-[#29ABE2] font-bold underline">{verifyChallenge.problem}</a> logged in as <b>{verifyHandle}</b>.</>,
                    <>Submit <b>anything</b> to it — a wrong answer or even a compile error counts. We only check that a submission exists.</>,
                    <>Come back and click <b>Check now</b>. You have 15 minutes.</>,
                  ].map((step, i) => (
                    <li key={i} className="flex gap-3">
                      <span className="w-6 h-6 rounded-full bg-[#0071BC]/20 text-[#29ABE2] text-[12px] font-black flex items-center justify-center shrink-0">{i + 1}</span>
                      <span className="leading-relaxed">{step}</span>
                    </li>
                  ))}
                </ol>
                {verifyMsg && <p className={`text-[12px] mt-3 font-bold ${verifyMsg.startsWith("Verified") ? "text-[#39B54A]" : "text-coral"}`}>{verifyMsg}</p>}
                <div className="mt-5 flex gap-2 justify-end">
                  <button onClick={() => { setVerifyChallenge(null); setVerifyMsg(null); }} className={`px-4 py-2 rounded-xl text-[13px] font-bold ${t.textMuted} hover:text-onyx`}>Back</button>
                  <button onClick={checkVerify} disabled={verifyBusy} className="px-4 py-2 rounded-xl text-[13px] font-bold bg-[#39B54A] text-white hover:bg-[#2fa23f] disabled:opacity-50 transition-colors">
                    {verifyBusy ? "Checking..." : "Check now"}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ═══ Spotlight intro tour (first login; re-open from the avatar menu) ═══ */}
      <SpotlightTour open={introOpen} steps={tourSteps} onClose={finishIntro} />
      <Celebration />

      {/* Celebration when a new badge is earned */}
      <BadgeCelebration
        badge={celebrateQueue[0] || null}
        remaining={celebrateQueue.length - 1}
        onDismiss={() => setCelebrateQueue(q => q.slice(1))}
      />
    </div>
  );
}
