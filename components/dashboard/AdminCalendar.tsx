"use client";

import { useState, useEffect } from "react";
import { subscribeToAllTasks } from "@/lib/db";
import type { Task } from "@/lib/db";
import StatusBadge from "./StatusBadge";

interface SelectedDay {
  day: number;
  tasks: Task[];
}

export default function AdminCalendar() {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDay, setSelectedDay] = useState<SelectedDay | null>(null);
  const [showDayModal, setShowDayModal] = useState(false);

  useEffect(() => {
    const unsubscribe = subscribeToAllTasks((tasksData) => {
      setTasks(tasksData || []);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const goToPreviousMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1));
  };

  const goToNextMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1));
  };

  const goToToday = () => {
    setCurrentMonth(new Date());
  };

  const getDaysInMonth = (date: Date): (number | null)[] => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startingDayOfWeek = firstDay.getDay();

    const days: (number | null)[] = [];
    for (let i = 0; i < startingDayOfWeek; i++) {
      days.push(null);
    }
    for (let i = 1; i <= daysInMonth; i++) {
      days.push(i);
    }
    return days;
  };

  const getTasksForDate = (day: number | null): Task[] => {
    if (!day) return [];
    const dateStr = `${currentMonth.getFullYear()}-${String(currentMonth.getMonth() + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    return tasks.filter((task) => task.deadline === dateStr);
  };

  const isTodayDate = (day: number | null): boolean => {
    if (!day) return false;
    const today = new Date();
    return (
      day === today.getDate() &&
      currentMonth.getMonth() === today.getMonth() &&
      currentMonth.getFullYear() === today.getFullYear()
    );
  };

  const getDiffDays = (deadline: string): number => {
    const taskDate = new Date(deadline);
    taskDate.setHours(23, 59, 59, 999);
    const today = new Date();
    return Math.ceil((taskDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  };

  const isUrgent = (deadline: string): boolean => {
    const diffDays = getDiffDays(deadline);
    return diffDays >= 0 && diffDays <= 2;
  };

  const getAssignedTo = (task: Task): string[] => {
    return task.assigned_to || ((task as unknown as Record<string, unknown>).assignedTo as string[]) || [];
  };

  const getUrgencyBadge = (deadline: string) => {
    const diffDays = getDiffDays(deadline);
    if (diffDays === 0) {
      return (
        <span className="inline-flex items-center gap-1 text-[11px] bg-error/15 text-error px-2 py-0.5 rounded-lg font-semibold">
          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" /></svg>
          Due Today
        </span>
      );
    } else if (diffDays > 0 && diffDays <= 2) {
      return (
        <span className="inline-flex items-center gap-1 text-[11px] bg-warning/15 text-warning px-2 py-0.5 rounded-lg font-semibold">
          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
          {diffDays} day{diffDays !== 1 ? "s" : ""} left
        </span>
      );
    }
    return null;
  };

  const handleDayClick = (day: number | null) => {
    if (!day) return;
    const dayTasks = getTasksForDate(day);
    if (dayTasks.length > 0) {
      setSelectedDay({ day, tasks: dayTasks });
      setShowDayModal(true);
    }
  };

  const getStatusBadgeClass = (status: string): string => {
    const styles: Record<string, string> = {
      Complete: "bg-success/20 text-success",
      Submitted: "bg-secondary-cyan/20 text-secondary-cyan",
      "In Progress": "bg-primary/20 text-primary",
      pending: "bg-warning/20 text-warning",
    };
    return styles[status] || styles["pending"];
  };

  const getTaskColor = (task: Task): string => {
    if (task.status === "Approved" || task.status === "Complete") {
      return "bg-success/20 text-success border border-success/30";
    }
    if (!task.deadline) return "bg-primary/20 text-primary border border-primary/30";
    const diffDays = getDiffDays(task.deadline);
    if (diffDays === 0) {
      return "bg-error/20 text-error border border-error/30";
    }
    if (diffDays > 0 && diffDays <= 2) {
      return "bg-warning/20 text-warning border border-warning/30";
    }
    return "bg-primary/20 text-primary border border-primary/30";
  };

  const days = getDaysInMonth(currentMonth);
  const monthName = currentMonth.toLocaleDateString("en-US", { month: "long", year: "numeric" });

  // Month stats
  const monthTasks = tasks.filter((task) => {
    if (!task.deadline) return false;
    const d = new Date(task.deadline);
    return d.getMonth() === currentMonth.getMonth() && d.getFullYear() === currentMonth.getFullYear();
  });
  const monthUrgent = monthTasks.filter(
    (t) => t.status !== "Approved" && t.status !== "Complete" && t.deadline && isUrgent(t.deadline)
  ).length;
  const monthCompleted = monthTasks.filter(
    (t) => t.status === "Approved" || t.status === "Complete"
  ).length;

  const upcomingTasks = tasks
    .filter((task) => {
      if (!task.deadline) return false;
      const diffDays = getDiffDays(task.deadline);
      return diffDays >= 0 && diffDays <= 7 && task.status !== "Approved" && task.status !== "Complete";
    })
    .sort((a, b) => new Date(a.deadline!).getTime() - new Date(b.deadline!).getTime());

  if (loading) {
    return (
      <div className="flex-1 bg-dark-bg p-8 flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="relative w-14 h-14 mx-auto">
            <div className="absolute inset-0 rounded-full border-[3px] border-dark-border"></div>
            <div className="absolute inset-0 rounded-full border-[3px] border-t-primary animate-spin"></div>
          </div>
          <p className="text-dark-muted text-sm font-medium">Loading calendar...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 mesh-gradient p-4 sm:p-6 lg:p-8">
      <div className="max-w-7xl">
        {/* Color Legend Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4 sm:mb-6">
          <h1 className="text-xl sm:text-2xl font-heading font-bold text-dark-text tracking-tight">Calendar</h1>
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-dark-card/60 border border-dark-border/30">
              <span className="relative flex h-2 w-2"><span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-error opacity-75"></span><span className="relative inline-flex rounded-full h-2 w-2 bg-error"></span></span>
              <span className="text-[11px] sm:text-xs text-dark-muted font-medium">Urgent</span>
            </div>
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-dark-card/60 border border-dark-border/30">
              <span className="w-2 h-2 rounded-full bg-warning"></span>
              <span className="text-[11px] sm:text-xs text-dark-muted font-medium">Soon</span>
            </div>
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-dark-card/60 border border-dark-border/30">
              <span className="w-2 h-2 rounded-full bg-primary"></span>
              <span className="text-[11px] sm:text-xs text-dark-muted font-medium">Scheduled</span>
            </div>
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-dark-card/60 border border-dark-border/30">
              <span className="w-2 h-2 rounded-full bg-success"></span>
              <span className="text-[11px] sm:text-xs text-dark-muted font-medium">Done</span>
            </div>
          </div>
        </div>

        {/* 3-column calendar + 1-column sidebar layout */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 sm:gap-6">
          {/* Calendar (3 columns) */}
          <div className="lg:col-span-3">
            <div className="glass-card rounded-2xl overflow-hidden p-3 sm:p-4 lg:p-6">
              {/* Month navigation */}
              <div className="flex items-center justify-between mb-3 sm:mb-4 lg:mb-6">
                <div className="flex items-center gap-2 sm:gap-3 lg:gap-4">
                  <button
                    onClick={goToPreviousMonth}
                    className="p-1.5 sm:p-2 hover:bg-dark-elevated rounded-lg transition-all active:scale-90"
                  >
                    <svg className="w-5 h-5 text-dark-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
                  </button>
                  <h2 className="text-base sm:text-lg lg:text-xl font-bold text-dark-text min-w-[160px] text-center">{monthName}</h2>
                  <button
                    onClick={goToNextMonth}
                    className="p-1.5 sm:p-2 hover:bg-dark-elevated rounded-lg transition-all active:scale-90"
                  >
                    <svg className="w-5 h-5 text-dark-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
                  </button>
                </div>
                <button
                  onClick={goToToday}
                  className="text-xs sm:text-sm font-semibold px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg bg-primary/10 text-primary ring-1 ring-primary/20 hover:bg-primary/20 transition-all active:scale-95"
                >
                  Today
                </button>
              </div>

              {/* Day-of-week headers */}
              <div className="grid grid-cols-7 gap-0.5 sm:gap-1 lg:gap-2">
                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day, idx) => (
                  <div key={day} className="text-center text-[10px] sm:text-xs font-bold text-dark-muted/80 uppercase tracking-wider py-2 sm:py-2.5">
                    <span className="hidden sm:inline">{day}</span>
                    <span className="sm:hidden">{["S", "M", "T", "W", "T", "F", "S"][idx]}</span>
                  </div>
                ))}

                {/* Calendar days */}
                {days.map((day, index) => {
                  const dayTasks = getTasksForDate(day);
                  const today = isTodayDate(day);

                  return (
                    <div
                      key={index}
                      onClick={() => handleDayClick(day)}
                      className={`min-h-[50px] sm:min-h-[70px] lg:min-h-[100px] border rounded-lg sm:rounded-xl p-1 sm:p-1.5 lg:p-2 transition-all duration-150 ${
                        !day ? "bg-dark-elevated/20 border-transparent" : "bg-dark-card border-dark-border/40 hover:bg-dark-elevated/40 hover:border-primary/30 hover:shadow-md hover:shadow-primary/5 cursor-pointer"
                      } ${today ? "ring-2 ring-primary/60 bg-primary/5 border-primary/30 shadow-md shadow-primary/10" : ""}`}
                    >
                      {day && (
                        <>
                          <div className="flex items-center justify-between mb-0.5 sm:mb-1 lg:mb-2">
                            <div className={`text-[10px] sm:text-xs lg:text-sm font-bold ${
                              today
                                ? "bg-primary text-white w-5 h-5 sm:w-6 sm:h-6 lg:w-7 lg:h-7 rounded-full flex items-center justify-center text-[10px] sm:text-xs shadow-sm shadow-primary/30"
                                : "text-dark-text"
                            }`}>
                              {day}
                            </div>
                            {/* Task count badge */}
                            {dayTasks.length > 0 && (
                              <span className="flex items-center justify-center w-4 h-4 sm:w-5 sm:h-5 rounded-full bg-primary/15 text-primary text-[9px] sm:text-[10px] font-bold">{dayTasks.length}</span>
                            )}
                          </div>
                          <div className="space-y-0.5 sm:space-y-1">
                            {dayTasks.slice(0, 2).map((task) => (
                              <div
                                key={task.id}
                                className={`text-[9px] sm:text-[10px] lg:text-xs p-0.5 sm:p-1 lg:p-1.5 rounded-md truncate relative group cursor-pointer transition-transform duration-100 hover:scale-[1.02] ${getTaskColor(task)}`}
                              >
                                <div className="truncate line-clamp-1">{task.title}</div>
                                {/* Hover Tooltip */}
                                <div className="absolute left-0 bottom-full mb-1.5 w-64 bg-dark-elevated border border-dark-border rounded-xl shadow-2xl shadow-black/40 p-3.5 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-50">
                                  <div className="font-bold text-dark-text text-xs mb-2.5 leading-snug">{task.title}</div>
                                  <div className="space-y-2 text-xs">
                                    <div className="flex items-center gap-2 text-dark-muted">
                                      <svg className="w-3.5 h-3.5 text-dark-muted/60 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" /></svg>
                                      <span className="font-medium">Type:</span>
                                      <span>{task.type || "N/A"}</span>
                                    </div>
                                    <div className="flex items-center gap-2 text-dark-muted">
                                      <svg className="w-3.5 h-3.5 text-dark-muted/60 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                                      <span className="font-medium">Deadline:</span>
                                      <span>{task.deadline ? new Date(task.deadline).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) : "N/A"}</span>
                                    </div>
                                    <div className="flex items-center gap-2 text-dark-muted">
                                      <svg className="w-3.5 h-3.5 text-dark-muted/60 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>
                                      <span className="font-medium">Status:</span>
                                      <span className={`px-2 py-0.5 rounded-md text-[11px] ${
                                        task.status === "Approved" || task.status === "Complete" ? "bg-success/20 text-success" :
                                        task.status === "Submitted" ? "bg-secondary-cyan/20 text-secondary-cyan" :
                                        task.status === "In Progress" ? "bg-primary/20 text-primary" :
                                        "bg-warning/20 text-warning"
                                      }`}>{task.status || "Pending"}</span>
                                    </div>
                                    {getAssignedTo(task).length > 0 && (
                                      <div className="flex items-center gap-2 text-dark-muted">
                                        <svg className="w-3.5 h-3.5 text-dark-muted/60 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                                        <span className="font-medium">Assigned:</span>
                                        <span>{getAssignedTo(task).length} coach{getAssignedTo(task).length !== 1 ? "es" : ""}</span>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </div>
                            ))}
                            {dayTasks.length > 2 && (
                              <div className="text-[9px] sm:text-[10px] lg:text-xs text-dark-muted text-center font-medium pt-0.5">
                                +{dayTasks.length - 2}
                              </div>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Sidebar (1 column) */}
          <div className="lg:col-span-1 space-y-3 sm:space-y-4">
            {/* Month Overview Panel */}
            <div className="glass-card rounded-2xl p-4 sm:p-5">
              <h3 className="text-xs font-bold text-dark-muted/60 uppercase tracking-wider mb-3">Month Overview</h3>
              <div className="grid grid-cols-3 gap-2">
                <div className="text-center p-2.5 rounded-xl bg-dark-elevated/50">
                  <div className="text-lg sm:text-xl font-bold text-dark-text">{monthTasks.length}</div>
                  <div className="text-[10px] sm:text-[11px] text-dark-muted font-medium mt-0.5">Total</div>
                </div>
                <div className="text-center p-2.5 rounded-xl bg-error/5 border border-error/10">
                  <div className="text-lg sm:text-xl font-bold text-error">{monthUrgent}</div>
                  <div className="text-[10px] sm:text-[11px] text-dark-muted font-medium mt-0.5">Urgent</div>
                </div>
                <div className="text-center p-2.5 rounded-xl bg-success/5 border border-success/10">
                  <div className="text-lg sm:text-xl font-bold text-success">{monthCompleted}</div>
                  <div className="text-[10px] sm:text-[11px] text-dark-muted font-medium mt-0.5">Done</div>
                </div>
              </div>
            </div>

            {/* Upcoming This Week Panel */}
            <div className="glass-card rounded-2xl p-4 sm:p-5 lg:p-6">
              <div className="flex items-center gap-2 mb-3 sm:mb-4">
                <svg className="w-4 h-4 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                <h3 className="text-sm sm:text-base font-heading font-bold text-dark-text">Upcoming This Week</h3>
              </div>
              {upcomingTasks.length > 0 ? (
                <div className="space-y-2">
                  {upcomingTasks.slice(0, 5).map((task) => (
                    <div key={task.id} className="text-[11px] sm:text-xs p-2.5 sm:p-3 lg:p-3.5 bg-dark-elevated/70 rounded-xl hover:bg-dark-elevated border border-dark-border/40 hover:border-primary/20 transition-all duration-200 cursor-pointer hover:shadow-md hover:shadow-primary/5">
                      <div className="font-semibold text-dark-text mb-1.5 line-clamp-2 leading-snug">{task.title}</div>
                      <div className="flex items-center justify-between">
                        <div className="text-dark-muted flex items-center gap-1.5 text-[10px] sm:text-xs">
                          <svg className="w-3 h-3 text-dark-muted/50" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                          {task.deadline ? new Date(task.deadline).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "N/A"}
                        </div>
                        {task.status !== "Approved" && task.status !== "Complete" && task.deadline && getUrgencyBadge(task.deadline)}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-6 sm:py-8">
                  <div className="w-10 h-10 rounded-full bg-dark-elevated flex items-center justify-center mx-auto mb-2">
                    <svg className="w-5 h-5 text-dark-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                  </div>
                  <p className="text-[11px] sm:text-xs text-dark-muted font-medium">No upcoming tasks this week</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Day Modal */}
      {showDayModal && selectedDay && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50" onClick={() => setShowDayModal(false)}>
          <div className="bg-dark-card rounded-2xl shadow-2xl shadow-black/40 border border-dark-border max-w-3xl w-full mx-4 max-h-[80vh] overflow-hidden" style={{ animation: "modalIn 0.25s ease-out" }} onClick={(e) => e.stopPropagation()}>
            {/* Gradient header */}
            <div className="bg-gradient-primary p-6 text-white">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                  </div>
                  <div>
                    <h2 className="text-lg sm:text-xl font-bold tracking-tight">{currentMonth.toLocaleDateString("en-US", { month: "long" })} {selectedDay.day}</h2>
                    <p className="text-white/60 text-sm">{selectedDay.tasks.length} task{selectedDay.tasks.length !== 1 ? "s" : ""} scheduled</p>
                  </div>
                </div>
                <button onClick={() => setShowDayModal(false)} className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-all active:scale-90">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                </button>
              </div>
            </div>
            {/* Task details */}
            <div className="p-5 sm:p-6 overflow-y-auto max-h-[60vh]">
              <div className="space-y-3">
                {selectedDay.tasks.map((task, idx) => (
                  <div key={task.id}>
                    <div className="bg-dark-elevated/60 rounded-xl p-4 sm:p-5 border border-dark-border/40 hover:border-primary/30 transition-all duration-200 hover:shadow-lg hover:shadow-primary/5">
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex-1 min-w-0">
                          <h3 className="font-bold text-dark-text text-base sm:text-lg mb-0.5 leading-snug">{task.title}</h3>
                          <p className="text-sm text-dark-muted/70">{task.type || "Task"}</p>
                        </div>
                        <span className={`px-3 py-1 rounded-lg text-xs font-semibold shrink-0 ml-3 ${getStatusBadgeClass(task.status)}`}>
                          {task.status || "Pending"}
                        </span>
                      </div>
                      <div className="space-y-2 text-sm">
                        <div className="flex items-center gap-2.5 text-dark-muted">
                          <svg className="w-4 h-4 text-dark-muted/50 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                          <span className="font-medium text-dark-muted/70">Deadline:</span>
                          <span>{task.deadline ? new Date(task.deadline).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) : "N/A"}</span>
                        </div>
                        {getAssignedTo(task).length > 0 && (
                          <div className="flex items-center gap-2.5 text-dark-muted">
                            <svg className="w-4 h-4 text-dark-muted/50 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                            <span className="font-medium text-dark-muted/70">Assigned to:</span>
                            <span>{getAssignedTo(task).length} coach{getAssignedTo(task).length !== 1 ? "es" : ""}</span>
                          </div>
                        )}
                        {task.status !== "Approved" && task.status !== "Complete" && task.deadline && getUrgencyBadge(task.deadline) && (
                          <div className="mt-2">
                            {getUrgencyBadge(task.deadline)}
                          </div>
                        )}
                      </div>
                    </div>
                    {idx < selectedDay.tasks.length - 1 && (
                      <div className="border-t border-dark-border/20 my-1"></div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      <style>{`
        @keyframes modalIn {
          from { opacity: 0; transform: scale(0.95) translateY(8px); }
          to { opacity: 1; transform: scale(1) translateY(0); }
        }
      `}</style>
    </div>
  );
}
