"use client";

import { useEffect, useState, useCallback } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { DateRangePicker } from "@/components/ui/DateRangePicker";
import { DataTable } from "@/components/ui/DataTable";
import { PerformanceChart } from "@/components/charts/PerformanceChart";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatCurrency, formatNumber, formatPercent } from "@/lib/utils";
import { format, subDays } from "date-fns";
import { AlertTriangle } from "lucide-react";

interface AdData {
  id: string;
  name: string;
  status: string;
  campaignName: string;
  adSetName: string;
  funnelStage: string | null;
  fatigue: boolean;
  totals: {
    spend: number;
    impressions: number;
    clicks: number;
    leads: number;
    ctr: number;
    cpc: number;
    costPerLead: number;
    avgFrequency: number;
  };
  dailyMetrics: Array<{
    date: string;
    spend: number;
    clicks: number;
    ctr: number;
    frequency: number;
  }>;
}

export default function CreativePage() {
  const [dateFrom, setDateFrom] = useState(
    format(subDays(new Date(), 30), "yyyy-MM-dd")
  );
  const [dateTo, setDateTo] = useState(format(new Date(), "yyyy-MM-dd"));
  const [ads, setAds] = useState<AdData[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedAd, setSelectedAd] = useState<AdData | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/ads?dateFrom=${dateFrom}&dateTo=${dateTo}&limit=100`
      );
      const data = await res.json();
      setAds(data);
    } catch (err) {
      console.error("Failed to fetch ads:", err);
    } finally {
      setLoading(false);
    }
  }, [dateFrom, dateTo]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const bestPerformers = [...ads]
    .sort((a, b) => b.totals.ctr - a.totals.ctr)
    .slice(0, 5);

  const worstPerformers = [...ads]
    .filter((a) => a.totals.impressions > 100)
    .sort((a, b) => a.totals.ctr - b.totals.ctr)
    .slice(0, 5);

  const fatigueAds = ads.filter((a) => a.fatigue);

  const columns = [
    {
      key: "name",
      label: "Ad",
      sortable: true,
      render: (row: Record<string, unknown>) => (
        <button
          className="text-blue-600 hover:text-blue-800 text-left font-medium"
          onClick={() => setSelectedAd(row as unknown as AdData)}
        >
          {row.name as string}
        </button>
      ),
    },
    { key: "campaignName", label: "Campaign" },
    {
      key: "status",
      label: "Status",
      render: (row: Record<string, unknown>) => (
        <StatusBadge status={row.status as string} />
      ),
    },
    {
      key: "spend",
      label: "Spend",
      sortable: true,
      align: "right" as const,
      render: (row: Record<string, unknown>) =>
        formatCurrency((row.totals as AdData["totals"]).spend),
    },
    {
      key: "impressions",
      label: "Impressions",
      sortable: true,
      align: "right" as const,
      render: (row: Record<string, unknown>) =>
        formatNumber((row.totals as AdData["totals"]).impressions),
    },
    {
      key: "ctr",
      label: "CTR",
      align: "right" as const,
      render: (row: Record<string, unknown>) =>
        formatPercent((row.totals as AdData["totals"]).ctr),
    },
    {
      key: "cpc",
      label: "CPC",
      align: "right" as const,
      render: (row: Record<string, unknown>) =>
        formatCurrency((row.totals as AdData["totals"]).cpc),
    },
    {
      key: "leads",
      label: "Leads",
      align: "right" as const,
      render: (row: Record<string, unknown>) =>
        formatNumber((row.totals as AdData["totals"]).leads),
    },
    {
      key: "frequency",
      label: "Avg Freq",
      align: "right" as const,
      render: (row: Record<string, unknown>) =>
        (row.totals as AdData["totals"]).avgFrequency.toFixed(2),
    },
    {
      key: "fatigue",
      label: "Fatigue",
      render: (row: Record<string, unknown>) =>
        (row as unknown as AdData).fatigue ? (
          <span className="flex items-center gap-1 text-amber-600">
            <AlertTriangle className="w-4 h-4" /> Yes
          </span>
        ) : (
          <span className="text-gray-400">--</span>
        ),
    },
  ];

  const handleExport = () => {
    window.open(
      `/api/exports?type=ads&dateFrom=${dateFrom}&dateTo=${dateTo}`,
      "_blank"
    );
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              Creative Performance
            </h1>
            <p className="text-gray-500 mt-1">
              Identify best and least performing ads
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
            {fatigueAds.length > 0 && (
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
                <div className="flex items-center gap-2 mb-2">
                  <AlertTriangle className="w-5 h-5 text-amber-600" />
                  <h3 className="font-semibold text-amber-800">
                    Creative Fatigue Detected
                  </h3>
                </div>
                <p className="text-sm text-amber-700">
                  {fatigueAds.length} ad(s) show signs of creative fatigue
                  (rising frequency with declining CTR). Consider refreshing
                  these creatives.
                </p>
                <ul className="mt-2 space-y-1">
                  {fatigueAds.map((ad) => (
                    <li key={ad.id} className="text-sm text-amber-700">
                      &bull; {ad.name} (Freq: {ad.totals.avgFrequency.toFixed(2)})
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="card p-6">
                <h2 className="text-lg font-semibold mb-4">
                  Top Performers (by CTR)
                </h2>
                <div className="space-y-3">
                  {bestPerformers.map((ad, i) => (
                    <div
                      key={ad.id}
                      className="flex items-center justify-between py-2 border-b border-gray-100 last:border-0"
                    >
                      <div>
                        <span className="text-sm font-medium text-gray-500 mr-2">
                          #{i + 1}
                        </span>
                        <span className="text-sm font-medium">{ad.name}</span>
                      </div>
                      <span className="text-sm font-semibold text-green-600">
                        {formatPercent(ad.totals.ctr)}
                      </span>
                    </div>
                  ))}
                  {bestPerformers.length === 0 && (
                    <p className="text-gray-500 text-sm">No ads found</p>
                  )}
                </div>
              </div>

              <div className="card p-6">
                <h2 className="text-lg font-semibold mb-4">
                  Lowest Performers (by CTR)
                </h2>
                <div className="space-y-3">
                  {worstPerformers.map((ad, i) => (
                    <div
                      key={ad.id}
                      className="flex items-center justify-between py-2 border-b border-gray-100 last:border-0"
                    >
                      <div>
                        <span className="text-sm font-medium text-gray-500 mr-2">
                          #{i + 1}
                        </span>
                        <span className="text-sm font-medium">{ad.name}</span>
                      </div>
                      <span className="text-sm font-semibold text-red-600">
                        {formatPercent(ad.totals.ctr)}
                      </span>
                    </div>
                  ))}
                  {worstPerformers.length === 0 && (
                    <p className="text-gray-500 text-sm">No ads found</p>
                  )}
                </div>
              </div>
            </div>

            {selectedAd && selectedAd.dailyMetrics.length > 0 && (
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-lg font-semibold">
                    Trend: {selectedAd.name}
                  </h2>
                  <button
                    onClick={() => setSelectedAd(null)}
                    className="text-sm text-gray-500 hover:text-gray-700"
                  >
                    Clear
                  </button>
                </div>
                <PerformanceChart
                  data={selectedAd.dailyMetrics.map((m) => ({
                    date: typeof m.date === "string" ? m.date.split("T")[0] : m.date,
                    ctr: m.ctr,
                    frequency: m.frequency,
                    spend: m.spend,
                  }))}
                  lines={[
                    { dataKey: "ctr", color: "#3b82f6", name: "CTR (%)" },
                    { dataKey: "frequency", color: "#ef4444", name: "Frequency" },
                  ]}
                  height={250}
                />
              </div>
            )}

            <div>
              <h2 className="text-lg font-semibold text-gray-900 mb-3">
                All Ads
              </h2>
              <DataTable
                columns={columns}
                data={ads as unknown as Record<string, unknown>[]}
                onExport={handleExport}
                emptyMessage="No ad data found for the selected period."
              />
            </div>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
