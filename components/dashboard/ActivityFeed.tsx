"use client";

import type { Task, User } from "@/lib/db";

interface ActivityFeedProps {
  tasks: Task[];
  coaches: User[];
  maxItems?: number;
}

export default function ActivityFeed({ tasks, coaches, maxItems = 6 }: ActivityFeedProps) {
  const getRelativeTime = (timestamp: string | undefined) => {
    if (!timestamp) return "Recently";
    const now = new Date();
    const date = new Date(timestamp);
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return `${Math.floor(diffDays / 7)}w ago`;
  };

  const activities = tasks.slice(0, maxItems).map((task) => {
    const coachUid = task.assigned_to?.[0] || task.assignedTo?.[0];
    const coach = coaches.find((c) => c.id === coachUid || c.uid === coachUid);
    const coachName = coach ? coach.name || coach.email : "Unassigned";

    return {
      id: task.id,
      action:
        task.status === "Complete" ? "Task Completed" :
        task.status === "Submitted" ? "Task Submitted" :
        task.status === "In Progress" ? "Task In Progress" :
        "Task Assigned",
      task: task.title,
      coach: coachName,
      time: getRelativeTime(task.created_at || task.createdAt),
      type: task.status === "Complete" ? "success" : "info",
    };
  });

  if (activities.length === 0) {
    return (
      <div className="text-center py-10">
        <div className="text-3xl mb-2">📋</div>
        <p className="text-dark-muted text-sm">No activity yet</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {activities.map((activity, index) => (
        <div
          key={activity.id}
          className="flex items-start gap-3 p-3 rounded-xl hover:bg-dark-elevated/30 transition-all duration-200 activity-feed-item"
          style={{ animationDelay: `${index * 0.05}s` }}
        >
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${
            activity.type === "success" ? "bg-success/15 text-success" : "bg-primary/15 text-primary"
          }`}>
            {activity.type === "success" ? (
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
            ) : (
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
            )}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm text-dark-text font-medium truncate">{activity.task}</p>
            <p className="text-xs text-dark-muted mt-0.5">
              {activity.action} · {activity.coach}
            </p>
          </div>
          <span className="text-[10px] text-dark-muted/60 flex-shrink-0">{activity.time}</span>
        </div>
      ))}
    </div>
  );
}
