import { load } from "cheerio";
import { mkdir, writeFile } from "node:fs/promises";

const ROOT = "https://onlineinstrument.ir";
const SITEMAP = `${ROOT}/sitemap_fa.xml`;
const OUTPUT = new URL("../data/catalog.json", import.meta.url);

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function normalizeText(value = "") {
  return value.replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
}

function parsePersianNumber(value = "") {
  const english = value
    .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
    .replace(/[٬,]/g, "");
  const match = english.match(/\d+/);
  return match ? Number(match[0]) : null;
}

async function fetchText(url, attempts = 3) {
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    const response = await fetch(url, {
      headers: { "user-agent": "OnlineInstrumentConceptDemo/1.0 (+private research demo)" },
    });
    if (response.ok) return response.text();
    if (attempt === attempts) throw new Error(`${response.status} ${url}`);
    await delay(attempt * 500);
  }
  throw new Error(`Failed to fetch ${url}`);
}

function parseProduct(url, html) {
  const $ = load(html);
  const name = normalizeText($("main h1").first().text() || $("h1").first().text());
  const mainText = normalizeText($("main").text());
  const brandLink = $("main a[href*='/b/']").first();
  const brandText = normalizeText(brandLink.text()).replace(/^محصولات\s*/u, "");
  const modelMatch = mainText.match(/کد محصول:\s*([^\n]{1,80}?)(?=ویژگی|مشخصات|کاربرد|فرم درخواست|$)/u);
  const model = normalizeText(modelMatch?.[1] || "");
  const breadcrumb = $("main nav[aria-label='breadcrumb'] a")
    .map((_, element) => normalizeText($(element).text()))
    .get()
    .filter(Boolean);
  const specs = {};
  $("main li").each((_, element) => {
    const text = normalizeText($(element).text().replace(/^\s*/, ""));
    if (!text || text.length > 220) return;
    const [rawKey, ...rest] = text.split(":");
    if (rest.length) specs[normalizeText(rawKey)] = normalizeText(rest.join(":"));
  });
  const priceText = normalizeText($("main").text()).match(/قیمت:\s*([۰-۹0-9٬,]+)\s*تومان/u)?.[1] || "";
  const image = $("main img[src*='/img/products/']").first().attr("src") || "";
  const id = url.match(/\/p\/(\d+)/)?.[1] || crypto.randomUUID();
  return {
    id,
    sourceUrl: url,
    name,
    brand: brandText || "نامشخص",
    model,
    category: breadcrumb.slice(1).join(" / "),
    specs,
    publicPrice: parsePersianNumber(priceText),
    demoPrice: null,
    demoStock: 0,
    leadTimeDays: 21,
    imageUrl: image.startsWith("http") ? image : image ? `${ROOT}${image}` : "",
    searchableText: normalizeText(`${name} ${brandText} ${model} ${breadcrumb.join(" ")} ${mainText.slice(0, 2200)}`),
    curated: false,
  };
}

const sitemapXml = await fetchText(SITEMAP);
const productUrls = [...sitemapXml.matchAll(/<loc>(https:\/\/onlineinstrument\.ir\/p\/[^<]+)<\/loc>/g)]
  .map((match) => match[1])
  .filter((url, index, all) => all.indexOf(url) === index);

const products = [];
for (let index = 0; index < productUrls.length; index += 1) {
  const url = productUrls[index];
  try {
    products.push(parseProduct(url, await fetchText(url)));
  } catch (error) {
    console.warn(`Skipped ${url}: ${error instanceof Error ? error.message : String(error)}`);
  }
  if ((index + 1) % 20 === 0) console.log(`Fetched ${index + 1}/${productUrls.length}`);
  await delay(80);
}

await mkdir(new URL("../data/", import.meta.url), { recursive: true });
await writeFile(OUTPUT, `${JSON.stringify(products, null, 2)}\n`, "utf8");
console.log(`Saved ${products.length} products to ${OUTPUT.pathname}`);
