import { searchProducts } from "@/lib/catalog/server";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const query = url.searchParams.get("q") ?? "";
  const brand = url.searchParams.get("brand") ?? "";
  const category = url.searchParams.get("category") ?? "";
  const page = Math.max(1, Number(url.searchParams.get("page") ?? 1));
  const limit = Math.min(200, Math.max(6, Number(url.searchParams.get("limit") ?? 24)));
  const all = await searchProducts(query, brand, category);
  return Response.json({
    products: all.slice((page - 1) * limit, page * limit),
    total: all.length,
    page,
    pages: Math.max(1, Math.ceil(all.length / limit)),
    brands: [...new Set(all.map((product) => product.brand))].sort(),
  });
}
