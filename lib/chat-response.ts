import type { InquiryDetail } from "@/lib/domain";
import { generateSalesReply } from "@/lib/agent";
import { formatToman } from "@/lib/format";

export async function makeChatResponse(inquiry: InquiryDetail, userMessage: string) {
  const products = inquiry.recommendations.map((item) => ({ name: item.product?.name ?? item.productId, model: item.product?.model ?? "", rationale: item.rationale, evidence: item.evidence }));
  const live = await generateSalesReply({ message: userMessage, requirement: inquiry.extracted, missing: inquiry.missing, products });
  if (live) return { text: live, engine: "live" as const };
  if (inquiry.missing.length) {
    if (/^(سلام|درود|hi|hello)[!.، ]*$/i.test(userMessage.trim())) return { text: "سلام! چه تجهیزی لازم داری و برای چه کاربردی؟ اگر مدل را نمی‌دانی، رنج کاری یا عکس پلاک را بفرست تا از همان‌جا شروع کنیم.", engine: "rules" as const };
    const acknowledgements = [inquiry.extracted.quantity ? `تعداد ${inquiry.extracted.quantity} ثبت شد` : "", inquiry.extracted.model ? `مدل ${inquiry.extracted.model} را پیدا کردم` : "", inquiry.extracted.pressureRange ? `رنج ${inquiry.extracted.pressureRange} ثبت شد` : ""].filter(Boolean);
    const prefix = acknowledgements.length ? `${acknowledgements.join(" و ")}. ` : "اطلاعات جدید ثبت شد. ";
    return { text: `${prefix}برای اینکه پیشنهاد اشتباه ندهم، فقط این مورد بعدی را مشخص کن: ${inquiry.missing[0]}`, engine: "rules" as const };
  }
  const top = inquiry.recommendations[0];
  if (top?.product) {
    return { text: `تطبیق کاتالوگ انجام شد. نزدیک‌ترین گزینه «${top.product.name}» مدل ${top.product.model} با امتیاز ${top.score}٪ است. قیمت نمایشی واحد ${formatToman(top.product.demoPrice)} است. دو جایگزین دیگر هم پایین صفحه گذاشتم؛ قبل از پیش‌فاکتور باید کارشناس تأیید کند.`, engine: "rules" as const };
  }
  return { text: "در کاتالوگ فعلی تطبیق قابل اتکایی پیدا نکردم. این درخواست را برای بررسی مستقیم کارشناس فنی نگه می‌دارم.", engine: "rules" as const };
}
