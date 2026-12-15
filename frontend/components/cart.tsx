"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, CreditCard, Landmark, Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { products, store } from "../lib/catalog";
import { checkoutItems, money, resolveCart, totals, type Line } from "../lib/shop";
import { useShop } from "./context";
import { Photo } from "./gallery";

function Summary({ lines }: { lines: Line[] }) {
  const { subtotal, shipping, total, count } = totals(lines, store.shipping);
  return <div className="summary" aria-live="polite">
    <div className="row"><span>Ürünler ({count})</span><span>{money(subtotal)}</span></div>
    <div className="row"><span>Kargo</span><span>{money(shipping)}</span></div>
    <div className="row total"><strong>Toplam</strong><strong>{money(total)}</strong></div>
  </div>;
}

function CartLine({ line, editable }: { line: Line; editable?: boolean }) {
  const { update, open } = useShop();
  const { product: p, quantity, size, stock, variantId } = line;
  return <article className="mini line-item">
    <Photo product={p} small />
    <div>
      <div className="line-heading">
        <Link href={"/urun/" + p.handle} onClick={() => open(null)}>{p.name}</Link>
        {editable && <button aria-label="Sepetten çıkar" title="Sepetten çıkar"
          onClick={() => update(variantId, 0)}><Trash2 /></button>}
      </div>
      <p>{p.color} · {size} numara{!editable && " · " + quantity + " adet"}</p>
      {quantity > stock && <p className="warning">Yeterli stok yok. Kalan adet {stock}.</p>}
      <div className="row">
        {editable && <div className="quantity" role="group" aria-label={p.name + " " + size}>
          <button aria-label="Azalt" disabled={quantity === 1}
            onClick={() => update(variantId, Math.min(stock, quantity - 1))}><Minus /></button>
          <span>{quantity}</span>
          <button aria-label="Artır" disabled={quantity >= stock}
            onClick={() => update(variantId, quantity + 1)}><Plus /></button>
        </div>}
        <strong>{money(p.price * quantity)}</strong>
      </div>
    </div>
  </article>;
}

export function CartPanel() {
  const { lines, open } = useShop();
  if (!lines.length) return <div className="empty">
    <ShoppingBag /><h3>Sepetin boş</h3>
    <Link className="primary" href="/" onClick={() => open(null)}>Modellere göz at</Link>
  </div>;
  return <>
    {lines.map(line => <CartLine key={line.variantId} line={line} editable />)}
    <div className="cart-end">
      <Summary lines={lines} />
      <button className="primary" disabled={!totals(lines, store.shipping).canCheckout}
        onClick={() => open({ type: "checkout" })}>Üye olmadan devam et <ArrowRight /></button>
      <Link href="/" className="outline" onClick={() => open(null)}>Alışverişe devam et</Link>
    </div>
  </>;
}

export function CheckoutPanel({ singleVariantId }: { singleVariantId?: string }) {
  const { cart, open } = useShop();
  const lines = resolveCart(products, checkoutItems(cart, singleVariantId));
  const { canCheckout, total } = totals(lines, store.shipping);
  const [method, setMethod] = useState<"card" | "transfer">("card");
  const [preview, setPreview] = useState(false);

  // No payment request or customer data leaves the browser in this local version.
  if (preview) return <div className="status" role="status">
    <p className="eyebrow">Ödeme önizlemesi</p>
    <h3>{method === "transfer" ? "Havale bekleniyor" : "Kart doğrulaması bekleniyor"}</h3>
    <strong>{money(total)}</strong>
    <p>{method === "transfer"
      ? "Banka bağlantısı kurulduğunda alıcı, IBAN, sipariş kodu ve son ödeme zamanı burada görünecek."
      : "Kart adımı, ödeme sağlayıcısının güvenli formunda açılacak."}</p>
    <p className="notice">Yerel deneme. Sipariş oluşturulmadı, ödeme alınmadı. Sepetin korundu.</p>
    <button className="primary" onClick={() => setPreview(false)}>Ödeme yöntemine dön</button>
    <button className="outline" onClick={() => open(null)}>Kapat</button>
  </div>;

  return <div className="checkout">
    {singleVariantId && <p className="notice">Yalnız bu ürün için devam ediyorsun. Diğer ürünler sepetinde kalır.</p>}
    {lines.map(line => <CartLine key={line.variantId} line={line} />)}
    <section className="address">
      <strong>Teslimat · Örnek adres</strong>
      <p>Deneme Mahallesi, Örnek Sokak No. 1, Konak / İzmir</p>
    </section>
    <fieldset className="methods">
      <legend>Ödeme yöntemi</legend>
      <label><input type="radio" name="method" checked={method === "card"} onChange={() => setMethod("card")} />
        <CreditCard /> Kredi / Banka kartı</label>
      <label><input type="radio" name="method" checked={method === "transfer"} onChange={() => setMethod("transfer")} />
        <Landmark /> Havale / EFT</label>
    </fieldset>
    <Summary lines={lines} />
    <p className="hint">Örnek bilgilerle deniyorsun. Gerçek işlem yapılmaz.</p>
    <button className="primary" disabled={!canCheckout} onClick={() => setPreview(true)}>Ödeme adımını önizle</button>
    <button className="outline" onClick={() => open(singleVariantId ? null : { type: "cart" })}>
      {singleVariantId ? "Ürüne dön" : "Sepete dön"}
    </button>
  </div>;
}
