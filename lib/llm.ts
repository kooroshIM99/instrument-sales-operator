type LlmConfig = { apiKey: string; baseUrl: string; model: string; embeddingModel: string };

export function llmConfig(): LlmConfig {
  const env = (globalThis as unknown as { process?: { env?: Record<string, string> } }).process?.env ?? {};
  return {
    apiKey: env.LLM_API_KEY ?? "",
    baseUrl: (env.LLM_BASE_URL ?? "https://api.gapgpt.app/v1").replace(/\/$/, ""),
    model: env.LLM_MODEL_NAME ?? "gpt-4.1-mini",
    embeddingModel: env.EMBEDDING_MODEL_NAME ?? "text-embedding-3-large",
  };
}

export function liveAiConfigured() {
  return Boolean(llmConfig().apiKey);
}

async function wait(ms: number) {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

export async function llmJson(path: string, body: unknown, options: { timeoutMs?: number; retries?: number } = {}) {
  const { apiKey, baseUrl } = llmConfig();
  if (!apiKey) throw new Error("مدل زنده پیکربندی نشده است");
  const retries = options.retries ?? 1;
  let lastError: Error | null = null;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 28_000);
    try {
      const response = await fetch(`${baseUrl}${path}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      if (!response.ok) {
        const retryable = response.status === 429 || response.status >= 500;
        const message = (await response.text()).slice(0, 280);
        if (!retryable || attempt === retries) throw new Error(`سرویس مدل پاسخ ${response.status} داد: ${message}`);
        lastError = new Error(`سرویس مدل پاسخ ${response.status} داد`);
      } else {
        return await response.json();
      }
    } catch (error) {
      lastError = error instanceof Error && error.name === "AbortError" ? new Error("زمان پاسخ مدل تمام شد") : error as Error;
      if (attempt === retries) throw lastError;
    } finally {
      clearTimeout(timer);
    }
    await wait(350 * (attempt + 1));
  }
  throw lastError ?? new Error("فراخوانی مدل ناموفق بود");
}

export async function transcribeAudio(file: Blob, fileName: string) {
  const { apiKey, baseUrl } = llmConfig();
  if (!apiKey) throw new Error("مدل زنده پیکربندی نشده است");
  const form = new FormData();
  form.set("file", file, fileName);
  form.set("model", "whisper-1");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 35_000);
  try {
    const response = await fetch(`${baseUrl}/audio/transcriptions`, { method: "POST", headers: { Authorization: `Bearer ${apiKey}` }, body: form, signal: controller.signal });
    if (!response.ok) throw new Error(`رونویسی ویس با پاسخ ${response.status} متوقف شد`);
    const payload = await response.json() as { text?: string };
    if (!payload.text?.trim()) throw new Error("رونویسی ویس خالی بود");
    return payload.text.trim();
  } finally {
    clearTimeout(timer);
  }
}
