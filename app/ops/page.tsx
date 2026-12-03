import Link from "next/link";
import { AlertTriangle, ArrowUpLeft, BadgeDollarSign, Clock3, Inbox, Sparkles } from "lucide-react";
import { listInquiries } from "@/lib/repository";
import { formatToman, toPersianDigits } from "@/lib/format";
import { StatusBadge } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function OpsPage() {
  const inquiries = await listInquiries();
  const pipeline = inquiries.reduce((sum, item) => sum + item.quoteTotal, 0);
  const waiting = inquiries.filter((item) => ["needs_info", "awaiting_approval"].includes(item.status)).length;
  return <div className="page">
    <header className="page-header"><div><p className="eyebrow">مرکز عملیات فروش</p><h1>هر استعلام، یک پروندهٔ قابل اقدام</h1><p>عامل هوشمند اطلاعات را جمع می‌کند و پیشنهاد مستند می‌سازد؛ تصمیم نهایی همچنان دست کارشناس است.</p></div><Link className="button" href="/request">ثبت استعلام جدید <ArrowUpLeft size={17}/></Link></header>
    <section className="grid-4 metrics-row">
      <div className="card metric"><span className="metric-label"><Inbox size={15}/> پرونده‌های فعال</span><strong>{toPersianDigits(inquiries.length)}</strong><small>در همین دموی محلی</small></div>
      <div className="card metric"><span className="metric-label"><Clock3 size={15}/> منتظر اقدام</span><strong>{toPersianDigits(waiting)}</strong><small>اطلاعات یا تأیید کارشناس</small></div>
      <div className="card metric"><span className="metric-label"><BadgeDollarSign size={15}/> ارزش قطعی‌شده</span><strong className="metric-money">{formatToman(pipeline)}</strong><small>فقط پیش‌فاکتورهای نمایشی</small></div>
      <div className="card metric"><span className="metric-label"><Sparkles size={15}/> کاتالوگ آماده</span><strong>۱۶۴</strong><small>محصول از سایت عمومی</small></div>
    </section>
    <section className="card panel inquiry-list">
      <div className="section-title"><h2>صندوق استعلام‌ها</h2><span className="badge badge-dark">به‌روزرسانی زنده</span></div>
      <div className="inquiry-table">
        <div className="inquiry-row inquiry-head"><span>مشتری / شرکت</span><span>درخواست</span><span>وضعیت</span><span>اطمینان</span><span>ارزش</span><span></span></div>
        {inquiries.map((item) => <Link className="inquiry-row" href={`/ops/inquiries/${item.id}`} key={item.id}>
          <span><strong>{item.customerName}</strong><small>{item.company || "مشتری حقیقی"}</small></span>
          <span className="truncate"><strong>{item.message}</strong><small>{item.id}</small></span>
          <span><StatusBadge status={item.status}/></span>
          <span>{item.confidence ? `${toPersianDigits(item.confidence)}٪` : "—"}</span>
          <span>{item.quoteTotal ? formatToman(item.quoteTotal) : "هنوز محاسبه نشده"}</span>
          <span><ArrowUpLeft size={17}/></span>
        </Link>)}
      </div>
      {inquiries.some((item) => item.status === "needs_info") && <div className="ops-warning"><AlertTriangle size={17}/> پرونده‌های ناقص عمداً بدون هشدار به پیش‌فاکتور نمی‌رسند.</div>}
    </section>
  </div>;
}
