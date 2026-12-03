import { liveAiConfigured } from "@/lib/llm";
import { runSalesAgent } from "@/lib/sales-agent";
import { acquireAgentLock, getInquiryDetail, releaseAgentLock } from "@/lib/repository";
import { storeInquiryFiles } from "@/lib/upload-files";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  let lockToken = "";
  let inquiryId = "";
  try {
    if (!liveAiConfigured()) return Response.json({ error: "مدل زنده روی سرور تنظیم نشده است" }, { status: 503 });
    const { id } = await context.params;
    inquiryId = id;
    if (!await getInquiryDetail(id)) return Response.json({ error: "پرونده پیدا نشد" }, { status: 404 });
    const form = await request.formData();
    const message = String(form.get("message") ?? "").trim();
    const files = form.getAll("files");
    if (!message && !files.length) return Response.json({ error: "پیام یا فایل لازم است" }, { status: 400 });
    lockToken = await acquireAgentLock(id);
    const attachmentIds = await storeInquiryFiles(id, files);
    return Response.json(await runSalesAgent({ inquiryId: id, latestMessage: message, attachmentIds, lockToken }));
  } catch (error) {
    const message = error instanceof Error ? error.message : "پردازش پیام ناموفق بود";
    const status = message.includes("هم‌زمان") || message.includes("هنوز در حال") ? 409 : 500;
    return Response.json({ error: message }, { status });
  } finally {
    if (lockToken && inquiryId) await releaseAgentLock(inquiryId, lockToken).catch(() => undefined);
  }
}
