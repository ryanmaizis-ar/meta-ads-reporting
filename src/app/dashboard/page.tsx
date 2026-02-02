"use client";

import { useEffect, useState, useCallback } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { MetricCard } from "@/components/ui/MetricCard";
import { DateRangePicker } from "@/components/ui/DateRangePicker";
import { DataTable } from "@/components/ui/DataTable";
import { PerformanceChart } from "@/components/charts/PerformanceChart";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatCurrency, formatNumber, formatPercent } from "@/lib/utils";
import { format, subDays } from "date-fns";
import {
  DollarSign,
  Eye,
  MousePointer,
  Users,
  Target,
} from "lucide-react";

interface CampaignData {
  id: string;
  name: string;
  status: string;
  funnelStage: string | null;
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
  dailyMetrics: Array<{
    date: string;
    spend: number;
    impressions: number;
    clicks: number;
    leads: number;
  }>;
}

export default function DashboardPage() {
  const [dateFrom, setDateFrom] = useState(
    format(subDays(new Date(), 30), "yyyy-MM-dd")
  );
  const [dateTo, setDateTo] = useState(format(new Date(), "yyyy-MM-dd"));
  const [campaigns, setCampaigns] = useState<CampaignData[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/campaigns?dateFrom=${dateFrom}&dateTo=${dateTo}`
      );
      const data = await res.json();
      setCampaigns(data);
    } catch (err) {
      console.error("Failed to fetch campaigns:", err);
    } finally {
      setLoading(false);
    }
  }, [dateFrom, dateTo]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const totals = campaigns.reduce(
    (acc, c) => ({
      spend: acc.spend + c.totals.spend,
      impressions: acc.impressions + c.totals.impressions,
      reach: acc.reach + c.totals.reach,
      clicks: acc.clicks + c.totals.clicks,
      leads: acc.leads + c.totals.leads,
    }),
    { spend: 0, impressions: 0, reach: 0, clicks: 0, leads: 0 }
  );

  const overallCtr =
    totals.impressions > 0
      ? (totals.clicks / totals.impressions) * 100
      : 0;
  const overallCpc = totals.clicks > 0 ? totals.spend / totals.clicks : 0;
  const overallCpl = totals.leads > 0 ? totals.spend / totals.leads : 0;

  // Aggregate daily metrics for chart
  const dailyMap = new Map<string, { spend: number; clicks: number; leads: number; impressions: number }>();
  campaigns.forEach((c) =>
    c.dailyMetrics.forEach((m) => {
      const dateKey = typeof m.date === "string" ? m.date.split("T")[0] : m.date;
      const existing = dailyMap.get(dateKey) || {
        spend: 0,
        clicks: 0,
        leads: 0,
        impressions: 0,
      };
      dailyMap.set(dateKey, {
        spend: existing.spend + m.spend,
        clicks: existing.clicks + m.clicks,
        leads: existing.leads + m.leads,
        impressions: existing.impressions + m.impressions,
      });
    })
  );

  const chartData = Array.from(dailyMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, metrics]) => ({ date, ...metrics }));

  const columns = [
    { key: "name", label: "Campaign", sortable: true },
    {
      key: "status",
      label: "Status",
      render: (row: Record<string, unknown>) => (
        <StatusBadge status={row.status as string} />
      ),
    },
    {
      key: "funnelStage",
      label: "Funnel",
      render: (row: Record<string, unknown>) =>
        row.funnelStage ? (
          <StatusBadge status={row.funnelStage as string} />
        ) : (
          <span className="text-gray-400">--</span>
        ),
    },
    {
      key: "spend",
      label: "Spend",
      sortable: true,
      align: "right" as const,
      render: (row: Record<string, unknown>) =>
        formatCurrency((row.totals as CampaignData["totals"]).spend),
    },
    {
      key: "impressions",
      label: "Impressions",
      sortable: true,
      align: "right" as const,
      render: (row: Record<string, unknown>) =>
        formatNumber((row.totals as CampaignData["totals"]).impressions),
    },
    {
      key: "clicks",
      label: "Clicks",
      sortable: true,
      align: "right" as const,
      render: (row: Record<string, unknown>) =>
        formatNumber((row.totals as CampaignData["totals"]).clicks),
    },
    {
      key: "ctr",
      label: "CTR",
      align: "right" as const,
      render: (row: Record<string, unknown>) =>
        formatPercent((row.totals as CampaignData["totals"]).ctr),
    },
    {
      key: "cpc",
      label: "CPC",
      align: "right" as const,
      render: (row: Record<string, unknown>) =>
        formatCurrency((row.totals as CampaignData["totals"]).cpc),
    },
    {
      key: "leads",
      label: "Leads",
      sortable: true,
      align: "right" as const,
      render: (row: Record<string, unknown>) =>
        formatNumber((row.totals as CampaignData["totals"]).leads),
    },
    {
      key: "costPerLead",
      label: "CPL",
      align: "right" as const,
      render: (row: Record<string, unknown>) =>
        formatCurrency((row.totals as CampaignData["totals"]).costPerLead),
    },
  ];

  const handleExport = () => {
    window.open(
      `/api/exports?type=campaigns&dateFrom=${dateFrom}&dateTo=${dateTo}`,
      "_blank"
    );
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              Performance Dashboard
            </h1>
            <p className="text-gray-500 mt-1">
              Overview of your Meta Ads performance
            </p>
          </div>
          <DateRangePicker
            dateFrom={dateFrom}
            dateTo={dateTo}
            onChange={(from, to) => {
              setDateFrom(from);
              setDateTo(to);
            }}
          />
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <MetricCard
                title="Total Spend"
                value={formatCurrency(totals.spend)}
                icon={<DollarSign className="w-5 h-5" />}
              />
              <MetricCard
                title="Impressions"
                value={formatNumber(totals.impressions)}
                icon={<Eye className="w-5 h-5" />}
              />
              <MetricCard
                title="Clicks"
                value={formatNumber(totals.clicks)}
                icon={<MousePointer className="w-5 h-5" />}
              />
              <MetricCard
                title="Reach"
                value={formatNumber(totals.reach)}
                icon={<Users className="w-5 h-5" />}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <MetricCard
                title="CTR"
                value={formatPercent(overallCtr)}
              />
              <MetricCard
                title="CPC"
                value={formatCurrency(overallCpc)}
              />
              <MetricCard
                title="Leads"
                value={formatNumber(totals.leads)}
                icon={<Target className="w-5 h-5" />}
              />
            </div>

            {overallCpl > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-1 gap-4">
                <MetricCard
                  title="Cost per Lead"
                  value={formatCurrency(overallCpl)}
                />
              </div>
            )}

            {chartData.length > 0 && (
              <div>
                <h2 className="text-lg font-semibold text-gray-900 mb-3">
                  Performance Trends
                </h2>
                <PerformanceChart
                  data={chartData}
                  lines={[
                    { dataKey: "spend", color: "#3b82f6", name: "Spend ($)" },
                    { dataKey: "clicks", color: "#10b981", name: "Clicks" },
                    { dataKey: "leads", color: "#f59e0b", name: "Leads" },
                  ]}
                />
              </div>
            )}

            <div>
              <h2 className="text-lg font-semibold text-gray-900 mb-3">
                Campaign Performance
              </h2>
              <DataTable
                columns={columns}
                data={campaigns as unknown as Record<string, unknown>[]}
                onExport={handleExport}
                emptyMessage="No campaigns found. Connect a Meta ad account to get started."
              />
            </div>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
