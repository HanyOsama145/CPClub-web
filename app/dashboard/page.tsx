"use client";

import { useState, useEffect } from "react";
import AdminMembers from "@/components/dashboard/AdminMembers";
import AdminAnalytics from "@/components/dashboard/AdminAnalytics";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/AuthContext";
import dynamic from 'next/dynamic';
import LoadingScreen from "@/components/dashboard/LoadingScreen";
import NotificationBell from "@/components/dashboard/NotificationBell";
import ProfilePage from "@/components/dashboard/ProfilePage";
import ChatWidget from "@/components/dashboard/ChatWidget";

// Lazy load role-specific heavy components to prevent bundle leaking
const AdminSidebar = dynamic(() => import("@/components/dashboard/AdminSidebar"));
const AdminDashboard = dynamic(() => import("@/components/dashboard/AdminDashboard"));
const AdminTasks = dynamic(() => import("@/components/dashboard/AdminTasks"));
const AdminCalendar = dynamic(() => import("@/components/dashboard/AdminCalendar"));
const CoachDashboard = dynamic(() => import("@/components/dashboard/CoachDashboard"));
const StudentDashboard = dynamic(() => import("@/components/dashboard/StudentDashboard"));
const StudentOnboarding = dynamic(() => import("@/components/dashboard/StudentOnboarding"));
const AdminEvents = dynamic(() => import("@/components/dashboard/AdminEvents"));
const AdminSettingsView = dynamic(() => import("@/components/dashboard/AdminSettingsView"));
const AdminStudentAnnouncements = dynamic(() => import("@/components/dashboard/AdminStudentAnnouncements"));
const AdminTrainingSheets = dynamic(() => import("@/components/dashboard/AdminTrainingSheets"));
const AdminSessions = dynamic(() => import("@/components/dashboard/AdminSessions"));
const AdminRegistrations = dynamic(() => import("@/components/dashboard/AdminRegistrations"));

function AdminLayout() {
  const [activePage, setActivePage] = useState("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const renderContent = () => {
    switch (activePage) {
      case "dashboard":
        return <AdminDashboard setActivePage={setActivePage} />;
      case "settings":
        return <AdminSettingsView />;
      case "tasks":
        return <AdminTasks />;
      case "events":
        return <AdminEvents />;
      case "calendar":
        return <AdminCalendar />;
      case "student-announcements":
        return <AdminStudentAnnouncements />;
      case "training-sheets":
        return <AdminTrainingSheets />;
      case "sessions":
        return <AdminSessions />;
      case "members":
        return <AdminMembers />;
      case "registrations":
        return <AdminRegistrations />;
      case "analytics":
        return <AdminAnalytics />;
      case "profile":
        return <ProfilePage dark />;
      case "coach-dashboard":
        return <CoachDashboard onBackToAdmin={() => setActivePage("dashboard")} />;
      default:
        return <AdminDashboard setActivePage={setActivePage} />;
    }
  };

  return (
    <div className="flex h-screen mesh-gradient overflow-hidden">
      {activePage !== "coach-dashboard" && (
        <AdminSidebar
          currentPage={activePage}
          setCurrentPage={setActivePage}
          isOpen={sidebarOpen}
          setIsOpen={setSidebarOpen}
        />
      )}
      <div className="flex-1 flex flex-col overflow-hidden">
        {activePage !== "coach-dashboard" && (
          <>
            {/* Mobile header */}
            <div className="lg:hidden glass-card border-b border-dark-border/40 px-4 py-3 flex items-center justify-between gap-3 relative z-20">
              <div className="flex items-center gap-3">
                <button onClick={() => setSidebarOpen(true)} className="p-2 hover:bg-dark-elevated/50 rounded-xl text-dark-muted hover:text-dark-text transition-colors">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                  </svg>
                </button>
                <h1 className="text-base font-bold text-dark-text tracking-tight">CPC Admin</h1>
              </div>
              <NotificationBell />
            </div>
            {/* Desktop notification bell */}
            <div className="hidden lg:flex items-center justify-end px-6 py-3 glass-card border-b border-dark-border/40 relative z-20">
              <NotificationBell />
            </div>
          </>
        )}
        <div className="flex-1 overflow-auto">{renderContent()}</div>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const { user, role, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/signin");
    }
  }, [loading, user, router]);

  if (loading) return <LoadingScreen message="Loading your dashboard..." />;
  if (!user) return <LoadingScreen message="Redirecting..." />;
  
  // If we finished loading, we have a user, but no role could be fetched from DB (e.g. missing record)
  // We should NOT show a loading screen forever. We will let it fall through to the Access Error.
  if (role === "admin") {
    return (
      <>
        <AdminLayout />
        <ChatWidget />
      </>
    );
  }
  if (role === "coach") {
    return (
      <>
        <CoachDashboard />
      </>
    );
  }
  if (role === "student") {
    return <StudentDashboard />;
  }
  if (role === "onboarding") {
    return <StudentOnboarding />;
  }

  return (
    <div className="min-h-screen flex items-center justify-center mesh-gradient">
      <div className="text-center">
        <div className="text-6xl mb-4">⚠️</div>
        <h2 className="text-2xl font-bold text-white mb-2">Access Error</h2>
        <p className="text-gray-400">Your account role is not properly configured.</p>
      </div>
    </div>
  );
}
