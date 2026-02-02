"use client";

import { useState } from "react";
import { format, subDays, startOfMonth, endOfMonth, subMonths } from "date-fns";

interface DateRangePickerProps {
  dateFrom: string;
  dateTo: string;
  onChange: (from: string, to: string) => void;
}

const presets = [
  { label: "Last 7 days", days: 7 },
  { label: "Last 14 days", days: 14 },
  { label: "Last 30 days", days: 30 },
  { label: "Last 90 days", days: 90 },
];

export function DateRangePicker({
  dateFrom,
  dateTo,
  onChange,
}: DateRangePickerProps) {
  const [showPresets, setShowPresets] = useState(false);

  return (
    <div className="flex items-center gap-3 relative">
      <div className="flex items-center gap-2">
        <input
          type="date"
          value={dateFrom}
          onChange={(e) => onChange(e.target.value, dateTo)}
          className="input-field text-sm"
        />
        <span className="text-gray-500">to</span>
        <input
          type="date"
          value={dateTo}
          onChange={(e) => onChange(dateFrom, e.target.value)}
          className="input-field text-sm"
        />
      </div>
      <div className="relative">
        <button
          onClick={() => setShowPresets(!showPresets)}
          className="btn-secondary text-sm"
        >
          Presets
        </button>
        {showPresets && (
          <div className="absolute right-0 top-full mt-1 bg-white border border-gray-200 rounded-md shadow-lg z-10 py-1 w-48">
            {presets.map((preset) => (
              <button
                key={preset.days}
                onClick={() => {
                  const to = format(new Date(), "yyyy-MM-dd");
                  const from = format(
                    subDays(new Date(), preset.days),
                    "yyyy-MM-dd"
                  );
                  onChange(from, to);
                  setShowPresets(false);
                }}
                className="block w-full text-left px-4 py-2 text-sm hover:bg-gray-50"
              >
                {preset.label}
              </button>
            ))}
            <button
              onClick={() => {
                const now = new Date();
                const from = format(startOfMonth(now), "yyyy-MM-dd");
                const to = format(now, "yyyy-MM-dd");
                onChange(from, to);
                setShowPresets(false);
              }}
              className="block w-full text-left px-4 py-2 text-sm hover:bg-gray-50"
            >
              This Month
            </button>
            <button
              onClick={() => {
                const lastMonth = subMonths(new Date(), 1);
                const from = format(startOfMonth(lastMonth), "yyyy-MM-dd");
                const to = format(endOfMonth(lastMonth), "yyyy-MM-dd");
                onChange(from, to);
                setShowPresets(false);
              }}
              className="block w-full text-left px-4 py-2 text-sm hover:bg-gray-50"
            >
              Last Month
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
