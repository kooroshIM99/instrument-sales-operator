import { addTimeline, setRecommendationApproval } from "@/lib/repository";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const payload = (await request.json()) as { recommendationId?: string };
    if (!payload.recommendationId) return Response.json({ error: "پیشنهاد انتخاب نشده است" }, { status: 400 });
    await setRecommendationApproval(id, payload.recommendationId);
    await addTimeline(id, "approval", "پیشنهاد توسط کارشناس تأیید شد", "قیمت و انطباق فنی برای صدور پیش‌فاکتور آماده است.", "expert");
    return Response.json({ ok: true });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "تأیید ناموفق بود" }, { status: 409 });
  }
}
