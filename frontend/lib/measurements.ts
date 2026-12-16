import { cm, type Product } from "./shop.ts";

export function sizeRows(product: Pick<Product, "variants" | "lengths">) {
  return product.variants.map(({ size }) => {
    const length = product.lengths?.[size];
    const known = typeof length === "number" && Number.isFinite(length) && length > 0;
    return { size, known, label: known ? cm(length) : "Ölçü belirtilmedi" };
  });
}

export function heelLabel({ heelCm }: Pick<Product, "heelCm">) {
  return heelCm != null && Number.isFinite(heelCm) && heelCm >= 0
    ? "Topuk yüksekliği " + cm(heelCm)
    : "Topuk yüksekliği belirtilmedi";
}
