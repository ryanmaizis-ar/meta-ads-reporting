"use client";

import { useEffect, useState, useCallback } from "react";
import { useSession } from "next-auth/react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { format } from "date-fns";
import {
  Plus,
  Trash2,
  RefreshCw,
  Settings as SettingsIcon,
  Link,
} from "lucide-react";

interface MetaAccountData {
  id: string;
  accountId: string;
  accountName: string;
  isActive: boolean;
  lastSyncAt: string | null;
  _count: { campaigns: number };
}

interface CampaignMapping {
  id: string;
  name: string;
  funnelStage: string | null;
  funnelOverride: boolean;
}

export default function SettingsPage() {
  const { data: session } = useSession();
  const isAdmin = session?.user.role === "admin";
  const [accounts, setAccounts] = useState<MetaAccountData[]>([]);
  const [campaigns, setCampaigns] = useState<CampaignMapping[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState<string | null>(null);
  const [showAccountForm, setShowAccountForm] = useState(false);
  const [accountForm, setAccountForm] = useState({
    accountId: "",
    accountName: "",
    accessToken: "",
  });
  const [error, setError] = useState("");

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [accountsRes, campaignsRes] = await Promise.all([
        fetch("/api/meta"),
        fetch("/api/campaigns"),
      ]);
      setAccounts(await accountsRes.json());
      const campaignData = await campaignsRes.json();
      setCampaigns(
        campaignData.map((c: CampaignMapping & Record<string, unknown>) => ({
          id: c.id,
          name: c.name,
          funnelStage: c.funnelStage,
          funnelOverride: c.funnelOverride,
        }))
      );
    } catch (err) {
      console.error("Failed to fetch settings data:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleAddAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      const res = await fetch("/api/meta", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(accountForm),
      });
      if (res.ok) {
        setShowAccountForm(false);
        setAccountForm({ accountId: "", accountName: "", accessToken: "" });
        fetchData();
      } else {
        const data = await res.json();
        setError(data.error || "Failed to add account");
      }
    } catch (err) {
      setError("Failed to add account");
    }
  };

  const handleDeleteAccount = async (id: string) => {
    try {
      await fetch(`/api/meta?id=${id}`, { method: "DELETE" });
      fetchData();
    } catch (err) {
      console.error("Failed to delete account:", err);
    }
  };

  const handleSync = async (accountId: string) => {
    setSyncing(accountId);
    try {
      await fetch("/api/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accountId, days: 30 }),
      });
      fetchData();
    } catch (err) {
      console.error("Sync failed:", err);
    } finally {
      setSyncing(null);
    }
  };

  const handleFunnelChange = async (
    campaignId: string,
    funnelStage: string | null
  ) => {
    try {
      await fetch("/api/funnel", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ campaignId, funnelStage }),
      });
      setCampaigns((prev) =>
        prev.map((c) =>
          c.id === campaignId
            ? { ...c, funnelStage, funnelOverride: funnelStage !== null }
            : c
        )
      );
    } catch (err) {
      console.error("Failed to update funnel mapping:", err);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
          <p className="text-gray-500 mt-1">
            Manage ad accounts and funnel mappings
          </p>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
          </div>
        ) : (
          <>
            {/* Meta Ad Accounts */}
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold flex items-center gap-2">
                  <Link className="w-5 h-5" /> Meta Ad Accounts
                </h2>
                {isAdmin && (
                  <button
                    onClick={() => setShowAccountForm(!showAccountForm)}
                    className="btn-primary flex items-center gap-2 text-sm"
                  >
                    <Plus className="w-4 h-4" />
                    Add Account
                  </button>
                )}
              </div>

              {showAccountForm && (
                <div className="card p-6">
                  <h3 className="font-semibold mb-4">
                    Connect Meta Ad Account
                  </h3>
                  {error && (
                    <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-md text-sm mb-4">
                      {error}
                    </div>
                  )}
                  <form
                    onSubmit={handleAddAccount}
                    className="space-y-4"
                  >
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <label className="label">Account ID</label>
                        <input
                          type="text"
                          value={accountForm.accountId}
                          onChange={(e) =>
                            setAccountForm({
                              ...accountForm,
                              accountId: e.target.value,
                            })
                          }
                          className="input-field"
                          placeholder="e.g., 123456789"
                          required
                        />
                      </div>
                      <div>
                        <label className="label">Account Name</label>
                        <input
                          type="text"
                          value={accountForm.accountName}
                          onChange={(e) =>
                            setAccountForm({
                              ...accountForm,
                              accountName: e.target.value,
                            })
                          }
                          className="input-field"
                          placeholder="My Ad Account"
                          required
                        />
                      </div>
                      <div>
                        <label className="label">Access Token</label>
                        <input
                          type="password"
                          value={accountForm.accessToken}
                          onChange={(e) =>
                            setAccountForm({
                              ...accountForm,
                              accessToken: e.target.value,
                            })
                          }
                          className="input-field"
                          required
                        />
                      </div>
                    </div>
                    <button type="submit" className="btn-primary">
                      Connect Account
                    </button>
                  </form>
                </div>
              )}

              <div className="space-y-3">
                {accounts.map((account) => (
                  <div
                    key={account.id}
                    className="card p-4 flex items-center justify-between"
                  >
                    <div>
                      <h3 className="font-medium">{account.accountName}</h3>
                      <p className="text-sm text-gray-500">
                        ID: {account.accountId} &bull;{" "}
                        {account._count.campaigns} campaigns
                        {account.lastSyncAt && (
                          <>
                            {" "}
                            &bull; Last sync:{" "}
                            {format(
                              new Date(account.lastSyncAt),
                              "MMM d, yyyy HH:mm"
                            )}
                          </>
                        )}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge
                        status={account.isActive ? "ACTIVE" : "PAUSED"}
                      />
                      {isAdmin && (
                        <>
                          <button
                            onClick={() => handleSync(account.id)}
                            disabled={syncing === account.id}
                            className="btn-secondary text-sm flex items-center gap-1"
                          >
                            <RefreshCw
                              className={`w-4 h-4 ${syncing === account.id ? "animate-spin" : ""}`}
                            />
                            {syncing === account.id
                              ? "Syncing..."
                              : "Sync"}
                          </button>
                          <button
                            onClick={() => handleDeleteAccount(account.id)}
                            className="text-gray-400 hover:text-red-600"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
                {accounts.length === 0 && (
                  <p className="text-gray-500 text-center py-8">
                    No ad accounts connected yet.
                  </p>
                )}
              </div>
            </section>

            {/* Funnel Mapping */}
            <section className="space-y-4">
              <h2 className="text-lg font-semibold flex items-center gap-2">
                <SettingsIcon className="w-5 h-5" /> Funnel Mapping
              </h2>
              <p className="text-sm text-gray-500">
                Assign campaigns to funnel stages. Auto-mapping is based on
                campaign name patterns. Use the dropdown to override.
              </p>

              <div className="card overflow-hidden">
                <table className="w-full">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-200">
                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">
                        Campaign
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">
                        Current Stage
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">
                        Override
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">
                        Assign Stage
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {campaigns.map((campaign) => (
                      <tr key={campaign.id} className="hover:bg-gray-50">
                        <td className="px-4 py-3 text-sm font-medium">
                          {campaign.name}
                        </td>
                        <td className="px-4 py-3">
                          {campaign.funnelStage ? (
                            <StatusBadge status={campaign.funnelStage} />
                          ) : (
                            <span className="text-gray-400 text-sm">
                              Unmapped
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-sm">
                          {campaign.funnelOverride ? (
                            <span className="text-blue-600">Manual</span>
                          ) : (
                            <span className="text-gray-400">Auto</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <select
                            value={campaign.funnelStage || ""}
                            onChange={(e) =>
                              handleFunnelChange(
                                campaign.id,
                                e.target.value || null
                              )
                            }
                            className="input-field text-sm py-1"
                            disabled={!isAdmin && session?.user.role === "client"}
                          >
                            <option value="">None</option>
                            <option value="top">Top Funnel</option>
                            <option value="mid">Mid Funnel</option>
                            <option value="bottom">Bottom Funnel</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                    {campaigns.length === 0 && (
                      <tr>
                        <td
                          colSpan={4}
                          className="px-4 py-8 text-center text-gray-500"
                        >
                          No campaigns found. Sync an ad account first.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
