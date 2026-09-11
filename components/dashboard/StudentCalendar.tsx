"use client";

import { useState, useEffect } from "react";

import type { Session, TrainingSheet } from "@/lib/db";

interface CalendarEvent {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  time: string; // e.g. 05:00 PM
  type: "lecture" | "contest" | "deadline" | "codeforces" | "atcoder";
  level?: string;
  link?: string;
  room?: string;
}

interface SelectedDay {
  day: number;
  events: CalendarEvent[];
}

interface StudentCalendarProps {
  sessions: Session[];
  sheets: TrainingSheet[];
  externalContests?: CalendarEvent[];
  theme?: "dark" | "light";
}

export default function StudentCalendar({ sessions, sheets, externalContests = [], theme = "dark" }: StudentCalendarProps) {
  const isDark = theme === "dark";
  // Theme-aware tokens (light branch matches the public website)
  const cardCls = isDark ? "glass-card" : "bg-white border border-onyx/10 shadow-sm";
  const txt = isDark ? "text-smoke" : "text-onyx";
  const txtMuted = isDark ? "text-smoke/60" : "text-onyx/60";
  const txtFaint = isDark ? "text-smoke/55" : "text-onyx/50";
  const iconHover = isDark ? "hover:bg-white/[0.06]" : "hover:bg-onyx/[0.05]";
  const pillBg = isDark ? "bg-white/[0.04]" : "bg-onyx/[0.04]";
  const tipBg = isDark ? "bg-[#0d1127] border-white/[0.08]" : "bg-white border-onyx/10";
  const upItemCls = isDark
    ? "bg-white/[0.05] hover:bg-white/[0.06] border-white/[0.05]"
    : "bg-onyx/[0.03] hover:bg-onyx/[0.05] border-onyx/[0.08]";
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedDay, setSelectedDay] = useState<SelectedDay | null>(null);
  const [showDayModal, setShowDayModal] = useState(false);

  useEffect(() => {
    // Map sessions to events
    const sessionEvents: CalendarEvent[] = sessions.map(s => {
      const d = new Date(s.session_date);
      return {
        id: s.id,
        title: s.title,
        date: d.toISOString().split("T")[0],
        time: d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        type: s.session_type.toLowerCase() === "contest" ? "contest" : "lecture",
        level: s.level,
        room: s.room_number || "TBA"
      };
    });

    // Map sheet deadlines to events
    const deadlineEvents: CalendarEvent[] = sheets
      .filter(s => s.deadline)
      .map(s => {
        const d = new Date(s.deadline!);
        return {
          id: s.id + "-deadline",
          title: `Deadline: ${s.name}`,
          date: d.toISOString().split("T")[0],
          time: d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          type: "deadline",
          level: s.level,
          link: s.link
        };
      });

    setEvents([...sessionEvents, ...deadlineEvents, ...externalContests]);
  }, [sessions, sheets, externalContests]);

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

  const getEventsForDate = (day: number | null): CalendarEvent[] => {
    if (!day) return [];
    const dateStr = `${currentMonth.getFullYear()}-${String(currentMonth.getMonth() + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    return events.filter((ev) => ev.date === dateStr);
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

  const getEventColor = (type: string): string => {
    if (type === "lecture") return "bg-[#0071BC]/15 text-[#0071BC] border border-[#0071BC]/30";
    if (type === "contest") return "bg-[#39B54A]/20 text-[#2f8f3c] border border-[#39B54A]/30";
    if (type === "deadline") return "bg-coral/20 text-coral border border-coral/30";
    if (type === "codeforces") return "bg-[#1f8acb]/20 text-[#1f8acb] border border-[#1f8acb]/30";
    if (type === "atcoder") return "bg-gray-800 text-white border border-gray-600";
    return isDark ? "bg-white/[0.04] text-smoke/60 border border-white/[0.05]" : "bg-onyx/[0.06] text-onyx/60 border border-onyx/10";
  };

  const getBadgeClass = (type: string): string => {
    if (type === "lecture") return "bg-[#0071BC]/15 text-[#0071BC]";
    if (type === "contest") return "bg-[#39B54A]/20 text-[#2f8f3c]";
    if (type === "deadline") return "bg-coral/20 text-coral";
    if (type === "codeforces") return "bg-[#1f8acb]/20 text-[#1f8acb]";
    if (type === "atcoder") return "bg-gray-800 text-white";
    return isDark ? "bg-white/[0.04] text-smoke/60" : "bg-onyx/[0.06] text-onyx/60";
  };

  const handleDayClick = (day: number | null) => {
    if (!day) return;
    const dayEvents = getEventsForDate(day);
    if (dayEvents.length > 0) {
      setSelectedDay({ day, events: dayEvents });
      setShowDayModal(true);
    }
  };

  const days = getDaysInMonth(currentMonth);
  const monthName = currentMonth.toLocaleDateString("en-US", { month: "long", year: "numeric" });

  // Month stats
  const monthEvents = events.filter((ev) => {
    const d = new Date(ev.date);
    return d.getMonth() === currentMonth.getMonth() && d.getFullYear() === currentMonth.getFullYear();
  });
  
  const monthLectures = monthEvents.filter((e) => e.type === "lecture").length;
  const monthContests = monthEvents.filter((e) => e.type === "contest").length;
  const monthDeadlines = monthEvents.filter((e) => e.type === "deadline").length;

  const upcomingEvents = [...events]
    .filter((ev) => new Date(ev.date).getTime() >= new Date().setHours(0,0,0,0))
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  if (loading) {
    return (
      <div className="flex-1 bg-transparent p-8 flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="relative w-14 h-14 mx-auto">
            <div className={`absolute inset-0 rounded-full border-[3px] ${isDark ? "border-white/[0.05]" : "border-onyx/10"}`}></div>
            <div className="absolute inset-0 rounded-full border-[3px] border-t-indigo animate-spin"></div>
          </div>
          <p className={`${txtMuted} text-sm font-medium`}>Loading your schedule...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 p-0 sm:p-2 lg:p-4">
      <div className="max-w-7xl">
        {/* Color Legend Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4 sm:mb-6">
          <h1 className={`text-[24px] sm:text-[28px] font-black tracking-tight ${isDark ? 'text-smoke' : 'text-gray-900'}`}>Schedule</h1>
          <div className="flex items-center gap-2 sm:gap-3">
            {[
              { color: "bg-[#0071BC]", label: "Lecture" },
              { color: "bg-[#39B54A]", label: "Contest" },
              { color: "bg-coral", label: "Deadline", ping: true },
              { color: "bg-[#1f8acb]", label: "Codeforces" },
            ].map((item) => (
              <div key={item.label} className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg ${isDark ? 'bg-white/[0.03] border border-white/[0.05]' : 'bg-gray-50 border border-gray-200/60'}`}>
                {item.ping ? (
                  <span className="relative flex h-2 w-2"><span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-coral opacity-75"></span><span className="relative inline-flex rounded-full h-2 w-2 bg-coral"></span></span>
                ) : (
                  <span className={`w-2 h-2 rounded-full ${item.color}`}></span>
                )}
                <span className={`text-[11px] sm:text-xs font-medium ${isDark ? 'text-smoke/60' : 'text-gray-500'}`}>{item.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* 3-column calendar + 1-column sidebar layout */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 sm:gap-6">
          {/* Calendar (3 columns) */}
          <div className="lg:col-span-3">
            <div className={`${cardCls} rounded-2xl overflow-hidden p-3 sm:p-4 lg:p-6`}>
              {/* Month navigation */}
              <div className="flex items-center justify-between mb-3 sm:mb-4 lg:mb-6">
                <div className="flex items-center gap-2 sm:gap-3 lg:gap-4">
                  <button
                    onClick={goToPreviousMonth}
                    className={`p-1.5 sm:p-2 ${iconHover} rounded-lg transition-all active:scale-90`}
                  >
                    <svg className={`w-5 h-5 ${txtMuted}`} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
                  </button>
                  <h2 className={`text-base sm:text-lg lg:text-xl font-bold ${txt} min-w-[160px] text-center`}>{monthName}</h2>
                  <button
                    onClick={goToNextMonth}
                    className={`p-1.5 sm:p-2 ${iconHover} rounded-lg transition-all active:scale-90`}
                  >
                    <svg className={`w-5 h-5 ${txtMuted}`} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
                  </button>
                </div>
                <button
                  onClick={goToToday}
                  className="text-xs sm:text-sm font-semibold px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg bg-[#0071BC]/15 text-[#0071BC] ring-1 ring-[#0071BC]/20 hover:bg-[#0071BC]/25 transition-all active:scale-95"
                >
                  Today
                </button>
              </div>

              {/* Day-of-week headers */}
              <div className="grid grid-cols-7 gap-0.5 sm:gap-1 lg:gap-2">
                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day, idx) => (
                  <div key={day} className={`text-center text-[10px] sm:text-xs font-bold ${txtMuted} uppercase tracking-wider py-2 sm:py-2.5`}>
                    <span className="hidden sm:inline">{day}</span>
                    <span className="sm:hidden">{["S", "M", "T", "W", "T", "F", "S"][idx]}</span>
                  </div>
                ))}

                {/* Calendar days */}
                {days.map((day, index) => {
                  const dayEvents = getEventsForDate(day);
                  const today = isTodayDate(day);

                  return (
                    <div
                      key={index}
                      onClick={() => handleDayClick(day)}
                      className={`min-h-[50px] sm:min-h-[70px] lg:min-h-[100px] border rounded-lg sm:rounded-xl p-1 sm:p-1.5 lg:p-2 transition-all duration-150 ${
                        !day ? (isDark ? "bg-white/[0.02] border-transparent" : "bg-transparent border-transparent") : (isDark ? "bg-white/[0.03] border-white/[0.05] hover:bg-white/[0.04] hover:border-[#0071BC]/30 hover:shadow-md hover:shadow-[#0071BC]/5" : "bg-white border-gray-100 hover:bg-blue-50/50 hover:border-[#0071BC]/30 hover:shadow-sm") + " cursor-pointer"
                      } ${today ? "ring-2 ring-[#0071BC]/60 bg-[#0071BC]/10 border-[#0071BC]/30 shadow-md shadow-[#0071BC]/10" : ""}`}
                    >
                      {day && (
                        <>
                          <div className="flex items-center justify-between mb-0.5 sm:mb-1 lg:mb-2">
                            <div className={`text-[10px] sm:text-xs lg:text-sm font-bold ${
                              today
                                ? "bg-[#0071BC] text-white w-5 h-5 sm:w-6 sm:h-6 lg:w-7 lg:h-7 rounded-full flex items-center justify-center text-[10px] sm:text-xs shadow-sm shadow-[#0071BC]/30"
                                : isDark ? "text-smoke" : "text-gray-700"
                            }`}>
                              {day}
                            </div>
                            {/* Event count badge */}
                            {dayEvents.length > 0 && (
                              <span className="flex items-center justify-center w-4 h-4 sm:w-5 sm:h-5 rounded-full bg-[#0071BC]/20 text-[#0071BC] text-[9px] sm:text-[10px] font-bold">{dayEvents.length}</span>
                            )}
                          </div>
                          <div className="space-y-0.5 sm:space-y-1">
                            {dayEvents.slice(0, 2).map((ev) => (
                              <div
                                key={ev.id}
                                className={`text-[9px] sm:text-[10px] lg:text-xs p-0.5 sm:p-1 lg:p-1.5 rounded-md truncate relative group cursor-pointer transition-transform duration-100 hover:scale-[1.02] ${getEventColor(ev.type)}`}
                              >
                                <div className="truncate line-clamp-1">{ev.title}</div>
                                {/* Hover Tooltip */}
                                <div className={`absolute left-0 bottom-full mb-1.5 w-64 ${tipBg} border rounded-xl shadow-2xl shadow-black/40 p-3.5 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-50`}>
                                  <div className={`font-bold ${txt} text-xs mb-2.5 leading-snug`}>{ev.title}</div>
                                  <div className="space-y-2 text-xs">
                                    <div className={`flex items-center gap-2 ${txtMuted}`}>
                                      <svg className={`w-3.5 h-3.5 ${txtFaint} shrink-0`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" /></svg>
                                      <span className="font-medium">Type:</span>
                                      <span className="capitalize">{ev.type}</span>
                                    </div>
                                    <div className={`flex items-center gap-2 ${txtMuted}`}>
                                      <svg className={`w-3.5 h-3.5 ${txtFaint} shrink-0`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                                      <span className="font-medium">Date:</span>
                                      <span>{new Date(ev.date).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}</span>
                                    </div>
                                    <div className={`flex items-center gap-2 ${txtMuted}`}>
                                      <svg className={`w-3.5 h-3.5 ${txtFaint} shrink-0`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                                      <span className="font-medium">Time:</span>
                                      <span>{ev.time}</span>
                                    </div>
                                    {ev.level && (
                                      <div className={`flex items-center gap-2 ${txtMuted} mt-1`}>
                                        <span className={`px-2 py-0.5 rounded-full bg-onyx/5 ${txtMuted} text-[10px] font-bold uppercase tracking-wider`}>{ev.level}</span>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </div>
                            ))}
                            {dayEvents.length > 2 && (
                              <div className={`text-[9px] sm:text-[10px] lg:text-xs ${txtMuted} text-center font-medium pt-0.5`}>
                                +{dayEvents.length - 2}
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
            <div className={`${cardCls} rounded-2xl p-4 sm:p-5`}>
              <h3 className={`text-xs font-bold ${txtMuted} uppercase tracking-wider mb-3`}>Month Overview</h3>
              <div className="grid grid-cols-2 gap-2 mb-2">
                <div className={`text-center p-2.5 rounded-xl ${pillBg} col-span-2`}>
                  <div className={`text-lg sm:text-xl font-bold ${txt}`}>{monthEvents.length}</div>
                  <div className={`text-[10px] sm:text-[11px] ${txtMuted} font-medium mt-0.5`}>Total Events</div>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="text-center p-2 rounded-xl bg-[#0071BC]/10 border border-[#0071BC]/10">
                  <div className="text-sm sm:text-base font-bold text-[#0071BC]">{monthLectures}</div>
                  <div className={`text-[9px] sm:text-[10px] ${txtMuted} font-medium mt-0.5 truncate`}>Lectures</div>
                </div>
                <div className="text-center p-2 rounded-xl bg-[#39B54A]/5 border border-[#39B54A]/10">
                  <div className="text-sm sm:text-base font-bold text-[#39B54A]">{monthContests}</div>
                  <div className={`text-[9px] sm:text-[10px] ${txtMuted} font-medium mt-0.5 truncate`}>Contests</div>
                </div>
                <div className="text-center p-2 rounded-xl bg-coral/5 border border-coral/10">
                  <div className="text-sm sm:text-base font-bold text-coral">{monthDeadlines}</div>
                  <div className={`text-[9px] sm:text-[10px] ${txtMuted} font-medium mt-0.5 truncate`}>Deadlines</div>
                </div>
              </div>
            </div>

            {/* Upcoming Panel */}
            <div className={`${cardCls} rounded-2xl p-4 sm:p-5 lg:p-6`}>
              <div className="flex items-center gap-2 mb-3 sm:mb-4">
                <svg className="w-4 h-4 text-[#0071BC]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                <h3 className={`text-sm sm:text-base font-heading font-bold ${txt}`}>Upcoming Schedule</h3>
              </div>
              {upcomingEvents.length > 0 ? (
                <div className="space-y-2">
                  {upcomingEvents.slice(0, 5).map((ev) => (
                    <div key={ev.id} className={`text-[11px] sm:text-xs p-2.5 sm:p-3 lg:p-3.5 ${upItemCls} rounded-xl border hover:border-[#0071BC]/20 transition-all duration-200 cursor-pointer hover:shadow-md hover:shadow-[#0071BC]/5`}>
                      <div className="flex items-start justify-between mb-1">
                        <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider ${getBadgeClass(ev.type)}`}>{ev.type}</span>
                        {ev.level && <span className={`px-2 py-0.5 rounded-full bg-onyx/5 ${txtFaint} text-[9px] font-bold uppercase tracking-wider`}>{ev.level}</span>}
                      </div>
                      <div className={`font-bold ${txt} mb-1.5 line-clamp-2 leading-snug`}>{ev.title}</div>
                      <div className={`flex items-center justify-between ${txtMuted} text-[10px] sm:text-xs`}>
                        <div className="flex items-center gap-1.5">
                          <svg className={`w-3 h-3 ${txtFaint}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                          {new Date(ev.date).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <svg className={`w-3 h-3 ${txtFaint}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                          {ev.time}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-6 sm:py-8">
                  <div className={`w-10 h-10 rounded-full ${pillBg} flex items-center justify-center mx-auto mb-2`}>
                    <svg className={`w-5 h-5 ${txtFaint}`} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                  </div>
                  <p className={`text-[11px] sm:text-xs ${txtMuted} font-medium`}>No upcoming events</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Day Modal */}
      {showDayModal && selectedDay && (
        <div className="fixed inset-0 bg-[#0d1127]/80 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={() => setShowDayModal(false)}>
          <div className={`${isDark ? "bg-[#0d1127] border-white/[0.05]" : "bg-white border-onyx/10"} rounded-2xl shadow-2xl shadow-black/40 border max-w-2xl w-full max-h-[80vh] overflow-hidden flex flex-col`} style={{ animation: "modalIn 0.25s ease-out" }} onClick={(e) => e.stopPropagation()}>
            {/* Gradient header */}
            <div className="bg-gradient-to-r from-[#0071BC] to-[#29ABE2]/80 p-5 sm:p-6 text-white shrink-0">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3 sm:gap-4">
                  <div className="w-12 h-12 rounded-xl bg-white/15 flex items-center justify-center font-black text-2xl">
                    {selectedDay.day}
                  </div>
                  <div>
                    <h2 className="text-lg sm:text-xl font-bold tracking-tight">{currentMonth.toLocaleDateString("en-US", { month: "long", year: "numeric" })}</h2>
                    <p className="text-white/70 text-sm font-medium">{selectedDay.events.length} event{selectedDay.events.length !== 1 ? "s" : ""} scheduled</p>
                  </div>
                </div>
                <button onClick={() => setShowDayModal(false)} className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-all active:scale-90">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                </button>
              </div>
            </div>
            {/* Event details */}
            <div className="p-5 sm:p-6 overflow-y-auto">
              <div className="space-y-4">
                {selectedDay.events.map((ev, idx) => (
                  <div key={ev.id}>
                    <div className={`${isDark ? "bg-white/[0.04] border-white/[0.05]" : "bg-onyx/[0.03] border-onyx/10"} rounded-xl p-4 sm:p-5 border hover:border-[#0071BC]/30 transition-all duration-200 hover:shadow-lg hover:shadow-[#0071BC]/5`}>
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-4">
                        <div className="flex-1 min-w-0">
                          <h3 className={`font-bold ${txt} text-base sm:text-lg mb-1 leading-snug`}>{ev.title}</h3>
                          {ev.level && <span className={`inline-block px-2 py-0.5 rounded-md bg-onyx/5 ${txtMuted} text-[10px] font-bold uppercase tracking-wider`}>{ev.level}</span>}
                        </div>
                        <span className={`px-3 py-1 rounded-lg text-xs font-bold shrink-0 capitalize w-fit ${getBadgeClass(ev.type)}`}>
                          {ev.type}
                        </span>
                      </div>
                      
                      <div className="flex flex-col sm:flex-row gap-3 sm:gap-6 text-sm">
                        <div className={`flex items-center gap-2.5 ${txtMuted} ${pillBg} px-3 py-2 rounded-lg border border-onyx/5 w-fit`}>
                          <svg className="w-4 h-4 text-[#0071BC]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                          <span className={`font-bold ${txt}`}>{ev.time}</span>
                        </div>
                        <div className={`flex items-center gap-2.5 ${txtMuted} ${pillBg} px-3 py-2 rounded-lg border border-onyx/5 w-fit`}>
                          <svg className="w-4 h-4 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                          <span className={`font-bold ${txt}`}>{ev.room}</span>
                        </div>
                      </div>
                    </div>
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
