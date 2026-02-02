"use client";

import { cn } from "@/lib/utils";

interface StatusBadgeProps {
  status: string;
  className?: string;
}

const statusStyles: Record<string, string> = {
  ACTIVE: "bg-green-100 text-green-700",
  PAUSED: "bg-yellow-100 text-yellow-700",
  DELETED: "bg-red-100 text-red-700",
  ARCHIVED: "bg-gray-100 text-gray-700",
  top: "bg-blue-100 text-blue-700",
  mid: "bg-purple-100 text-purple-700",
  bottom: "bg-orange-100 text-orange-700",
  on_track: "bg-green-100 text-green-700",
  behind: "bg-red-100 text-red-700",
  ahead: "bg-blue-100 text-blue-700",
  success: "bg-green-100 text-green-700",
  error: "bg-red-100 text-red-700",
  in_progress: "bg-blue-100 text-blue-700",
};

const statusLabels: Record<string, string> = {
  top: "Top Funnel",
  mid: "Mid Funnel",
  bottom: "Bottom Funnel",
  on_track: "On Track",
  behind: "Behind",
  ahead: "Ahead",
  in_progress: "Syncing",
};

export function StatusBadge({ status, className }: StatusBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium",
        statusStyles[status] || "bg-gray-100 text-gray-700",
        className
      )}
    >
      {statusLabels[status] || status}
    </span>
  );
}
