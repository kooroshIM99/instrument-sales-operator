import { liveAiConfigured } from "@/lib/llm";
import { runSalesAgent } from "@/lib/sales-agent";
import { createInquiry } from "@/lib/repository";
import { storeInquiryFiles, validateInquiryFileMetadata } from "@/lib/upload-files";

export async function POST(request: Request) {
  try {
    if (!liveAiConfigured()) return Response.json({ error: "مدل زنده روی سرور تنظیم نشده است" }, { status: 503 });
    const form = await request.formData();
    const message = String(form.get("message") ?? "").trim();
    const files = form.getAll("files");
    if (!message && !files.length) return Response.json({ error: "پیام یا فایل لازم است" }, { status: 400 });
    validateInquiryFileMetadata(files);
    const inquiryId = await createInquiry({
      customerName: String(form.get("customerName") ?? "مشتری آنلاین").trim() || "مشتری آنلاین",
      company: String(form.get("company") ?? "").trim(),
      message: message || "درخواست از طریق فایل پیوست",
      mode: "live",
    });
    const attachmentIds = await storeInquiryFiles(inquiryId, files);
    return Response.json(await runSalesAgent({ inquiryId, latestMessage: message, attachmentIds }));
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "پردازش پیام ناموفق بود" }, { status: 500 });
  }
}
