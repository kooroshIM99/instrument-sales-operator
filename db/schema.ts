import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const products = sqliteTable("products", {
  id: text("id").primaryKey(),
  sourceUrl: text("source_url").notNull(),
  name: text("name").notNull(),
  brand: text("brand").notNull().default("نامشخص"),
  model: text("model").notNull().default(""),
  category: text("category").notNull().default(""),
  specs: text("specs").notNull().default("{}"),
  publicPrice: integer("public_price"),
  demoPrice: integer("demo_price"),
  demoStock: integer("demo_stock").notNull().default(0),
  leadTimeDays: integer("lead_time_days").notNull().default(14),
  imageUrl: text("image_url").notNull().default(""),
  searchableText: text("searchable_text").notNull().default(""),
  embedding: text("embedding"),
  curated: integer("curated", { mode: "boolean" }).notNull().default(false),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const inquiries = sqliteTable("inquiries", {
  id: text("id").primaryKey(),
  customerName: text("customer_name").notNull(),
  company: text("company").notNull().default(""),
  phone: text("phone").notNull().default(""),
  email: text("email").notNull().default(""),
  message: text("message").notNull(),
  mode: text("mode").notNull().default("replay"),
  status: text("status").notNull().default("received"),
  confidence: integer("confidence").notNull().default(0),
  extracted: text("extracted").notNull().default("{}"),
  missing: text("missing").notNull().default("[]"),
  quoteTotal: integer("quote_total").notNull().default(0),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [index("inquiries_status_idx").on(table.status)]);

export const attachments = sqliteTable("attachments", {
  id: text("id").primaryKey(),
  inquiryId: text("inquiry_id").notNull(),
  kind: text("kind").notNull(),
  fileName: text("file_name").notNull(),
  mimeType: text("mime_type").notNull(),
  r2Key: text("r2_key").notNull(),
  size: integer("size").notNull(),
  transcript: text("transcript").notNull().default(""),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [index("attachments_inquiry_idx").on(table.inquiryId)]);

export const recommendations = sqliteTable("recommendations", {
  id: text("id").primaryKey(),
  inquiryId: text("inquiry_id").notNull(),
  productId: text("product_id").notNull(),
  tier: text("tier").notNull(),
  score: integer("score").notNull(),
  rationale: text("rationale").notNull(),
  evidence: text("evidence").notNull().default("[]"),
  approved: integer("approved", { mode: "boolean" }).notNull().default(false),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [index("recommendations_inquiry_idx").on(table.inquiryId)]);

export const quotes = sqliteTable("quotes", {
  id: text("id").primaryKey(),
  inquiryId: text("inquiry_id").notNull(),
  revision: integer("revision").notNull().default(1),
  payload: text("payload").notNull(),
  status: text("status").notNull().default("draft"),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [index("quotes_inquiry_revision_idx").on(table.inquiryId, table.revision)]);

export const timelineEvents = sqliteTable("timeline_events", {
  id: text("id").primaryKey(),
  inquiryId: text("inquiry_id").notNull(),
  type: text("type").notNull(),
  label: text("label").notNull(),
  detail: text("detail").notNull().default(""),
  actor: text("actor").notNull().default("system"),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [index("timeline_inquiry_idx").on(table.inquiryId)]);

export const agentRuns = sqliteTable("agent_runs", {
  id: text("id").primaryKey(),
  inquiryId: text("inquiry_id").notNull(),
  step: text("step").notNull(),
  mode: text("mode").notNull(),
  status: text("status").notNull(),
  latencyMs: integer("latency_ms").notNull().default(0),
  summary: text("summary").notNull().default(""),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const conversationMessages = sqliteTable("conversation_messages", {
  id: text("id").primaryKey(),
  inquiryId: text("inquiry_id").notNull(),
  role: text("role").notNull(),
  content: text("content").notNull().default(""),
  engine: text("engine").notNull().default("customer"),
  attachments: text("attachments").notNull().default("[]"),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [index("messages_inquiry_idx").on(table.inquiryId, table.createdAt)]);

export const caseStates = sqliteTable("case_states", {
  inquiryId: text("inquiry_id").primaryKey(),
  revision: integer("revision").notNull().default(0),
  sources: text("sources").notNull().default("{}"),
  lastQuestion: text("last_question").notNull().default(""),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const agentRunSteps = sqliteTable("agent_run_steps", {
  id: text("id").primaryKey(),
  runId: text("run_id").notNull(),
  inquiryId: text("inquiry_id").notNull(),
  stepIndex: integer("step_index").notNull(),
  tool: text("tool").notNull(),
  input: text("input").notNull().default("{}"),
  output: text("output").notNull().default("{}"),
  status: text("status").notNull().default("success"),
  latencyMs: integer("latency_ms").notNull().default(0),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [index("agent_steps_run_idx").on(table.runId, table.stepIndex)]);

export const agentLocks = sqliteTable("agent_locks", {
  inquiryId: text("inquiry_id").primaryKey(),
  token: text("token").notNull(),
  expiresAt: integer("expires_at").notNull(),
});
