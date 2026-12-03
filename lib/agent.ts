import { z } from "zod";
import type { ExtractedRequirement } from "@/lib/domain";
import { normalizeSearch } from "@/lib/format";

const requirementSchema = z.object({
  productType: z.string().default("ترانسمیتر فشار"),
  brand: z.string().nullable().default(null),
  model: z.string().nullable().default(null),
  quantity: z.number().int().positive().nullable().default(null),
  pressureRange: z.string().nullable().default(null),
  outputSignal: z.string().nullable().default(null),
  processConnection: z.string().nullable().default(null),
  hazardousArea: z.boolean().nullable().default(null),
  medium: z.string().nullable().default(null),
  deliveryCity: z.string().nullable().default(null),
  deliveryDeadline: z.string().nullable().default(null),
  notes: z.array(z.string()).default([]),
});

function config() {
  const processEnv = (globalThis as unknown as { process?: { env?: Record<string, string> } }).process?.env ?? {};
  return {
    apiKey: processEnv.LLM_API_KEY ?? "",
    baseUrl: (processEnv.LLM_BASE_URL ?? "https://api.gapgpt.app/v1").replace(/\/$/, ""),
    model: processEnv.LLM_MODEL_NAME ?? "gpt-4.1-mini",
  };
}

export function liveAiConfigured() {
  return Boolean(config().apiKey);
}

export async function generateSalesReply(input: { message: string; requirement: ExtractedRequirement; missing: string[]; products: Array<{ name: string; model: string; rationale: string; evidence: string[] }> }) {
  const { apiKey, baseUrl, model } = config();
  if (!apiKey) return null;
  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      messages: [
        { role: "system", content: "تو کارشناس فروش فارسی تجهیزات ابزار دقیق هستی. کوتاه، دقیق و صادق باش. فقط از داده‌های JSON داده‌شده استفاده کن؛ اگر اطلاعات ناقص است سؤال بپرس و درباره مشخصات یا موجودی حدس نزن." },
        { role: "user", content: JSON.stringify(input) },
      ],
    }),
  });
  if (!response.ok) return null;
  const payload = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
  return payload.choices?.[0]?.message?.content?.trim() || null;
}

function persianToEnglish(value: string) {
  return value.replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)));
}

function extractQuantity(normalized: string) {
  const numeric = normalized.match(/(?:^|\s)(?:تعداد\s*)?(\d{1,3})\s*(?:عدد|دستگاه|مورد)(?:\s|$)/) ?? normalized.match(/(?:^|\s)تعداد\s*(\d{1,3})(?:\s|$)/);
  if (numeric) return Number(numeric[1]);
  const words: Record<string, number> = { یک: 1, دو: 2, سه: 3, چهار: 4, پنج: 5, شش: 6, هفت: 7, هشت: 8, نه: 9, ده: 10 };
  const word = normalized.match(/(?:^|\s)(یک|دو|سه|چهار|پنج|شش|هفت|هشت|نه|ده)\s*(?:عدد|دستگاه|تا|مورد)(?:\s|$)/);
  return word ? words[word[1]] : null;
}

export function replayExtract(text: string): ExtractedRequirement {
  const normalized = normalizeSearch(persianToEnglish(text));
  const model = /\ba\s*10\b/.test(normalized)
    ? "A-10"
    : /\bs\s*10\b/.test(normalized)
      ? "S-10"
      : /\bs\s*20\b/.test(normalized)
        ? "S-20"
        : /\be\s*10\b/.test(normalized)
          ? "E-10"
          : /\bis\s*20\b/.test(normalized)
            ? "IS-20"
            : normalized.includes("vegabar 81")
              ? "VEGABAR 81"
              : normalized.includes("vegabar 18")
                ? "VEGABAR 18"
                : normalized.includes("pmd75b") || normalized.includes("deltabar")
                  ? "Deltabar PMD75B"
                  : normalized.includes("sdm18") || normalized.includes("sdm 18")
                    ? "SDM18"
              : null;
  const barMatch = normalized.match(/(?:0\s*(?:تا|الی|-)\s*)?(\d{1,4})\s*bar|(?:0\s*(?:تا|الی|-)\s*)?(\d{1,4})\s*بار/);
  const deadlineMatch = normalized.match(/(\d{1,2})\s*(?:روز|هفته)/);
  return {
    productType: normalized.includes("ترانسمیتر") ? "ترانسمیتر فشار" : "تجهیز ابزار دقیق",
    brand: normalized.includes("wika") || normalized.includes("ویکا") ? "WIKA" : normalized.includes("vega") || normalized.includes("وگا") ? "VEGA" : null,
    model,
    quantity: extractQuantity(normalized),
    pressureRange: barMatch ? `${barMatch[1] ?? barMatch[2]} بار` : null,
    outputSignal: /4\s*(?:تا|\.\.\.|-)\s*20|4\s*20/.test(normalized) ? "۴ تا ۲۰ میلی‌آمپر" : null,
    processConnection: /1\s*\/\s*4|1 4|یک چهارم/.test(normalized) ? "1/4 NPT" : null,
    hazardousArea: /ضدانفجار|ضد انفجار|explosion|ex proof/.test(normalized) ? true : /غیرخطرناک|معمولی/.test(normalized) ? false : null,
    medium: normalized.includes("هیدرولیک") ? "روغن هیدرولیک" : normalized.includes("گاز") ? "گاز" : normalized.includes("آب") ? "آب" : null,
    deliveryCity: normalized.includes("تهران") ? "تهران" : normalized.includes("اصفهان") ? "اصفهان" : normalized.includes("اهواز") ? "اهواز" : null,
    deliveryDeadline: deadlineMatch ? deadlineMatch[0] : null,
    notes: model ? ["مدل از متن یا تصویر درخواست تشخیص داده شد"] : [],
  };
}

export function missingQuestions(requirement: ExtractedRequirement) {
  const questions: string[] = [];
  if (!requirement.model && !requirement.pressureRange) questions.push("مدل دقیق یا رنج فشار موردنیاز چیست؟");
  if (!requirement.quantity) questions.push("تعداد موردنیاز را اعلام می‌کنید؟");
  if (!requirement.outputSignal) questions.push("سیگنال خروجی مدنظر ۴ تا ۲۰ میلی‌آمپر است یا گزینه دیگری؟");
  if (!requirement.processConnection) questions.push("نوع و سایز اتصال فرایندی چیست؟");
  if (requirement.hazardousArea === null) questions.push("محل نصب در ناحیه خطرناک و نیازمند گواهی ضدانفجار است؟");
  if (!requirement.deliveryCity) questions.push("مقصد تحویل کدام شهر است؟");
  return questions;
}

async function callJsonModel(text: string, imageDataUrls: string[], files: Array<{ name: string; dataUrl: string }>) {
  const { apiKey, baseUrl, model } = config();
  if (!apiKey) throw new Error("کلید مدل تنظیم نشده است");
  const content: Array<Record<string, unknown>> = [
    {
      type: "text",
      text: `درخواست زیر را فقط به JSON تبدیل کن. حدس نزن و مقدار نامشخص را null بگذار. فیلدها: productType, brand, model, quantity, pressureRange, outputSignal, processConnection, hazardousArea, medium, deliveryCity, deliveryDeadline, notes.\n\n${text}`,
    },
    ...imageDataUrls.map((imageUrl) => ({ type: "image_url", image_url: { url: imageUrl, detail: "low" } })),
    ...files.map((file) => ({ type: "file", file: { filename: file.name, file_data: file.dataUrl } })),
  ];
  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: "تو استخراج‌گر محافظه‌کار درخواست تجهیزات ابزار دقیق هستی. فقط JSON معتبر برگردان." },
        { role: "user", content },
      ],
    }),
  });
  if (!response.ok) throw new Error(`خطای مدل: ${response.status}`);
  const payload = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
  const raw = payload.choices?.[0]?.message?.content;
  if (!raw) throw new Error("پاسخ مدل خالی است");
  return requirementSchema.parse(JSON.parse(raw));
}

export async function transcribeAudio(file: Blob, fileName: string) {
  const { apiKey, baseUrl } = config();
  if (!apiKey) throw new Error("کلید مدل تنظیم نشده است");
  const form = new FormData();
  form.set("file", file, fileName);
  form.set("model", "whisper-1");
  const response = await fetch(`${baseUrl}/audio/transcriptions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}` },
    body: form,
  });
  if (!response.ok) throw new Error(`خطای رونویسی: ${response.status}`);
  const payload = (await response.json()) as { text?: string };
  if (!payload.text) throw new Error("متن ویس خالی است");
  return payload.text;
}

export async function embedText(input: string) {
  const { apiKey, baseUrl } = config();
  if (!apiKey) throw new Error("کلید مدل تنظیم نشده است");
  const response = await fetch(`${baseUrl}/embeddings`, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: "text-embedding-3-large", input }),
  });
  if (!response.ok) throw new Error(`خطای امبدینگ: ${response.status}`);
  const payload = (await response.json()) as { data?: Array<{ embedding?: number[] }> };
  return payload.data?.[0]?.embedding ?? [];
}

export async function analyzeRequirement(options: { text: string; mode: "live" | "replay"; imageDataUrls?: string[]; files?: Array<{ name: string; dataUrl: string }> }) {
  const started = Date.now();
  if (options.mode === "live") {
    try {
      const requirement = await callJsonModel(options.text, options.imageDataUrls ?? [], options.files ?? []);
      return { requirement, missing: missingQuestions(requirement), liveUsed: true, latencyMs: Date.now() - started, warning: null };
    } catch (error) {
      const requirement = replayExtract(options.text);
      return {
        requirement,
        missing: missingQuestions(requirement),
        liveUsed: false,
        latencyMs: Date.now() - started,
        warning: `تحلیل زنده در دسترس نبود؛ بازپخش قابل‌تکرار استفاده شد. ${error instanceof Error ? error.message : ""}`.trim(),
      };
    }
  }
  const requirement = replayExtract(options.text);
  return { requirement, missing: missingQuestions(requirement), liveUsed: false, latencyMs: Date.now() - started, warning: null };
}
