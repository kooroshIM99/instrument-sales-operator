import { env } from "cloudflare:workers";
import { drizzle } from "drizzle-orm/d1";
import * as schema from "./schema";

let initialized = false;

const schemaStatements = [
  `CREATE TABLE IF NOT EXISTS products (id TEXT PRIMARY KEY, source_url TEXT NOT NULL, name TEXT NOT NULL, brand TEXT NOT NULL DEFAULT 'نامشخص', model TEXT NOT NULL DEFAULT '', category TEXT NOT NULL DEFAULT '', specs TEXT NOT NULL DEFAULT '{}', public_price INTEGER, demo_price INTEGER, demo_stock INTEGER NOT NULL DEFAULT 0, lead_time_days INTEGER NOT NULL DEFAULT 14, image_url TEXT NOT NULL DEFAULT '', searchable_text TEXT NOT NULL DEFAULT '', embedding TEXT, curated INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`,
  `CREATE TABLE IF NOT EXISTS inquiries (id TEXT PRIMARY KEY, customer_name TEXT NOT NULL, company TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '', email TEXT NOT NULL DEFAULT '', message TEXT NOT NULL, mode TEXT NOT NULL DEFAULT 'replay', status TEXT NOT NULL DEFAULT 'received', confidence INTEGER NOT NULL DEFAULT 0, extracted TEXT NOT NULL DEFAULT '{}', missing TEXT NOT NULL DEFAULT '[]', quote_total INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`,
  `CREATE TABLE IF NOT EXISTS attachments (id TEXT PRIMARY KEY, inquiry_id TEXT NOT NULL, kind TEXT NOT NULL, file_name TEXT NOT NULL, mime_type TEXT NOT NULL, r2_key TEXT NOT NULL, size INTEGER NOT NULL, transcript TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`,
  `CREATE TABLE IF NOT EXISTS recommendations (id TEXT PRIMARY KEY, inquiry_id TEXT NOT NULL, product_id TEXT NOT NULL, tier TEXT NOT NULL, score INTEGER NOT NULL, rationale TEXT NOT NULL, evidence TEXT NOT NULL DEFAULT '[]', approved INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`,
  `CREATE TABLE IF NOT EXISTS quotes (id TEXT PRIMARY KEY, inquiry_id TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 1, payload TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'draft', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`,
  `CREATE TABLE IF NOT EXISTS timeline_events (id TEXT PRIMARY KEY, inquiry_id TEXT NOT NULL, type TEXT NOT NULL, label TEXT NOT NULL, detail TEXT NOT NULL DEFAULT '', actor TEXT NOT NULL DEFAULT 'system', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`,
  `CREATE TABLE IF NOT EXISTS agent_runs (id TEXT PRIMARY KEY, inquiry_id TEXT NOT NULL, step TEXT NOT NULL, mode TEXT NOT NULL, status TEXT NOT NULL, latency_ms INTEGER NOT NULL DEFAULT 0, summary TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`,
  `CREATE TABLE IF NOT EXISTS conversation_messages (id TEXT PRIMARY KEY, inquiry_id TEXT NOT NULL, role TEXT NOT NULL, content TEXT NOT NULL DEFAULT '', engine TEXT NOT NULL DEFAULT 'customer', attachments TEXT NOT NULL DEFAULT '[]', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`,
  `CREATE TABLE IF NOT EXISTS case_states (inquiry_id TEXT PRIMARY KEY, revision INTEGER NOT NULL DEFAULT 0, sources TEXT NOT NULL DEFAULT '{}', last_question TEXT NOT NULL DEFAULT '', updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`,
  `CREATE TABLE IF NOT EXISTS agent_run_steps (id TEXT PRIMARY KEY, run_id TEXT NOT NULL, inquiry_id TEXT NOT NULL, step_index INTEGER NOT NULL, tool TEXT NOT NULL, input TEXT NOT NULL DEFAULT '{}', output TEXT NOT NULL DEFAULT '{}', status TEXT NOT NULL DEFAULT 'success', latency_ms INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`,
  `CREATE TABLE IF NOT EXISTS agent_locks (inquiry_id TEXT PRIMARY KEY, token TEXT NOT NULL, expires_at INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS inquiries_status_idx ON inquiries(status)`,
  `CREATE INDEX IF NOT EXISTS recommendations_inquiry_idx ON recommendations(inquiry_id)`,
  `CREATE INDEX IF NOT EXISTS timeline_inquiry_idx ON timeline_events(inquiry_id)`,
  `CREATE INDEX IF NOT EXISTS attachments_inquiry_idx ON attachments(inquiry_id)`,
  `CREATE INDEX IF NOT EXISTS quotes_inquiry_revision_idx ON quotes(inquiry_id, revision)`,
  `CREATE INDEX IF NOT EXISTS messages_inquiry_idx ON conversation_messages(inquiry_id, created_at)`,
  `CREATE INDEX IF NOT EXISTS agent_steps_run_idx ON agent_run_steps(run_id, step_index)`,
];

export async function ensureDb() {
  if (initialized) return;
  if (!env.DB) throw new Error("D1 binding DB is unavailable");
  await env.DB.batch(schemaStatements.map((statement) => env.DB.prepare(statement)));
  initialized = true;
}

export function getDb() {
  if (!env.DB) throw new Error("D1 binding DB is unavailable");
  return drizzle(env.DB, { schema });
}

export function getFilesBucket() {
  if (!env.FILES) throw new Error("R2 binding FILES is unavailable");
  return env.FILES;
}
