import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getDb, generateId } from "@/lib/db";
import { calculateForecast } from "@/lib/forecasting";

interface AssumptionRow {
  id: string;
  name: string;
  target_unit_sales: number;
  property_checks_per_sale: number;
  leads_per_property_check: number;
  conversion_rate: number;
  cpc_assumption: number;
  month: string;
  is_active: number;
  created_at: string;
}

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const month = searchParams.get("month");

  const db = getDb();
  let query = "SELECT * FROM forecast_assumptions WHERE is_active = 1";
  const params: unknown[] = [];
  if (month) { query += " AND month = ?"; params.push(month); }
  query += " ORDER BY month DESC";

  const assumptions = db.prepare(query).all(...params) as AssumptionRow[];

  const forecasts = assumptions.map((a) => ({
    id: a.id,
    name: a.name,
    targetUnitSales: a.target_unit_sales,
    propertyChecksPerSale: a.property_checks_per_sale,
    leadsPerPropertyCheck: a.leads_per_property_check,
    conversionRate: a.conversion_rate,
    cpcAssumption: a.cpc_assumption,
    month: a.month,
    createdAt: a.created_at,
    forecast: calculateForecast({
      targetUnitSales: a.target_unit_sales,
      propertyChecksPerSale: a.property_checks_per_sale,
      leadsPerPropertyCheck: a.leads_per_property_check,
      conversionRate: a.conversion_rate,
      cpcAssumption: a.cpc_assumption,
    }),
  }));

  return NextResponse.json(forecasts);
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const {
    name,
    targetUnitSales,
    propertyChecksPerSale,
    leadsPerPropertyCheck,
    conversionRate,
    cpcAssumption,
    month,
  } = body;

  const db = getDb();
  const id = generateId();
  db.prepare(`
    INSERT INTO forecast_assumptions
    (id, name, target_unit_sales, property_checks_per_sale, leads_per_property_check, conversion_rate, cpc_assumption, month)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, name, targetUnitSales, propertyChecksPerSale, leadsPerPropertyCheck, conversionRate, cpcAssumption, month);

  const assumption = db.prepare("SELECT * FROM forecast_assumptions WHERE id = ?").get(id);
  return NextResponse.json(assumption, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

  const db = getDb();
  db.prepare("DELETE FROM forecast_assumptions WHERE id = ?").run(id);
  return NextResponse.json({ success: true });
}
