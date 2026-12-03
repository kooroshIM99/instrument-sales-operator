"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowRight, Check, CheckCircle2, CircleDollarSign, FileDown, FileText, MessageCircleQuestion, RefreshCw, Send, Sparkles } from "lucide-react";
import type { InquiryDetail, QuotePayload, Recommendation } from "@/lib/domain";
import { api } from "@/lib/client-api";
import { formatToman, toPersianDigits } from "@/lib/format";
import { Confidence, Empty, QuoteMark, StatusBadge } from "@/components/ui";
import { downloadQuotePdf } from "@/lib/quote-pdf";

const labels: Record<string, string> = { productType: "نوع تجهیز", brand: "برند", model: "مدل", quantity: "تعداد", pressureRange: "رنج فشار", outputSignal: "سیگنال خروجی", processConnection: "اتصال فرایندی", hazardousArea: "ناحیه خطرناک", medium: "سیال", deliveryCity: "مقصد", deliveryDeadline: "مهلت تحویل" };
const tierLabels: Record<string, string> = { exact: "تطبیق دقیق", best_fit: "بهترین تطبیق", fast: "تحویل سریع", economic: "اقتصادی" };

export function InquiryWorkspace({ id }: { id: string }) {
  const [data, setData] = useState<InquiryDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [reply, setReply] = useState("");
  const load = useCallback(async () => { const result = await api<{ inquiry: InquiryDetail }>(`/api/inquiries/${id}`); setData(result.inquiry); setLoading(false); }, [id]);
  useEffect(() => { const timer = window.setTimeout(() => { load().catch((e) => { setError(e.message); setLoading(false); }); }, 0); return () => window.clearTimeout(timer); }, [load]);
  async function action(name: string, url: string, body?: unknown) {
    setBusy(name); setError("");
    try { await api(url, { method: "POST", headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined }); await load(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "عملیات ناموفق بود"); }
    finally { setBusy(""); }
  }
  if (loading) return <div className="page card"><Empty title="در حال باز کردن پرونده" text="مکالمه، مشخصات و پیشنهادها جمع‌آوری می‌شوند."/></div>;
  if (!data) return <div className="page"><div className="error-box">پرونده پیدا نشد.</div></div>;
  const canQuote = data.recommendations.some((r) => r.approved);
  return <div className="page inquiry-page">
    <header className="case-header"><div><Link href="/ops" className="back-link"><ArrowRight size={15}/> بازگشت به صندوق</Link><div className="case-title"><h1>{data.company || data.customerName}</h1><span className="case-id">{data.id}</span></div><p>{data.message}</p></div><div className="case-status"><StatusBadge status={data.status}/><Confidence value={data.confidence}/></div></header>
    {error && <div className="error-box page-error">{error}</div>}
    <div className="case-grid">
      <main className="case-main">
        <section className="card panel"><div className="section-title"><h2>نیاز فنی استخراج‌شده</h2><span className="badge badge-green"><Sparkles size={13}/> {data.mode === "live" ? "Live AI" : "Replay شفاف"}</span></div>
          <div className="spec-grid">{Object.entries(data.extracted).filter(([key, value]) => key !== "notes" && value !== null && value !== "").map(([key, value]) => { const source = data.sources[key as keyof typeof data.sources]; return <div className="spec-item" key={key} title={source?.excerpt}><span>{labels[key] ?? key}</span><strong>{typeof value === "boolean" ? (value ? "بله" : "خیر") : String(value)}</strong><small>{source ? `شاهد ${Math.round(source.confidence * 100)}٪ · ${source.sourceType}` : "منبع قدیمی؛ نیازمند بازبینی"}</small></div>; })}</div>
          {data.missing.length > 0 && <div className="missing-box"><div><MessageCircleQuestion size={19}/><strong>اطلاعات لازم برای تصمیم مطمئن</strong></div><ul>{data.missing.map((item) => <li key={item}>{item}</li>)}</ul><div className="reply-row"><input className="input" value={reply} onChange={(e) => setReply(e.target.value)} placeholder="پاسخ تکمیلی مشتری را ثبت کنید…"/><button className="button button-small" disabled={!reply || Boolean(busy)} onClick={() => action("reply", `/api/inquiries/${id}/respond`, { message: reply })}>ثبت پاسخ</button></div></div>}
        </section>
        <section className="card panel"><div className="section-title"><h2>پیشنهادهای عامل فروش</h2><button className="button button-secondary button-small" disabled={Boolean(busy)} onClick={() => action("recommend", `/api/inquiries/${id}/recommend`)}><RefreshCw size={14}/> {busy === "recommend" ? "در حال تطبیق…" : "تطبیق مجدد"}</button></div>
          {data.recommendations.length === 0 ? <Empty title="هنوز پیشنهاد قابل اتکایی ساخته نشده" text="اطلاعات را کامل کنید یا تطبیق کاتالوگ را اجرا کنید."/> : <div className="recommendation-grid">{data.recommendations.map((rec) => <RecommendationCard key={rec.id} item={rec} onApprove={() => action("approve", `/api/inquiries/${id}/approve`, { recommendationId: rec.id })} busy={Boolean(busy)}/>)}</div>}
        </section>
        {data.quote && <QuoteCard quote={data.quote} onDownload={() => downloadQuotePdf(data.quote!)} />}
      </main>
      <aside className="case-side">
        <section className="card panel action-panel"><div className="section-title"><h3>اقدام بعدی</h3><QuoteMark/></div>
          <button className="button button-green" disabled={!canQuote || Boolean(busy)} onClick={() => action("quote", `/api/inquiries/${id}/quote`, {})}><FileText size={16}/> {data.quote ? "صدور نسخه جدید" : "ساخت پیش‌فاکتور"}</button>
          <button className="button button-secondary" disabled={data.status !== "quoted" || Boolean(busy)} onClick={() => action("send", `/api/inquiries/${id}/simulate-send`)}><Send size={16}/> ارسال شبیه‌سازی‌شده</button>
          <button className="button button-secondary" disabled={data.status !== "sent_simulated" || Boolean(busy)} onClick={() => action("payment", `/api/inquiries/${id}/simulate-payment`)}><CircleDollarSign size={16}/> ثبت پیش‌پرداخت نمونه</button>
          {!canQuote && <small className="action-hint"><AlertTriangle size={13}/> پیش از صدور، کارشناس باید یک پیشنهاد را تأیید کند.</small>}
        </section>
        <section className="card panel timeline"><div className="section-title"><h3>تایم‌لاین پرونده</h3><span className="badge">{toPersianDigits(data.timeline.length)} رویداد</span></div>{data.timeline.map((event) => <div className="timeline-item" key={event.id}><span className="timeline-dot"/><div><strong>{event.label}</strong><p>{event.detail}</p><small>{event.actor}</small></div></div>)}</section>
      </aside>
    </div>
  </div>;
}

function RecommendationCard({ item, onApprove, busy }: { item: Recommendation; onApprove: () => void; busy: boolean }) {
  const product = item.product;
  return <article className={`recommendation ${item.approved ? "approved" : ""}`}><div className="rec-top"><span className={`badge ${item.tier === "exact" ? "badge-dark" : ""}`}>{tierLabels[item.tier]}</span><strong>{toPersianDigits(item.score)}٪</strong></div><h3>{product?.name ?? item.productId}</h3><code>{product?.model}</code><p>{item.rationale}</p><ul>{item.evidence.slice(0, 4).map((e) => <li key={e}><CheckCircle2 size={13}/>{e}</li>)}</ul><div className="rec-commercial"><span>{formatToman(product?.demoPrice)}</span><small>{product?.demoStock ? `موجودی نمایشی: ${toPersianDigits(product.demoStock)}` : `تأمین ${toPersianDigits(product?.leadTimeDays ?? 0)} روزه`}</small></div><button className={`button button-small ${item.approved ? "button-green" : "button-secondary"}`} disabled={busy || item.approved} onClick={onApprove}>{item.approved ? <><Check size={14}/> تأیید شده</> : "تأیید کارشناس"}</button></article>;
}

function QuoteCard({ quote, onDownload }: { quote: QuotePayload; onDownload: () => void }) {
  return <section className="card panel quote-card"><div className="section-title"><div><p className="eyebrow">پیش‌فاکتور {quote.quoteNumber}</p><h2>نسخه {toPersianDigits(quote.revision)}</h2></div><button className="button button-secondary button-small" onClick={onDownload}><FileDown size={15}/> دریافت PDF</button></div><div className="quote-lines">{quote.lines.map((line) => <div key={line.productId}><span><strong>{line.name}</strong><small>{line.model} × {toPersianDigits(line.quantity)}</small></span><b>{formatToman(line.unitPrice * line.quantity)}</b></div>)}<div><span>مالیات {toPersianDigits(quote.taxRate)}٪</span><b>{formatToman(quote.tax)}</b></div><div><span>حمل</span><b>{formatToman(quote.shipping)}</b></div><div className="quote-total"><span>جمع نهایی</span><b>{formatToman(quote.total)}</b></div></div><div className="watermark">دموی غیررسمی</div></section>;
}
