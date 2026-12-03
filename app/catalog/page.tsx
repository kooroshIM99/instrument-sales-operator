"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { ArrowUpLeft, Boxes, Database, Search, SlidersHorizontal } from "lucide-react";
import type { Product } from "@/lib/domain";
import { api } from "@/lib/client-api";
import { formatToman, toPersianDigits } from "@/lib/format";
import { Empty } from "@/components/ui";

export default function CatalogPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [query, setQuery] = useState("");
  const [brand, setBrand] = useState("");
  const [loading, setLoading] = useState(true);
  useEffect(() => { api<{ products: Product[] }>("/api/catalog?limit=200").then((r) => setProducts(r.products)).finally(() => setLoading(false)); }, []);
  const brands = useMemo(() => [...new Set(products.map((p) => p.brand).filter(Boolean))].sort(), [products]);
  const visible = useMemo(() => products.filter((p) => (!brand || p.brand === brand) && (!query || `${p.name} ${p.model} ${p.category} ${Object.values(p.specs).join(" ")}`.toLowerCase().includes(query.toLowerCase()))), [products, query, brand]);
  return <div className="page">
    <header className="page-header"><div><p className="eyebrow">کاتالوگ دانش محصول</p><h1>هر پیشنهاد، پشتوانهٔ قابل مشاهده دارد</h1><p>اطلاعات عمومی سایت وارد شده و محصولات هستهٔ ترانسمیتر فشار برای سناریوی فروش پاک‌سازی شده‌اند.</p></div><div className="catalog-count"><Database size={17}/><strong>{toPersianDigits(products.length)}</strong><span>محصول</span></div></header>
    <section className="catalog-toolbar card"><label className="catalog-search"><Search size={19}/><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="مدل، برند، رنج فشار یا کد محصول…"/></label><label className="catalog-filter"><SlidersHorizontal size={17}/><select value={brand} onChange={(e) => setBrand(e.target.value)}><option value="">همه برندها</option>{brands.map((b) => <option key={b}>{b}</option>)}</select></label></section>
    {loading ? <div className="card"><Empty title="در حال آماده‌سازی کاتالوگ" text="۱۶۴ صفحه محصول خوانده می‌شود."/></div> : visible.length === 0 ? <div className="card"><Empty title="محصولی پیدا نشد" text="عبارت یا فیلتر برند را تغییر دهید."/></div> : <section className="catalog-grid">{visible.map((product) => <article className={`card product-card ${product.curated ? "curated" : ""}`} key={product.id}>
      <div className="product-image">{product.imageUrl ? <Image src={product.imageUrl} alt={product.name} fill sizes="(max-width: 720px) 100vw, 30vw" unoptimized/> : <Boxes size={32}/>}<span className="badge">{product.brand || "بدون برند"}</span></div>
      <div className="product-body"><div className="product-meta"><span>{product.category || "ابزار دقیق"}</span>{product.curated && <span className="badge badge-green">پاک‌سازی‌شده</span>}</div><h2>{product.name}</h2><code>{product.model || `OI-${product.id}`}</code>
      <dl>{Object.entries(product.specs).slice(0, 3).map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>
      <div className="product-price"><span>{formatToman(product.demoPrice ?? product.publicPrice)}</span><small>{product.demoStock ? `${toPersianDigits(product.demoStock)} عدد موجودی نمایشی` : `تأمین ${toPersianDigits(product.leadTimeDays)} روزه`}</small></div>
      <a className="source-link" href={product.sourceUrl} target="_blank" rel="noreferrer">مشاهده منبع اصلی <ArrowUpLeft size={14}/></a></div>
    </article>)}</section>}
  </div>;
}
