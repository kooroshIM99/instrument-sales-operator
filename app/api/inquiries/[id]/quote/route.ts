import { addTimeline, getInquiryDetail, saveQuote } from "@/lib/repository";
import type { QuotePayload } from "@/lib/domain";
import { calculateQuote } from "@/lib/pricing";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const inquiry = await getInquiryDetail(id);
  if (!inquiry) return Response.json({ error: "پرونده پیدا نشد" }, { status: 404 });
  if (inquiry.missing.length) return Response.json({ error: "برای صدور پیش‌فاکتور، اطلاعات فنی ناقص باید تکمیل شوند" }, { status: 409 });
  if (inquiry.status !== "approved") return Response.json({ error: "پیشنهاد باید ابتدا توسط کارشناس تأیید شود" }, { status: 409 });
  const approved = inquiry.recommendations.find((item) => item.approved);
  if (!approved?.product) return Response.json({ error: "ابتدا یک پیشنهاد را تأیید کنید" }, { status: 409 });
  const options = (await request.json().catch(() => ({}))) as { taxRate?: number; shipping?: number };
  const quantity = inquiry.extracted.quantity ?? 1;
  const unitPrice = approved.product.demoPrice ?? approved.product.publicPrice;
  if (!unitPrice) return Response.json({ error: "قیمت نمایشی محصول مشخص نیست" }, { status: 409 });
  const calculation = calculateQuote({ unitPrice, quantity, taxRate: options.taxRate ?? 10, shipping: options.shipping ?? (inquiry.extracted.deliveryCity === "تهران" ? 1_200_000 : 2_000_000) });
  const { subtotal, taxRate, tax, shipping, total } = calculation;
  const validUntil = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  const payload: QuotePayload = {
    quoteNumber: `OI-DEMO-${new Date().toISOString().slice(2, 10).replace(/-/g, "")}-${id.replace(/[^a-z0-9]/gi, "").slice(-4).toUpperCase()}`,
    revision: 1,
    customerName: inquiry.customerName,
    company: inquiry.company,
    validUntil,
    lines: [{ productId: approved.product.id, name: approved.product.name, model: approved.product.model, quantity, unitPrice, deliveryDays: approved.product.leadTimeDays }],
    subtotal,
    taxRate,
    tax,
    shipping,
    total,
    notes: ["این سند صرفاً بخشی از طرح مفهومی غیررسمی است.", "تأیید فنی نهایی و موجودی واقعی بر عهده کارشناس فروش است.", "اعتبار پیشنهاد نمایشی: ۲۴ ساعت"],
  };
  const quote = await saveQuote(id, payload);
  await addTimeline(id, "quote", "پیش‌فاکتور نمایشی صادر شد", `${quote.quoteNumber} — نسخه ${quote.revision}`, "system");
  return Response.json({ quote });
}
