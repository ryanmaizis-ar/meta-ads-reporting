"use client";

import { cn } from "@/lib/utils";

interface TargetProgressProps {
  label: string;
  actual: number;
  target: number;
  format?: (val: number) => string;
}

export function TargetProgressChart({
  label,
  actual,
  target,
  format = (v) => v.toLocaleString(),
}: TargetProgressProps) {
  const percentage = target > 0 ? Math.min((actual / target) * 100, 100) : 0;
  const isOver = actual > target;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-sm">
        <span className="font-medium text-gray-700">{label}</span>
        <span className="text-gray-500">
          {format(actual)} / {format(target)}
        </span>
      </div>
      <div className="h-3 bg-gray-200 rounded-full overflow-hidden">
        <div
          className={cn(
            "h-full rounded-full transition-all duration-500",
            isOver ? "bg-blue-500" : percentage >= 80 ? "bg-green-500" : percentage >= 50 ? "bg-yellow-500" : "bg-red-500"
          )}
          style={{ width: `${Math.min(percentage, 100)}%` }}
        />
      </div>
      <p className="text-xs text-gray-500 text-right">
        {percentage.toFixed(1)}% of target
      </p>
    </div>
  );
}
