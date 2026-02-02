"use client";

import { cn } from "@/lib/utils";
import { ArrowUp, ArrowDown, Minus } from "lucide-react";

interface MetricCardProps {
  title: string;
  value: string;
  change?: number;
  changeLabel?: string;
  icon?: React.ReactNode;
  className?: string;
}

export function MetricCard({
  title,
  value,
  change,
  changeLabel,
  icon,
  className,
}: MetricCardProps) {
  const isPositive = change !== undefined && change > 0;
  const isNegative = change !== undefined && change < 0;

  return (
    <div className={cn("card p-6", className)}>
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-gray-500">{title}</p>
        {icon && <div className="text-gray-400">{icon}</div>}
      </div>
      <p className="text-2xl font-bold mt-2">{value}</p>
      {change !== undefined && (
        <div className="flex items-center gap-1 mt-2">
          {isPositive && <ArrowUp className="w-4 h-4 text-green-500" />}
          {isNegative && <ArrowDown className="w-4 h-4 text-red-500" />}
          {!isPositive && !isNegative && (
            <Minus className="w-4 h-4 text-gray-400" />
          )}
          <span
            className={cn(
              "text-sm font-medium",
              isPositive && "text-green-600",
              isNegative && "text-red-600",
              !isPositive && !isNegative && "text-gray-500"
            )}
          >
            {Math.abs(change).toFixed(1)}%
          </span>
          {changeLabel && (
            <span className="text-sm text-gray-500 ml-1">{changeLabel}</span>
          )}
        </div>
      )}
    </div>
  );
}
