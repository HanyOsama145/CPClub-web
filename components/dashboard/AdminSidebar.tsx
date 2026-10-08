"use client";

/* eslint-disable @next/next/no-img-element */
import { useAuth } from "@/lib/AuthContext";

interface AdminSidebarProps {
  currentPage: string;
  setCurrentPage: (page: string) => void;
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
}

export default function AdminSidebar({ currentPage, setCurrentPage, isOpen, setIsOpen }: AdminSidebarProps) {
  const { userName, userPhotoURL, logout, userProfile } = useAuth();
  
  const isSuperAdmin = userProfile?.is_super_admin === true;

  const ICON = {
    dashboard: "M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6",
    tasks: "M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2",
    calendar: "M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z",
    sheets: "M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z",
    announcements: "M11 5.882V19.24a1.76 1.76 0 01-3.417.592l-2.147-6.15M18 13a3 3 0 100-6M5.436 13.683A4.001 4.001 0 017 6h1.832c4.1 0 7.625-1.234 9.168-3v14c-1.543-1.766-5.067-3-9.168-3H7a3.988 3.988 0 01-1.564-.317z",
    events: "M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z",
    members: "M17 20h5v-2a4 4 0 00-3-3.87M9 20H4v-2a4 4 0 013-3.87m6-1.13a4 4 0 10-4-4 4 4 0 004 4z",
    registrations: "M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4",
    analytics: "M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z",
    coach: "M15 12a3 3 0 11-6 0 3 3 0 016 0z M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z",
    settings: "M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z M15 12a3 3 0 11-6 0 3 3 0 016 0z",
    profile: "M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z",
  };

  // Grouped nav — related items live under a labeled section.
  const navSections = [
    { label: "Overview", items: [
      { id: "dashboard", label: "Dashboard", icon: ICON.dashboard },
    ] },
    { label: "Manage", items: [
      { id: "tasks", label: "Tasks", icon: ICON.tasks },
      { id: "calendar", label: "Calendar", icon: ICON.calendar },
      { id: "training-sheets", label: "Training Sheets", icon: ICON.sheets },
      { id: "student-announcements", label: "Announcements", icon: ICON.announcements },
      ...(isSuperAdmin ? [{ id: "events", label: "Events", icon: ICON.events }] : []),
    ] },
    { label: "People", items: [
      { id: "members", label: "Members", icon: ICON.members },
      { id: "registrations", label: "Registrations", icon: ICON.registrations },
      ...(isSuperAdmin ? [{ id: "analytics", label: "Analytics", icon: ICON.analytics }] : []),
    ] },
    { label: "Coaching", items: [
      { id: "coach-dashboard", label: "Coach View", icon: ICON.coach },
    ] },
    { label: "Account", items: [
      ...(isSuperAdmin ? [{ id: "settings", label: "Settings", icon: ICON.settings }] : []),
      { id: "profile", label: "Profile", icon: ICON.profile },
    ] },
  ].filter((s) => s.items.length > 0);

  return (
    <>
      {/* Mobile overlay */}
      {isOpen && (
        <div className="fixed inset-0 bg-black/50 z-20 lg:hidden" onClick={() => setIsOpen(false)} />
      )}

      <div className={`
        fixed lg:static inset-y-0 left-0 z-30
        w-64 glass-card border-r border-dark-border/40 flex flex-col
        transform transition-transform duration-300 ease-in-out
        ${isOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}
      `}>
        {/* Sidebar Header (Logo + Profile) */}
        <div className="flex flex-col border-b border-dark-border/40">
          {/* Logo Area */}
          <div className="px-6 pt-6 pb-2 flex items-center justify-between">
            <img src="/Admin_logo.png" alt="CPCLUB Admin" className="h-9 sm:h-[40px] w-auto object-contain" />
            <button onClick={() => setIsOpen(false)} className="lg:hidden p-1.5 hover:bg-dark-elevated/50 rounded-lg text-dark-muted">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* User Profile */}
          <div className="px-6 pt-3 pb-6">
            <div className="flex items-center gap-3">
              {userPhotoURL ? (
                <img src={userPhotoURL} alt="" className="w-10 h-10 rounded-xl object-cover border border-dark-border/40 shadow-sm" />
              ) : (
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary/20 to-secondary-cyan/20 flex items-center justify-center text-sm font-bold text-primary border border-primary/20 shadow-sm">
                  {userName?.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2) || "U"}
                </div>
              )}
              <div className="truncate">
                <h2 className="text-sm font-bold text-dark-text truncate">{userName || "Admin"}</h2>
                <p className="text-xs text-dark-muted">{isSuperAdmin ? "Super Admin" : "Coach"}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 p-4 overflow-y-auto space-y-4">
          {navSections.map((section) => (
            <div key={section.label} className="space-y-1">
              <div className="px-3.5 pb-1 text-[10px] font-bold uppercase tracking-[0.12em] text-dark-muted/50">{section.label}</div>
              {section.items.map((item) => (
                <button
                  key={item.id}
                  onClick={() => { setCurrentPage(item.id); setIsOpen(false); }}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 ${
                    currentPage === item.id
                      ? "bg-gradient-to-r from-primary to-primary-dark text-white shadow-lg shadow-primary/20"
                      : "text-dark-muted hover:text-dark-text hover:bg-dark-elevated/50"
                  }`}
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={item.icon} />
                  </svg>
                  {item.label}
                </button>
              ))}
            </div>
          ))}
        </nav>

        {/* Footer */}
        <div className="p-4 border-t border-dark-border/40">
          <button
            onClick={logout}
            className="w-full px-4 py-2.5 bg-error/[0.08] text-error/80 rounded-xl hover:bg-error/[0.15] hover:text-error transition-all text-sm font-medium flex items-center justify-center gap-2"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
            Logout
          </button>
        </div>
      </div>
    </>
  );
}
