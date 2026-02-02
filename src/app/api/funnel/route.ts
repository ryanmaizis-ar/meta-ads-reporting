import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getDb } from "@/lib/db";

interface CampaignRow {
  id: string;
  funnel_stage: string;
}

interface MetricRow {
  date: string;
  spend: number;
  impressions: number;
  reach: number;
  clicks: number;
  leads: number;
  conversions: number;
}

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const dateFrom = searchParams.get("dateFrom");
  const dateTo = searchParams.get("dateTo");

  const db = getDb();

  const campaigns = db.prepare(
    "SELECT * FROM campaigns WHERE funnel_stage IS NOT NULL"
  ).all() as CampaignRow[];

  const stages = ["top", "mid", "bottom"];
  const funnelData = stages.map((stage) => {
    const stageCampaigns = campaigns.filter((c) => c.funnel_stage === stage);

    const allMetrics: MetricRow[] = [];
    for (const c of stageCampaigns) {
      let query = "SELECT * FROM campaign_daily_metrics WHERE campaign_id = ?";
      const params: unknown[] = [c.id];
      if (dateFrom && dateTo) {
        query += " AND date >= ? AND date <= ?";
        params.push(dateFrom, dateTo);
      }
      query += " ORDER BY date ASC";
      const metrics = db.prepare(query).all(...params) as MetricRow[];
      allMetrics.push(...metrics);
    }

    const totals = allMetrics.reduce(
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

    const dailyMap = new Map<string, typeof totals>();
    allMetrics.forEach((m) => {
      const dateKey = m.date.split("T")[0];
      const existing = dailyMap.get(dateKey) || {
        spend: 0, impressions: 0, reach: 0, clicks: 0, leads: 0, conversions: 0,
      };
      dailyMap.set(dateKey, {
        spend: existing.spend + m.spend,
        impressions: existing.impressions + m.impressions,
        reach: existing.reach + m.reach,
        clicks: existing.clicks + m.clicks,
        leads: existing.leads + m.leads,
        conversions: existing.conversions + m.conversions,
      });
    });

    const daily = Array.from(dailyMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, metrics]) => ({ date, ...metrics }));

    return {
      stage,
      campaignCount: stageCampaigns.length,
      totals: {
        ...totals,
        ctr: totals.impressions > 0 ? (totals.clicks / totals.impressions) * 100 : 0,
        cpc: totals.clicks > 0 ? totals.spend / totals.clicks : 0,
        costPerLead: totals.leads > 0 ? totals.spend / totals.leads : 0,
      },
      daily,
    };
  });

  return NextResponse.json(funnelData);
}

export async function PUT(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role === "client") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const { campaignId, funnelStage } = body;

  if (!campaignId || !["top", "mid", "bottom", null].includes(funnelStage)) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }

  const db = getDb();
  db.prepare(
    "UPDATE campaigns SET funnel_stage = ?, funnel_override = ?, updated_at = datetime('now') WHERE id = ?"
  ).run(funnelStage, funnelStage !== null ? 1 : 0, campaignId);

  const campaign = db.prepare("SELECT * FROM campaigns WHERE id = ?").get(campaignId);
  return NextResponse.json(campaign);
}
