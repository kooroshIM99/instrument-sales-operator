import type { ExtractedRequirement, Product, Recommendation } from "@/lib/domain";
import { normalizeSearch } from "@/lib/format";

export function scoreProduct(requirement: ExtractedRequirement, product: Product) {
  const haystack = normalizeSearch(`${product.name} ${product.brand} ${product.model} ${product.searchableText}`);
  let score = 0;
  const evidence: string[] = [];
  const penalties: string[] = [];

  const addMatch = (value: string | null, points: number, label: string) => {
    if (!value) return false;
    const normalized = normalizeSearch(value);
    if (haystack.includes(normalized)) {
      score += points;
      evidence.push(`${label}: ${value}`);
      return true;
    }
    return false;
  };

  if (requirement.model) {
    const requestedModel = normalizeSearch(requirement.model);
    const productModel = normalizeSearch(product.model);
    if (productModel === requestedModel) {
      score += 55;
      evidence.push(`مدل دقیق: ${requirement.model}`);
    } else if (haystack.includes(requestedModel)) {
      score += 8;
      evidence.push(`اشاره مرتبط با مدل: ${requirement.model}`);
    }
  }
  addMatch(requirement.brand, 18, "برند");
  addMatch(requirement.productType, 10, "نوع تجهیز");
  const rangeMatched = addMatch(requirement.pressureRange, 12, "رنج فشار");
  const outputMatched = addMatch(requirement.outputSignal, 10, "خروجی");
  const connectionMatched = addMatch(requirement.processConnection, 10, "اتصال");
  if (requirement.pressureRange && !rangeMatched) penalties.push(`رنج درخواستی ${requirement.pressureRange} در کاتالوگ صریحاً تأیید نشده`);
  if (requirement.outputSignal && !outputMatched) penalties.push(`خروجی ${requirement.outputSignal} در کاتالوگ صریحاً تأیید نشده`);
  if (requirement.processConnection && !connectionMatched) penalties.push(`اتصال ${requirement.processConnection} در کاتالوگ صریحاً تأیید نشده`);

  if (requirement.hazardousArea === true) {
    const safetyText = normalizeSearch(`${product.name} ${product.model} ${product.category} ${Object.entries(product.specs).map(([key, value]) => `${key} ${value}`).join(" ")}`);
    if (/ضدانفجار|ضد انفجار|(?:^|\s)ex(?:\s|$)|atex|intrinsically safe/i.test(safetyText)) {
      score += 18;
      evidence.push("مناسب ناحیه خطرناک");
    } else {
      score -= 60;
      penalties.push("حفاظت ضدانفجار در کاتالوگ تأیید نشده");
    }
  }

  if (product.curated) score += 4;
  if (product.demoStock > 0) score += Math.min(6, product.demoStock);
  return { score: Math.max(0, Math.min(100, score)), evidence, penalties };
}

export function recommendProducts(requirement: ExtractedRequirement, products: Product[]): Recommendation[] {
  const ranked = products
    .map((product) => ({ product, ...scoreProduct(requirement, product) }))
    .sort((a, b) => b.score - a.score);
  if (!ranked.length || ranked[0].score < 24) return [];

  const exact = ranked[0];
  const fast = ranked
    .filter((item) => item.product.id !== exact.product.id && item.score >= 24)
    .sort((a, b) => a.product.leadTimeDays - b.product.leadTimeDays || b.score - a.score)[0];
  const economic = ranked
    .filter((item) => ![exact.product.id, fast?.product.id].includes(item.product.id) && item.score >= 20)
    .sort((a, b) => (a.product.demoPrice ?? Number.MAX_SAFE_INTEGER) - (b.product.demoPrice ?? Number.MAX_SAFE_INTEGER))[0];

  return [
    { item: exact, tier: "exact" as const, rationale: "بیشترین انطباق مستند با نیاز استخراج‌شده" },
    fast ? { item: fast, tier: "fast" as const, rationale: "گزینه قابل‌تأمین‌تر با زمان تحویل کوتاه‌تر" } : null,
    economic ? { item: economic, tier: "economic" as const, rationale: "جایگزین اقتصادی با حفظ بیشترین مشخصات ممکن" } : null,
  ]
    .filter(Boolean)
    .map((entry) => {
      const { item, tier, rationale } = entry!;
      return {
        id: crypto.randomUUID(),
        productId: item.product.id,
        tier,
        score: item.score,
        rationale: item.penalties.length ? `${rationale}؛ ${item.penalties.join("؛ ")}` : rationale,
        evidence: item.evidence,
        approved: false,
        product: item.product,
      };
    });
}
