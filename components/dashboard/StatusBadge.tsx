"use client";

const statusStyles: Record<string, string> = {
  completed: "bg-success/20 text-success border-success/30",
  pending: "bg-warning/20 text-warning border-warning/30",
  "in progress": "bg-primary/20 text-primary border-primary/30",
  submitted: "bg-secondary-cyan/20 text-secondary-cyan border-secondary-cyan/30",
  approved: "bg-success/20 text-success border-success/30",
  overdue: "bg-error/20 text-error border-error/30",
};

export default function StatusBadge({ status }: { status: string }) {
  const style = statusStyles[status.toLowerCase()] || statusStyles.pending;
  const label = status.charAt(0).toUpperCase() + status.slice(1);

  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border ${style}`}>
      {label}
    </span>
  );
}
