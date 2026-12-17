import { filterProducts, type Filters, type Product } from "./shop.ts";

// Sayım sırasında yalnızca ilgili filtrenin kendi seçimi kaldırılır.
export function facetCounts(products: Product[], filters: Filters, favorites: string[],
  field: "size" | "color" | "shape" | "heelCm" | "occasion") {
  const query: Filters = { ...filters, [field]: field === "size" || field === "heelCm" ? null : "", sort: "featured" };
  const matches = filterProducts(products, query, favorites);
  const counts = new Map<number | string, number>();
  for (const p of matches) {
    const values = field === "size" ? p.variants.filter(v => v.stock > 0).map(v => v.size)
      : field === "occasion" ? p.occasions : [p[field]];
    for (const value of new Set<string | number | undefined>(values)) {
      if (value != null) counts.set(value, (counts.get(value) ?? 0) + 1);
    }
  }
  return (value: string | number) => value === "" ? matches.length : counts.get(value) ?? 0;
}

export function similar(products: Product[], current: Product, size: number | null) {
  return products.filter(p => p.handle !== current.handle &&
    p.variants.some(v => v.stock > 0 && (size == null || v.size === size)))
    .map(p => {
      const shared = p.occasions.filter(o => current.occasions.includes(o)).length;
      const score = (p.category === current.category ? 5 : 0) + (p.shape === current.shape ? 3 : 0)
        + (p.family === current.family ? 4 : 0) + shared * 2
        + (p.heelCm != null && current.heelCm != null && Math.abs(p.heelCm - current.heelCm) <= 1 ? 2 : 0)
        + (p.color === current.color ? 1 : 0);
      return { p, score };
    }).filter(item => item.score >= 2)
    .sort((a, b) => b.score - a.score).slice(0, 4).map(item => item.p);
}

export function recentHandles(raw: string, current?: string): string[] {
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { parsed = []; }
  const handles = Array.isArray(parsed) ? parsed.filter(h => typeof h === "string" && h) : [];
  return [...new Set<string>(current ? [current, ...handles] : handles)].slice(0, 12);
}
