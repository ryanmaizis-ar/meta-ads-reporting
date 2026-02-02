import Database from "better-sqlite3";
import path from "path";
import crypto from "crypto";

const DB_PATH = path.join(process.cwd(), "data", "meta-ads.db");

let _db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (!_db) {
    const fs = require("fs");
    const dir = path.dirname(DB_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

    _db = new Database(DB_PATH);
    _db.pragma("journal_mode = WAL");
    _db.pragma("foreign_keys = ON");
    initializeSchema(_db);
  }
  return _db;
}

function initializeSchema(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      name TEXT,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'analyst',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS meta_accounts (
      id TEXT PRIMARY KEY,
      account_id TEXT UNIQUE NOT NULL,
      account_name TEXT NOT NULL,
      access_token TEXT NOT NULL,
      token_expires_at TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      last_sync_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS campaigns (
      id TEXT PRIMARY KEY,
      meta_account_id TEXT NOT NULL REFERENCES meta_accounts(id) ON DELETE CASCADE,
      campaign_id TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      status TEXT NOT NULL,
      objective TEXT,
      funnel_stage TEXT,
      funnel_override INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS ad_sets (
      id TEXT PRIMARY KEY,
      campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
      ad_set_id TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      status TEXT NOT NULL,
      funnel_stage TEXT,
      funnel_override INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS ads (
      id TEXT PRIMARY KEY,
      ad_set_id TEXT NOT NULL REFERENCES ad_sets(id) ON DELETE CASCADE,
      ad_id TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      status TEXT NOT NULL,
      creative_id TEXT,
      thumbnail_url TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS campaign_daily_metrics (
      id TEXT PRIMARY KEY,
      campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
      date TEXT NOT NULL,
      spend REAL NOT NULL DEFAULT 0,
      impressions INTEGER NOT NULL DEFAULT 0,
      reach INTEGER NOT NULL DEFAULT 0,
      clicks INTEGER NOT NULL DEFAULT 0,
      ctr REAL NOT NULL DEFAULT 0,
      cpc REAL NOT NULL DEFAULT 0,
      leads INTEGER NOT NULL DEFAULT 0,
      cost_per_lead REAL NOT NULL DEFAULT 0,
      frequency REAL NOT NULL DEFAULT 0,
      conversions INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(campaign_id, date)
    );

    CREATE TABLE IF NOT EXISTS ad_set_daily_metrics (
      id TEXT PRIMARY KEY,
      ad_set_id TEXT NOT NULL REFERENCES ad_sets(id) ON DELETE CASCADE,
      date TEXT NOT NULL,
      spend REAL NOT NULL DEFAULT 0,
      impressions INTEGER NOT NULL DEFAULT 0,
      reach INTEGER NOT NULL DEFAULT 0,
      clicks INTEGER NOT NULL DEFAULT 0,
      ctr REAL NOT NULL DEFAULT 0,
      cpc REAL NOT NULL DEFAULT 0,
      leads INTEGER NOT NULL DEFAULT 0,
      cost_per_lead REAL NOT NULL DEFAULT 0,
      frequency REAL NOT NULL DEFAULT 0,
      conversions INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(ad_set_id, date)
    );

    CREATE TABLE IF NOT EXISTS ad_daily_metrics (
      id TEXT PRIMARY KEY,
      ad_id TEXT NOT NULL REFERENCES ads(id) ON DELETE CASCADE,
      date TEXT NOT NULL,
      spend REAL NOT NULL DEFAULT 0,
      impressions INTEGER NOT NULL DEFAULT 0,
      reach INTEGER NOT NULL DEFAULT 0,
      clicks INTEGER NOT NULL DEFAULT 0,
      ctr REAL NOT NULL DEFAULT 0,
      cpc REAL NOT NULL DEFAULT 0,
      leads INTEGER NOT NULL DEFAULT 0,
      cost_per_lead REAL NOT NULL DEFAULT 0,
      frequency REAL NOT NULL DEFAULT 0,
      conversions INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(ad_id, date)
    );

    CREATE TABLE IF NOT EXISTS forecast_assumptions (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      target_unit_sales INTEGER NOT NULL,
      property_checks_per_sale REAL NOT NULL,
      leads_per_property_check REAL NOT NULL,
      conversion_rate REAL NOT NULL,
      cpc_assumption REAL NOT NULL,
      month TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notes (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      date_from TEXT,
      date_to TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sync_logs (
      id TEXT PRIMARY KEY,
      meta_account_id TEXT NOT NULL REFERENCES meta_accounts(id) ON DELETE CASCADE,
      status TEXT NOT NULL,
      message TEXT,
      records_synced INTEGER NOT NULL DEFAULT 0,
      started_at TEXT NOT NULL DEFAULT (datetime('now')),
      completed_at TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_campaigns_meta_account ON campaigns(meta_account_id);
    CREATE INDEX IF NOT EXISTS idx_campaigns_funnel ON campaigns(funnel_stage);
    CREATE INDEX IF NOT EXISTS idx_ad_sets_campaign ON ad_sets(campaign_id);
    CREATE INDEX IF NOT EXISTS idx_ads_ad_set ON ads(ad_set_id);
    CREATE INDEX IF NOT EXISTS idx_campaign_metrics_date ON campaign_daily_metrics(campaign_id, date);
    CREATE INDEX IF NOT EXISTS idx_ad_set_metrics_date ON ad_set_daily_metrics(ad_set_id, date);
    CREATE INDEX IF NOT EXISTS idx_ad_metrics_date ON ad_daily_metrics(ad_id, date);
    CREATE INDEX IF NOT EXISTS idx_notes_user ON notes(user_id);
  `);
}

export function generateId(): string {
  return crypto.randomBytes(12).toString("hex");
}

export function hashPassword(password: string): string {
  return crypto.createHash("sha256").update(password).digest("hex");
}

// Seed initial users
export function seedDatabase() {
  const db = getDb();
  const existingAdmin = db
    .prepare("SELECT id FROM users WHERE email = ?")
    .get("admin@example.com");

  if (!existingAdmin) {
    const stmt = db.prepare(
      "INSERT INTO users (id, email, name, password_hash, role) VALUES (?, ?, ?, ?, ?)"
    );
    stmt.run(generateId(), "admin@example.com", "Admin User", hashPassword("admin123"), "admin");
    stmt.run(generateId(), "analyst@example.com", "Analyst User", hashPassword("analyst123"), "analyst");
    stmt.run(generateId(), "client@example.com", "Client User", hashPassword("client123"), "client");
  }
}
