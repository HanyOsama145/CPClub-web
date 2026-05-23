"use client";

import AdminSettings from "./AdminSettings";

export default function AdminSettingsView() {
  return (
    <div className="flex-1 mesh-gradient p-4 sm:p-6 lg:p-8 overflow-y-auto dashboard-area">
      <div className="max-w-7xl mx-auto">
        <div className="mb-6 animate-fade-in">
          <h1 className="text-2xl sm:text-3xl font-bold text-dark-text tracking-tight mb-2">
            Site Configuration
          </h1>
          <p className="text-dark-muted text-sm sm:text-base">
            Manage global platform settings and features.
          </p>
        </div>

        <AdminSettings />
      </div>
    </div>
  );
}
