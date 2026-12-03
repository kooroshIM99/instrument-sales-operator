import { AlertTriangle, CheckCircle2, Clock3, FileText, Sparkles } from "lucide-react";
import { statusLabel } from "@/lib/format";

export function StatusBadge({ status }: { status: string }) {
  const tone = status === "deposit_received" || status === "quoted" ? "badge-green" : status === "needs_info" ? "badge-amber" : status === "error" || status === "lost" ? "badge-red" : "";
  return <span className={`badge ${tone}`}>{statusLabel(status)}</span>;
}

export function Confidence({ value }: { value: number }) {
  const Icon = value >= 85 ? CheckCircle2 : value >= 60 ? Clock3 : AlertTriangle;
  return <span className={`confidence ${value < 60 ? "confidence-low" : ""}`}><Icon size={14} /> اطمینان {value}٪</span>;
}

export function Empty({ title, text }: { title: string; text: string }) {
  return <div className="empty-state"><Sparkles size={28} /><strong>{title}</strong><span>{text}</span></div>;
}

export function QuoteMark() {
  return <span className="quote-mark"><FileText size={14} /> محاسبه قطعی</span>;
}
