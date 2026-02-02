"use client";

import { useEffect, useState, useCallback } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { MetricCard } from "@/components/ui/MetricCard";
import { DateRangePicker } from "@/components/ui/DateRangePicker";
import { FunnelChart } from "@/components/charts/FunnelChart";
import { PerformanceChart } from "@/components/charts/PerformanceChart";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatCurrency, formatNumber, formatPercent } from "@/lib/utils";
import { format, subDays } from "date-fns";

interface FunnelStageData {
  stage: string;
  campaignCount: number;
  totals: {
    spend: number;
    impressions: number;
    reach: number;
    clicks: number;
    leads: number;
    ctr: number;
    cpc: number;
    costPerLead: number;
  };
  daily: Array<{
    date: string;
    spend: number;
    clicks: number;
    leads: number;
  }>;
}

const stageLabels: Record<string, string> = {
  top: "Top Funnel (Awareness)",
  mid: "Mid Funnel (Consideration)",
  bottom: "Bottom Funnel (Leads)",
};

const stageColors: Record<string, string> = {
  top: "#3b82f6",
  mid: "#8b5cf6",
  bottom: "#f59e0b",
};

export default function FunnelPage() {
  const [dateFrom, setDateFrom] = useState(
    format(subDays(new Date(), 30), "yyyy-MM-dd")
  );
  const [dateTo, setDateTo] = useState(format(new Date(), "yyyy-MM-dd"));
  const [funnelData, setFunnelData] = useState<FunnelStageData[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/funnel?dateFrom=${dateFrom}&dateTo=${dateTo}`
      );
      const data = await res.json();
      setFunnelData(data);
    } catch (err) {
      console.error("Failed to fetch funnel data:", err);
    } finally {
      setLoading(false);
    }
  }, [dateFrom, dateTo]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const chartData = funnelData.map((f) => ({
    stage: stageLabels[f.stage] || f.stage,
    spend: f.totals.spend,
    clicks: f.totals.clicks,
    leads: f.totals.leads,
    impressions: f.totals.impressions,
  }));

  const handleExport = () => {
    window.open(
      `/api/exports?type=funnel&dateFrom=${dateFrom}&dateTo=${dateTo}`,
      "_blank"
    );
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              Funnel Performance
            </h1>
            <p className="text-gray-500 mt-1">
              Performance by funnel stage
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button onClick={handleExport} className="btn-secondary text-sm">
              Export CSV
            </button>
            <DateRangePicker
              dateFrom={dateFrom}
              dateTo={dateTo}
              onChange={(from, to) => {
                setDateFrom(from);
                setDateTo(to);
              }}
            />
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
          </div>
        ) : (
          <>
            {chartData.length > 0 && (
              <div>
                <h2 className="text-lg font-semibold mb-3">
                  Funnel Overview
                </h2>
                <FunnelChart
                  data={chartData}
                  bars={[
                    { dataKey: "spend", color: "#3b82f6", name: "Spend ($)" },
                    { dataKey: "clicks", color: "#10b981", name: "Clicks" },
                    { dataKey: "leads", color: "#f59e0b", name: "Leads" },
                  ]}
                />
              </div>
            )}

            <div className="space-y-8">
              {funnelData.map((stage) => (
                <div key={stage.stage} className="space-y-4">
                  <div className="flex items-center gap-3">
                    <StatusBadge status={stage.stage} />
                    <h2 className="text-lg font-semibold">
                      {stageLabels[stage.stage]}
                    </h2>
                    <span className="text-sm text-gray-500">
                      ({stage.campaignCount} campaigns)
                    </span>
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <MetricCard
                      title="Spend"
                      value={formatCurrency(stage.totals.spend)}
                    />
                    <MetricCard
                      title="Impressions"
                      value={formatNumber(stage.totals.impressions)}
                    />
                    <MetricCard
                      title="Clicks"
                      value={formatNumber(stage.totals.clicks)}
                    />
                    <MetricCard
                      title="CTR"
                      value={formatPercent(stage.totals.ctr)}
                    />
                    <MetricCard
                      title="CPC"
                      value={formatCurrency(stage.totals.cpc)}
                    />
                    <MetricCard
                      title="Leads"
                      value={formatNumber(stage.totals.leads)}
                    />
                    <MetricCard
                      title="Cost per Lead"
                      value={formatCurrency(stage.totals.costPerLead)}
                    />
                    <MetricCard
                      title="Reach"
                      value={formatNumber(stage.totals.reach)}
                    />
                  </div>

                  {stage.daily.length > 0 && (
                    <PerformanceChart
                      data={stage.daily}
                      lines={[
                        {
                          dataKey: "spend",
                          color: stageColors[stage.stage],
                          name: "Spend ($)",
                        },
                        {
                          dataKey: "clicks",
                          color: "#10b981",
                          name: "Clicks",
                        },
                      ]}
                      height={200}
                    />
                  )}
                </div>
              ))}

              {funnelData.every((f) => f.campaignCount === 0) && (
                <div className="text-center py-12 text-gray-500">
                  No campaigns mapped to funnel stages yet. Go to Settings to
                  configure funnel mapping.
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
