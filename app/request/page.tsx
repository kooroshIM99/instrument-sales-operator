"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpLeft, Bot, CheckCircle2, FileAudio, FileImage, FileText, LoaderCircle, Paperclip, Send, ShieldCheck, Sparkles, UserRound, WandSparkles, X } from "lucide-react";
import type { InquiryDetail } from "@/lib/domain";
import { api } from "@/lib/client-api";
import { formatToman, toPersianDigits } from "@/lib/format";

type ChatMessage = { id: string; role: "agent" | "user"; text: string; engine?: "live"; files?: string[]; trace?: { toolCalls: number; tools: string[]; latencyMs: number } };
type ChatResult = { inquiry: InquiryDetail; reply: { text: string; engine: "live" }; liveUsed: true; warning: null; trace: { runId: string; toolCalls: number; tools: string[]; latencyMs: number } };
type AiStatus = { configured: boolean; architecture: string; model: string; multimodal: boolean };

const specLabels: Record<string, string> = { productType: "نوع تجهیز", brand: "برند", model: "مدل", quantity: "تعداد", pressureRange: "رنج", outputSignal: "خروجی", processConnection: "اتصال", hazardousArea: "ناحیه خطرناک", medium: "سیال", deliveryCity: "مقصد", deliveryDeadline: "مهلت" };

async function optimizeImage(file: File) {
  if (!file.type.startsWith("image/") || file.size < 350_000) return file;
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.78));
  return blob ? new File([blob], file.name.replace(/\.[^.]+$/, ".webp"), { type: "image/webp", lastModified: file.lastModified }) : file;
}

export default function RequestPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([{ id: "hello", role: "agent", text: "سلام، من اپراتور فروش ابزار دقیق هستم. نیازت را با هر اطلاعاتی که داری بگو؛ متن، عکس پلاک، ویس یا PDF. اگر چیزی برای انتخاب مطمئن کم باشد، ازت سؤال می‌پرسم." }]);
  const [draft, setDraft] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [inquiry, setInquiry] = useState<InquiryDetail | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [aiStatus, setAiStatus] = useState<AiStatus | null>(null);
  const [name, setName] = useState("مشتری آنلاین");
  const [company, setCompany] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => { api<AiStatus>("/api/ai/status").then(setAiStatus).catch(() => setAiStatus({ configured: false, architecture: "unavailable", model: "", multimodal: false })); }, []);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }, [messages, busy]);

  const extracted = useMemo(() => inquiry ? Object.entries(inquiry.extracted).filter(([key, value]) => key !== "notes" && value !== null && value !== "") : [], [inquiry]);

  async function sendMessage() {
    if ((!draft.trim() && !files.length) || busy) return;
    const text = draft.trim();
    const selectedFiles = files;
    setMessages((items) => [...items, { id: crypto.randomUUID(), role: "user", text: text || "فایل پیوست کردم.", files: selectedFiles.map((f) => f.name) }]);
    setDraft(""); setFiles([]); setBusy(true); setError("");
    const form = new FormData(); form.set("message", text); form.set("customerName", name); form.set("company", company); selectedFiles.forEach((file) => form.append("files", file));
    try {
      const result = await api<ChatResult>(inquiry ? `/api/inquiries/${inquiry.id}/chat` : "/api/chat/start", { method: "POST", body: form });
      setInquiry(result.inquiry);
      const fileMap = new Map(result.inquiry.attachments.map((item) => [item.id, item.fileName]));
      const persisted: ChatMessage[] = result.inquiry.messages.map((item) => ({ id: item.id, role: item.role === "assistant" ? "agent" : "user", text: item.content, engine: item.engine === "live" ? "live" : undefined, files: item.attachments.map((id) => fileMap.get(id) ?? id) }));
      const last = persisted[persisted.length - 1];
      if (last?.role === "agent") last.trace = result.trace;
      setMessages(persisted);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "پردازش پیام ناموفق بود"); }
    finally { setBusy(false); }
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); void sendMessage(); }
  }

  return <div className="page agent-chat-page">
    <header className="chat-page-head"><div><p className="eyebrow">کانال مستقیم مشتری</p><h1>یک درخواست واقعی بده؛ عامل خودش جلو می‌برد</h1><p>متن، عکس پلاک، ویس یا PDF را می‌فهمد، پرونده را به‌روز می‌کند و فقط با شواهد کاتالوگ پیشنهاد می‌دهد.</p></div><div className={`ai-connection ${aiStatus?.configured ? "connected" : "disconnected"}`}><span/><div><strong>{aiStatus?.configured ? "عامل زنده متصل است" : "عامل زنده در دسترس نیست"}</strong><small>{aiStatus?.configured ? `${aiStatus.model} · ابزارها و حافظهٔ پرونده فعال` : "ارسال پیام تا اتصال مدل متوقف است"}</small></div></div></header>

    <div className="agent-chat-layout">
      <section className="card conversation-card">
        <div className="conversation-top"><div className="agent-avatar"><Bot size={21}/></div><div><strong>اپراتور آنلاین اینسترومنت</strong><span><i/> آمادهٔ بررسی درخواست</span></div><div className="identity-mini"><input value={name} onChange={(e) => setName(e.target.value)} aria-label="نام مشتری"/><input value={company} onChange={(e) => setCompany(e.target.value)} aria-label="نام شرکت" placeholder="نام شرکت (اختیاری)"/></div></div>
        {aiStatus && !aiStatus.configured && <div className="transparent-warning"><ShieldCheck size={17}/><span><strong>حالت امن:</strong> پاسخ ساختگی خاموش است؛ تا اتصال دوبارهٔ مدل، سیستم پیام جعلی تولید نمی‌کند.</span></div>}
        <div className="message-stream">{messages.map((message) => <div className={`message-row ${message.role}`} key={message.id}><div className="message-icon">{message.role === "agent" ? <Bot size={16}/> : <UserRound size={16}/>}</div><div className="message-bubble"><p>{message.text}</p>{message.files?.length ? <div className="message-files">{message.files.map((file) => <span key={file}><Paperclip size={12}/>{file}</span>)}</div> : null}{message.engine && <small className="engine-tag live"><WandSparkles size={11}/> پاسخ عامل زنده</small>}{message.trace && <div className="agent-trace"><span>{toPersianDigits(message.trace.toolCalls)} ابزار اجرا شد</span><span>{(message.trace.latencyMs / 1000).toFixed(1)} ثانیه</span><span>{[...new Set(message.trace.tools)].slice(0, 3).join(" · ")}</span></div>}</div></div>)}
          {busy && <div className="message-row agent"><div className="message-icon"><Bot size={16}/></div><div className="message-bubble thinking"><LoaderCircle size={16}/><div><strong>عامل در حال کار است</strong><span>خواندن ورودی ← به‌روزرسانی حافظه ← اجرای ابزار کاتالوگ</span></div></div></div>}
          <div ref={endRef}/>
        </div>
        {files.length > 0 && <div className="composer-files">{files.map((file) => <span key={`${file.name}-${file.size}`}>{file.type.startsWith("image") ? <FileImage size={14}/> : file.type.startsWith("audio") ? <FileAudio size={14}/> : <FileText size={14}/>}<b>{file.name}</b><button onClick={() => setFiles((items) => items.filter((item) => item !== file))} aria-label={`حذف ${file.name}`}><X size={13}/></button></span>)}</div>}
        {error && <div className="error-box chat-error">{error}</div>}
        <div className="chat-composer"><button className="attach-button" onClick={() => inputRef.current?.click()} aria-label="پیوست فایل"><Paperclip size={20}/></button><input ref={inputRef} hidden type="file" multiple accept="audio/mpeg,audio/mp4,audio/wav,audio/x-m4a,image/jpeg,image/png,image/webp,application/pdf" onChange={async (e) => { const optimized = await Promise.all(Array.from(e.target.files ?? []).map(optimizeImage)); setFiles((items) => [...items, ...optimized].slice(0, 5)); e.target.value = ""; }}/><textarea value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={onKeyDown} placeholder="هر طور راحتی بگو؛ مثلاً عکس پلاک دارم و سه عدد مشابه برای خط گاز می‌خواهم…" aria-label="پیام به اپراتور"/><button className="send-button" onClick={() => void sendMessage()} disabled={!aiStatus?.configured || busy || (!draft.trim() && !files.length)} aria-label="ارسال پیام"><Send size={19}/></button></div>
        <div className="composer-hint"><span>Enter برای ارسال · Shift+Enter خط جدید</span><span>PDF و ویس تا ۱۰MB · عکس بهینه می‌شود</span></div>
      </section>

      <aside className="agent-context">
        <section className="card panel live-case"><div className="section-title"><h2>برداشت زندهٔ عامل</h2>{inquiry ? <span className="badge badge-green">{toPersianDigits(inquiry.confidence)}٪ اطمینان</span> : <span className="badge">منتظر درخواست</span>}</div>
          {!inquiry ? <div className="context-empty"><Sparkles size={28}/><strong>هنوز چیزی استخراج نشده</strong><span>اولین پیام، پروندهٔ واقعی و حافظهٔ قابل‌پیگیری می‌سازد.</span></div> : <><div className="extracted-list">{extracted.map(([key, value]) => <div key={key} title={inquiry.sources[key as keyof typeof inquiry.sources]?.excerpt ?? "ثبت‌شده در پرونده"}><span>{specLabels[key] ?? key}</span><strong>{typeof value === "boolean" ? value ? "بله" : "خیر" : String(value)}</strong><CheckCircle2 size={13}/><small>{inquiry.sources[key as keyof typeof inquiry.sources] ? "شاهد دارد" : "نیازمند بازبینی"}</small></div>)}</div>{inquiry.lastQuestion && <div className="next-question"><span>سؤال ثبت‌شدهٔ عامل</span><strong>{inquiry.lastQuestion}</strong></div>}</>}
        </section>
        <section className="card panel live-matches"><div className="section-title"><h2>تطبیق‌های کاتالوگ</h2><span className="badge">از ۱۶۴ محصول</span></div>
          {!inquiry?.recommendations.length ? <div className="context-empty compact"><FileText size={24}/><span>بعد از استخراج مشخصات، گزینه‌ها اینجا ظاهر می‌شوند.</span></div> : inquiry.recommendations.map((rec, index) => <article className="chat-product" key={rec.id}><div><span className="rank">{toPersianDigits(index + 1)}</span><span><strong>{rec.product?.name}</strong><code>{rec.product?.model}</code></span><b>{toPersianDigits(rec.score)}٪</b></div><p>{rec.rationale}</p><footer><span>{formatToman(rec.product?.demoPrice)}</span><a href={rec.product?.sourceUrl} target="_blank" rel="noreferrer">منبع کاتالوگ <ArrowUpLeft size={12}/></a></footer></article>)}
          {inquiry && <Link href={`/ops/inquiries/${inquiry.id}`} className="button button-secondary full-link">مشاهدهٔ پرونده و تأیید انسانی <ArrowUpLeft size={15}/></Link>}
        </section>
      </aside>
    </div>
  </div>;
}
