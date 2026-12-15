"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, CreditCard, Landmark, Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { store } from "../lib/catalog";
import { odemeBaslat, odemeDurumu, sepetHazirla, type OdemeDurumu, type Sepet, type Yontem } from "../lib/backend";
import { checkoutItems, money, resolveCart, totals, type Line } from "../lib/shop";
import { useShop } from "./context";
import { Photo } from "./gallery";

// Ödeme adımında tutarlar backend sepetinden gelir (server), sepet panelinde yerel tahmindir.
function Summary({ lines, server }: { lines: Line[]; server?: Sepet | null }) {
  const local = totals(lines, store.shipping);
  const { count } = local;
  const { subtotal, shipping, total } = server
    ? { subtotal: server.ara_toplam, shipping: server.kargo, total: server.toplam } : local;
  return <div className="summary" aria-live="polite">
    <div className="row"><span>Ürünler ({count})</span><span>{money(subtotal)}</span></div>
    <div className="row"><span>Kargo</span><span>{money(shipping)}</span></div>
    <div className="row total"><strong>Toplam</strong><strong>{money(total)}</strong></div>
  </div>;
}

const sorunMetni: Record<string, string> = {
  tukendi: "Bu numara tükendi. Sepete dönüp çıkarabilirsin.",
  stok_yetersiz: "Yeterli stok yok.",
  fiyat_degisti: "Fiyatı değişti. Güncel fiyat toplamda.",
  fiyat_yok: "Bu ürün şu an satışta değil.",
};

function CartLine({ line, editable, problem }: { line: Line; editable?: boolean; problem?: string }) {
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
      {problem && quantity <= stock && <p className="warning">{sorunMetni[problem] ?? "Bu satırda sorun var."}</p>}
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
  const { cart, open, products, clearCart, reload } = useShop();
  const [items] = useState(() => checkoutItems(cart, singleVariantId));
  const lines = resolveCart(products, items);
  const [method, setMethod] = useState<Yontem>("card");
  const [server, setServer] = useState<Sepet | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [paymentPage, setPaymentPage] = useState<string | null>(null);
  const [status, setStatus] = useState<OdemeDurumu | null>(null);
  const [step, setStep] = useState<"form" | "payment">("form");

  // Ödeme paneli açılınca bu satırlar için yeni bir backend sepeti açılır; stok ve fiyat orada denetlenir.
  // Geliştirme modunda etki iki kez çalışabilir; aynı panel için tek sepet açılsın.
  const preparing = useRef<Promise<Sepet> | null>(null);
  useEffect(() => {
    let live = true;
    preparing.current ??= sepetHazirla(items);
    preparing.current.then(s => { if (live) setServer(s); })
      .catch((e: Error) => { if (live) setError(e.message); });
    return () => { live = false; };
  }, [items]);

  // Ödeme durumu sunucudan izlenir. Müşterinin dönüşü ödeme kanıtı sayılmaz.
  useEffect(() => {
    if (step !== "payment" || !server) return;
    let live = true;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      try {
        const s = await odemeDurumu(server.id);
        if (!live) return;
        setStatus(s);
        if (s.durum === "onaylandi") {
          if (!singleVariantId) clearCart();
          reload();
          return;
        }
      } catch { /* Bir sonraki denemede tekrar sorulur. */ }
      if (live) timer = setTimeout(poll, 2000);
    };
    poll();
    return () => { live = false; clearTimeout(timer); };
  }, [step, server]); // eslint-disable-line react-hooks/exhaustive-deps

  async function pay() {
    if (!server) return;
    setBusy(true); setError("");
    try {
      const r = await odemeBaslat(server.id, method);
      setPaymentPage(r.odemeSayfasi);
      setStatus(null);
      setStep("payment");
      if (method === "transfer") reload(); // havale siparişi stoğu ayırır
    } catch (e) {
      setError((e as Error).message);
    } finally { setBusy(false); }
  }

  const total = server?.toplam ?? totals(lines, store.shipping).total;

  if (step === "payment") {
    const durum = status?.durum ?? "bekliyor";
    if (durum === "onaylandi") return <div className="status" role="status">
      <p className="eyebrow">Sipariş alındı</p>
      <h3>Teşekkürler{status?.siparis?.no ? ", sipariş no " + status.siparis.no : ""}</h3>
      <strong>{money(total)}</strong>
      <p>Ödemen onaylandı. Bu yerel bir deneme siparişidir, kargoya verilmez.</p>
      <button className="primary" onClick={() => open(null)}>Alışverişe devam et</button>
    </div>;
    if (durum === "hata" || durum === "iade" || durum === "suresi_doldu") return <div className="status" role="status">
      <p className="eyebrow">Ödeme</p>
      <h3>{durum === "hata" ? "Ödeme reddedildi" : durum === "iade" ? "Ödeme iade edildi" : "Havale süresi doldu"}</h3>
      <p>{durum === "iade" ? "Sipariş oluşturulamadığı için ödeme iade edildi." : "Sipariş oluşmadı."} Sepetin korundu.</p>
      {durum === "hata" && <button className="primary" onClick={() => setStep("form")}>Ödeme yöntemine dön</button>}
      <button className="outline" onClick={() => open(null)}>Kapat</button>
    </div>;
    const havale = status?.havale;
    return <div className="status" role="status">
      <p className="eyebrow">{durum === "incelemede" ? "İnceleniyor" : "Ödeme bekleniyor"}</p>
      <h3>{method === "transfer" ? "Havale bekleniyor" : "Kart doğrulaması bekleniyor"}</h3>
      <strong>{money(total)}</strong>
      {method === "card" ? <>
        <p>Ödemeyi deneme bankasının sayfasında onayla. Onaylanınca bu ekran kendiliğinden güncellenir.</p>
        {paymentPage && <a className="primary" href={paymentPage} target="_blank" rel="noopener">Ödeme sayfasını aç</a>}
      </> : havale ? <>
        <p>Alıcı: {havale.alici}<br />IBAN: {havale.iban}<br />Açıklama: {havale.referans}<br />
          Son ödeme: {new Date(havale.son_odeme).toLocaleString("tr-TR")}</p>
        {havale.deneme_sayfasi && <a className="primary" href={havale.deneme_sayfasi} target="_blank" rel="noopener">Deneme: havaleyi gönder</a>}
      </> : <p>Havale bilgisi hazırlanıyor.</p>}
      {durum === "incelemede" && <p className="notice">Ödeme incelemeye alındı. Sonuç burada görünecek.</p>}
      <p className="notice">Yerel deneme. Gerçek ödeme alınmaz.</p>
      <button className="outline" onClick={() => open(null)}>Kapat</button>
    </div>;
  }

  const problems = new Map((server?.sorunlar ?? []).map(p => [p.variant_id, p.durum]));
  return <div className="checkout">
    {singleVariantId && <p className="notice">Yalnız bu ürün için devam ediyorsun. Diğer ürünler sepetinde kalır.</p>}
    {lines.map(line => <CartLine key={line.variantId} line={line} problem={problems.get(line.variantId)} />)}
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
    <Summary lines={lines} server={server} />
    {error ? <p className="warning" role="alert">{error}</p>
      : !server ? <p className="hint">Stok ve fiyat kontrol ediliyor…</p>
      : !server.uygun ? <p className="warning">Sepetinde stok veya fiyat değişikliği var. Sepete dönüp düzelt.</p>
      : <p className="hint">Örnek bilgilerle deniyorsun. Ödeme deneme bankasında yapılır.</p>}
    <button className="primary" disabled={!server?.uygun || busy} onClick={pay}>
      {busy ? "Hazırlanıyor…" : method === "card" ? "Kartla öde" : "Havale ile sipariş ver"}</button>
    <button className="outline" onClick={() => open(singleVariantId ? null : { type: "cart" })}>
      {singleVariantId ? "Ürüne dön" : "Sepete dön"}
    </button>
  </div>;
}
