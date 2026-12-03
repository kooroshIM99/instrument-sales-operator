import { env } from "cloudflare:workers";
import { asc } from "drizzle-orm";
import rawCatalog from "@/data/catalog.json";
import { ensureDb, getDb } from "@/db";
import { products } from "@/db/schema";
import type { Product } from "@/lib/domain";
import { normalizeSearch, safeJson } from "@/lib/format";
import { curatedProducts } from "./curated";

let catalogSeeded = false;

function asProduct(input: Product): Product {
  const curated = curatedProducts[input.id] ?? {};
  const merged = { ...input, ...curated } as Product;
  merged.specs = { ...input.specs, ...(curated.specs ?? {}) };
  merged.searchableText = normalizeSearch(
    `${merged.name} ${merged.brand} ${merged.model} ${merged.category} ${Object.entries(merged.specs)
      .map(([key, value]) => `${key} ${value}`)
      .join(" ")} ${input.searchableText}`,
  );
  return merged;
}

export const mergedCatalog = (rawCatalog as Product[]).map(asProduct);

export async function ensureCatalogSeeded() {
  await ensureDb();
  if (catalogSeeded) return;
  const count = await env.DB.prepare("SELECT COUNT(*) AS count FROM products").first<{ count: number }>();
  if ((count?.count ?? 0) < mergedCatalog.length) {
    const statements = mergedCatalog.map((product) =>
      env.DB.prepare(
        `INSERT INTO products (id, source_url, name, brand, model, category, specs, public_price, demo_price, demo_stock, lead_time_days, image_url, searchable_text, curated, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
         ON CONFLICT(id) DO UPDATE SET source_url=excluded.source_url, name=excluded.name, brand=excluded.brand, model=excluded.model, category=excluded.category, specs=excluded.specs, public_price=excluded.public_price, demo_price=excluded.demo_price, demo_stock=excluded.demo_stock, lead_time_days=excluded.lead_time_days, image_url=excluded.image_url, searchable_text=excluded.searchable_text, curated=excluded.curated, updated_at=CURRENT_TIMESTAMP`,
      ).bind(
        product.id,
        product.sourceUrl,
        product.name,
        product.brand,
        product.model,
        product.category,
        JSON.stringify(product.specs),
        product.publicPrice,
        product.demoPrice,
        product.demoStock,
        product.leadTimeDays,
        product.imageUrl,
        product.searchableText,
        product.curated ? 1 : 0,
      ),
    );
    for (let index = 0; index < statements.length; index += 40) {
      await env.DB.batch(statements.slice(index, index + 40));
    }
  }
  catalogSeeded = true;
}

export async function getProducts(): Promise<Product[]> {
  await ensureCatalogSeeded();
  const rows = await getDb().select().from(products).orderBy(asc(products.name));
  return rows.map((row) => ({
    ...row,
    specs: safeJson<Record<string, string>>(row.specs, {}),
    curated: Boolean(row.curated),
  }));
}

export async function getProduct(productId: string) {
  const all = await getProducts();
  return all.find((product) => product.id === productId) ?? null;
}

export async function searchProducts(query = "", brand = "", category = "") {
  const all = await getProducts();
  const normalizedQuery = normalizeSearch(query);
  const tokens = normalizedQuery.split(" ").filter(Boolean);
  return all
    .filter((product) => !brand || product.brand === brand)
    .filter((product) => !category || product.category.includes(category))
    .map((product) => {
      const text = product.searchableText || normalizeSearch(`${product.name} ${product.brand} ${product.model}`);
      const score = tokens.length
        ? tokens.reduce((total, token) => total + (text.includes(token) ? 1 : 0), 0) / tokens.length
        : 1;
      return { product, score };
    })
    .filter(({ score }) => !tokens.length || score > 0)
    .sort((a, b) => b.score - a.score || Number(b.product.curated) - Number(a.product.curated))
    .map(({ product }) => product);
}
