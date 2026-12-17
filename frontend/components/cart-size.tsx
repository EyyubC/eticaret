import { money, priceOf, type Line } from "../lib/shop";
import { useShop } from "./context";
import styles from "./cart-size.module.css";

export function CartSize({ line }: { line: Line }) {
  const { cart, resize } = useShop();
  const { product: p, quantity, variantId } = line;
  return <label className={styles.size}>
    <span>Numara · Birim fiyat</span>
    <select aria-label={p.name + " " + p.color + " numara"} value={variantId}
      data-cart-size={variantId}
      onChange={event => {
        const target = event.currentTarget.value;
        const panel = event.currentTarget.closest("dialog");
        resize(p, variantId, target);
        requestAnimationFrame(() => {
          const controls = panel?.querySelectorAll<HTMLSelectElement>("select[data-cart-size]");
          Array.from(controls ?? []).find(el => el.dataset.cartSize === target)?.focus();
        });
      }}>
      {p.variants.map(v => {
        const current = v.id === variantId;
        const other = current ? 0 : cart.find(row => row.variantId === v.id)?.quantity ?? 0;
        const total = quantity + other;
        const unavailable = total > v.stock || total > 999;
        const note = !v.stock ? "Tükendi" : unavailable ? "Yetersiz stok"
          : other ? total + " adet olacak" : "";
        return <option key={v.id} value={v.id} disabled={!current && unavailable}>
          {v.size} · {money(priceOf(p, v).price)}{note && " · " + note}
        </option>;
      })}
    </select>
  </label>;
}
