import { addTimeline, transitionInquiryStatus } from "@/lib/repository";

export async function POST(_: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  try {
    await transitionInquiryStatus(id, "deposit_received", ["sent_simulated"]);
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "ثبت پرداخت مجاز نیست" }, { status: 409 });
  }
  await addTimeline(id, "payment", "پیش‌پرداخت نمایشی تطبیق داده شد", "مبلغ و شماره مرجع رسید نمونه با پرونده فروش منطبق شد.", "finance");
  return Response.json({ ok: true });
}
