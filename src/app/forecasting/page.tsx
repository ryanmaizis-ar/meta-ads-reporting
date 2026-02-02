"use client";

import { useEffect, useState, useCallback } from "react";
import { useSession } from "next-auth/react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { MetricCard } from "@/components/ui/MetricCard";
import { TargetProgressChart } from "@/components/charts/TargetProgressChart";
import { formatCurrency, formatNumber } from "@/lib/utils";
import { format } from "date-fns";
import { Calculator, Target, DollarSign, Users, MousePointer } from "lucide-react";

interface ForecastData {
  id: string;
  name: string;
  targetUnitSales: number;
  propertyChecksPerSale: number;
  leadsPerPropertyCheck: number;
  conversionRate: number;
  cpcAssumption: number;
  month: string;
  forecast: {
    requiredLeads: number;
    requiredPropertyChecks: number;
    requiredTraffic: number;
    estimatedAdSpend: number;
  };
}

export default function ForecastingPage() {
  const { data: session } = useSession();
  const [forecasts, setForecasts] = useState<ForecastData[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);

  const [form, setForm] = useState({
    name: "",
    targetUnitSales: 10,
    propertyChecksPerSale: 3,
    leadsPerPropertyCheck: 5,
    conversionRate: 2,
    cpcAssumption: 1.5,
    month: format(new Date(), "yyyy-MM"),
  });

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/forecasts");
      const data = await res.json();
      setForecasts(data);
    } catch (err) {
      console.error("Failed to fetch forecasts:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/forecasts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          month: `${form.month}-01`,
        }),
      });
      if (res.ok) {
        setShowForm(false);
        fetchData();
      }
    } catch (err) {
      console.error("Failed to create forecast:", err);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await fetch(`/api/forecasts?id=${id}`, { method: "DELETE" });
      fetchData();
    } catch (err) {
      console.error("Failed to delete forecast:", err);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              Forecasting & Targets
            </h1>
            <p className="text-gray-500 mt-1">
              Plan and track against business goals
            </p>
          </div>
          {session?.user.role === "admin" && (
            <button
              onClick={() => setShowForm(!showForm)}
              className="btn-primary"
            >
              {showForm ? "Cancel" : "New Forecast"}
            </button>
          )}
        </div>

        {showForm && (
          <div className="card p-6">
            <h2 className="text-lg font-semibold mb-4">
              Create Forecast Assumptions
            </h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="label">Forecast Name</label>
                  <input
                    type="text"
                    value={form.name}
                    onChange={(e) =>
                      setForm({ ...form, name: e.target.value })
                    }
                    className="input-field"
                    required
                  />
                </div>
                <div>
                  <label className="label">Month</label>
                  <input
                    type="month"
                    value={form.month}
                    onChange={(e) =>
                      setForm({ ...form, month: e.target.value })
                    }
                    className="input-field"
                    required
                  />
                </div>
                <div>
                  <label className="label">Target Unit Sales</label>
                  <input
                    type="number"
                    value={form.targetUnitSales}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        targetUnitSales: parseInt(e.target.value, 10),
                      })
                    }
                    className="input-field"
                    min="1"
                    required
                  />
                </div>
                <div>
                  <label className="label">Property Checks per Sale</label>
                  <input
                    type="number"
                    step="0.1"
                    value={form.propertyChecksPerSale}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        propertyChecksPerSale: parseFloat(e.target.value),
                      })
                    }
                    className="input-field"
                    min="0.1"
                    required
                  />
                </div>
                <div>
                  <label className="label">Leads per Property Check</label>
                  <input
                    type="number"
                    step="0.1"
                    value={form.leadsPerPropertyCheck}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        leadsPerPropertyCheck: parseFloat(e.target.value),
                      })
                    }
                    className="input-field"
                    min="0.1"
                    required
                  />
                </div>
                <div>
                  <label className="label">Conversion Rate (%)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={form.conversionRate}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        conversionRate: parseFloat(e.target.value),
                      })
                    }
                    className="input-field"
                    min="0.01"
                    required
                  />
                </div>
                <div>
                  <label className="label">CPC Assumption ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={form.cpcAssumption}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        cpcAssumption: parseFloat(e.target.value),
                      })
                    }
                    className="input-field"
                    min="0.01"
                    required
                  />
                </div>
              </div>
              <button type="submit" className="btn-primary">
                Create Forecast
              </button>
            </form>
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
          </div>
        ) : (
          <div className="space-y-6">
            {forecasts.map((forecast) => (
              <div key={forecast.id} className="card p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-semibold">{forecast.name}</h2>
                    <p className="text-sm text-gray-500">
                      {format(new Date(forecast.month), "MMMM yyyy")}
                    </p>
                  </div>
                  {session?.user.role === "admin" && (
                    <button
                      onClick={() => handleDelete(forecast.id)}
                      className="text-sm text-red-600 hover:text-red-800"
                    >
                      Delete
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <MetricCard
                    title="Required Leads"
                    value={formatNumber(forecast.forecast.requiredLeads)}
                    icon={<Target className="w-5 h-5" />}
                  />
                  <MetricCard
                    title="Required Property Checks"
                    value={formatNumber(
                      forecast.forecast.requiredPropertyChecks
                    )}
                    icon={<Users className="w-5 h-5" />}
                  />
                  <MetricCard
                    title="Required Traffic"
                    value={formatNumber(forecast.forecast.requiredTraffic)}
                    icon={<MousePointer className="w-5 h-5" />}
                  />
                  <MetricCard
                    title="Estimated Ad Spend"
                    value={formatCurrency(forecast.forecast.estimatedAdSpend)}
                    icon={<DollarSign className="w-5 h-5" />}
                  />
                </div>

                <div className="bg-gray-50 rounded-lg p-4">
                  <h3 className="text-sm font-semibold text-gray-600 mb-3 flex items-center gap-2">
                    <Calculator className="w-4 h-4" /> Assumptions
                  </h3>
                  <div className="grid grid-cols-2 md:grid-cols-5 gap-4 text-sm">
                    <div>
                      <p className="text-gray-500">Target Sales</p>
                      <p className="font-medium">
                        {forecast.targetUnitSales}
                      </p>
                    </div>
                    <div>
                      <p className="text-gray-500">Checks/Sale</p>
                      <p className="font-medium">
                        {forecast.propertyChecksPerSale}
                      </p>
                    </div>
                    <div>
                      <p className="text-gray-500">Leads/Check</p>
                      <p className="font-medium">
                        {forecast.leadsPerPropertyCheck}
                      </p>
                    </div>
                    <div>
                      <p className="text-gray-500">Conv. Rate</p>
                      <p className="font-medium">
                        {forecast.conversionRate}%
                      </p>
                    </div>
                    <div>
                      <p className="text-gray-500">CPC</p>
                      <p className="font-medium">
                        {formatCurrency(forecast.cpcAssumption)}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            ))}

            {forecasts.length === 0 && (
              <div className="text-center py-12 text-gray-500">
                No forecasts created yet. Click &quot;New Forecast&quot; to get
                started.
              </div>
            )}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
