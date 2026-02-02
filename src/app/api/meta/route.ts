import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getDb, generateId } from "@/lib/db";
import { validateAccessToken } from "@/lib/meta-api";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const db = getDb();
  const accounts = db.prepare(`
    SELECT ma.*,
      (SELECT COUNT(*) FROM campaigns c WHERE c.meta_account_id = ma.id) as campaign_count
    FROM meta_accounts ma ORDER BY ma.created_at DESC
  `).all() as Array<Record<string, unknown>>;

  const result = accounts.map((a) => ({
    id: a.id,
    accountId: a.account_id,
    accountName: a.account_name,
    isActive: !!a.is_active,
    lastSyncAt: a.last_sync_at,
    createdAt: a.created_at,
    _count: { campaigns: a.campaign_count },
  }));

  return NextResponse.json(result);
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const { accountId, accountName, accessToken } = body;

  if (!accountId || !accountName || !accessToken) {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
  }

  const validation = await validateAccessToken(accessToken);
  if (!validation.valid) {
    return NextResponse.json(
      { error: `Invalid access token: ${validation.error}` },
      { status: 400 }
    );
  }

  const db = getDb();
  const existing = db.prepare("SELECT id FROM meta_accounts WHERE account_id = ?").get(accountId) as { id: string } | undefined;

  if (existing) {
    db.prepare("UPDATE meta_accounts SET account_name = ?, access_token = ?, is_active = 1, updated_at = datetime('now') WHERE account_id = ?")
      .run(accountName, accessToken, accountId);
  } else {
    db.prepare("INSERT INTO meta_accounts (id, account_id, account_name, access_token) VALUES (?, ?, ?, ?)")
      .run(generateId(), accountId, accountName, accessToken);
  }

  const account = db.prepare("SELECT * FROM meta_accounts WHERE account_id = ?").get(accountId);
  return NextResponse.json(account, { status: 201 });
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
  db.prepare("DELETE FROM meta_accounts WHERE id = ?").run(id);
  return NextResponse.json({ success: true });
}
