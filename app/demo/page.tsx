"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpLeft, Check, CircleDollarSign, FileText, Gauge, Headphones, PackageCheck, Play, RefreshCw, ShieldCheck, Sparkles } from "lucide-react";
import type { InquiryDetail } from "@/lib/domain";
import { api } from "@/lib/client-api";
import { formatToman, toPersianDigits } from "@/lib/format";
import { Confidence, StatusBadge } from "@/components/ui";

const stages = [
  { key: "intake", title: "دریافت ویس و پلاک", text: "درخواست A-10 از واتساپ وارد می‌شود.", icon: Headphones },
  { key: "match", title: "استخراج و تطبیق", text: "مدل، رنج، خروجی و اتصال با شواهد پیدا می‌شوند.", icon: Sparkles },
  { key: "approve", title: "تأیید انسانی", text: "کارشناس گزینهٔ دقیق را تأیید می‌کند.", icon: PackageCheck },
  { key: "quote", title: "پیش‌فاکتور قطعی", text: "قیمت، مالیات و حمل خارج از LLM حساب می‌شوند.", icon: FileText },
  { key: "close", title: "ارسال و پیش‌پرداخت", text: "رخدادها بدون اثر خارجی شبیه‌سازی می‌شوند.", icon: CircleDollarSign },
];

export default function DemoPage() {
  const id = "inq-demo-a10";
  const [data, setData] = useState<InquiryDetail | null>(null);
  const [step, setStep] = useState(0);
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState("آمادهٔ اجرای سناریو");
  async function load() { const r = await api<{ inquiry: InquiryDetail }>(`/api/inquiries/${id}`); setData(r.inquiry); }
  useEffect(() => { const timer = window.setTimeout(() => { load().catch(() => undefined); }, 0); return () => window.clearTimeout(timer); }, []);
  async function reset() { setRunning(true); await api("/api/demo/reset", { method: "POST" }); setStep(0); setMessage("سناریو به نقطهٔ شروع برگشت"); await load(); setRunning(false); }
  async function run() {
    setRunning(true);
    try {
      if (step === 0) { setMessage("عامل در حال خواندن پیام و فایل‌هاست…"); await api(`/api/inquiries/${id}/analyze`, { method: "POST" }); await api(`/api/inquiries/${id}/recommend`, { method: "POST" }); setStep(1); }
      else if (step === 1) { const r = await api<{ inquiry: InquiryDetail }>(`/api/inquiries/${id}`); const exact = r.inquiry.recommendations.find((x) => x.tier === "exact"); if (!exact) throw new Error("پیشنهاد دقیق ساخته نشد"); await api(`/api/inquiries/${id}/approve`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ recommendationId: exact.id }) }); setStep(2); }
      else if (step === 2) { await api(`/api/inquiries/${id}/quote`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }); setStep(3); }
      else if (step === 3) { await api(`/api/inquiries/${id}/simulate-send`, { method: "POST" }); setStep(4); }
      else { await api(`/api/inquiries/${id}/simulate-payment`, { method: "POST" }); setStep(5); }
      setMessage(step >= 4 ? "فروش نمایشی بسته شد" : "مرحله با موفقیت انجام شد"); await load();
    } catch (e) { setMessage(e instanceof Error ? e.message : "اجرای مرحله ناموفق بود"); }
    finally { setRunning(false); }
  }
  const nextTitle = step === 0 ? "شروع تحلیل و تطبیق" : step === 1 ? "تأیید پیشنهاد دقیق" : step === 2 ? "ساخت پیش‌فاکتور" : step === 3 ? "ارسال نمایشی" : step === 4 ? "ثبت پیش‌پرداخت" : "سناریو کامل شد";
  return <div className="page demo-page">
    <section className="demo-hero card"><div className="demo-copy"><p className="eyebrow">سناریوی فروش واقعی‌نما · WIKA A-10</p><h1>از یک ویس مبهم تا فروشِ قابل پیگیری</h1><p>ببینید اپراتور چگونه درخواست خرید را به مشخصات مستند، سه گزینهٔ تجاری و پیش‌فاکتور تبدیل می‌کند؛ بدون اینکه دربارهٔ محصول حدس بزند.</p><div className="hero-actions"><button className="button button-green" disabled={running || step === 5} onClick={run}>{running ? <><span className="spinner"/> در حال اجرا…</> : <><Play size={16}/>{nextTitle}</>}</button><button className="button button-secondary" disabled={running} onClick={reset}><RefreshCw size={15}/> بازنشانی</button></div><div className="replay-note"><ShieldCheck size={15}/><span><strong>پخش سناریوی ذخیره‌شده</strong> برای ارائه بدون وابستگی به اینترنت</span></div></div>
      <div className="device-card"><div className="device-head"><span className="status-dot"/><b>پیام مشتری · ۱۰:۳۲</b><span>۰:۱۸</span></div><div className="voice-wave">{Array.from({ length: 34 }, (_, i) => <i key={i} style={{ height: `${10 + ((i * 13) % 34)}px` }}/>)}</div><blockquote>«سه تا A-10 ویکا برای یونیت هیدرولیک در محل غیرخطرناک… صفر تا ۲۵۰ بار، خروجی ۴ تا ۲۰، اتصال یک‌چهارم NPT؛ تهران تا هفته بعد.»</blockquote><div className="nameplate"><div><Gauge size={34}/></div><span><strong>WIKA</strong><code>A-10 · 0…250 bar</code><small>4…20 mA · G 1/4</small></span></div></div>
    </section>
    <section className="demo-progress card">{stages.map((stage, index) => { const Icon = stage.icon; const done = step > index; const active = step === index; return <div className={`demo-stage ${done ? "done" : ""} ${active ? "active" : ""}`} key={stage.key}><div className="stage-icon">{done ? <Check/> : <Icon/>}</div><div><strong>{stage.title}</strong><span>{stage.text}</span></div></div>; })}</section>
    <div className="demo-live-grid">
      <section className="card panel"><div className="section-title"><h2>خروجی زندهٔ پرونده</h2>{data && <StatusBadge status={data.status}/>}</div>{data ? <><div className="demo-facts"><div><span>مدل</span><strong>{data.extracted.model || "—"}</strong></div><div><span>رنج</span><strong>{data.extracted.pressureRange || "—"}</strong></div><div><span>تعداد</span><strong>{data.extracted.quantity ? toPersianDigits(data.extracted.quantity) : "—"}</strong></div><div><span>اتصال</span><strong>{data.extracted.processConnection || "—"}</strong></div></div><div className="demo-result"><Confidence value={data.confidence}/><span>{toPersianDigits(data.recommendations.length)} پیشنهاد مستند</span><strong>{data.quote ? formatToman(data.quote.total) : "پیش‌فاکتور هنوز صادر نشده"}</strong></div></> : <p>پرونده در حال آماده‌سازی است…</p>}</section>
      <section className="card panel demo-control"><div className="section-title"><h2>کنترل ارائه</h2><span className="badge badge-green">مرحله {toPersianDigits(Math.min(step + 1, 5))} از ۵</span></div><div className="control-status"><span className={running ? "pulse" : ""}/><div><strong>{message}</strong><small>تمام ارسال‌ها و پرداخت‌ها صرفاً داخل همین برنامه ثبت می‌شوند.</small></div></div><Link className="button button-secondary" href={`/ops/inquiries/${id}`}>باز کردن پروندهٔ کامل <ArrowUpLeft size={15}/></Link></section>
    </div>
  </div>;
}
