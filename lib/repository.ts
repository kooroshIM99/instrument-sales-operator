import { and, desc, eq, lt, sql } from "drizzle-orm";
import { ensureDb, getDb } from "@/db";
import { agentLocks, agentRuns, agentRunSteps, attachments, caseStates, conversationMessages, inquiries, products, quotes, recommendations, timelineEvents } from "@/db/schema";
import type { ConversationMessage, ExtractedRequirement, InquiryDetail, InquiryStatus, QuotePayload, Recommendation, RequirementField, RequirementSource } from "@/lib/domain";
import { safeJson } from "@/lib/format";
import { ensureCatalogSeeded } from "@/lib/catalog/server";

const blankRequirement: ExtractedRequirement = {
  productType: "تجهیز ابزار دقیق",
  brand: null,
  model: null,
  quantity: null,
  pressureRange: null,
  outputSignal: null,
  processConnection: null,
  hazardousArea: null,
  medium: null,
  deliveryCity: null,
  deliveryDeadline: null,
  notes: [],
};

export async function addTimeline(inquiryId: string, type: string, label: string, detail = "", actor = "system") {
  await ensureDb();
  await getDb().insert(timelineEvents).values({ id: crypto.randomUUID(), inquiryId, type, label, detail, actor });
}

export async function seedDemoInquiries(force = false) {
  await ensureCatalogSeeded();
  const db = getDb();
  const count = await db.select({ count: sql<number>`count(*)` }).from(inquiries);
  if (!force && Number(count[0]?.count ?? 0) > 0) return;
  if (force) {
    await db.delete(agentLocks);
    await db.delete(agentRunSteps);
    await db.delete(conversationMessages);
    await db.delete(caseStates);
    await db.delete(agentRuns);
    await db.delete(attachments);
    await db.delete(recommendations);
    await db.delete(quotes);
    await db.delete(timelineEvents);
    await db.delete(inquiries);
  }
  const seeds = [
    {
      id: "inq-demo-a10",
      customerName: "علی رضایی",
      company: "صنایع هیدرولیک پارس",
      phone: "۰۹۱۲ ۸۸۸ ۴۳۲۱",
      email: "procurement@pars-hydraulic.example",
      message: "سه عدد ترانسمیتر فشار WIKA مدل A-10 برای یونیت هیدرولیک در محل غیرخطرناک می‌خواهم؛ رنج ۰ تا ۲۵۰ بار، خروجی ۴ تا ۲۰ میلی‌آمپر، اتصال ۱/۴ NPT، تحویل تهران حداکثر یک هفته.",
      mode: "replay",
      status: "awaiting_approval",
      confidence: 94,
      extracted: JSON.stringify({ ...blankRequirement, productType: "ترانسمیتر فشار", brand: "WIKA", model: "A-10", quantity: 3, pressureRange: "۲۵۰ بار", outputSignal: "۴ تا ۲۰ میلی‌آمپر", processConnection: "1/4 NPT", hazardousArea: false, medium: "روغن هیدرولیک", deliveryCity: "تهران", deliveryDeadline: "یک هفته", notes: ["عکس پلاک تجهیز قبلی دریافت شده"] }),
      missing: JSON.stringify([]),
      quoteTotal: 0,
    },
    {
      id: "inq-demo-ambiguous",
      customerName: "مهدی کرمی",
      company: "پالایش انرژی جنوب",
      phone: "۰۹۳۵ ۱۲۲ ۷۸۸۰",
      email: "",
      message: "برای خط گاز یک ترانسمیتر فشار ضدانفجار ۴۰۰ بار لازم داریم. لطفاً سریع قیمت بدهید.",
      mode: "replay",
      status: "needs_info",
      confidence: 68,
      extracted: JSON.stringify({ ...blankRequirement, productType: "ترانسمیتر فشار", quantity: 1, pressureRange: "۴۰۰ بار", hazardousArea: true, medium: "گاز" }),
      missing: JSON.stringify(["سیگنال خروجی مدنظر چیست؟", "نوع اتصال فرایندی چیست؟", "مقصد تحویل کدام شهر است؟"]),
      quoteTotal: 0,
    },
    {
      id: "inq-demo-no-match",
      customerName: "سارا احمدی",
      company: "فولاد آریا",
      phone: "۰۹۱۰ ۴۵۱ ۹۹۱۲",
      email: "",
      message: "ترانسمیتر فشار دیجیتال با پروتکل خاص، رنج ۳۰۰۰ بار و گواهی دریایی می‌خواهیم.",
      mode: "replay",
      status: "needs_info",
      confidence: 31,
      extracted: JSON.stringify({ ...blankRequirement, productType: "ترانسمیتر فشار", quantity: 1, pressureRange: "۳۰۰۰ بار", notes: ["گواهی دریایی الزامی است"] }),
      missing: JSON.stringify(["پروتکل دقیق ارتباطی چیست؟", "استاندارد گواهی دریایی را مشخص می‌کنید؟"]),
      quoteTotal: 0,
    },
  ];
  await db.insert(inquiries).values(seeds);
  for (const seed of seeds) {
    await db.insert(caseStates).values({ inquiryId: seed.id, revision: 0, sources: "{}", lastQuestion: "" }).onConflictDoNothing();
    await appendConversationMessage(seed.id, "user", seed.message, "customer");
    await addTimeline(seed.id, "received", "درخواست مشتری دریافت شد", seed.message, "customer");
    await addTimeline(seed.id, "analysis", "مشخصات فنی استخراج شد", "فیلدهای قطعی از متن درخواست جدا شدند.", "agent");
  }
}

export async function listInquiries() {
  await seedDemoInquiries();
  return getDb().select().from(inquiries).orderBy(desc(inquiries.createdAt));
}

export async function createInquiry(input: {
  customerName: string;
  company?: string;
  phone?: string;
  email?: string;
  message: string;
  mode: "live" | "replay";
}) {
  await ensureCatalogSeeded();
  const id = `inq-${crypto.randomUUID()}`;
  await getDb().insert(inquiries).values({
    id,
    customerName: input.customerName,
    company: input.company ?? "",
    phone: input.phone ?? "",
    email: input.email ?? "",
    message: input.message,
    mode: input.mode,
    status: "received",
    extracted: JSON.stringify(blankRequirement),
    missing: "[]",
  });
  await getDb().insert(caseStates).values({ inquiryId: id, revision: 0, sources: "{}", lastQuestion: "" });
  await addTimeline(id, "received", "درخواست مشتری دریافت شد", input.message, "customer");
  return id;
}

export async function addAttachmentRecord(input: { inquiryId: string; kind: string; fileName: string; mimeType: string; r2Key: string; size: number; transcript?: string }) {
  const id = crypto.randomUUID();
  await getDb().insert(attachments).values({ id, transcript: "", ...input });
  return id;
}

export async function setAttachmentTranscript(id: string, transcript: string) {
  await getDb().update(attachments).set({ transcript }).where(eq(attachments.id, id));
}

export async function getAttachmentRows(inquiryId: string) {
  await ensureDb();
  return getDb().select().from(attachments).where(eq(attachments.inquiryId, inquiryId));
}

export async function getAttachmentRowsByIds(inquiryId: string, ids: string[]) {
  const rows = await getAttachmentRows(inquiryId);
  const allowed = new Set(ids);
  return rows.filter((row) => allowed.has(row.id));
}

export async function appendConversationMessage(inquiryId: string, role: "user" | "assistant", content: string, engine: "customer" | "live" | "system", attachmentIds: string[] = []) {
  const id = crypto.randomUUID();
  await ensureDb();
  await getDb().insert(conversationMessages).values({ id, inquiryId, role, content, engine, attachments: JSON.stringify(attachmentIds) });
  return id;
}

export async function getConversationMessages(inquiryId: string, limit = 20): Promise<ConversationMessage[]> {
  await ensureDb();
  const rows = await getDb().select().from(conversationMessages).where(eq(conversationMessages.inquiryId, inquiryId)).orderBy(desc(conversationMessages.createdAt)).limit(limit);
  return rows.reverse().map((row) => ({ ...row, role: row.role as ConversationMessage["role"], engine: row.engine as ConversationMessage["engine"], attachments: safeJson<string[]>(row.attachments, []) }));
}

export async function getCaseState(inquiryId: string) {
  await ensureDb();
  const db = getDb();
  await db.insert(caseStates).values({ inquiryId, revision: 0, sources: "{}", lastQuestion: "" }).onConflictDoNothing();
  const [row] = await db.select().from(caseStates).where(eq(caseStates.inquiryId, inquiryId)).limit(1);
  return {
    revision: row?.revision ?? 0,
    sources: safeJson<Partial<Record<RequirementField, RequirementSource>>>(row?.sources ?? "{}", {}),
    lastQuestion: row?.lastQuestion ?? "",
  };
}

export async function saveCaseProjection(inquiryId: string, input: { expectedRevision: number; status: InquiryStatus; confidence: number; extracted: ExtractedRequirement; missing: string[]; sources: Partial<Record<RequirementField, RequirementSource>>; lastQuestion: string }) {
  const db = getDb();
  const updated = await db.update(caseStates).set({ revision: input.expectedRevision + 1, sources: JSON.stringify(input.sources), lastQuestion: input.lastQuestion, updatedAt: new Date().toISOString() }).where(and(eq(caseStates.inquiryId, inquiryId), eq(caseStates.revision, input.expectedRevision))).returning({ revision: caseStates.revision });
  if (!updated.length) throw new Error("این پرونده هم‌زمان در تب دیگری تغییر کرده است؛ دوباره تلاش کنید.");
  await updateInquiryAnalysis(inquiryId, { status: input.status, confidence: input.confidence, extracted: input.extracted, missing: input.missing });
  return updated[0].revision;
}

export async function acquireAgentLock(inquiryId: string) {
  await ensureDb();
  const db = getDb();
  const now = Date.now();
  await db.delete(agentLocks).where(and(eq(agentLocks.inquiryId, inquiryId), lt(agentLocks.expiresAt, now)));
  const token = crypto.randomUUID();
  const inserted = await db.insert(agentLocks).values({ inquiryId, token, expiresAt: now + 45_000 }).onConflictDoNothing().returning({ token: agentLocks.token });
  if (!inserted.length) throw new Error("عامل هنوز در حال پردازش پیام قبلی است؛ چند لحظه دیگر تلاش کنید.");
  return token;
}

export async function releaseAgentLock(inquiryId: string, token: string) {
  await getDb().delete(agentLocks).where(and(eq(agentLocks.inquiryId, inquiryId), eq(agentLocks.token, token)));
}

export async function logAgentStep(input: { runId: string; inquiryId: string; stepIndex: number; tool: string; args: unknown; output: unknown; status?: string; latencyMs: number }) {
  await getDb().insert(agentRunSteps).values({ id: crypto.randomUUID(), runId: input.runId, inquiryId: input.inquiryId, stepIndex: input.stepIndex, tool: input.tool, input: JSON.stringify(input.args), output: JSON.stringify(input.output), status: input.status ?? "success", latencyMs: input.latencyMs });
}

export async function updateInquiryAnalysis(id: string, input: { status: InquiryStatus; confidence: number; extracted: ExtractedRequirement; missing: string[]; message?: string }) {
  await getDb()
    .update(inquiries)
    .set({ status: input.status, confidence: input.confidence, extracted: JSON.stringify(input.extracted), missing: JSON.stringify(input.missing), ...(input.message ? { message: input.message } : {}), updatedAt: new Date().toISOString() })
    .where(eq(inquiries.id, id));
}

export async function logAgentRun(inquiryId: string, step: string, mode: string, status: string, latencyMs: number, summary: string) {
  await getDb().insert(agentRuns).values({ id: crypto.randomUUID(), inquiryId, step, mode, status, latencyMs, summary });
}

export async function replaceRecommendations(inquiryId: string, values: Recommendation[]) {
  const db = getDb();
  await db.delete(recommendations).where(eq(recommendations.inquiryId, inquiryId));
  if (values.length) {
    await db.insert(recommendations).values(
      values.map((item) => ({
        id: item.id,
        inquiryId,
        productId: item.productId,
        tier: item.tier,
        score: item.score,
        rationale: item.rationale,
        evidence: JSON.stringify(item.evidence),
        approved: item.approved,
      })),
    );
  }
}

export async function setRecommendationApproval(inquiryId: string, recommendationId: string) {
  const db = getDb();
  const [target] = await db.select({ id: recommendations.id }).from(recommendations).where(and(eq(recommendations.id, recommendationId), eq(recommendations.inquiryId, inquiryId))).limit(1);
  if (!target) throw new Error("این پیشنهاد متعلق به پرونده نیست");
  await db.update(recommendations).set({ approved: false }).where(eq(recommendations.inquiryId, inquiryId));
  await db.update(recommendations).set({ approved: true }).where(and(eq(recommendations.id, recommendationId), eq(recommendations.inquiryId, inquiryId)));
  await db.update(inquiries).set({ status: "approved", updatedAt: new Date().toISOString() }).where(eq(inquiries.id, inquiryId));
}

export async function saveQuote(inquiryId: string, payload: QuotePayload) {
  const db = getDb();
  const existing = await db.select().from(quotes).where(eq(quotes.inquiryId, inquiryId)).orderBy(desc(quotes.revision));
  const revision = (existing[0]?.revision ?? 0) + 1;
  const finalPayload = { ...payload, revision };
  await db.insert(quotes).values({ id: crypto.randomUUID(), inquiryId, revision, payload: JSON.stringify(finalPayload), status: "draft" });
  await db.update(inquiries).set({ status: "quoted", quoteTotal: finalPayload.total, updatedAt: new Date().toISOString() }).where(eq(inquiries.id, inquiryId));
  return finalPayload;
}

export async function setInquiryStatus(inquiryId: string, status: InquiryStatus) {
  await getDb().update(inquiries).set({ status, updatedAt: new Date().toISOString() }).where(eq(inquiries.id, inquiryId));
}

export async function transitionInquiryStatus(inquiryId: string, status: InquiryStatus, allowedFrom: InquiryStatus[]) {
  const db = getDb();
  const [row] = await db.select({ status: inquiries.status }).from(inquiries).where(eq(inquiries.id, inquiryId)).limit(1);
  if (!row) throw new Error("پرونده پیدا نشد");
  if (!allowedFrom.includes(row.status as InquiryStatus)) throw new Error(`گذار وضعیت از ${row.status} به ${status} مجاز نیست`);
  await setInquiryStatus(inquiryId, status);
}

export async function getInquiryDetail(id: string): Promise<InquiryDetail | null> {
  await seedDemoInquiries();
  const db = getDb();
  const [row] = await db.select().from(inquiries).where(eq(inquiries.id, id)).limit(1);
  if (!row) return null;
  const [recRows, productRows, timelineRows, quoteRows, attachmentRows, messages, state] = await Promise.all([
    db.select().from(recommendations).where(eq(recommendations.inquiryId, id)),
    db.select().from(products),
    db.select().from(timelineEvents).where(eq(timelineEvents.inquiryId, id)).orderBy(desc(timelineEvents.createdAt)),
    db.select().from(quotes).where(eq(quotes.inquiryId, id)).orderBy(desc(quotes.revision)),
    db.select().from(attachments).where(eq(attachments.inquiryId, id)),
    getConversationMessages(id),
    getCaseState(id),
  ]);
  const productMap = new Map(productRows.map((product) => [product.id, product]));
  return {
    ...row,
    mode: row.mode as "live" | "replay",
    status: row.status as InquiryStatus,
    extracted: safeJson<ExtractedRequirement>(row.extracted, blankRequirement),
    missing: safeJson<string[]>(row.missing, []),
    recommendations: recRows.map((rec) => {
      const product = productMap.get(rec.productId);
      return {
        ...rec,
        tier: rec.tier as Recommendation["tier"],
        evidence: safeJson<string[]>(rec.evidence, []),
        approved: Boolean(rec.approved),
        product: product
          ? { ...product, specs: safeJson<Record<string, string>>(product.specs, {}), curated: Boolean(product.curated) }
          : undefined,
      };
    }),
    timeline: timelineRows,
    quote: quoteRows[0] ? safeJson<QuotePayload>(quoteRows[0].payload, null as unknown as QuotePayload) : null,
    attachments: attachmentRows.map((item) => ({ id: item.id, kind: item.kind, fileName: item.fileName, mimeType: item.mimeType, transcript: item.transcript })),
    messages,
    sources: state.sources,
    lastQuestion: state.lastQuestion,
  };
}
