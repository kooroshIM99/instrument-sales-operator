import { addTimeline, transitionInquiryStatus } from "@/lib/repository";

export async function POST(_: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  try {
    await transitionInquiryStatus(id, "sent_simulated", ["quoted"]);
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "ارسال مجاز نیست" }, { status: 409 });
  }
  await addTimeline(id, "send", "پیش‌فاکتور به‌صورت نمایشی ارسال شد", "هیچ پیام یا ایمیلی از برنامه خارج نشده است.", "system");
  return Response.json({ ok: true });
}
