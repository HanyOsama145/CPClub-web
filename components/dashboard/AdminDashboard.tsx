"use client";

import { useState, useEffect } from "react";
import { subscribeToAllTasks, subscribeToAllCoaches, getDashboardStats, getCoachPerformance, getAllTasks, getCoaches } from "@/lib/db";
import { useAuth } from "@/lib/AuthContext";
import type { Task, User } from "@/lib/db";
import AnimatedCounter from "./AnimatedCounter";
import { DashboardSkeleton } from "./Skeleton";
import AdminStudentAnnouncements from "./AdminStudentAnnouncements";
import AdminTrainingSheets from "./AdminTrainingSheets";
import AdminSessions from "./AdminSessions";
import ActivityFeed from "./ActivityFeed";

interface CoachProfile {
  name: string;
  email: string;
  photoURL: string;
  createdAt: string;
  totalTasks: number;
  completed: number;
  pending: number;
  overdue: number;
  onTime: number;
  typeBreakdown: Record<string, { total: number; completed: number }>;
  recentTasks: Task[];
}

interface AdminDashboardProps {
  setActivePage: (page: string) => void;
  currentPage?: string;
}

export default function AdminDashboard({ setActivePage, currentPage }: AdminDashboardProps) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [coaches, setCoaches] = useState<User[]>([]);
  const [stats, setStats] = useState<ReturnType<typeof getDashboardStats> & { activeCoaches: number } | null>(null);
  const [coachPerformance, setCoachPerformance] = useState<ReturnType<typeof getCoachPerformance>>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCoach, setSelectedCoach] = useState<CoachProfile | null>(null);

  useEffect(() => {
    let mounted = true;
    
    async function loadInitialData() {
      try {
        const [tasksData, coachesData] = await Promise.all([
          getAllTasks(),
          getCoaches()
        ]);
        
        if (mounted) {
          setTasks(tasksData || []);
          setCoaches(coachesData || []);
          setLoading(false);
        }
      } catch (err) {
        console.error("Dashboard initial load error:", err);
        if (mounted) setLoading(false);
      }
    }

    loadInitialData();

    const unsubTasks = subscribeToAllTasks((data) => {
      if (mounted) setTasks(data || []);
    });
    const unsubCoaches = subscribeToAllCoaches((data) => {
      if (mounted) setCoaches(data || []);
    });

    return () => {
      mounted = false;
      unsubTasks();
      unsubCoaches();
    };
  }, []);

  useEffect(() => {
    const s = getDashboardStats(tasks);
    setStats({ ...s, activeCoaches: coaches.length });
    setCoachPerformance(getCoachPerformance(coaches, tasks));
  }, [tasks, coaches]);

  const openCoachProfile = (coachPerf: { id: string; name: string; photoURL?: string; completed: number; pending: number; onTime: number }) => {
    const coach = coaches.find((c) => c.id === coachPerf.id);
    const coachTasks = tasks.filter((t) => t.assigned_to?.includes(coachPerf.id) || t.assignedTo?.includes(coachPerf.id));
    const isCompleted = (s: string) => ["approved", "complete"].includes((s || "").toLowerCase());
    const completedTasks = coachTasks.filter((t) => isCompleted(t.status));
    const pendingTasks = coachTasks.filter((t) => !isCompleted(t.status));
    const now = new Date(); now.setHours(0, 0, 0, 0);
    const overdue = pendingTasks.filter((t) => { if (!t.deadline) return false; const d = new Date(t.deadline); d.setHours(23, 59, 59, 999); return d < now; });

    const typeBreakdown: Record<string, { total: number; completed: number }> = {};
    coachTasks.forEach((t) => {
      const type = t.type || "Other";
      if (!typeBreakdown[type]) typeBreakdown[type] = { total: 0, completed: 0 };
      typeBreakdown[type].total++;
      if (isCompleted(t.status)) typeBreakdown[type].completed++;
    });

    setSelectedCoach({
      name: coach?.name || coachPerf.name, email: coach?.email || "", photoURL: coach?.photo_url || coachPerf.photoURL || "",
      createdAt: coach?.created_at || "", totalTasks: coachTasks.length, completed: completedTasks.length,
      pending: pendingTasks.length, overdue: overdue.length, onTime: coachPerf.onTime, typeBreakdown,
      recentTasks: coachTasks.sort((a, b) => new Date(b.deadline || 0).getTime() - new Date(a.deadline || 0).getTime()).slice(0, 5),
    });
  };

  const upcomingDeadlines = tasks
    .filter((task) => {
      const deadline = new Date(task.deadline || ""); deadline.setHours(23, 59, 59, 999);
      const diffDays = Math.ceil((deadline.getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24));
      return diffDays <= 14 && task.status !== "Complete" && task.status !== "Approved";
    })
    .slice(0, 3)
    .map((task) => {
      const deadline = new Date(task.deadline || ""); deadline.setHours(23, 59, 59, 999);
      const diffHours = Math.ceil((deadline.getTime() - new Date().getTime()) / (1000 * 60 * 60));
      const diffDays = Math.ceil((deadline.getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24));
      const coachUid = task.assigned_to?.[0];
      const coach = coaches.find((c) => c.id === coachUid);
      const coachName = coach ? coach.name : "Unassigned";
      if (diffHours <= 0) return { task: task.title, coach: coachName, deadline: deadline.toLocaleDateString("en-US", { month: "short", day: "numeric" }), daysLeft: "Overdue", timeUnit: "", urgent: true, type: task.type };
      const timeLeft = diffHours < 24 ? diffHours : diffDays;
      const timeUnit = diffHours < 24 ? "hours" : "days";
      return { task: task.title, coach: coachName, deadline: deadline.toLocaleDateString("en-US", { month: "short", day: "numeric" }), daysLeft: timeLeft, timeUnit, urgent: diffHours <= 24, type: task.type };
    });

  if (loading) return <DashboardSkeleton />;
  if (!stats) return null;

  return (
    <div className="flex-1 mesh-gradient p-4 sm:p-6 lg:p-8 overflow-y-auto dashboard-area">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:justify-between lg:items-center gap-4 mb-6 sm:mb-8 animate-fade-in">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-dark-text tracking-tight">
              {(() => { const h = new Date().getHours(); if (h < 12) return "☀️ Good morning"; if (h < 17) return "👋 Good afternoon"; return "🌙 Good evening"; })()}!
            </h1>
            <p className="text-dark-muted mt-1 text-sm sm:text-base">Here&apos;s what&apos;s happening with your team today.</p>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right">
              <div className="text-xs text-dark-muted uppercase tracking-wider font-medium">Today</div>
              <div className="text-lg font-semibold text-dark-text">{new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}</div>
            </div>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6 sm:mb-8">
          <div className="stat-card-blue rounded-2xl p-4 sm:p-6 card-hover animate-fade-in-1">
            <div className="flex items-center justify-between mb-3">
              <div className="text-xs sm:text-sm font-medium text-primary-light/80">Total Tasks</div>
              <div className="w-9 h-9 bg-primary/15 rounded-lg flex items-center justify-center">
                <svg className="w-6 h-6 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" /></svg>
              </div>
            </div>
            <div className="text-3xl sm:text-4xl font-bold text-dark-text mb-1"><AnimatedCounter value={stats.totalTasks} /></div>
            <div className="text-xs text-dark-muted">All time</div>
          </div>

          <div className="stat-card-orange rounded-2xl p-4 sm:p-6 card-hover animate-fade-in-2">
            <div className="flex items-center justify-between mb-3">
              <div className="text-xs sm:text-sm font-medium text-warning/80">In Progress</div>
              <div className="w-9 h-9 bg-warning/[0.12] rounded-lg flex items-center justify-center">
                <svg className="w-6 h-6 text-warning" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
              </div>
            </div>
            <div className="text-2xl sm:text-3xl font-bold text-dark-text mb-1"><AnimatedCounter value={stats.inProgress} /></div>
            <div className="text-xs text-dark-muted">Active right now</div>
          </div>

          <div className="stat-card-green rounded-2xl p-4 sm:p-6 card-hover animate-fade-in-3">
            <div className="flex items-center justify-between mb-3">
              <div className="text-xs sm:text-sm font-medium text-success/80">Completed</div>
              <div className="w-9 h-9 bg-success/[0.12] rounded-lg flex items-center justify-center">
                <svg className="w-6 h-6 text-success" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
              </div>
            </div>
            <div className="text-2xl sm:text-3xl font-bold text-success mb-1"><AnimatedCounter value={stats.completed} /></div>
            <div className="text-xs text-dark-muted">This month</div>
          </div>

          <div className="stat-card-red rounded-2xl p-4 sm:p-6 card-hover animate-fade-in-4">
            <div className="flex items-center justify-between mb-3">
              <div className="text-xs sm:text-sm font-medium text-error/80">Needs Attention</div>
              <div className="w-9 h-9 bg-error/[0.12] rounded-lg flex items-center justify-center">
                <svg className="w-6 h-6 text-error" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4.5c-.77-.833-2.694-.833-3.464 0L3.34 16.5c-.77.833.192 2.5 1.732 2.5z" /></svg>
              </div>
            </div>
            <div className="text-2xl sm:text-3xl font-bold text-error mb-1"><AnimatedCounter value={stats.overdue} /></div>
            <div className="text-xs text-error/70">Overdue tasks</div>
          </div>
        </div>

        {/* Activity + Quick Overview */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6 mb-6 sm:mb-8">
          <div className="lg:col-span-2 glass-card rounded-2xl p-4 sm:p-6">
            <div className="flex items-center justify-between mb-4 sm:mb-6">
              <h2 className="text-base sm:text-lg font-bold text-dark-text flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-success animate-pulse" />
                Live Activity
              </h2>
              <button onClick={() => setActivePage("tasks")} className="text-sm text-primary hover:text-primary-light font-medium transition-colors">View All</button>
            </div>
            <ActivityFeed tasks={tasks} coaches={coaches} maxItems={6} />
          </div>

          <div className="glass-card rounded-2xl p-6">
            <h2 className="text-lg font-bold text-dark-text mb-6">Quick Overview</h2>
            <div className="space-y-6">
              <div>
                <div className="flex justify-between items-center mb-3">
                  <span className="text-sm text-dark-muted">Active Coaches</span>
                  <span className="text-2xl font-bold text-dark-text">{stats.activeCoaches}</span>
                </div>
                <div className="text-xs text-dark-muted">Total coaches working on tasks</div>
              </div>
              <div className="pt-4 border-t border-dark-border/40">
                <div className="flex justify-between items-center mb-3">
                  <span className="text-sm text-dark-muted">Due This Week</span>
                  <span className="text-2xl font-bold text-warning">{stats.dueSoon}</span>
                </div>
                <div className="text-xs text-dark-muted">Tasks with upcoming deadlines</div>
              </div>
            </div>
          </div>
        </div>

        {/* Coach Performance + Deadlines */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 sm:gap-6 items-start">
          <div className="glass-card rounded-2xl p-6">
            <h2 className="text-lg font-bold text-dark-text mb-6">Coach Performance</h2>
            <div className="space-y-4">
              {coachPerformance.map((coach, index) => {
                const rate = (coach.completed + coach.pending) > 0 ? Math.round((coach.completed / (coach.completed + coach.pending)) * 100) : 0;
                return (
                  <div key={coach.id} onClick={() => openCoachProfile(coach)}
                    className="p-4 rounded-xl border border-dark-border/30 hover:border-primary/25 cursor-pointer hover:bg-dark-elevated/20 transition-all duration-300 card-hover animate-fade-in"
                    style={{ animationDelay: `${index * 0.05}s` }}>
                    <div className="flex items-center gap-3 mb-3">
                      {coach.photoURL ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={coach.photoURL} alt={coach.name} className="w-10 h-10 rounded-xl object-cover border border-dark-border/40" />
                      ) : (
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary/20 to-secondary-cyan/20 flex items-center justify-center text-sm font-bold text-primary border border-primary/20">
                          {coach.name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)}
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="font-semibold text-dark-text text-sm truncate">{coach.name}</div>
                        <div className="flex items-center gap-3 text-xs text-dark-muted mt-0.5">
                          <span className="text-success font-medium">{coach.completed} done</span>
                          <span className="text-dark-muted/40">&bull;</span>
                          <span className="text-warning font-medium">{coach.pending} pending</span>
                        </div>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <div className={`text-lg font-bold ${rate >= 75 ? "text-success" : rate >= 50 ? "text-warning" : "text-error"}`}>{rate}%</div>
                        <div className="text-[10px] text-dark-muted">completion</div>
                      </div>
                    </div>
                    <div className="w-full bg-dark-elevated/60 rounded-full h-1.5 overflow-hidden">
                      <div className={`h-full rounded-full transition-all duration-700 ease-out ${rate >= 75 ? "bg-gradient-to-r from-success to-success/70" : rate >= 50 ? "bg-gradient-to-r from-warning to-warning/70" : "bg-gradient-to-r from-error to-error/70"}`}
                        style={{ width: `${rate}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="glass-card rounded-2xl p-6">
            <h2 className="text-lg font-bold text-dark-text mb-6">Upcoming Deadlines</h2>
            <div className="space-y-3">
              {upcomingDeadlines.map((item, i) => (
                <div key={i} className={`p-4 rounded-xl border transition-all duration-200 hover:translate-y-[-1px] hover:shadow-lg hover:shadow-black/20 ${
                  item.urgent ? "bg-warning/[0.05] border-warning/20" : "bg-dark-elevated/50 border-dark-border/30"
                }`}>
                  <div className="flex justify-between items-start mb-2.5">
                    <div className="flex items-start gap-2.5 flex-1 min-w-0">
                      {item.urgent && (
                        <span className="relative flex h-2.5 w-2.5 mt-1.5 shrink-0">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-warning opacity-75" />
                          <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-warning" />
                        </span>
                      )}
                      <div className="font-semibold text-dark-text text-sm leading-snug">{item.task}</div>
                    </div>
                    <span className={`text-[11px] font-bold px-2.5 py-1 rounded-lg shrink-0 ml-3 ${
                      item.urgent ? "bg-warning/15 text-warning" : "bg-primary/10 text-primary"
                    }`}>
                      {item.daysLeft} {item.timeUnit}
                    </span>
                  </div>
                  <div className={`flex justify-between items-center text-xs ${item.urgent ? "ml-5" : ""}`}>
                    <span className="text-dark-muted font-medium">{item.coach}</span>
                    <div className="flex items-center gap-1.5 text-dark-muted/70">
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                      <span>{item.deadline}</span>
                    </div>
                  </div>
                </div>
              ))}
              <button onClick={() => setActivePage("calendar")}
                className="w-full mt-3 px-4 py-2.5 border border-dark-border/40 rounded-xl text-dark-muted hover:border-primary hover:text-primary hover:bg-primary/[0.05] transition-all duration-200 text-sm font-medium">
                View Full Calendar
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Coach Profile Modal */}
      {selectedCoach && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 modal-backdrop-enter" onClick={() => setSelectedCoach(null)}>
          <div className="w-full max-w-lg max-h-[85vh] overflow-hidden rounded-2xl border border-dark-border shadow-2xl shadow-black/40 modal-enter" style={{ backgroundColor: "#0f1328" }} onClick={(e) => e.stopPropagation()}>
            {/* Header */}
            <div className="bg-gradient-primary p-6 relative">
              <button onClick={() => setSelectedCoach(null)} className="absolute top-4 right-4 p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-all">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
              <div className="flex items-center gap-4">
                {selectedCoach.photoURL ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={selectedCoach.photoURL} alt="" className="w-16 h-16 rounded-2xl object-cover shadow-lg border-2 border-white/20" />
                ) : (
                  <div className="w-16 h-16 bg-white/20 rounded-2xl flex items-center justify-center text-white text-2xl font-bold shadow-lg">
                    {selectedCoach.name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)}
                  </div>
                )}
                <div>
                  <h2 className="text-xl font-bold text-white">{selectedCoach.name}</h2>
                  {selectedCoach.email ? <p className="text-white/70 text-sm mt-0.5">{selectedCoach.email}</p> : null}
                  {selectedCoach.createdAt ? <p className="text-white/50 text-xs mt-1">Joined {new Date(selectedCoach.createdAt).toLocaleDateString("en-US", { month: "long", year: "numeric" })}</p> : null}
                </div>
              </div>
            </div>

            <div className="p-6 overflow-y-auto" style={{ maxHeight: "calc(85vh - 130px)" }}>
              {/* Stats Grid */}
              <div className="grid grid-cols-4 gap-3 mb-6">
                {[
                  { val: selectedCoach.totalTasks, label: "Total", color: "text-dark-text", border: "border-dark-border" },
                  { val: selectedCoach.completed, label: "Done", color: "text-success", border: "border-success/20" },
                  { val: selectedCoach.pending, label: "Pending", color: "text-primary", border: "border-primary/20" },
                  { val: selectedCoach.overdue, label: "Overdue", color: "text-error", border: "border-error/20" },
                ].map((s) => (
                  <div key={s.label} className={`bg-dark-elevated rounded-xl p-3 text-center border ${s.border}`}>
                    <div className={`text-2xl font-bold ${s.color}`}>{s.val}</div>
                    <div className="text-[10px] text-dark-muted font-medium mt-1">{s.label}</div>
                  </div>
                ))}
              </div>

              {/* On-Time Rate */}
              <div className="mb-6 bg-dark-elevated rounded-xl p-4 border border-dark-border">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-semibold text-dark-text">On-Time Completion</span>
                  <span className={`text-sm font-bold ${selectedCoach.onTime === -1 ? "text-dark-muted" : "text-success"}`}>
                    {selectedCoach.onTime === -1 ? "N/A" : `${selectedCoach.onTime}%`}
                  </span>
                </div>
                <div className="w-full bg-dark-bg rounded-full h-2">
                  <div className="bg-success h-2 rounded-full transition-all" style={{ width: `${selectedCoach.onTime === -1 ? 0 : selectedCoach.onTime}%` }} />
                </div>
              </div>

              {/* Task Breakdown by Type */}
              {selectedCoach.typeBreakdown && Object.keys(selectedCoach.typeBreakdown).length > 0 && (
                <div className="mb-6">
                  <h3 className="text-sm font-bold text-dark-text mb-3">Task Breakdown</h3>
                  <div className="space-y-2">
                    {Object.entries(selectedCoach.typeBreakdown).map(([type, data]) => (
                      <div key={type} className="flex items-center justify-between bg-dark-elevated rounded-lg px-4 py-2.5 border border-dark-border">
                        <span className="text-sm text-dark-text font-medium">{type}</span>
                        <div className="flex items-center gap-3">
                          <span className="text-xs text-success font-semibold">{data.completed} done</span>
                          <span className="text-xs text-dark-muted">/</span>
                          <span className="text-xs text-dark-muted">{data.total} total</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Recent Tasks */}
              {selectedCoach.recentTasks?.length > 0 && (
                <div>
                  <h3 className="text-sm font-bold text-dark-text mb-3">Recent Tasks</h3>
                  <div className="space-y-2">
                    {selectedCoach.recentTasks.map((task) => {
                      const done = ["approved", "complete"].includes((task.status || "").toLowerCase());
                      return (
                        <div key={task.id} className="flex items-center justify-between bg-dark-elevated rounded-lg px-4 py-2.5 border border-dark-border">
                          <div className="flex-1 min-w-0 mr-3">
                            <div className="text-sm text-dark-text font-medium truncate">{task.title}</div>
                            <div className="text-xs text-dark-muted">{task.deadline || "No deadline"}</div>
                          </div>
                          <span className={`text-xs px-2 py-1 rounded-full font-semibold flex-shrink-0 ${done ? "bg-success/20 text-success" : "bg-warning/20 text-warning"}`}>
                            {task.status || "Pending"}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
