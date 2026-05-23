"use client";

/* eslint-disable @next/next/no-img-element */
import { useState, useEffect } from "react";
import { useAuth } from "@/lib/AuthContext";
import { subscribeToCoachTasks, updateTask } from "@/lib/db";
import type { Task } from "@/lib/db";
import { useDialog } from "@/lib/DialogContext";
import NotificationBell from "./NotificationBell";
import AnimatedCounter from "./AnimatedCounter";
import StatusBadge from "./StatusBadge";
import ProfilePage from "./ProfilePage";

interface CoachDashboardProps {
  onBackToAdmin?: () => void;
}

interface SelectedDay {
  day: number;
  tasks: Task[];
}

export default function CoachDashboard({ onBackToAdmin }: CoachDashboardProps) {
  const { user, userName, logout, role, userPhotoURL } = useAuth();
  const { showSuccess, showError, showWarning } = useDialog();
  const [activeNav, setActiveNav] = useState("dashboard");
  const [viewMode, setViewMode] = useState("list");
  const [timeFilter, setTimeFilter] = useState("all");
  const [filterType, setFilterType] = useState("all");
  const [currentMonth, setCurrentMonth] = useState(() => {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), 1);
  });
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingTask, setUpdatingTask] = useState<string | null>(null);
  const [taskComments, setTaskComments] = useState<Record<string, string>>({});
  const [taskExcuses, setTaskExcuses] = useState<Record<string, string>>({});
  const [showExcuseForm, setShowExcuseForm] = useState<Record<string, boolean>>({});
  const [showCommentForm, setShowCommentForm] = useState<Record<string, boolean>>({});
  const [selectedDay, setSelectedDay] = useState<SelectedDay | null>(null);
  const [showDayModal, setShowDayModal] = useState(false);
  const [showNotesModal, setShowNotesModal] = useState(false);
  const [selectedNotes, setSelectedNotes] = useState("");
  const [showRecordingModal, setShowRecordingModal] = useState(false);
  const [pendingTaskUpdate, setPendingTaskUpdate] = useState<{
    taskId: string;
    newStatus: string;
    comment: string;
  } | null>(null);

  useEffect(() => {
    if (!user) return;
    const unsub = subscribeToCoachTasks(user.id, (tasksData) => {
      const formattedTasks = tasksData.map((task) => ({
        ...task,
        date: task.deadline,
        status: task.status === "Complete" || task.status === "Approved" ? "done" : "pending",
        upsolvingRecorded: task.upsolving_recorded ?? task.upsolvingRecorded ?? undefined,
        sessionType: task.session_type ?? task.sessionType ?? [],
      }));
      setTasks(formattedTasks);
      setLoading(false);
      setError(null);
    });
    return () => unsub();
  }, [user]);

  const fetchCoachTasks = () => {
    setLoading(true);
  };

  const handleStatusChange = async (taskId: string, newStatus: string) => {
    try {
      const comment = taskComments[taskId] || "";
      const task = tasks.find((t) => t.id === taskId);

      // Check if pre-recorded session needs recording confirmation FIRST
      if (
        newStatus === "done" &&
        task &&
        task.sessionType &&
        task.sessionType.includes("Session pre-recorded") &&
        task.upsolvingRecorded === undefined
      ) {
        showWarning("Please mark whether you recorded this session or not before marking as done.", "Recording Status Required");
        return;
      }

      // Validate comment is required when marking as done based on task type
      if (newStatus === "done" && !comment.trim()) {
        if (task?.sessionType && task.sessionType.includes("Onsite")) {
          showWarning("Please write the room number and the sessions progress (required)");
          setShowCommentForm((prev) => ({ ...prev, [taskId]: true }));
          return;
        } else if (task?.sessionType && (task.sessionType.includes("Online") || task.sessionType.includes("Session pre-recorded"))) {
          showWarning("Please write the sessions progress (required)");
          setShowCommentForm((prev) => ({ ...prev, [taskId]: true }));
          return;
        } else if (task?.type === "PowerPoint") {
          showWarning("Please write the progress or status of the PowerPoint (required)");
          setShowCommentForm((prev) => ({ ...prev, [taskId]: true }));
          return;
        } else if (task?.type === "Sheet") {
          showWarning("Please write the progress or status of the Sheet (required)");
          setShowCommentForm((prev) => ({ ...prev, [taskId]: true }));
          return;
        } else if (task?.type === "Contest") {
          showWarning("Please write the contest details or results (required)");
          setShowCommentForm((prev) => ({ ...prev, [taskId]: true }));
          return;
        } else {
          showWarning("Please add a comment before marking this task as done (required)");
          setShowCommentForm((prev) => ({ ...prev, [taskId]: true }));
          return;
        }
      }

      // Proceed with normal update
      setUpdatingTask(taskId);
      const firestoreStatus = newStatus === "done" ? "Complete" : "In Progress";
      const updates: Record<string, unknown> = {
        status: firestoreStatus,
        comment,
      };

      if (newStatus === "done") {
        updates.completedAt = new Date().toISOString();
      }

      await updateTask(taskId, updates);

      setTaskComments((prev) => {
        const newComments = { ...prev };
        delete newComments[taskId];
        return newComments;
      });

      showSuccess("Task updated!");
    } catch (err) {
      console.error("Error updating task status:", err);
      showError("Failed to update task status. Please try again.");
    } finally {
      setUpdatingTask(null);
    }
  };

  const handleRecordingResponse = async (recorded: boolean) => {
    try {
      if (!pendingTaskUpdate) return;

      const comment = pendingTaskUpdate.comment || "";

      // Validate comment is required before completing
      if (!comment.trim()) {
        setShowRecordingModal(false);
        showWarning("Please add a comment before marking this task as completed.", "Comment Required");
        setShowCommentForm((prev) => ({ ...prev, [pendingTaskUpdate.taskId]: true }));
        setPendingTaskUpdate(null);
        return;
      }

      setUpdatingTask(pendingTaskUpdate.taskId);
      setShowRecordingModal(false);

      const firestoreStatus = pendingTaskUpdate.newStatus === "done" ? "Complete" : "In Progress";
      const updates: Record<string, unknown> = {
        status: firestoreStatus,
        comment: pendingTaskUpdate.comment,
        completedAt: new Date().toISOString(),
        upsolvingRecorded: recorded,
      };

      await updateTask(pendingTaskUpdate.taskId, updates);

      setTaskComments((prev) => {
        const newComments = { ...prev };
        delete newComments[pendingTaskUpdate.taskId];
        return newComments;
      });

      setPendingTaskUpdate(null);
    } catch (err) {
      console.error("Error updating task status:", err);
      showError("Failed to update task status. Please try again.");
    } finally {
      setUpdatingTask(null);
    }
  };

  const handleMarkAsRecorded = async (taskId: string) => {
    try {
      setUpdatingTask(taskId);
      await updateTask(taskId, { upsolvingRecorded: true });
      showSuccess("Task marked as recorded successfully!");
    } catch (err) {
      console.error("Error marking task as recorded:", err);
      showError("Failed to mark task as recorded. Please try again.");
    } finally {
      setUpdatingTask(null);
    }
  };

  const handleRequestExcuse = async (taskId: string) => {
    const excuse = taskExcuses[taskId];
    if (!excuse || excuse.trim() === "") {
      showWarning("Please provide a reason for your excuse request.", "Reason Required");
      return;
    }

    try {
      setUpdatingTask(taskId);

      const task = tasks.find((t) => t.id === taskId);
      const currentExcuses = task?.excuses || [];

      const existingExcuseIndex = currentExcuses.findIndex((e) => e.coachId === user?.id);
      const newExcuse = {
        coachId: user?.id || "",
        reason: excuse,
        status: "Pending",
        requestedAt: new Date().toISOString(),
      };

      let updatedExcuses;
      if (existingExcuseIndex >= 0) {
        updatedExcuses = [...currentExcuses];
        updatedExcuses[existingExcuseIndex] = newExcuse;
      } else {
        updatedExcuses = [...currentExcuses, newExcuse];
      }

      await updateTask(taskId, { excuses: updatedExcuses });

      setTasks((prev) =>
        prev.map((t) => (t.id === taskId ? { ...t, excuses: updatedExcuses } : t))
      );

      setTaskExcuses((prev) => {
        const newExcuses = { ...prev };
        delete newExcuses[taskId];
        return newExcuses;
      });
      setShowExcuseForm((prev) => ({ ...prev, [taskId]: false }));

      showSuccess("Excuse request submitted successfully. Waiting for admin approval.", "Request Submitted");
    } catch (err) {
      console.error("Error requesting excuse:", err);
      showError("Failed to submit excuse request. Please try again.");
    } finally {
      setUpdatingTask(null);
    }
  };

  const getCurrentWeekStart = () => {
    const today = new Date();
    const dayOfWeek = today.getDay();
    const diff = today.getDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1);
    return new Date(today.setDate(diff));
  };

  const getCurrentWeekEnd = () => {
    const start = getCurrentWeekStart();
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    return end;
  };

  const isCurrentWeek = (dateString: string | undefined) => {
    if (!dateString) return false;
    const taskDate = new Date(dateString);
    const weekStart = getCurrentWeekStart();
    const weekEnd = getCurrentWeekEnd();
    return taskDate >= weekStart && taskDate <= weekEnd;
  };

  const isThisMonth = (dateString: string | undefined) => {
    if (!dateString) return false;
    const taskDate = new Date(dateString);
    const today = new Date();
    return taskDate.getMonth() === today.getMonth() && taskDate.getFullYear() === today.getFullYear();
  };

  const filterTasks = () => {
    let filtered = [...tasks];

    if (timeFilter === "week") {
      filtered = filtered.filter((task) => isCurrentWeek(task.deadline));
    } else if (timeFilter === "month") {
      filtered = filtered.filter((task) => isThisMonth(task.deadline));
    }

    if (filterType !== "all") {
      filtered = filtered.filter((task) => task.type === filterType);
    }

    return filtered;
  };

  const filteredTasks = filterTasks();

  const getStatusColor = (status: string) => (status === "done" ? "completed" : "pending");

  const getTypeIcon = (type: string) => {
    const iconMap: Record<string, React.ReactNode> = {
      PowerPoint: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M7 12l3-3 3 3 4-4M8 21l4-4 4 4M3 4h18M4 4h16v12a1 1 0 01-1 1H5a1 1 0 01-1-1V4z" /></svg>
      ),
      Sheet: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
      ),
      "Topic Session": (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" /></svg>
      ),
      "Upsolving Session": (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" /></svg>
      ),
      Contest: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" /></svg>
      ),
    };
    return (
      iconMap[type] || (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" /></svg>
      )
    );
  };

  const getMonthDays = () => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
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

  const goToPreviousMonth = () => {
    setCurrentMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  };

  const goToNextMonth = () => {
    setCurrentMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  };

  const goToToday = () => {
    const today = new Date();
    setCurrentMonth(new Date(today.getFullYear(), today.getMonth(), 1));
  };

  const getTasksForDay = (day: number | null) => {
    if (!day) return [];
    const year = currentMonth.getFullYear();
    const month = (currentMonth.getMonth() + 1).toString().padStart(2, "0");
    const dateStr = `${year}-${month}-${day.toString().padStart(2, "0")}`;
    return tasks.filter((task) => task.deadline === dateStr);
  };

  const handleDayClick = (day: number | null) => {
    if (!day) return;
    const dayTasks = getTasksForDay(day);
    if (dayTasks.length > 0) {
      setSelectedDay({ day, tasks: dayTasks });
      setShowDayModal(true);
    }
  };

  const getTodayTasks = () => {
    const today = new Date();
    const todayStr = today.toISOString().split("T")[0];
    return tasks.filter((task) => task.deadline === todayStr && task.status === "pending");
  };

  const getUpcomingTasks = () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return tasks
      .filter((task) => {
        if (task.status === "done") return false;
        if (!task.deadline) return false;
        const taskDate = new Date(task.deadline);
        taskDate.setHours(0, 0, 0, 0);
        const diffDays = Math.ceil((taskDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
        return diffDays >= 0 && diffDays <= 7;
      })
      .sort((a, b) => new Date(a.deadline || "").getTime() - new Date(b.deadline || "").getTime())
      .slice(0, 5);
  };

  const getTaskUrgency = (dateString: string | undefined, status: string) => {
    if (status === "done") return "completed";
    if (!dateString) return "normal";
    const taskDate = new Date(dateString);
    const today = new Date();
    const diffDays = Math.ceil((taskDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

    if (diffDays < 0) return "overdue";
    if (diffDays <= 2) return "urgent";
    return "normal";
  };

  const getOverdueTasks = () => {
    return tasks.filter((task) => task.status === "pending" && getTaskUrgency(task.deadline, task.status) === "overdue");
  };

  const getUrgentTasks = () => {
    return tasks.filter((task) => task.status === "pending" && getTaskUrgency(task.deadline, task.status) === "urgent");
  };

  const getUnrecordedUpsolvingSessions = () => {
    return tasks.filter((task) => task.type === "Upsolving Session" && task.status === "done" && !task.upsolvingRecorded);
  };

  const getThisMonthStats = () => {
    const monthTasks = tasks.filter((task) => isThisMonth(task.deadline));
    const completed = monthTasks.filter((t) => t.status === "done").length;
    const total = monthTasks.length;
    const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { assigned: total, completed, completionRate };
  };

  const renderCalendarView = () => {
    const days = getMonthDays();
    const weekDays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const weekDaysMobile = ["S", "M", "T", "W", "T", "F", "S"];
    const monthName = currentMonth.toLocaleDateString("en-US", { month: "long" });
    const yearName = currentMonth.getFullYear();

    // Count tasks this month
    const monthTasks = tasks.filter((t) => {
      if (!t.deadline) return false;
      const d = new Date(t.deadline);
      return d.getMonth() === currentMonth.getMonth() && d.getFullYear() === currentMonth.getFullYear();
    });
    const monthDone = monthTasks.filter((t) => t.status === "done").length;

    return (
      <div className="flex flex-col lg:flex-row gap-4 lg:gap-6">
        {/* Calendar grid */}
        <div className="lg:flex-[2] bg-dark-card rounded-2xl border border-dark-border/50 overflow-hidden shadow-lg shadow-black/20">
          {/* Header */}
          <div className="px-4 sm:px-5 lg:px-6 py-4 sm:py-5 bg-gradient-to-r from-dark-elevated/80 to-dark-card border-b border-dark-border/40">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl sm:text-2xl font-heading font-bold text-dark-text">
                  {monthName} <span className="text-dark-muted/70 font-normal">{yearName}</span>
                </h2>
                <div className="flex items-center gap-3 mt-1">
                  <span className="text-xs text-dark-muted">{monthTasks.length} tasks</span>
                  {monthTasks.length > 0 && (
                    <>
                      <span className="text-dark-border">&middot;</span>
                      <span className="text-xs font-semibold text-success">{monthDone} done</span>
                      {monthTasks.length - monthDone > 0 && (
                        <>
                          <span className="text-dark-border">&middot;</span>
                          <span className="text-xs font-semibold text-warning">{monthTasks.length - monthDone} pending</span>
                        </>
                      )}
                    </>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-1.5 sm:gap-2">
                <button
                  onClick={goToPreviousMonth}
                  className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded-lg bg-dark-elevated hover:bg-dark-border/50 text-dark-muted hover:text-dark-text transition-all active:scale-90"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
                </button>
                <button
                  onClick={goToToday}
                  className="h-8 sm:h-9 px-3.5 text-xs font-bold rounded-lg bg-primary text-white hover:bg-primary-dark transition-all active:scale-95 shadow-sm shadow-primary/20"
                >
                  Today
                </button>
                <button
                  onClick={goToNextMonth}
                  className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded-lg bg-dark-elevated hover:bg-dark-border/50 text-dark-muted hover:text-dark-text transition-all active:scale-90"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
                </button>
              </div>
            </div>
          </div>

          {/* Week day headers */}
          <div className="grid grid-cols-7 px-3 sm:px-4 lg:px-5 pt-3 pb-1">
            {weekDays.map((day, idx) => (
              <div key={day} className="text-center py-2">
                <span className="text-[10px] sm:text-[11px] font-bold text-dark-muted/60 uppercase tracking-widest hidden sm:inline">{day}</span>
                <span className="text-[10px] font-bold text-dark-muted/60 uppercase tracking-widest sm:hidden">{weekDaysMobile[idx]}</span>
              </div>
            ))}
          </div>

          {/* Days grid */}
          <div className="grid grid-cols-7 px-3 sm:px-4 lg:px-5 pb-4 sm:pb-5 gap-1 sm:gap-1.5">
            {days.map((day, index) => {
              const dayTasks = day ? getTasksForDay(day) : [];
              const today = new Date();
              const isToday =
                day === today.getDate() &&
                currentMonth.getMonth() === today.getMonth() &&
                currentMonth.getFullYear() === today.getFullYear();
              const allDone = dayTasks.length > 0 && dayTasks.every((t) => t.status === "done");
              const hasOverdue = dayTasks.some((t) => t.status === "pending" && getTaskUrgency(t.deadline, t.status) === "overdue");

              return (
                <div
                  key={index}
                  onClick={() => handleDayClick(day)}
                  className={`relative min-h-[52px] sm:min-h-[72px] lg:min-h-[88px] rounded-xl p-1.5 sm:p-2 transition-all duration-200 ${
                    !day
                      ? ""
                      : isToday
                        ? "bg-primary/12 ring-2 ring-primary/60 shadow-md shadow-primary/10 cursor-pointer"
                        : allDone
                          ? "bg-success/8 hover:bg-success/12 cursor-pointer border border-success/10"
                          : hasOverdue
                            ? "bg-error/8 hover:bg-error/12 cursor-pointer border border-error/10"
                            : dayTasks.length > 0
                              ? "bg-dark-elevated/50 hover:bg-dark-elevated/80 cursor-pointer border border-dark-border/20 hover:border-primary/20"
                              : "hover:bg-dark-elevated/30"
                  }`}
                >
                  {day && (
                    <>
                      <div className="flex items-center justify-between mb-1">
                        <span
                          className={`text-xs sm:text-sm font-semibold leading-none ${
                            isToday
                              ? "bg-primary text-white w-6 h-6 rounded-full flex items-center justify-center text-[11px] shadow-sm shadow-primary/30"
                              : dayTasks.length > 0
                                ? "text-dark-text"
                                : "text-dark-muted/30"
                          }`}
                        >
                          {day}
                        </span>
                        {allDone && (
                          <svg className="w-3.5 h-3.5 text-success" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                          </svg>
                        )}
                      </div>

                      {/* Task indicators -- dots on mobile, mini cards on desktop */}
                      {dayTasks.length > 0 && (
                        <>
                          {/* Mobile: colored dots */}
                          <div className="flex gap-1 flex-wrap sm:hidden mt-1">
                            {dayTasks.slice(0, 4).map((task) => (
                              <div
                                key={task.id}
                                className={`w-2 h-2 rounded-full ${
                                  task.status === "done" ? "bg-success" : hasOverdue ? "bg-error" : "bg-primary"
                                }`}
                              />
                            ))}
                            {dayTasks.length > 4 && <span className="text-[9px] text-dark-muted font-bold">+{dayTasks.length - 4}</span>}
                          </div>

                          {/* Desktop: mini task cards */}
                          <div className="hidden sm:flex flex-col gap-0.5">
                            {dayTasks.slice(0, 2).map((task) => (
                              <div
                                key={task.id}
                                className={`text-[10px] lg:text-[11px] px-1.5 py-0.5 lg:py-1 rounded-md font-semibold truncate ${
                                  task.status === "done"
                                    ? "bg-success/20 text-success"
                                    : getTaskUrgency(task.deadline, task.status) === "overdue"
                                      ? "bg-error/20 text-error"
                                      : getTaskUrgency(task.deadline, task.status) === "urgent"
                                        ? "bg-warning/20 text-warning"
                                        : "bg-primary/15 text-primary"
                                }`}
                              >
                                {task.title}
                              </div>
                            ))}
                            {dayTasks.length > 2 && <span className="text-[10px] text-dark-muted font-semibold pl-1">+{dayTasks.length - 2}</span>}
                          </div>
                        </>
                      )}
                    </>
                  )}
                </div>
              );
            })}
          </div>

          {/* Legend bar */}
          <div className="px-4 sm:px-5 lg:px-6 py-3 bg-dark-elevated/30 border-t border-dark-border/30 flex items-center gap-5 text-[10px] sm:text-[11px] text-dark-muted">
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-primary shadow-sm shadow-primary/40"></span>Pending
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-warning shadow-sm shadow-warning/40"></span>Urgent
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-error shadow-sm shadow-error/40"></span>Overdue
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-success shadow-sm shadow-success/40"></span>Done
            </span>
          </div>
        </div>

        {/* Sidebar -- upcoming tasks */}
        <div className="lg:flex-1 space-y-4">
          <div className="bg-dark-card rounded-2xl p-4 sm:p-5 lg:p-6 border border-dark-border/50 shadow-lg shadow-black/20">
            <h3 className="text-sm sm:text-base font-heading font-bold text-dark-text mb-4 flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-primary/15 flex items-center justify-center">
                <svg className="w-3.5 h-3.5 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                </svg>
              </div>
              Upcoming
            </h3>
            <div className="space-y-2">
              {getUpcomingTasks()
                .slice(0, 5)
                .map((task) => {
                  const taskDate = new Date(task.deadline || "");
                  taskDate.setHours(0, 0, 0, 0);
                  const today = new Date();
                  today.setHours(0, 0, 0, 0);
                  const diffDays = Math.ceil((taskDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 1000));

                  return (
                    <div
                      key={task.id}
                      className="group flex items-center gap-3 p-2.5 sm:p-3 rounded-xl bg-dark-elevated/40 hover:bg-dark-elevated border border-dark-border/20 hover:border-dark-border/50 transition-all duration-200"
                    >
                      <div
                        className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${
                          diffDays === 0
                            ? "bg-error/20 text-error"
                            : diffDays <= 2
                              ? "bg-warning/20 text-warning"
                              : "bg-primary/15 text-primary"
                        } [&>svg]:w-4 [&>svg]:h-4`}
                      >
                        {getTypeIcon(task.type)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-xs sm:text-sm font-semibold text-dark-text truncate">{task.title}</div>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="text-[10px] text-dark-muted">{task.deadline}</span>
                          {diffDays === 0 && <span className="text-[10px] font-bold text-error bg-error/10 px-1.5 py-px rounded">Today</span>}
                          {diffDays > 0 && diffDays <= 2 && (
                            <span className="text-[10px] font-bold text-warning bg-warning/10 px-1.5 py-px rounded">{diffDays}d left</span>
                          )}
                          {task.level && (
                            <span className="text-[9px] px-1.5 py-px rounded bg-accent-yellow/20 text-accent-yellow font-bold">{task.level}</span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              {getUpcomingTasks().length === 0 && (
                <div className="text-center py-10">
                  <div className="w-11 h-11 rounded-xl bg-success/10 flex items-center justify-center mx-auto mb-3">
                    <svg className="w-5 h-5 text-success/60" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                  </div>
                  <p className="text-xs text-dark-muted font-medium">Nothing upcoming</p>
                  <p className="text-[10px] text-dark-muted/50 mt-0.5">You&apos;re all caught up</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderDayModal = () => {
    if (!showDayModal || !selectedDay) return null;

    return (
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50" onClick={() => setShowDayModal(false)}>
        <div
          className="bg-dark-card rounded-2xl shadow-2xl shadow-black/30 border border-dark-border max-w-2xl w-full mx-4 max-h-[80vh] overflow-hidden"
          style={{ animation: "modalIn 0.25s ease-out" }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="bg-gradient-primary p-6 text-white">
            <div className="flex items-center justify-between">
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
                Tasks for {currentMonth.toLocaleDateString("en-US", { month: "long" })} {selectedDay.day}
              </h2>
              <button
                onClick={() => setShowDayModal(false)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-all active:scale-90"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <p className="text-white/70 mt-1 text-sm">
              {selectedDay.tasks.length} task{selectedDay.tasks.length !== 1 ? "s" : ""}
            </p>
          </div>
          <div className="p-6 overflow-y-auto max-h-[60vh] space-y-4">
            {selectedDay.tasks.map((task) => (
              <div
                key={task.id}
                className="bg-dark-elevated/80 rounded-xl p-4 border border-dark-border hover:border-primary/40 transition-all duration-200 hover:shadow-lg hover:shadow-primary/5"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <span className="text-primary [&>svg]:w-7 [&>svg]:h-7">{getTypeIcon(task.type)}</span>
                    <div>
                      <h3 className="font-bold text-dark-text text-lg">{task.title}</h3>
                      <div className="flex items-center gap-2">
                        <p className="text-sm text-dark-muted">{task.type}</p>
                        {task.level && (
                          <span className="text-xs px-2 py-0.5 rounded bg-accent-yellow/20 text-accent-yellow font-semibold">{task.level}</span>
                        )}
                      </div>
                    </div>
                  </div>
                  <StatusBadge status={getStatusColor(task.status)} />
                </div>
                <div className="flex items-center gap-4 text-sm text-dark-muted">
                  <span className="flex items-center gap-1">
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>{" "}
                    {task.deadline}
                  </span>
                  {task.comment && (
                    <span className="flex items-center gap-1">
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 8h10M7 12h4m1 8l-4-4H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-3l-4 4z" />
                      </svg>{" "}
                      {task.comment}
                    </span>
                  )}
                </div>
                {task.status === "pending" && (
                  <div className="mt-4 flex gap-2">
                    <button
                      onClick={() => {
                        handleStatusChange(task.id, "done");
                        setShowDayModal(false);
                      }}
                      disabled={updatingTask === task.id}
                      className="flex-1 px-4 py-2.5 bg-success text-white rounded-xl hover:bg-success/90 transition-all active:scale-95 disabled:opacity-50 font-semibold shadow-lg shadow-success/20"
                    >
                      {updatingTask === task.id ? "Updating..." : "Mark as Done"}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen mesh-gradient flex">
      {loading ? (
        <div className="flex-1 flex flex-col lg:flex-row">
          {/* Skeleton sidebar */}
          <div className="hidden lg:block w-72 border-r border-dark-border/20 p-6 space-y-6">
            <div className="flex items-center gap-3">
              <div className="skeleton w-14 h-14 rounded-xl"></div>
              <div className="space-y-2 flex-1">
                <div className="skeleton skeleton-text" style={{ width: "70%" }}></div>
                <div className="skeleton skeleton-text" style={{ width: "40%" }}></div>
              </div>
            </div>
            <div className="space-y-3">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="skeleton h-10 rounded-xl"></div>
              ))}
            </div>
          </div>
          {/* Skeleton content */}
          <div className="flex-1 p-6 space-y-6">
            <div className="skeleton skeleton-heading" style={{ width: "200px" }}></div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="skeleton h-28 rounded-2xl"></div>
              ))}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="skeleton h-64 rounded-2xl"></div>
              <div className="skeleton h-64 rounded-2xl"></div>
            </div>
          </div>
        </div>
      ) : error ? (
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <span className="text-5xl mb-4 block">&#9888;&#65039;</span>
            <p className="text-error font-semibold mb-4">{error}</p>
            <button onClick={fetchCoachTasks} className="px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary-dark transition-colors">
              Retry
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Recording Confirmation Modal */}
          {showRecordingModal && (
            <div
              className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 modal-backdrop-enter"
              onClick={() => setShowRecordingModal(false)}
            >
              <div
                className="bg-dark-card rounded-2xl shadow-2xl p-6 max-w-md w-full mx-4 border border-primary/30 modal-enter"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-center mb-4">
                  <div className="w-16 h-16 bg-secondary-teal/20 rounded-full flex items-center justify-center">
                    <svg className="w-8 h-8 text-secondary-teal" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"
                      />
                    </svg>
                  </div>
                </div>
                <h3 className="text-xl font-bold text-dark-text text-center mb-2">Session Recording</h3>
                <p className="text-dark-muted text-center mb-6">Did you record this pre-recorded session?</p>
                <div className="flex gap-3">
                  <button
                    onClick={() => handleRecordingResponse(true)}
                    className="flex-1 bg-gradient-to-r from-success to-success hover:opacity-90 text-white px-6 py-3 rounded-xl font-semibold transition-all duration-200 shadow-md hover:shadow-lg flex items-center justify-center gap-2"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                    Yes, Recorded
                  </button>
                  <button
                    onClick={() => handleRecordingResponse(false)}
                    className="flex-1 bg-gradient-to-r from-error to-error hover:opacity-90 text-white px-6 py-3 rounded-xl font-semibold transition-all duration-200 shadow-md hover:shadow-lg flex items-center justify-center gap-2"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                    No, Not Recorded
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Notes Modal */}
          {showNotesModal && (
            <div
              className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 modal-backdrop-enter"
              onClick={() => setShowNotesModal(false)}
            >
              <div
                className="bg-dark-card rounded-2xl shadow-2xl p-6 max-w-lg w-full mx-4 border border-primary/30 modal-enter"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-xl font-bold text-dark-text flex items-center gap-2">
                    <svg className="w-6 h-6 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M7 8h10M7 12h4m1 8l-4-4H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-3l-4 4z"
                      />
                    </svg>
                    Head of Training Notes
                  </h3>
                  <button onClick={() => setShowNotesModal(false)} className="text-dark-muted hover:text-error transition-colors">
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
                <div className="bg-primary/10 rounded-lg p-4 border-l-4 border-primary">
                  <p className="text-dark-text leading-relaxed whitespace-pre-wrap">{selectedNotes}</p>
                </div>
              </div>
            </div>
          )}

          {/* Mobile overlay */}
          {sidebarOpen && <div className="fixed inset-0 bg-black bg-opacity-50 z-20 lg:hidden" onClick={() => setSidebarOpen(false)} />}

          {/* Sidebar */}
          <div
            className={`
            fixed lg:static inset-y-0 left-0 z-30
            w-72 glass-card shadow-2xl border-r border-dark-border/40 flex flex-col
            transform transition-transform duration-300 ease-in-out
            ${sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}
          `}
          >
            <div className="p-4 sm:p-6 bg-gradient-primary">
              {/* Close button on mobile */}
              <button onClick={() => setSidebarOpen(false)} className="lg:hidden absolute top-4 right-4 p-2 hover:bg-white/10 rounded-lg text-white">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>

              <div className="flex items-center gap-3 sm:gap-4 mb-4">
                {userPhotoURL ? (
                  <img
                    src={userPhotoURL}
                    alt="Profile"
                    className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl object-cover shadow-lg flex-shrink-0 border border-white/20"
                  />
                ) : (
                  <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-white/10 backdrop-blur-sm flex items-center justify-center text-lg sm:text-xl font-bold text-white shadow-lg flex-shrink-0 border border-white/20">
                    {userName
                      ? userName
                          .split(" ")
                          .map((n) => n[0])
                          .join("")
                          .toUpperCase()
                          .slice(0, 2)
                      : "U"}
                  </div>
                )}
                <div className="min-w-0">
                  <h2 className="text-base sm:text-lg font-heading font-bold text-white truncate">{userName || "User"}</h2>
                  <p className="text-xs sm:text-sm text-blue-100">Coach</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:gap-3 mt-4">
                <div className="bg-white bg-opacity-20 rounded-lg p-2 text-center backdrop-blur-sm">
                  <div className="text-xl sm:text-2xl font-bold text-white">{tasks.length}</div>
                  <div className="text-xs text-blue-100">Total Tasks</div>
                </div>
                <div className="bg-white bg-opacity-20 rounded-lg p-2 text-center backdrop-blur-sm">
                  <div className="text-xl sm:text-2xl font-bold text-white">{tasks.filter((t) => t.status === "pending").length}</div>
                  <div className="text-xs text-blue-100">Pending</div>
                </div>
              </div>
            </div>

            <nav className="flex-1 p-4 overflow-y-auto">
              <div className="space-y-2">
                <button
                  onClick={() => {
                    setActiveNav("dashboard");
                    setSidebarOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 ${
                    activeNav === "dashboard"
                      ? "bg-gradient-primary text-white shadow-lg shadow-primary/20"
                      : "text-dark-muted hover:text-dark-text hover:bg-dark-elevated/50"
                  }`}
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"
                    />
                  </svg>
                  Dashboard
                </button>
                <button
                  onClick={() => {
                    setActiveNav("calendar");
                    setViewMode("month");
                    setSidebarOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 ${
                    activeNav === "calendar"
                      ? "bg-gradient-primary text-white shadow-lg shadow-primary/20"
                      : "text-dark-muted hover:text-dark-text hover:bg-dark-elevated/50"
                  }`}
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                    />
                  </svg>
                  Calendar
                </button>
                <button
                  onClick={() => {
                    setActiveNav("tasks");
                    setViewMode("list");
                    setSidebarOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 ${
                    activeNav === "tasks"
                      ? "bg-gradient-primary text-white shadow-lg shadow-primary/20"
                      : "text-dark-muted hover:text-dark-text hover:bg-dark-elevated/50"
                  }`}
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
                    />
                  </svg>
                  Tasks
                </button>
                <button
                  onClick={() => {
                    setActiveNav("profile");
                    setSidebarOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 ${
                    activeNav === "profile"
                      ? "bg-gradient-primary text-white shadow-lg shadow-primary/20"
                      : "text-dark-muted hover:text-dark-text hover:bg-dark-elevated/50"
                  }`}
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                    />
                  </svg>
                  Profile
                </button>
              </div>
            </nav>

            <div className="p-4 border-t border-dark-border">
              <div className="bg-gradient-to-r from-primary/10 to-primary-light/10 rounded-lg p-4 border border-primary/20 mb-3">
                <h4 className="text-sm font-bold text-dark-text mb-2">Today</h4>
                <p className="text-xs text-dark-muted mb-3">{getTodayTasks().length} tasks due today</p>
                {getTodayTasks().length > 0 && (
                  <div className="space-y-2">
                    {getTodayTasks().map((task) => (
                      <div key={task.id} className="text-xs p-2 bg-dark-elevated rounded border border-dark-border">
                        <div className="font-semibold text-dark-text truncate">{task.title}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              {/* Back to Admin button - only show if user is admin viewing coach dashboard */}
              {role === "admin" && onBackToAdmin && (
                <button
                  onClick={onBackToAdmin}
                  className="w-full px-4 py-3 mb-2 bg-primary/10 text-primary rounded-lg hover:bg-primary/20 transition-colors font-semibold flex items-center justify-center gap-2"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                  </svg>
                  <span>Back to Admin</span>
                </button>
              )}
              <button
                onClick={logout}
                className="w-full px-4 py-2.5 bg-error/[0.08] text-error/80 rounded-xl hover:bg-error/[0.15] hover:text-error transition-all duration-200 text-sm font-medium flex items-center justify-center gap-2"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
                  />
                </svg>
                <span>Logout</span>
              </button>
            </div>
          </div>

          <div className="flex-1 flex flex-col overflow-hidden">
            <div className="bg-dark-card border-b border-dark-border/40 relative z-20">
              <div className="px-4 sm:px-6 lg:px-8 py-3 sm:py-4">
                <div className="flex items-center justify-between gap-4">
                  {/* Hamburger button - mobile only */}
                  <button onClick={() => setSidebarOpen(true)} className="lg:hidden p-2 hover:bg-dark-elevated rounded-lg text-dark-text flex-shrink-0">
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                    </svg>
                  </button>

                  <div className="min-w-0 flex-1">
                    <h1 className="text-lg sm:text-2xl font-heading font-bold text-dark-text truncate tracking-tight">
                      {activeNav === "dashboard" && "Dashboard Overview"}
                      {activeNav === "calendar" && "Calendar View"}
                      {activeNav === "tasks" && "My Tasks"}
                      {activeNav === "profile" && "My Profile"}
                    </h1>
                    <p className="text-xs sm:text-sm text-dark-muted mt-1 hidden sm:block">
                      {activeNav === "dashboard" && "Your performance and task overview"}
                      {activeNav === "calendar" && "Monthly task calendar and agenda"}
                      {activeNav === "tasks" && "View and manage all your assigned tasks"}
                      {activeNav === "profile" && "Your personal information"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <NotificationBell />
                    <div className="px-2 sm:px-4 py-1.5 sm:py-2 bg-primary/10 rounded-lg border border-primary/20">
                      <span className="text-xs sm:text-sm font-semibold text-primary">
                        {filteredTasks.length} <span className="hidden sm:inline">Tasks</span>
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto">
              <div className="p-4 sm:p-6 lg:p-8">
                {activeNav === "dashboard" && (
                  <div className="space-y-6 sm:space-y-8">
                    {/* Greeting Section */}
                    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-primary/15 via-primary/5 to-secondary-cyan/10 p-5 sm:p-6 border border-primary/15 animate-fade-in">
                      <div className="absolute top-0 right-0 w-32 h-32 bg-primary/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2"></div>
                      <div className="relative">
                        <h2 className="text-lg sm:text-2xl font-heading font-bold text-dark-text mb-1">
                          {(() => {
                            const hour = new Date().getHours();
                            if (hour < 12) return "Good morning";
                            if (hour < 17) return "Good afternoon";
                            return "Good evening";
                          })()}
                          , {userName?.split(" ")[0] || "Coach"}!
                        </h2>
                        <p className="text-sm text-dark-muted">
                          {tasks.filter((t) => t.status === "pending").length > 0
                            ? `You have ${tasks.filter((t) => t.status === "pending").length} pending task${tasks.filter((t) => t.status === "pending").length > 1 ? "s" : ""} to work on.`
                            : "All caught up! No pending tasks right now."}
                        </p>
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center gap-2 mb-4">
                        <div className="w-1 h-6 bg-gradient-primary rounded-full"></div>
                        <h2 className="text-base sm:text-xl font-bold text-dark-text">Overview</h2>
                      </div>
                      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                        {/* Total Tasks */}
                        <div
                          className="group relative bg-dark-card rounded-2xl p-3.5 sm:p-5 border border-dark-border/40 hover:border-primary/30 transition-all duration-300 overflow-hidden card-shine animate-count-up animate-count-up-1 hover:-translate-y-0.5"
                          style={{ boxShadow: "0 4px 20px -4px rgba(0, 113, 188, 0.15)" }}
                        >
                          <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-primary to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
                          <div className="flex items-center gap-2.5 sm:gap-3 mb-3 sm:mb-4">
                            <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-primary/10 ring-[1.5px] ring-primary/20 flex items-center justify-center group-hover:ring-primary/40 group-hover:scale-110 transition-all duration-300">
                              <svg className="w-4 h-4 sm:w-5 sm:h-5 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  strokeWidth={2}
                                  d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
                                />
                              </svg>
                            </div>
                            <span className="text-[11px] sm:text-xs font-semibold text-dark-muted/70 uppercase tracking-wider">Total</span>
                          </div>
                          <div className="text-2xl sm:text-3xl font-bold text-dark-text leading-none mb-1 font-heading">
                            <AnimatedCounter value={tasks.length} duration={800} />
                          </div>
                          <div className="text-[10px] sm:text-xs text-dark-muted">All assigned</div>
                        </div>

                        {/* Pending */}
                        <div
                          className="group relative bg-dark-card rounded-2xl p-3.5 sm:p-5 border border-dark-border/40 hover:border-warning/30 transition-all duration-300 overflow-hidden card-shine animate-count-up animate-count-up-2 hover:-translate-y-0.5"
                          style={{ boxShadow: "0 4px 20px -4px rgba(247, 147, 30, 0.15)" }}
                        >
                          <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-warning to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
                          <div className="flex items-center gap-2.5 sm:gap-3 mb-3 sm:mb-4">
                            <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-warning/10 ring-[1.5px] ring-warning/20 flex items-center justify-center group-hover:ring-warning/40 group-hover:scale-110 transition-all duration-300">
                              <svg className="w-4 h-4 sm:w-5 sm:h-5 text-warning" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                              </svg>
                            </div>
                            <span className="text-[11px] sm:text-xs font-semibold text-dark-muted/70 uppercase tracking-wider">Pending</span>
                          </div>
                          <div className="text-2xl sm:text-3xl font-bold text-dark-text leading-none mb-1 font-heading">
                            <AnimatedCounter value={tasks.filter((t) => t.status === "pending").length} duration={800} />
                          </div>
                          <div className="text-[10px] sm:text-xs text-dark-muted">Need attention</div>
                        </div>

                        {/* Completed */}
                        <div
                          className="group relative bg-dark-card rounded-2xl p-3.5 sm:p-5 border border-dark-border/40 hover:border-success/30 transition-all duration-300 overflow-hidden card-shine animate-count-up animate-count-up-3 hover:-translate-y-0.5"
                          style={{ boxShadow: "0 4px 20px -4px rgba(57, 181, 74, 0.15)" }}
                        >
                          <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-success to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
                          <div className="flex items-center gap-2.5 sm:gap-3 mb-3 sm:mb-4">
                            <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-success/10 ring-[1.5px] ring-success/20 flex items-center justify-center group-hover:ring-success/40 group-hover:scale-110 transition-all duration-300">
                              <svg className="w-4 h-4 sm:w-5 sm:h-5 text-success" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                              </svg>
                            </div>
                            <span className="text-[11px] sm:text-xs font-semibold text-dark-muted/70 uppercase tracking-wider">Done</span>
                          </div>
                          <div className="text-2xl sm:text-3xl font-bold text-success leading-none mb-1 font-heading">
                            <AnimatedCounter value={tasks.filter((t) => t.status === "done").length} duration={800} />
                          </div>
                          <div className="text-[10px] sm:text-xs text-dark-muted">Finished</div>
                        </div>

                        {/* Overdue */}
                        <div
                          className="group relative bg-dark-card rounded-2xl p-3.5 sm:p-5 border border-dark-border/40 hover:border-error/30 transition-all duration-300 overflow-hidden card-shine animate-count-up animate-count-up-4 hover:-translate-y-0.5"
                          style={{ boxShadow: "0 4px 20px -4px rgba(237, 28, 36, 0.15)" }}
                        >
                          <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-error to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
                          <div className="flex items-center gap-2.5 sm:gap-3 mb-3 sm:mb-4">
                            <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-error/10 ring-[1.5px] ring-error/20 flex items-center justify-center group-hover:ring-error/40 group-hover:scale-110 transition-all duration-300">
                              <svg className="w-4 h-4 sm:w-5 sm:h-5 text-error" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  strokeWidth={2}
                                  d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                                />
                              </svg>
                            </div>
                            <span className="text-[11px] sm:text-xs font-semibold text-dark-muted/70 uppercase tracking-wider">Overdue</span>
                          </div>
                          <div
                            className={`text-2xl sm:text-3xl font-bold leading-none mb-1 font-heading ${getOverdueTasks().length > 0 ? "text-error" : "text-dark-text"}`}
                          >
                            <AnimatedCounter value={getOverdueTasks().length} duration={800} />
                          </div>
                          <div className="text-[10px] sm:text-xs text-dark-muted">{getOverdueTasks().length > 0 ? "Needs action" : "All clear"}</div>
                        </div>
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center gap-2.5 mb-4">
                        <h2 className="text-xl font-bold text-dark-text flex items-center gap-2">
                          <svg className="w-5 h-5 text-warning" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4.5c-.77-.833-2.694-.833-3.464 0L3.34 16.5c-.77.833.192 2.5 1.732 2.5z"
                            />
                          </svg>
                          Needs Attention
                        </h2>
                      </div>
                      <div className="grid gap-4">
                        {getOverdueTasks().length > 0 && (
                          <div className="bg-gradient-to-r from-error/10 to-dark-card rounded-xl shadow-lg p-6 border-l-4 border-error">
                            <div className="flex items-start justify-between mb-3">
                              <div>
                                <h3 className="text-lg font-bold text-error flex items-center gap-2">
                                  <span className="inline-flex items-center px-2 py-1 rounded-md text-xs font-bold bg-error text-white animate-pulse">
                                    OVERDUE
                                  </span>
                                  {getOverdueTasks().length} {getOverdueTasks().length === 1 ? "Task" : "Tasks"}
                                </h3>
                                <p className="text-sm text-error mt-1">These tasks are past their due date</p>
                              </div>
                            </div>
                            <div className="space-y-2">
                              {getOverdueTasks().map((task) => (
                                <div key={task.id} className="flex items-center justify-between p-3 bg-dark-elevated rounded-lg border border-error/30">
                                  <div className="flex items-center gap-3">
                                    <span className="text-primary [&>svg]:w-5 [&>svg]:h-5">{getTypeIcon(task.type)}</span>
                                    <div>
                                      <div className="font-semibold text-dark-text">{task.title}</div>
                                      <div className="text-xs text-error font-medium">Due: {task.deadline}</div>
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {getUrgentTasks().length > 0 && (
                          <div className="bg-gradient-to-r from-warning/10 to-dark-card rounded-xl shadow-lg p-6 border-l-4 border-warning">
                            <div className="flex items-start justify-between mb-3">
                              <div>
                                <h3 className="text-lg font-bold text-warning flex items-center gap-2">
                                  <span className="inline-flex items-center px-2 py-1 rounded-md text-xs font-bold bg-warning text-white">DUE SOON</span>
                                  {getUrgentTasks().length} {getUrgentTasks().length === 1 ? "Task" : "Tasks"}
                                </h3>
                                <p className="text-sm text-warning mt-1">Due within the next 2 days</p>
                              </div>
                            </div>
                            <div className="space-y-2">
                              {getUrgentTasks().map((task) => (
                                <div key={task.id} className="flex items-center justify-between p-3 bg-dark-elevated rounded-lg border border-warning/30">
                                  <div className="flex items-center gap-3">
                                    <span className="text-primary [&>svg]:w-5 [&>svg]:h-5">{getTypeIcon(task.type)}</span>
                                    <div>
                                      <div className="font-semibold text-dark-text">{task.title}</div>
                                      <div className="text-xs text-warning font-medium">Due: {task.deadline}</div>
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {getUnrecordedUpsolvingSessions().length > 0 && (
                          <div className="bg-gradient-to-r from-accent-yellow/10 to-dark-card rounded-xl shadow-lg p-6 border-l-4 border-accent-yellow">
                            <div className="flex items-start justify-between mb-3">
                              <div>
                                <h3 className="text-lg font-bold text-accent-yellow flex items-center gap-2">
                                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                      strokeWidth={2}
                                      d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"
                                    />
                                  </svg>
                                  Upsolving Sessions Not Recorded
                                </h3>
                                <p className="text-sm text-accent-yellow mt-1">
                                  {getUnrecordedUpsolvingSessions().length} completed sessions need recording
                                </p>
                              </div>
                            </div>
                            <div className="space-y-2">
                              {getUnrecordedUpsolvingSessions().map((task) => (
                                <div
                                  key={task.id}
                                  className="flex items-center justify-between p-3 bg-dark-elevated rounded-lg border border-accent-yellow/30"
                                >
                                  <div className="flex items-center gap-3">
                                    <span className="text-primary [&>svg]:w-5 [&>svg]:h-5">{getTypeIcon(task.type)}</span>
                                    <div>
                                      <div className="font-semibold text-dark-text">{task.title}</div>
                                      <div className="text-xs text-accent-yellow font-medium">Completed but not recorded</div>
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {getOverdueTasks().length === 0 && getUrgentTasks().length === 0 && getUnrecordedUpsolvingSessions().length === 0 && (
                          <div className="relative bg-dark-card rounded-2xl shadow-lg p-8 text-center border border-success/15 overflow-hidden animate-fadeIn">
                            <div className="absolute inset-0 bg-gradient-to-br from-success/[0.04] via-transparent to-secondary-teal/[0.03]"></div>
                            <div className="relative">
                              <div className="w-14 h-14 bg-success/10 rounded-2xl flex items-center justify-center mx-auto mb-4 ring-1 ring-success/20">
                                <svg className="w-7 h-7 text-success" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                </svg>
                              </div>
                              <h3 className="text-lg font-bold text-dark-text mb-1 font-heading">All Clear</h3>
                              <p className="text-sm text-dark-muted">No urgent items right now. Keep up the great work!</p>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="bg-dark-card rounded-2xl shadow-lg p-6 border border-dark-border/40 card-shine">
                        <div className="flex items-center gap-2 mb-5">
                          <div className="w-1 h-6 bg-gradient-primary rounded-full"></div>
                          <h2 className="text-lg font-bold text-dark-text font-heading">Task Breakdown</h2>
                        </div>

                        {/* Task type horizontal bars */}
                        <div className="space-y-3.5">
                          {(() => {
                            const types = ["Topic Session", "Upsolving Session", "PowerPoint", "Sheet", "Contest"];
                            const colors: Record<string, { bar: string; text: string }> = {
                              "Topic Session": { bar: "bg-primary", text: "text-primary" },
                              "Upsolving Session": { bar: "bg-secondary-cyan", text: "text-secondary-cyan" },
                              PowerPoint: { bar: "bg-warning", text: "text-warning" },
                              Sheet: { bar: "bg-success", text: "text-success" },
                              Contest: { bar: "bg-accent-orange", text: "text-accent-orange" },
                            };
                            const maxCount = Math.max(...types.map((t) => tasks.filter((task) => task.type === t).length), 1);

                            return types.map((type) => {
                              const total = tasks.filter((t) => t.type === type).length;
                              const done = tasks.filter((t) => t.type === type && t.status === "done").length;
                              const pct = maxCount > 0 ? (total / maxCount) * 100 : 0;
                              const donePct = total > 0 ? (done / total) * 100 : 0;
                              const c = colors[type];

                              return (
                                <div key={type}>
                                  <div className="flex items-center justify-between mb-1.5">
                                    <div className="flex items-center gap-2">
                                      <span className={`${c.text} [&>svg]:w-3.5 [&>svg]:h-3.5`}>{getTypeIcon(type)}</span>
                                      <span className="text-xs font-medium text-dark-muted">{type}</span>
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                      <span className={`text-xs font-bold ${c.text}`}>{done}</span>
                                      <span className="text-[10px] text-dark-muted/50">/</span>
                                      <span className="text-xs text-dark-muted">{total}</span>
                                    </div>
                                  </div>
                                  <div className="h-2 bg-dark-elevated rounded-full overflow-hidden">
                                    <div
                                      className={`h-full rounded-full ${c.bar} transition-all duration-700 ease-out relative`}
                                      style={{ width: `${pct}%` }}
                                    >
                                      {donePct < 100 && donePct > 0 && (
                                        <div className="absolute top-0 bottom-0 left-0 bg-white/20 rounded-full" style={{ width: `${donePct}%` }} />
                                      )}
                                      {donePct === 100 && <div className="absolute inset-0 bg-white/10 rounded-full" />}
                                    </div>
                                  </div>
                                </div>
                              );
                            });
                          })()}
                        </div>

                        {/* Month summary footer */}
                        <div className="mt-5 pt-4 border-t border-dark-border/40 flex items-center justify-between">
                          <div className="text-center flex-1">
                            <div className="text-lg font-bold text-dark-text font-heading">{getThisMonthStats().assigned}</div>
                            <div className="text-[10px] text-dark-muted uppercase tracking-wider">This Month</div>
                          </div>
                          <div className="w-px h-8 bg-dark-border/40"></div>
                          <div className="text-center flex-1">
                            <div className="text-lg font-bold text-success font-heading">{getThisMonthStats().completed}</div>
                            <div className="text-[10px] text-dark-muted uppercase tracking-wider">Completed</div>
                          </div>
                          <div className="w-px h-8 bg-dark-border/40"></div>
                          <div className="text-center flex-1">
                            <div className="text-lg font-bold gradient-text font-heading">{getThisMonthStats().completionRate}%</div>
                            <div className="text-[10px] text-dark-muted uppercase tracking-wider">Rate</div>
                          </div>
                        </div>
                      </div>

                      <div className="bg-dark-card rounded-xl shadow-lg p-6 border border-dark-border card-shine">
                        <div className="flex items-center justify-between mb-5">
                          <div className="flex items-center gap-2">
                            <div className="w-1 h-6 bg-gradient-to-b from-warning to-accent-orange rounded-full"></div>
                            <h2 className="text-xl font-bold text-dark-text">Weekly Progress</h2>
                          </div>
                          {/* Streak badge */}
                          {(() => {
                            const thisWeekCompleted = tasks.filter((t) => t.status === "done" && isCurrentWeek(t.deadline)).length;
                            const thisWeekTotal = tasks.filter((t) => isCurrentWeek(t.deadline)).length;
                            return thisWeekTotal > 0 && thisWeekCompleted === thisWeekTotal ? (
                              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-warning/15 border border-warning/30">
                                <svg className="w-4 h-4 text-warning animate-fire-glow" viewBox="0 0 24 24" fill="currentColor">
                                  <path d="M12 23c-3.6 0-8-2.4-8-7.7 0-3.4 1.7-5.8 3.2-7.9.8-1.1 1.6-2.1 2.1-3.2.2-.4.7-.6 1.1-.4.3.1.5.4.5.7 0 1.4.4 2.4 1.1 3.2.3-.8.8-1.6 1.4-2.4C14.8 3.5 16.5 1.4 17 .4c.2-.4.7-.5 1-.3.3.1.4.4.4.7 0 1.5.6 3.3 1.5 5 .9 1.6 2.1 3.3 2.1 5.9C22 17.3 19.3 23 12 23z" />
                                </svg>
                                <span className="text-xs font-bold text-warning">All Done!</span>
                              </div>
                            ) : null;
                          })()}
                        </div>

                        {/* Week day tracker */}
                        <div className="flex gap-2 mb-5">
                          {(() => {
                            const weekStart = getCurrentWeekStart();
                            const dayLabels = ["M", "T", "W", "T", "F", "S", "S"];
                            const today = new Date();
                            today.setHours(0, 0, 0, 0);

                            return dayLabels.map((label, i) => {
                              const dayDate = new Date(weekStart);
                              dayDate.setDate(weekStart.getDate() + i);
                              const dateStr = dayDate.toISOString().split("T")[0];
                              const dayTasks = tasks.filter((t) => t.deadline === dateStr);
                              const allDone = dayTasks.length > 0 && dayTasks.every((t) => t.status === "done");
                              const hasPending = dayTasks.some((t) => t.status === "pending");
                              const isToday = dayDate.getTime() === today.getTime();
                              const isPast = dayDate < today;

                              return (
                                <div key={i} className="flex-1 flex flex-col items-center gap-1.5">
                                  <span className="text-[10px] font-bold text-dark-muted/60 uppercase">{label}</span>
                                  <div
                                    className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold transition-all duration-300 ${
                                      allDone
                                        ? "bg-success/20 text-success ring-1 ring-success/40"
                                        : hasPending && isPast
                                          ? "bg-error/15 text-error ring-1 ring-error/30"
                                          : hasPending
                                            ? "bg-warning/15 text-warning ring-1 ring-warning/30"
                                            : isToday
                                              ? "bg-primary/15 text-primary ring-1 ring-primary/40 day-active-pulse"
                                              : "bg-dark-elevated/50 text-dark-muted/40"
                                    }`}
                                  >
                                    {allDone ? (
                                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                                      </svg>
                                    ) : (
                                      <span>{dayDate.getDate()}</span>
                                    )}
                                  </div>
                                  {dayTasks.length > 0 && (
                                    <div className="flex gap-0.5">
                                      {dayTasks.slice(0, 3).map((t, j) => (
                                        <div key={j} className={`w-1 h-1 rounded-full ${t.status === "done" ? "bg-success" : "bg-warning"}`} />
                                      ))}
                                    </div>
                                  )}
                                </div>
                              );
                            });
                          })()}
                        </div>

                        {/* Completion ring */}
                        <div className="flex items-center gap-5 p-4 bg-dark-elevated/40 rounded-xl border border-dark-border/50">
                          <div className="relative w-[72px] h-[72px] flex-shrink-0">
                            <svg className="w-full h-full -rotate-90" viewBox="0 0 86 86">
                              <circle cx="43" cy="43" r="38" fill="none" stroke="rgba(30,36,69,0.8)" strokeWidth="6" />
                              <circle
                                cx="43"
                                cy="43"
                                r="38"
                                fill="none"
                                stroke="url(#progressGrad)"
                                strokeWidth="6"
                                strokeLinecap="round"
                                strokeDasharray="238.76"
                                strokeDashoffset={
                                  238.76 -
                                  238.76 * (tasks.length > 0 ? tasks.filter((t) => t.status === "done").length / tasks.length : 0)
                                }
                                className="progress-ring-animate"
                              />
                              <defs>
                                <linearGradient id="progressGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                                  <stop offset="0%" stopColor="#29ABE2" />
                                  <stop offset="100%" stopColor="#00A99D" />
                                </linearGradient>
                              </defs>
                            </svg>
                            <div className="absolute inset-0 flex items-center justify-center">
                              <span className="text-lg font-bold text-dark-text">
                                {tasks.length > 0 ? Math.round((tasks.filter((t) => t.status === "done").length / tasks.length) * 100) : 0}%
                              </span>
                            </div>
                          </div>
                          <div className="flex-1 space-y-2">
                            <div className="flex justify-between text-sm">
                              <span className="text-dark-muted">Completed</span>
                              <span className="font-bold text-success">{tasks.filter((t) => t.status === "done").length}</span>
                            </div>
                            <div className="flex justify-between text-sm">
                              <span className="text-dark-muted">Remaining</span>
                              <span className="font-bold text-warning">{tasks.filter((t) => t.status === "pending").length}</span>
                            </div>
                            <div className="flex justify-between text-sm">
                              <span className="text-dark-muted">Overdue</span>
                              <span className="font-bold text-error">{getOverdueTasks().length}</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {activeNav === "calendar" && (
                  <div>
                    <div className="flex items-center gap-2 mb-6">
                      <div className="w-1 h-6 bg-gradient-to-b from-primary to-secondary-cyan rounded-full"></div>
                      <h2 className="text-xl font-bold text-dark-text">Calendar</h2>
                    </div>
                    {renderCalendarView()}
                  </div>
                )}

                {activeNav === "tasks" && (
                  <div className="space-y-5 sm:space-y-6">
                    {/* Filter bar */}
                    <div className="bg-dark-card rounded-2xl p-3 sm:p-4 border border-dark-border/40 shadow-sm">
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        {/* View toggle -- pill style */}
                        <div className="flex items-center bg-dark-elevated/60 rounded-xl p-1 gap-0.5">
                          {[
                            {
                              mode: "list",
                              filter: "all",
                              label: "All",
                              icon: (
                                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                                </svg>
                              ),
                            },
                            {
                              mode: "week",
                              filter: "week",
                              label: "Week",
                              icon: (
                                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                                  />
                                </svg>
                              ),
                            },
                            {
                              mode: "month",
                              filter: "month",
                              label: "Month",
                              icon: (
                                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 10V7"
                                  />
                                </svg>
                              ),
                            },
                          ].map((v) => (
                            <button
                              key={v.mode}
                              onClick={() => {
                                setViewMode(v.mode);
                                setTimeFilter(v.filter);
                              }}
                              className={`flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all duration-200 ${
                                viewMode === v.mode
                                  ? "bg-primary text-white shadow-md shadow-primary/20"
                                  : "text-dark-muted hover:text-dark-text hover:bg-dark-elevated"
                              }`}
                            >
                              {v.icon}
                              <span>{v.label}</span>
                            </button>
                          ))}
                        </div>

                        <div className="flex items-center gap-3">
                          <select
                            value={filterType}
                            onChange={(e) => setFilterType(e.target.value)}
                            className="w-full sm:w-auto px-3 py-2.5 text-xs sm:text-sm border border-dark-border/50 rounded-xl font-medium bg-dark-elevated text-dark-text focus:ring-2 focus:ring-primary focus:border-primary transition-all appearance-none cursor-pointer"
                            style={{
                              backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' fill='%238B92A8' viewBox='0 0 24 24'%3E%3Cpath d='M7 10l5 5 5-5z'/%3E%3C/svg%3E")`,
                              backgroundRepeat: "no-repeat",
                              backgroundPosition: "right 12px center",
                              paddingRight: "32px",
                            }}
                          >
                            <option value="all">All Types</option>
                            <option value="PowerPoint">PowerPoint</option>
                            <option value="Sheet">Sheet</option>
                            <option value="Topic Session">Topic Session</option>
                            <option value="Upsolving Session">Upsolving Session</option>
                            <option value="Contest">Contest</option>
                          </select>
                          <div className="hidden sm:flex items-center gap-1.5 px-3 py-2 rounded-lg bg-dark-elevated/50 text-xs text-dark-muted">
                            <span className="font-bold text-dark-text">{filteredTasks.length}</span> tasks
                          </div>
                        </div>
                      </div>
                    </div>

                    <div>
                      {filteredTasks.length === 0 ? (
                        <div className="bg-dark-card rounded-2xl shadow-lg p-12 sm:p-16 text-center border border-dark-border/40 animate-fadeIn">
                          <div className="relative w-20 h-20 mx-auto mb-6">
                            <div className="absolute inset-0 rounded-2xl bg-primary/5 rotate-6"></div>
                            <div className="absolute inset-0 rounded-2xl bg-primary/10 -rotate-3"></div>
                            <div className="relative w-full h-full rounded-2xl bg-dark-elevated flex items-center justify-center border border-dark-border/60">
                              <svg className="w-9 h-9 text-dark-muted/50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                              </svg>
                            </div>
                          </div>
                          <h3 className="text-xl font-bold text-dark-text mb-2 font-heading">No Tasks Found</h3>
                          <p className="text-sm text-dark-muted max-w-sm mx-auto">
                            No tasks match your current filters. Try adjusting the view or type filter above.
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-3 sm:space-y-4 lg:space-y-5">
                          {filteredTasks.map((task, index) => {
                            const urgency = getTaskUrgency(task.deadline, task.status);
                            const accentColor =
                              task.status === "done"
                                ? "border-l-success"
                                : urgency === "overdue"
                                  ? "border-l-error"
                                  : urgency === "urgent"
                                    ? "border-l-warning"
                                    : "border-l-primary";

                            return (
                              <div
                                key={task.id}
                                className={`bg-dark-card rounded-2xl shadow-lg p-4 sm:p-5 lg:p-6 hover:shadow-2xl transition-all duration-300 border border-dark-border/40 hover:border-dark-border/60 card-shine task-card-enter border-l-[3px] ${accentColor}`}
                                style={{ animationDelay: `${Math.min(index * 0.06, 0.5)}s` }}
                              >
                                <div className="flex items-start justify-between mb-3 sm:mb-4">
                                  <div className="flex items-start gap-3 sm:gap-4 flex-1">
                                    <div
                                      className={`w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center flex-shrink-0 [&>svg]:w-5 [&>svg]:h-5 ${
                                        task.status === "done" ? "bg-success/15 text-success" : "bg-primary/15 text-primary"
                                      }`}
                                    >
                                      {getTypeIcon(task.type)}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                      <div className="flex items-start justify-between gap-2 mb-2">
                                        <h3 className="text-sm sm:text-base lg:text-lg font-bold text-dark-text flex-1 leading-snug">{task.title}</h3>
                                        <StatusBadge status={getStatusColor(task.status)} />
                                      </div>
                                      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mb-3">
                                        <span className="inline-flex items-center px-2.5 py-1 sm:py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold bg-dark-elevated text-dark-muted border border-dark-border/40">
                                          {task.type}
                                        </span>
                                        {task.level && (
                                          <span className="inline-flex items-center px-2.5 py-1 sm:py-1.5 rounded-lg text-[11px] sm:text-xs font-bold bg-accent-yellow/15 text-accent-yellow">
                                            {task.level}
                                          </span>
                                        )}

                                        <span className="inline-flex items-center gap-1 px-2.5 py-1 sm:py-1.5 rounded-lg text-[11px] sm:text-xs font-medium text-dark-muted bg-dark-elevated/60">
                                          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path
                                              strokeLinecap="round"
                                              strokeLinejoin="round"
                                              strokeWidth={2}
                                              d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                                            />
                                          </svg>
                                          {task.deadline}
                                        </span>

                                        {/* Urgency Indicators */}
                                        {task.status === "pending" &&
                                          (() => {
                                            if (!task.deadline) return null;
                                            const taskDate = new Date(task.deadline);
                                            const today = new Date();
                                            today.setHours(0, 0, 0, 0);
                                            taskDate.setHours(0, 0, 0, 0);
                                            const diffDays = Math.ceil((taskDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

                                            if (diffDays < 0) {
                                              return (
                                                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-error/20 text-error">
                                                  Overdue
                                                </span>
                                              );
                                            } else if (diffDays === 0) {
                                              return (
                                                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-error/15 text-error animate-pulse">
                                                  Due Today
                                                </span>
                                              );
                                            } else if (diffDays <= 2) {
                                              return (
                                                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-warning/15 text-warning">
                                                  {diffDays}d left
                                                </span>
                                              );
                                            }
                                            return null;
                                          })()}

                                        {/* Session type tags */}
                                        {task.sessionType &&
                                          task.sessionType.map((st, idx) => (
                                            <span
                                              key={idx}
                                              className="inline-flex items-center px-2 py-1 rounded-lg text-[11px] font-medium bg-secondary-cyan/10 text-secondary-cyan border border-secondary-cyan/20"
                                            >
                                              {st}
                                            </span>
                                          ))}

                                        {/* Needs Recording */}
                                        {task.sessionType &&
                                          task.sessionType.includes("Session pre-recorded") &&
                                          !task.upsolvingRecorded &&
                                          task.status === "pending" && (
                                            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-warning/15 text-warning animate-pulse">
                                              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path
                                                  strokeLinecap="round"
                                                  strokeLinejoin="round"
                                                  strokeWidth={2}
                                                  d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"
                                                />
                                              </svg>
                                              Record
                                            </span>
                                          )}

                                        {/* Recording Status */}
                                        {task.sessionType && task.sessionType.includes("Session pre-recorded") && task.upsolvingRecorded && (
                                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold bg-success/15 text-success">
                                            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                            </svg>
                                            Recorded
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                </div>

                                <div className="border-t border-dark-border/30 pt-4 mt-1">
                                  {/* Comment Section - Only show for pending tasks */}
                                  {task.status === "pending" && showCommentForm[task.id] && (
                                    <div className="mb-4">
                                      <div className="space-y-2.5">
                                        <label className="block text-xs font-semibold text-dark-text uppercase tracking-wider">
                                          Comment <span className="text-error">*</span>
                                        </label>
                                        <textarea
                                          value={taskComments[task.id] || ""}
                                          onChange={(e) => setTaskComments((prev) => ({ ...prev, [task.id]: e.target.value }))}
                                          placeholder={
                                            task.sessionType?.includes("Onsite")
                                              ? "Room number and session progress..."
                                              : task.sessionType?.includes("Online") || task.sessionType?.includes("Session pre-recorded")
                                                ? "Session progress..."
                                                : task.type === "PowerPoint"
                                                  ? "PowerPoint progress or status..."
                                                  : task.type === "Sheet"
                                                    ? "Sheet progress or status..."
                                                    : task.type === "Contest"
                                                      ? "Contest details or results..."
                                                      : "Add your comment here..."
                                          }
                                          className="w-full px-4 py-3 bg-dark-elevated/60 border border-dark-border/50 rounded-xl text-sm text-dark-text placeholder-dark-muted/60 focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary/30 resize-none transition-all"
                                          rows={3}
                                          required
                                        />
                                        <button
                                          onClick={() => setShowCommentForm((prev) => ({ ...prev, [task.id]: false }))}
                                          className="px-3 py-1.5 text-xs text-dark-muted hover:text-dark-text transition-colors font-medium"
                                        >
                                          Cancel
                                        </button>
                                      </div>
                                    </div>
                                  )}

                                  {/* Show previous comment for completed tasks */}
                                  {task.status === "done" && task.comment && (
                                    <div className="mb-4 p-3 bg-dark-elevated/30 rounded-xl border border-dark-border/30">
                                      <p className="text-[10px] text-dark-muted/60 uppercase tracking-wider font-semibold mb-1">Comment</p>
                                      <p className="text-sm text-dark-text leading-relaxed">{task.comment}</p>
                                    </div>
                                  )}

                                  {/* Excuse Section */}
                                  {(() => {
                                    const myExcuse = (task.excuses || []).find((e) => e.coachId === user?.id);
                                    const hasExcuse = !!myExcuse;

                                    return (
                                      <>
                                        {task.status === "pending" && !hasExcuse && !showExcuseForm[task.id] && !showCommentForm[task.id] && <></>}
                                        {task.status === "pending" && !hasExcuse && showExcuseForm[task.id] && (
                                          <div className="mb-4">
                                            <div className="space-y-2">
                                              <label className="block text-sm font-medium text-dark-text">Excuse Reason</label>
                                              <textarea
                                                value={taskExcuses[task.id] || ""}
                                                onChange={(e) => setTaskExcuses((prev) => ({ ...prev, [task.id]: e.target.value }))}
                                                placeholder="Explain why you need to be excused from this task..."
                                                className="w-full px-4 py-2 bg-dark-elevated border border-dark-border rounded-lg text-dark-text placeholder-dark-muted focus:outline-none focus:ring-2 focus:ring-warning focus:border-transparent resize-none"
                                                rows={3}
                                              />
                                              <div className="flex gap-2">
                                                <button
                                                  onClick={() => handleRequestExcuse(task.id)}
                                                  disabled={updatingTask === task.id}
                                                  className="px-4 py-2 bg-warning text-white rounded-lg hover:opacity-90 text-sm font-medium disabled:opacity-50"
                                                >
                                                  Submit Excuse Request
                                                </button>
                                                <button
                                                  onClick={() => setShowExcuseForm((prev) => ({ ...prev, [task.id]: false }))}
                                                  className="px-4 py-2 border border-dark-border text-dark-text rounded-lg hover:bg-dark-elevated text-sm font-medium"
                                                >
                                                  Cancel
                                                </button>
                                              </div>
                                            </div>
                                          </div>
                                        )}

                                        {/* Show my excuse status */}
                                        {myExcuse && myExcuse.status === "Pending" && (
                                          <div className="mb-4 p-3 bg-warning/10 border border-warning/20 rounded-lg">
                                            <p className="text-sm text-warning font-medium">Excuse request pending admin approval</p>
                                            {myExcuse.reason && <p className="text-xs text-dark-muted mt-1">Reason: {myExcuse.reason}</p>}
                                          </div>
                                        )}

                                        {myExcuse && myExcuse.status === "Approved" && (
                                          <div className="mb-4 p-3 bg-success/10 border border-success/20 rounded-lg">
                                            <p className="text-sm text-success font-medium">Excuse approved by admin</p>
                                          </div>
                                        )}

                                        {myExcuse && myExcuse.status === "Declined" && (
                                          <div className="mb-4 p-3 bg-error/10 border border-error/20 rounded-lg">
                                            <p className="text-sm text-error font-medium">Excuse request declined</p>
                                            {!!(myExcuse as Record<string, unknown>).declineReason && (
                                              <p className="text-xs text-dark-muted mt-1">
                                                Reason: {String((myExcuse as Record<string, unknown>).declineReason)}
                                              </p>
                                            )}
                                          </div>
                                        )}
                                      </>
                                    );
                                  })()}

                                  <div className="flex justify-between items-start gap-3">
                                    <div className="flex flex-col gap-2">
                                      {task.status === "pending" &&
                                        !showCommentForm[task.id] &&
                                        !(task.excuses || []).find((e) => e.coachId === user?.id) && (
                                          <button
                                            onClick={() => setShowCommentForm((prev) => ({ ...prev, [task.id]: true }))}
                                            className="text-primary hover:text-primary-dark text-sm font-medium flex items-center gap-2"
                                          >
                                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                              <path
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                                strokeWidth={2}
                                                d="M7 8h10M7 12h4m1 8l-4-4H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-3l-4 4z"
                                              />
                                            </svg>
                                            Add Comment
                                          </button>
                                        )}
                                      {task.status === "pending" &&
                                        !showExcuseForm[task.id] &&
                                        !(task.excuses || []).find((e) => e.coachId === user?.id) && (
                                          <button
                                            onClick={() => setShowExcuseForm((prev) => ({ ...prev, [task.id]: true }))}
                                            className="text-warning hover:text-warning-dark text-sm font-medium flex items-center gap-2"
                                          >
                                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                              <path
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                                strokeWidth={2}
                                                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                                              />
                                            </svg>
                                            Request Excuse
                                          </button>
                                        )}
                                    </div>

                                    <div className="flex gap-3">
                                      {/* Recording Button for Pre-recorded Sessions */}
                                      {task.sessionType && task.sessionType.includes("Session pre-recorded") && task.status === "pending" && (
                                        <button
                                          onClick={() => handleMarkAsRecorded(task.id)}
                                          disabled={updatingTask === task.id || task.upsolvingRecorded === true}
                                          className={`px-4 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 flex items-center gap-2 border ${
                                            task.upsolvingRecorded
                                              ? "bg-success/15 text-success border-success/30 cursor-not-allowed"
                                              : "bg-secondary-teal/15 hover:bg-secondary-teal/25 text-secondary-teal border-secondary-teal/30 disabled:opacity-50"
                                          }`}
                                        >
                                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path
                                              strokeLinecap="round"
                                              strokeLinejoin="round"
                                              strokeWidth={2}
                                              d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"
                                            />
                                          </svg>
                                          {task.upsolvingRecorded ? "Recorded" : "Mark as Recorded"}
                                        </button>
                                      )}
                                      {task.notes && (
                                        <button
                                          onClick={() => {
                                            setSelectedNotes(task.notes || "");
                                            setShowNotesModal(true);
                                          }}
                                          className="bg-primary/10 hover:bg-primary/20 text-primary px-4 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 flex items-center gap-2 border border-primary/30"
                                        >
                                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path
                                              strokeLinecap="round"
                                              strokeLinejoin="round"
                                              strokeWidth={2}
                                              d="M7 8h10M7 12h4m1 8l-4-4H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-3l-4 4z"
                                            />
                                          </svg>
                                          View Notes
                                        </button>
                                      )}
                                      {task.status === "pending" && (
                                        <button
                                          onClick={() => handleStatusChange(task.id, "done")}
                                          disabled={updatingTask === task.id}
                                          className="bg-success hover:bg-success/90 text-white px-5 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 shadow-sm shadow-success/20 flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.97]"
                                        >
                                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                          </svg>
                                          {updatingTask === task.id ? "Updating..." : "Mark as Done"}
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {activeNav === "profile" && (
                <ProfilePage />
              )}
            </div>
          </div>
        </>
      )}
      {renderDayModal()}
    </div>
  );
}
