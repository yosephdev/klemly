const Database = require("better-sqlite3");
const fs = require("fs");
const path = require("path");

const DB_PATH = process.env.DB_PATH || "./klemly.db";
let db;

function getDb() {
  if (!db) {
    db = new Database(resolveDbPath());
    db.pragma("journal_mode = WAL");
    db.pragma("foreign_keys = ON");
    initSchema(db);
  }
  return db;
}

function resolveDbPath() {
  if (DB_PATH === ":memory:") return DB_PATH;

  const resolvedPath = path.resolve(DB_PATH);
  fs.mkdirSync(path.dirname(resolvedPath), { recursive: true });
  return resolvedPath;
}

function initSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      name TEXT NOT NULL,
      plan TEXT NOT NULL DEFAULT "free",
      stripe_customer_id TEXT,
      stripe_subscription_id TEXT,
      token_version INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL DEFAULT (unixepoch())
    );

    CREATE TABLE IF NOT EXISTS websites (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      domain TEXT NOT NULL,
      api_key TEXT UNIQUE NOT NULL,
      widget_config TEXT NOT NULL DEFAULT "{}",
      created_at INTEGER NOT NULL DEFAULT (unixepoch())
    );

    CREATE TABLE IF NOT EXISTS knowledge_chunks (
      id TEXT PRIMARY KEY,
      website_id TEXT NOT NULL REFERENCES websites(id) ON DELETE CASCADE,
      source_type TEXT NOT NULL,
      source_url TEXT,
      source_name TEXT,
      content TEXT NOT NULL,
      embedding TEXT,
      token_count INTEGER,
      created_at INTEGER NOT NULL DEFAULT (unixepoch())
    );

    CREATE TABLE IF NOT EXISTS conversations (
      id TEXT PRIMARY KEY,
      website_id TEXT NOT NULL REFERENCES websites(id) ON DELETE CASCADE,
      visitor_id TEXT NOT NULL,
      lead_name TEXT,
      lead_email TEXT,
      language TEXT DEFAULT "en",
      sentiment_score INTEGER DEFAULT 50,
      status TEXT NOT NULL DEFAULT "open",
      human_takeover INTEGER DEFAULT 0,
      created_at INTEGER NOT NULL DEFAULT (unixepoch()),
      updated_at INTEGER NOT NULL DEFAULT (unixepoch())
    );

    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at INTEGER NOT NULL DEFAULT (unixepoch())
    );

    CREATE TABLE IF NOT EXISTS leads (
      id TEXT PRIMARY KEY,
      website_id TEXT NOT NULL REFERENCES websites(id) ON DELETE CASCADE,
      conversation_id TEXT REFERENCES conversations(id),
      name TEXT,
      email TEXT NOT NULL,
      captured_at INTEGER NOT NULL DEFAULT (unixepoch())
    );

    CREATE TABLE IF NOT EXISTS usage (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      month TEXT NOT NULL,
      sessions_count INTEGER DEFAULT 0,
      UNIQUE(user_id, month)
    );

    CREATE TABLE IF NOT EXISTS knowledge_gaps (
      id TEXT PRIMARY KEY,
      website_id TEXT NOT NULL REFERENCES websites(id) ON DELETE CASCADE,
      conversation_id TEXT REFERENCES conversations(id) ON DELETE SET NULL,
      question TEXT NOT NULL,
      suggested_content TEXT,
      status TEXT NOT NULL DEFAULT "open",
      created_at INTEGER NOT NULL DEFAULT (unixepoch()),
      resolved_at INTEGER
    );

    CREATE INDEX IF NOT EXISTS idx_conversations_website ON conversations(website_id);
    CREATE INDEX IF NOT EXISTS idx_conversations_site_status ON conversations(website_id, status);
    CREATE INDEX IF NOT EXISTS idx_conversations_updated ON conversations(updated_at);
    CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages(conversation_id);
    CREATE INDEX IF NOT EXISTS idx_knowledge_website ON knowledge_chunks(website_id);
    CREATE INDEX IF NOT EXISTS idx_leads_website ON leads(website_id);
    CREATE INDEX IF NOT EXISTS idx_websites_apikey ON websites(api_key);
    CREATE INDEX IF NOT EXISTS idx_gaps_website_status ON knowledge_gaps(website_id, status);
    CREATE INDEX IF NOT EXISTS idx_gaps_created ON knowledge_gaps(created_at);
  `);

  // Lazy migration: add token_version if upgrading an existing DB.
  try { db.prepare("SELECT token_version FROM users LIMIT 1").get(); }
  catch { db.exec("ALTER TABLE users ADD COLUMN token_version INTEGER NOT NULL DEFAULT 0"); }
}

module.exports = { getDb };
