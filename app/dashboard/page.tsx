"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/AuthContext";
import LoadingScreen from "@/components/dashboard/LoadingScreen";
import AdminSidebar from "@/components/dashboard/AdminSidebar";
import AdminDashboard from "@/components/dashboard/AdminDashboard";
import AdminTasks from "@/components/dashboard/AdminTasks";
import AdminCalendar from "@/components/dashboard/AdminCalendar";
import CoachDashboard from "@/components/dashboard/CoachDashboard";
import NotificationBell from "@/components/dashboard/NotificationBell";
import ProfilePage from "@/components/dashboard/ProfilePage";
import ChatWidget from "@/components/dashboard/ChatWidget";
import AdminEvents from "@/components/dashboard/AdminEvents";
import AdminSettingsView from "@/components/dashboard/AdminSettingsView";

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
      case "profile":
        return <ProfilePage />;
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
