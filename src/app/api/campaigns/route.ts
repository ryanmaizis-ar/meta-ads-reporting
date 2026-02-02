import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getDb } from "@/lib/db";

interface MetricRow {
  date: string;
  spend: number;
  impressions: number;
  reach: number;
  clicks: number;
  leads: number;
  conversions: number;
  ctr: number;
  cpc: number;
  cost_per_lead: number;
  frequency: number;
}

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const accountId = searchParams.get("accountId");
  const dateFrom = searchParams.get("dateFrom");
  const dateTo = searchParams.get("dateTo");
  const funnelStage = searchParams.get("funnelStage");

  const db = getDb();

  let campaignQuery = "SELECT * FROM campaigns WHERE 1=1";
  const campaignParams: unknown[] = [];
  if (accountId) { campaignQuery += " AND meta_account_id = ?"; campaignParams.push(accountId); }
  if (funnelStage) { campaignQuery += " AND funnel_stage = ?"; campaignParams.push(funnelStage); }
  campaignQuery += " ORDER BY name ASC";

  const campaigns = db.prepare(campaignQuery).all(...campaignParams) as Array<Record<string, unknown>>;

  const campaignsWithAggregates = campaigns.map((campaign) => {
    let metricsQuery = "SELECT * FROM campaign_daily_metrics WHERE campaign_id = ?";
    const metricsParams: unknown[] = [campaign.id];
    if (dateFrom && dateTo) {
      metricsQuery += " AND date >= ? AND date <= ?";
      metricsParams.push(dateFrom, dateTo);
    }
    metricsQuery += " ORDER BY date ASC";

    const metrics = db.prepare(metricsQuery).all(...metricsParams) as MetricRow[];

    const totals = metrics.reduce(
      (acc, m) => ({
        spend: acc.spend + m.spend,
        impressions: acc.impressions + m.impressions,
        reach: acc.reach + m.reach,
        clicks: acc.clicks + m.clicks,
        leads: acc.leads + m.leads,
        conversions: acc.conversions + m.conversions,
      }),
      { spend: 0, impressions: 0, reach: 0, clicks: 0, leads: 0, conversions: 0 }
    );

    return {
      id: campaign.id,
      campaignId: campaign.campaign_id,
      name: campaign.name,
      status: campaign.status,
      objective: campaign.objective,
      funnelStage: campaign.funnel_stage,
      funnelOverride: !!campaign.funnel_override,
      totals: {
        ...totals,
        ctr: totals.impressions > 0 ? (totals.clicks / totals.impressions) * 100 : 0,
        cpc: totals.clicks > 0 ? totals.spend / totals.clicks : 0,
        costPerLead: totals.leads > 0 ? totals.spend / totals.leads : 0,
      },
      dailyMetrics: metrics,
    };
  });

  return NextResponse.json(campaignsWithAggregates);
}
