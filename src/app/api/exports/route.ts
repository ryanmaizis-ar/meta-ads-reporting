import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getDb } from "@/lib/db";

interface CampaignRow {
  name: string;
  funnel_stage: string | null;
}

interface MetricRow {
  date: string;
  spend: number;
  impressions: number;
  reach: number;
  clicks: number;
  ctr: number;
  cpc: number;
  leads: number;
  cost_per_lead: number;
  frequency: number;
}

interface AdRow {
  name: string;
  ad_set_name: string;
  campaign_name: string;
}

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const type = searchParams.get("type") || "campaigns";
  const dateFrom = searchParams.get("dateFrom");
  const dateTo = searchParams.get("dateTo");

  const db = getDb();
  let csvContent = "";

  if (type === "campaigns") {
    const campaigns = db.prepare("SELECT * FROM campaigns").all() as (CampaignRow & { id: string })[];
    csvContent = "Campaign,Date,Spend,Impressions,Reach,Clicks,CTR,CPC,Leads,Cost Per Lead,Frequency,Funnel Stage\n";

    for (const c of campaigns) {
      let query = "SELECT * FROM campaign_daily_metrics WHERE campaign_id = ?";
      const params: unknown[] = [c.id];
      if (dateFrom && dateTo) { query += " AND date >= ? AND date <= ?"; params.push(dateFrom, dateTo); }
      query += " ORDER BY date ASC";
      const metrics = db.prepare(query).all(...params) as MetricRow[];

      for (const m of metrics) {
        csvContent += `"${c.name}",${m.date},${m.spend},${m.impressions},${m.reach},${m.clicks},${m.ctr},${m.cpc},${m.leads},${m.cost_per_lead},${m.frequency},${c.funnel_stage || ""}\n`;
      }
    }
  } else if (type === "ads") {
    const ads = db.prepare(`
      SELECT a.*, ast.name as ad_set_name, c.name as campaign_name
      FROM ads a JOIN ad_sets ast ON a.ad_set_id = ast.id JOIN campaigns c ON ast.campaign_id = c.id
    `).all() as (AdRow & { id: string })[];

    csvContent = "Ad,Ad Set,Campaign,Date,Spend,Impressions,Reach,Clicks,CTR,CPC,Leads,Cost Per Lead,Frequency\n";
    for (const ad of ads) {
      let query = "SELECT * FROM ad_daily_metrics WHERE ad_id = ?";
      const params: unknown[] = [ad.id];
      if (dateFrom && dateTo) { query += " AND date >= ? AND date <= ?"; params.push(dateFrom, dateTo); }
      query += " ORDER BY date ASC";
      const metrics = db.prepare(query).all(...params) as MetricRow[];

      for (const m of metrics) {
        csvContent += `"${ad.name}","${ad.ad_set_name}","${ad.campaign_name}",${m.date},${m.spend},${m.impressions},${m.reach},${m.clicks},${m.ctr},${m.cpc},${m.leads},${m.cost_per_lead},${m.frequency}\n`;
      }
    }
  } else if (type === "funnel") {
    const campaigns = db.prepare(
      "SELECT * FROM campaigns WHERE funnel_stage IS NOT NULL"
    ).all() as (CampaignRow & { id: string })[];

    csvContent = "Funnel Stage,Campaign,Date,Spend,Impressions,Reach,Clicks,CTR,CPC,Leads,Cost Per Lead\n";
    for (const c of campaigns) {
      let query = "SELECT * FROM campaign_daily_metrics WHERE campaign_id = ?";
      const params: unknown[] = [c.id];
      if (dateFrom && dateTo) { query += " AND date >= ? AND date <= ?"; params.push(dateFrom, dateTo); }
      query += " ORDER BY date ASC";
      const metrics = db.prepare(query).all(...params) as MetricRow[];

      for (const m of metrics) {
        csvContent += `${c.funnel_stage},"${c.name}",${m.date},${m.spend},${m.impressions},${m.reach},${m.clicks},${m.ctr},${m.cpc},${m.leads},${m.cost_per_lead}\n`;
      }
    }
  }

  return new NextResponse(csvContent, {
    headers: {
      "Content-Type": "text/csv",
      "Content-Disposition": `attachment; filename="${type}-export-${new Date().toISOString().split("T")[0]}.csv"`,
    },
  });
}
