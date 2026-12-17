// Local fixture prices are integers in kuruş. Never send them as order prices.
// Mağazanın numara aralığı (Eyyüb, 2026-12-17: 35 ve 41 yok).
export const sizes = [36, 37, 38, 39, 40];
export const categories = ["Klasik", "Stiletto", "Çantalı takımlar"] as const;
export const occasions = ["Günlük", "Ofis", "Davet"] as const;
export type Category = (typeof categories)[number];
export type Occasion = (typeof occasions)[number];
export type Photo = { src: string; alt: string; fit?: "contain" | "cover" };
export type Product = {
  handle: string;
  name: string;
  category: Category;
  occasions: Occasion[];
  price: number;
  color: string;
  tone: string;
  shape: string;
  family: string;
  heelCm?: number;
  description?: string;
  fitNote?: string;
  material?: string;
  bagNote?: string;
  lengths?: Partial<Record<number, number>>;
  variants: Variant[];
  photos: Photo[];
  /** Siparişten kargoya veriliş, tahmini iş günü. */
  shipDays?: number;
  /** Kampanyadaysa üstü çizili normal fiyat (kuruş). */
  compareAt?: number;
  /** Yayındaki kampanya (T-CL-011): ad, sayfa adresi, bitiş, indirim oranı, rozet gösterilsin mi. */
  campaign?: Campaign;
};

/** `sizes`: numaraya özel kampanyada indirimli numaralar; yoksa bütün numaralar. */
export type Campaign = { name: string; slug: string; endsAt: string; rate: number; badge: boolean; sizes?: number[] };
/** `price`/`compareAt` yalnız numaranın fiyatı ürününkinden farklıysa (numaraya özel kampanya) gelir. */
export type Variant = { id: string; size: number; stock: number; price?: number; compareAt?: number };

/** Seçilen numaranın fiyatı; numara seçilmemişse ürünün en düşük fiyatı. */
export function priceOf(p: Product, v?: Variant | null): { price: number; compareAt?: number } {
  if (v?.price != null) return { price: v.price, compareAt: v.compareAt };
  return { price: p.price, compareAt: p.compareAt };
}

export type Filters = {
  size: number | null;
  category: Category | "";
  material?: string;
  occasion: Occasion | "";
  color: string;
  shape: string;
  heelCm: number | null;
  search: string;
  sort: "featured" | "low" | "high";
  favoritesOnly: boolean;
};

export const all: Filters = {
  size: null, heelCm: null, category: "", material: "", occasion: "", color: "", shape: "",
  search: "", sort: "featured", favoritesOnly: false,
};

export const cm = (value: number) => value.toLocaleString("tr-TR") + " cm";

export const money = (amount: number) =>
  (amount / 100).toLocaleString("tr-TR", { minimumFractionDigits: amount % 100 ? 2 : 0 }) + " TL";

const normalize = (value: string) => value.toLocaleLowerCase("tr-TR")
  .replaceAll("ı", "i").normalize("NFD").replace(/\p{M}/gu, "");

export function materialGroup(p: Pick<Product, "handle" | "material">) {
  if (p.handle === "blok-siyah") return "Cilt";
  return p.material?.trim() || "";
}

export function filterProducts(products: Product[], query: Filters, favorites: string[]) {
  const terms = normalize(query.search.trim()).split(/\s+/);
  const result = products.filter(p => {
    if (query.category && p.category !== query.category) return false;
    if (query.occasion && !p.occasions.includes(query.occasion)) return false;
    if (query.color && query.color !== p.color) return false;
    if (query.material && materialGroup(p) !== query.material) return false;
    if (query.shape && p.shape !== query.shape) return false;
    if (query.heelCm != null && p.heelCm !== query.heelCm) return false;
    if (query.favoritesOnly && !favorites.includes(p.handle)) return false;
    const available = p.variants.filter(v => v.stock > 0 && (!query.size || query.size === v.size));
    if (!available.length) return false;
    const text = normalize([p.name, p.color, p.category, p.shape, p.description, p.material, materialGroup(p), p.heelCm == null ? "" : cm(p.heelCm), ...p.occasions,
      ...available.map(v => v.size)].join(" "));
    return terms.every(word => text.includes(word));
  });
  if (query.sort !== "featured") {
    result.sort((a, b) => query.sort === "low" ? a.price - b.price : b.price - a.price);
  }
  return result;
}

export type CartItem = { variantId: string; quantity: number };
export type Line = CartItem & { product: Product; size: number; stock: number; price: number };

export function resolveCart(products: Product[], items: CartItem[]): Line[] {
  const lines: Line[] = [];
  for (const item of items) {
    const product = products.find(p => p.variants.some(v => v.id === item.variantId));
    const variant = product?.variants.find(v => v.id === item.variantId);
    if (product && variant) {
      lines.push({ ...item, product, stock: variant.stock, size: variant.size, price: priceOf(product, variant).price });
    }
  }
  return lines;
}

// Only variant IDs, quantities and favorite handles survive a reload.
export function restore(products: Product[], value: string) {
  const cart: CartItem[] = [];
  const favorites: string[] = [];
  try {
    const saved = JSON.parse(value);
    if (Array.isArray(saved?.cart)) {
      for (const row of saved.cart) {
        if (!Number.isSafeInteger(row?.quantity) || row.quantity < 1 || row.quantity > 999) continue;
        if (cart.some(c => c.variantId === row.variantId)) continue;
        if (!products.some(p => p.variants.some(v => v.id === row.variantId))) continue;
        cart.push({ variantId: row.variantId, quantity: row.quantity });
      }
    }
    if (Array.isArray(saved?.favorites)) {
      for (const p of products) if (saved.favorites.includes(p.handle)) favorites.push(p.handle);
    }
  } catch { /* An invalid local snapshot starts empty. */ }
  return { cart, favorites };
}

export function setQuantity(cart: CartItem[], variant: { id: string; stock: number }, quantity: number) {
  const others = cart.filter(row => row.variantId !== variant.id);
  if (!Number.isSafeInteger(quantity) || quantity < 0 || quantity > variant.stock) return cart;
  if (quantity === 0) return others;
  const updated = { variantId: variant.id, quantity };
  if (others.length === cart.length) return [...cart, updated];
  return cart.map(row => row.variantId === variant.id ? updated : row);
}

export function changeCartSize(cart: CartItem[], product: Product, from: string, to: string): CartItem[] {
  const source = cart.find(row => row.variantId === from);
  const target = product.variants.find(v => v.id === to);
  if (!source || !target || from === to || !product.variants.some(v => v.id === from)) return cart;

  const existing = cart.find(row => row.variantId === to);
  const quantity = source.quantity + (existing?.quantity ?? 0);
  if (!Number.isSafeInteger(quantity) || quantity > target.stock || quantity > 999) return cart;

  const keep = existing ? to : from;
  return cart.filter(row => !existing || row.variantId !== from)
    .map(row => row.variantId === keep ? { variantId: to, quantity } : row);
}

export function totals(lines: Line[], shippingFee: number) {
  const subtotal = lines.reduce((sum, row) => sum + row.price * row.quantity, 0);
  const shipping = lines.length ? shippingFee : 0;
  return {
    subtotal, shipping, total: subtotal + shipping,
    count: lines.reduce((sum, x) => sum + x.quantity, 0),
    canCheckout: lines.length > 0 && lines.every(l => l.quantity > 0 && l.quantity <= l.stock),
  };
}

export function checkoutItems(cart: CartItem[], singleVariantId?: string): CartItem[] {
  return singleVariantId ? [{ variantId: singleVariantId, quantity: 1 }] : cart;
}
