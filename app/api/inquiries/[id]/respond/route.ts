import { runSalesAgent } from "@/lib/sales-agent";
import { acquireAgentLock, getInquiryDetail, releaseAgentLock } from "@/lib/repository";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  let lockToken = "";
  let inquiryId = "";
  try {
    const { id } = await context.params;
    inquiryId = id;
    if (!await getInquiryDetail(id)) return Response.json({ error: "پرونده پیدا نشد" }, { status: 404 });
    const payload = await request.json() as { message?: string };
    const message = payload.message?.trim() ?? "";
    if (!message) return Response.json({ error: "پاسخ خالی است" }, { status: 400 });
    lockToken = await acquireAgentLock(id);
    return Response.json(await runSalesAgent({ inquiryId: id, latestMessage: message, lockToken }));
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "پردازش پاسخ ناموفق بود" }, { status: 500 });
  } finally {
    if (lockToken && inquiryId) await releaseAgentLock(inquiryId, lockToken).catch(() => undefined);
  }
}
