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

interface AdRow {
  id: string;
  ad_id: string;
  name: string;
  status: string;
  thumbnail_url: string | null;
  ad_set_id: string;
  ad_set_name: string;
  campaign_name: string;
  funnel_stage: string | null;
}

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const dateFrom = searchParams.get("dateFrom");
  const dateTo = searchParams.get("dateTo");
  const sortBy = searchParams.get("sortBy") || "spend";
  const order = searchParams.get("order") || "desc";
  const limit = parseInt(searchParams.get("limit") || "50", 10);

  const db = getDb();

  const ads = db.prepare(`
    SELECT a.*,
      ast.name as ad_set_name,
      c.name as campaign_name,
      c.funnel_stage
    FROM ads a
    JOIN ad_sets ast ON a.ad_set_id = ast.id
    JOIN campaigns c ON ast.campaign_id = c.id
  `).all() as AdRow[];

  const adsWithAggregates = ads.map((ad) => {
    let metricsQuery = "SELECT * FROM ad_daily_metrics WHERE ad_id = ?";
    const metricsParams: unknown[] = [ad.id];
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
        frequency: acc.frequency + m.frequency,
      }),
      { spend: 0, impressions: 0, reach: 0, clicks: 0, leads: 0, conversions: 0, frequency: 0 }
    );

    const avgFrequency = metrics.length > 0 ? totals.frequency / metrics.length : 0;

    let fatigue = false;
    if (metrics.length >= 7) {
      const firstHalf = metrics.slice(0, Math.floor(metrics.length / 2));
      const secondHalf = metrics.slice(Math.floor(metrics.length / 2));
      const avgFreqFirst = firstHalf.reduce((s, m) => s + m.frequency, 0) / firstHalf.length;
      const avgFreqSecond = secondHalf.reduce((s, m) => s + m.frequency, 0) / secondHalf.length;
      const avgCtrFirst = firstHalf.reduce((s, m) => s + m.ctr, 0) / firstHalf.length;
      const avgCtrSecond = secondHalf.reduce((s, m) => s + m.ctr, 0) / secondHalf.length;
      if (avgFreqSecond > avgFreqFirst * 1.2 && avgCtrSecond < avgCtrFirst * 0.8) {
        fatigue = true;
      }
    }

    return {
      id: ad.id,
      adId: ad.ad_id,
      name: ad.name,
      status: ad.status,
      thumbnailUrl: ad.thumbnail_url,
      campaignName: ad.campaign_name,
      adSetName: ad.ad_set_name,
      funnelStage: ad.funnel_stage,
      totals: {
        ...totals,
        ctr: totals.impressions > 0 ? (totals.clicks / totals.impressions) * 100 : 0,
        cpc: totals.clicks > 0 ? totals.spend / totals.clicks : 0,
        costPerLead: totals.leads > 0 ? totals.spend / totals.leads : 0,
        avgFrequency,
      },
      fatigue,
      dailyMetrics: metrics,
    };
  });

  adsWithAggregates.sort((a, b) => {
    const aVal = (a.totals as Record<string, number>)[sortBy] || 0;
    const bVal = (b.totals as Record<string, number>)[sortBy] || 0;
    return order === "desc" ? bVal - aVal : aVal - bVal;
  });

  return NextResponse.json(adsWithAggregates.slice(0, limit));
}
