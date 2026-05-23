"use client";

export function DashboardSkeleton() {
  return (
    <div className="flex-1 mesh-gradient p-4 sm:p-6 lg:p-8 overflow-y-auto animate-pulse">
      <div className="max-w-7xl mx-auto">
        <div className="h-8 bg-dark-elevated rounded-lg w-64 mb-2"></div>
        <div className="h-4 bg-dark-elevated/50 rounded w-80 mb-8"></div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="bg-dark-elevated/40 rounded-2xl p-6 h-32 border border-dark-border/30"></div>
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-dark-elevated/40 rounded-2xl p-6 h-64 border border-dark-border/30"></div>
          <div className="bg-dark-elevated/40 rounded-2xl p-6 h-64 border border-dark-border/30"></div>
        </div>
      </div>
    </div>
  );
}
