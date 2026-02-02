import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getDb, generateId } from "@/lib/db";
import {
  fetchCampaigns,
  fetchAdSets,
  fetchAds,
  fetchCampaignInsights,
  fetchAdSetInsights,
  fetchAdInsights,
  parseLeadsFromActions,
  inferFunnelStage,
} from "@/lib/meta-api";
import { format, subDays } from "date-fns";

interface AccountRow {
  id: string;
  account_id: string;
  access_token: string;
}

interface CampaignRow {
  id: string;
  funnel_override: number;
}

interface AdSetRow {
  id: string;
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const { accountId, days = 30 } = body;

  const db = getDb();
  const account = db.prepare("SELECT * FROM meta_accounts WHERE id = ?").get(accountId) as AccountRow | undefined;

  if (!account) {
    return NextResponse.json({ error: "Account not found" }, { status: 404 });
  }

  const syncLogId = generateId();
  db.prepare("INSERT INTO sync_logs (id, meta_account_id, status) VALUES (?, ?, 'in_progress')")
    .run(syncLogId, account.id);

  try {
    const dateTo = format(new Date(), "yyyy-MM-dd");
    const dateFrom = format(subDays(new Date(), days), "yyyy-MM-dd");
    let recordsSynced = 0;

    // Fetch and sync campaigns
    const metaCampaigns = await fetchCampaigns({
      accessToken: account.access_token,
      accountId: account.account_id,
    });

    for (const mc of metaCampaigns) {
      const existing = db.prepare("SELECT * FROM campaigns WHERE campaign_id = ?").get(mc.id) as CampaignRow | undefined;

      let campaignDbId: string;
      if (existing) {
        db.prepare("UPDATE campaigns SET name = ?, status = ?, objective = ?, updated_at = datetime('now') WHERE campaign_id = ?")
          .run(mc.name, mc.status, mc.objective, mc.id);
        campaignDbId = existing.id;

        if (!existing.funnel_override) {
          const inferred = inferFunnelStage(mc.name);
          if (inferred) {
            db.prepare("UPDATE campaigns SET funnel_stage = ? WHERE id = ?").run(inferred, campaignDbId);
          }
        }
      } else {
        campaignDbId = generateId();
        db.prepare("INSERT INTO campaigns (id, meta_account_id, campaign_id, name, status, objective, funnel_stage) VALUES (?, ?, ?, ?, ?, ?, ?)")
          .run(campaignDbId, account.id, mc.id, mc.name, mc.status, mc.objective, inferFunnelStage(mc.name));
      }

      const insights = await fetchCampaignInsights(mc.id, account.access_token, dateFrom, dateTo);
      for (const insight of insights) {
        const leads = parseLeadsFromActions(insight.actions);
        const spend = parseFloat(insight.spend || "0");
        const metricId = generateId();
        db.prepare(`
          INSERT INTO campaign_daily_metrics (id, campaign_id, date, spend, impressions, reach, clicks, ctr, cpc, leads, cost_per_lead, frequency)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(campaign_id, date) DO UPDATE SET
            spend=excluded.spend, impressions=excluded.impressions, reach=excluded.reach,
            clicks=excluded.clicks, ctr=excluded.ctr, cpc=excluded.cpc,
            leads=excluded.leads, cost_per_lead=excluded.cost_per_lead, frequency=excluded.frequency
        `).run(
          metricId, campaignDbId, insight.date_start, spend,
          parseInt(insight.impressions || "0", 10), parseInt(insight.reach || "0", 10),
          parseInt(insight.clicks || "0", 10), parseFloat(insight.ctr || "0"),
          parseFloat(insight.cpc || "0"), leads,
          leads > 0 ? spend / leads : 0, parseFloat(insight.frequency || "0")
        );
        recordsSynced++;
      }
    }

    // Fetch and sync ad sets
    const metaAdSets = await fetchAdSets({
      accessToken: account.access_token,
      accountId: account.account_id,
    });

    for (const mas of metaAdSets) {
      const campaign = db.prepare("SELECT id FROM campaigns WHERE campaign_id = ?").get(mas.campaign_id) as { id: string } | undefined;
      if (!campaign) continue;

      const existingAdSet = db.prepare("SELECT id FROM ad_sets WHERE ad_set_id = ?").get(mas.id) as AdSetRow | undefined;
      let adSetDbId: string;
      if (existingAdSet) {
        db.prepare("UPDATE ad_sets SET name = ?, status = ?, updated_at = datetime('now') WHERE ad_set_id = ?")
          .run(mas.name, mas.status, mas.id);
        adSetDbId = existingAdSet.id;
      } else {
        adSetDbId = generateId();
        db.prepare("INSERT INTO ad_sets (id, campaign_id, ad_set_id, name, status, funnel_stage) VALUES (?, ?, ?, ?, ?, ?)")
          .run(adSetDbId, campaign.id, mas.id, mas.name, mas.status, inferFunnelStage(mas.name));
      }

      const adSetInsights = await fetchAdSetInsights(mas.id, account.access_token, dateFrom, dateTo);
      for (const insight of adSetInsights) {
        const leads = parseLeadsFromActions(insight.actions);
        const spend = parseFloat(insight.spend || "0");
        db.prepare(`
          INSERT INTO ad_set_daily_metrics (id, ad_set_id, date, spend, impressions, reach, clicks, ctr, cpc, leads, cost_per_lead, frequency)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(ad_set_id, date) DO UPDATE SET
            spend=excluded.spend, impressions=excluded.impressions, reach=excluded.reach,
            clicks=excluded.clicks, ctr=excluded.ctr, cpc=excluded.cpc,
            leads=excluded.leads, cost_per_lead=excluded.cost_per_lead, frequency=excluded.frequency
        `).run(
          generateId(), adSetDbId, insight.date_start, spend,
          parseInt(insight.impressions || "0", 10), parseInt(insight.reach || "0", 10),
          parseInt(insight.clicks || "0", 10), parseFloat(insight.ctr || "0"),
          parseFloat(insight.cpc || "0"), leads,
          leads > 0 ? spend / leads : 0, parseFloat(insight.frequency || "0")
        );
        recordsSynced++;
      }
    }

    // Fetch and sync ads
    const metaAds = await fetchAds({
      accessToken: account.access_token,
      accountId: account.account_id,
    });

    for (const ma of metaAds) {
      const adSet = db.prepare("SELECT id FROM ad_sets WHERE ad_set_id = ?").get(ma.adset_id) as AdSetRow | undefined;
      if (!adSet) continue;

      const existingAd = db.prepare("SELECT id FROM ads WHERE ad_id = ?").get(ma.id) as { id: string } | undefined;
      let adDbId: string;
      if (existingAd) {
        db.prepare("UPDATE ads SET name = ?, status = ?, creative_id = ?, thumbnail_url = ?, updated_at = datetime('now') WHERE ad_id = ?")
          .run(ma.name, ma.status, ma.creative?.id || null, ma.creative?.thumbnail_url || null, ma.id);
        adDbId = existingAd.id;
      } else {
        adDbId = generateId();
        db.prepare("INSERT INTO ads (id, ad_set_id, ad_id, name, status, creative_id, thumbnail_url) VALUES (?, ?, ?, ?, ?, ?, ?)")
          .run(adDbId, adSet.id, ma.id, ma.name, ma.status, ma.creative?.id || null, ma.creative?.thumbnail_url || null);
      }

      const adInsights = await fetchAdInsights(ma.id, account.access_token, dateFrom, dateTo);
      for (const insight of adInsights) {
        const leads = parseLeadsFromActions(insight.actions);
        const spend = parseFloat(insight.spend || "0");
        db.prepare(`
          INSERT INTO ad_daily_metrics (id, ad_id, date, spend, impressions, reach, clicks, ctr, cpc, leads, cost_per_lead, frequency)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(ad_id, date) DO UPDATE SET
            spend=excluded.spend, impressions=excluded.impressions, reach=excluded.reach,
            clicks=excluded.clicks, ctr=excluded.ctr, cpc=excluded.cpc,
            leads=excluded.leads, cost_per_lead=excluded.cost_per_lead, frequency=excluded.frequency
        `).run(
          generateId(), adDbId, insight.date_start, spend,
          parseInt(insight.impressions || "0", 10), parseInt(insight.reach || "0", 10),
          parseInt(insight.clicks || "0", 10), parseFloat(insight.ctr || "0"),
          parseFloat(insight.cpc || "0"), leads,
          leads > 0 ? spend / leads : 0, parseFloat(insight.frequency || "0")
        );
        recordsSynced++;
      }
    }

    db.prepare("UPDATE sync_logs SET status = 'success', records_synced = ?, completed_at = datetime('now') WHERE id = ?")
      .run(recordsSynced, syncLogId);
    db.prepare("UPDATE meta_accounts SET last_sync_at = datetime('now') WHERE id = ?")
      .run(account.id);

    return NextResponse.json({ success: true, recordsSynced });
  } catch (error) {
    db.prepare("UPDATE sync_logs SET status = 'error', message = ?, completed_at = datetime('now') WHERE id = ?")
      .run(error instanceof Error ? error.message : "Unknown error", syncLogId);

    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Sync failed" },
      { status: 500 }
    );
  }
}
