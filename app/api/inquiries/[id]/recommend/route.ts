import { getProducts } from "@/lib/catalog/server";
import { recommendProducts } from "@/lib/matcher";
import { addTimeline, getInquiryDetail, replaceRecommendations, setInquiryStatus } from "@/lib/repository";

export async function POST(_: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const inquiry = await getInquiryDetail(id);
  if (!inquiry) return Response.json({ error: "پرونده پیدا نشد" }, { status: 404 });
  const values = recommendProducts(inquiry.extracted, await getProducts());
  await replaceRecommendations(id, values);
  await setInquiryStatus(id, values.length ? "awaiting_approval" : "needs_info");
  await addTimeline(id, "recommendation", values.length ? `${values.length} پیشنهاد آماده شد` : "تطبیق قابل اتکا پیدا نشد", values.length ? "هر پیشنهاد همراه با شواهد کاتالوگ برای تأیید کارشناس آماده است." : "پرونده برای بررسی مهندس فروش ارجاع شد.", "agent");
  return Response.json({ recommendations: values });
}
