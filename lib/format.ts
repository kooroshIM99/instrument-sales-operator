const persianDigits = "۰۱۲۳۴۵۶۷۸۹";

export function toPersianDigits(value: string | number) {
  return String(value).replace(/\d/g, (digit) => persianDigits[Number(digit)]);
}

export function formatToman(value: number | null | undefined) {
  if (value == null) return "قیمت با استعلام";
  return `${toPersianDigits(new Intl.NumberFormat("en-US").format(value))} تومان`;
}

export function normalizeSearch(value: string) {
  return value
    .toLowerCase()
    .replace(/[يى]/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/[۰-۹]/g, (d) => String(persianDigits.indexOf(d)))
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export function safeJson<T>(value: string | null | undefined, fallback: T): T {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

export function statusLabel(status: string) {
  const labels: Record<string, string> = {
    received: "دریافت‌شده",
    extracting: "در حال تحلیل",
    needs_info: "نیازمند اطلاعات",
    matched: "تطبیق‌یافته",
    awaiting_approval: "منتظر تأیید",
    approved: "تأیید کارشناس",
    quoted: "پیش‌فاکتور صادر شد",
    sent_simulated: "ارسال شبیه‌سازی‌شده",
    deposit_received: "پیش‌پرداخت دریافت شد",
    lost: "از دست‌رفته",
    error: "خطا",
  };
  return labels[status] ?? status;
}
