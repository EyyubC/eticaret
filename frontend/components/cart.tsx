"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, CreditCard, Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { DeliveryError, ILLER, fields, validateDelivery, type Delivery } from "../lib/delivery";
import { districtsFor } from "../lib/districts";
import { store } from "../lib/catalog";
import { deliveryFrom, type Address } from "../lib/addresses";
import { accountRequest, currentMember, BackendHatasi, type Member, odemeBaslat, odemeDurumu, sozlesmeOnayla, odemeYontemi, sepetHazirla, type OdemeBaslangici, type OdemeDurumu, type OdemeYontemi, type Sepet } from "../lib/backend";
import { checkoutItems, money, resolveCart, totals, type Line } from "../lib/shop";
import { useShop } from "./context";
import { Photo } from "./gallery";
import { CartSize } from "./cart-size";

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
      {editable ? <><p>{p.color}</p><CartSize line={line} /></>
        : <p>{p.color} · {size} numara · {quantity} adet</p>}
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
        <strong>{money(line.price * quantity)}</strong>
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
        onClick={() => open({ type: "checkout" })}>Ödemeye geç <ArrowRight /></button>
      <Link href="/" className="outline" onClick={() => open(null)}>Alışverişe devam et</Link>
    </div>
  </>;
}

export function CheckoutPanel({ singleVariantId }: { singleVariantId?: string }) {
  const { cart, open, products, clearCart, reload } = useShop();
  const [member, setMember] = useState<Member | null>();
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [addressId, setAddressId] = useState("");
  const [addressError, setAddressError] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    currentMember().then(async m => {
      if (!active) return;
      if (m) {
        try {
          const data = await accountRequest<{ addresses: Address[] }>("adresler");
          if (!active) return;
          setAddresses(data.addresses);
          chooseAddress(data.addresses.find(row => row.is_default_shipping), m);
        } catch { if (active) setAddressError(true); }
      }
      if (active) setMember(m);
    })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, []);
  const [items] = useState(() => checkoutItems(cart, singleVariantId));
  const lines = resolveCart(products, items);
  const [server, setServer] = useState<Sepet | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [paymentPage, setPaymentPage] = useState<OdemeBaslangici | null>(null);
  // PayTR formu sonuç sayfasına (/odeme-sonuc) gidince iframe içinden haber verir. Haber ödeme kanıtı sayılmaz:
  // "tamam" yalnız formu gizler, sipariş durumu yine sunucudan izlenir. "hata": kart reddedildi, tekrar denenebilir.
  const [formSonucu, setFormSonucu] = useState<"tamam" | "hata" | null>(null);
  const [yontem, setYontem] = useState<OdemeYontemi | null>(null);
  useEffect(() => { odemeYontemi().then(setYontem).catch(() => setYontem(null)); }, []);
  const deneme = yontem?.saglayici !== "paytr";
  // Gerçek ödeme: PayTR açık ve test modu kapalı. "Deneme mağazası" uyarısı yalnız bu kapalıyken görünür (T-CL-026).
  const gercekOdeme = yontem?.saglayici === "paytr" && !yontem.test_modu;
  const [status, setStatus] = useState<OdemeDurumu | null>(null);
  const [step, setStep] = useState<"form" | "payment">("form");
  // Ön bilgilendirme formu ve mesafeli satış sözleşmesi onayı (6502 s. Kanun, Mesafeli Sözleşmeler Yönetmeliği).
  const [approved, setApproved] = useState(false);

  const [delivery, setDelivery] = useState<Delivery | null>(null);
  const [errors, setErrors] = useState<Partial<Delivery>>({});
  const [city, setCity] = useState("");
  const [district, setDistrict] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (step === "form" && delivery) heading.current?.focus();
  }, [server, step, delivery]);

  function chooseAddress(row: Address | undefined, user: Member) {
    setAddressId(row?.id ?? "");
    setCity(row?.province ?? "");
    setDistrict(row?.city ?? "");
    setDelivery(row ? deliveryFrom(row, user.eposta) : null);
    setErrors({});
    setError("");
  }

  function showErrors(e: unknown) {
    if (!(e instanceof DeliveryError)) return false;
    setErrors(e.errors);
    setError(e.message);
    setServer(null);
    requestAnimationFrame(() => heading.current?.closest("form")?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
    return true;
  }

  async function prepare(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const input = Object.fromEntries(fields.map(([key]) => [key, String(data.get(key) ?? "")])) as Delivery;
    const result = validateDelivery(input);
    setErrors(result.errors);
    setError("");
    const invalid = fields.find(([key]) => result.errors[key]);
    if (invalid) {
      form.querySelector<HTMLElement>('[name="' + invalid[0] + '"]')?.focus();
      return;
    }
    setBusy(true);
    try {
      const prepared = await sepetHazirla(items, result.values, !!member);
      setDelivery(result.values);
      setServer(prepared);
    } catch (e) {
      if (e instanceof BackendHatasi && e.durum === 401) setError(e.message);
      else if (!showErrors(e)) setError("Sepet hazırlanamadı. Teslimat bilgilerini ve bağlantını kontrol edip tekrar dene.");
    } finally { setBusy(false); }
  }

  useEffect(() => {
    if (step !== "payment" || paymentPage?.tur !== "paytr") return;
    const dinle = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.data?.kaynak !== "walkwomen-odeme") return;
      if (e.data.durum === "tamam" || e.data.durum === "hata") setFormSonucu(e.data.durum);
    };
    window.addEventListener("message", dinle);
    return () => window.removeEventListener("message", dinle);
  }, [step, paymentPage]);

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
    if (!server || busy || !server.uygun || !approved) return;
    setBusy(true); setError("");
    try {
      await sozlesmeOnayla(server.id);
      const r = await odemeBaslat(server.id);
      setPaymentPage(r);
      setFormSonucu(null);
      setStatus(null);
      setStep("payment");
    } catch (e) {
      if (!showErrors(e)) setError((e as Error).message);
    } finally { setBusy(false); }
  }

  const total = server?.toplam ?? totals(lines, store.shipping).total;

  if (step === "payment") {
    const durum = status?.durum ?? "bekliyor";
    if (durum === "onaylandi") return <div className="status" role="status">
      <p className="eyebrow">Sipariş alındı</p>
      <h3>Teşekkürler{status?.siparis?.no ? ", sipariş no " + status.siparis.no : ""}</h3>
      <strong>{money(total)}</strong>
      <p>Ödemen onaylandı.{paymentPage?.tur === "paytr" && !paymentPage.test ? " Siparişin hazırlanınca kargo bilgisi e-postana gelecek." : " Bu bir deneme siparişidir, kargoya verilmez."}</p>
      <Link href="/takip" className="outline" onClick={() => open(null)}>Siparişimi takip et</Link>
      <button className="primary" onClick={() => open(null)}>Alışverişe devam et</button>
    </div>;
    if (durum === "hata" || durum === "iade") return <div className="status" role="status">
      <p className="eyebrow">Ödeme</p>
      <h3>{durum === "hata" ? "Ödeme reddedildi" : "Ödeme iade edildi"}</h3>
      <p>{durum === "iade" ? "Sipariş oluşturulamadığı için ödeme iade edildi." : "Sipariş oluşmadı."} Sepetin korundu.</p>
      {durum === "hata" && <button className="primary" onClick={() => setStep("form")}>Ödeme yöntemine dön</button>}
      <button className="outline" onClick={() => open(null)}>Kapat</button>
    </div>;
    if (paymentPage?.tur === "paytr") {
      if (formSonucu === "hata") return <div className="status" role="status">
        <p className="eyebrow">Ödeme</p>
        <h3>Ödeme tamamlanmadı</h3>
        <p>Kartından para çekilmedi ve sipariş oluşmadı. Sepetin korundu; başka bir kartla tekrar deneyebilirsin.</p>
        <button className="primary" onClick={() => { setStep("form"); setPaymentPage(null); }}>Tekrar dene</button>
        <button className="outline" onClick={() => open(null)}>Kapat</button>
      </div>;
      return <div className="status paytr" role="status">
        <p className="eyebrow">{durum === "incelemede" ? "İnceleniyor" : formSonucu === "tamam" ? "Ödeme alındı" : "Güvenli ödeme"}</p>
        <h3>{formSonucu === "tamam" ? "Siparişin onaylanıyor…" : "Kart bilgilerini gir"}</h3>
        <strong>{money(total)}</strong>
        {formSonucu !== "tamam" && <iframe className="paytr-form" src={paymentPage.odemeSayfasi} title="PayTR güvenli ödeme formu"
          allow="payment" referrerPolicy="origin" style={{ width: "100%", minHeight: 620, border: 0 }} />}
        {formSonucu === "tamam" && <p>Bu ekran birkaç saniye içinde kendiliğinden güncellenir. Sayfayı kapatma.</p>}
        {durum === "incelemede" && <p className="notice">Ödeme incelemeye alındı. Sonuç burada görünecek.</p>}
        {paymentPage.test && <p className="notice">Ödeme sistemi test modunda. Kartından gerçek para çekilmez.</p>}
        <p className="hint">Kart bilgilerin PayTR&apos;nin güvenli sayfasında işlenir; mağazaya ulaşmaz.</p>
        <button className="outline" onClick={() => open(null)}>Kapat</button>
      </div>;
    }
    return <div className="status" role="status">
      <p className="eyebrow">{durum === "incelemede" ? "İnceleniyor" : "Ödeme bekleniyor"}</p>
      <h3>Kart doğrulaması bekleniyor</h3>
      <strong>{money(total)}</strong>
      <p>Ödemeyi deneme bankasının sayfasında onayla. Onaylanınca bu ekran kendiliğinden güncellenir.</p>
      {paymentPage && <a className="primary" href={paymentPage.odemeSayfasi} target="_blank" rel="noopener">Ödeme sayfasını aç</a>}
      {durum === "incelemede" && <p className="notice">Ödeme incelemeye alındı. Sonuç burada görünecek.</p>}
      <p className="notice">Ödeme sistemi deneme aşamasında. Gerçek ödeme alınmaz.</p>
      <button className="outline" onClick={() => open(null)}>Kapat</button>
    </div>;
  }

  const problems = new Map((server?.sorunlar ?? []).map(p => [p.variant_id, p.durum]));
  return <div className="checkout">
    {singleVariantId && <p className="notice">Yalnız bu ürün için devam ediyorsun. Diğer ürünler sepetinde kalır.</p>}
    {lines.map(line => <CartLine key={line.variantId} line={line} problem={problems.get(line.variantId)} />)}
    {!server || !delivery ? <form noValidate onSubmit={prepare}>
      <h3 tabIndex={-1} ref={heading}>İletişim ve teslimat</h3>
      <p className="notice">{yontem && !gercekOdeme ? "Deneme mağazasındasın. Yalnızca örnek bilgiler gir. " : ""}Siparişini takip etmek için burada yazdığın e-postayı kullan.</p>
      {failed && member === undefined ? <p role="alert">Hesap kontrol edilemedi. <button type="button" className="under" onClick={() => setMember(null)}>Misafir olarak devam et</button></p>
        : member === undefined ? <p role="status">Hesap kontrol ediliyor…</p>
        : member ? <p>Siparişin hesabına kaydedilecek.</p>
        : <p>Misafir olarak devam edebilir veya <Link className="under" href="/hesap" onClick={() => open(null)}>giriş yapabilirsin</Link>.</p>}
      {member && addressError && <p className="hint">Kayıtlı adreslere ulaşılamadı. Adresini elle girebilirsin.</p>}
      {member && !!addresses.length && <div className="delivery">
        <label className="wide">Kayıtlı adresim
          <select disabled={busy} value={addressId}
            onChange={e => chooseAddress(addresses.find(row => row.id === e.target.value), member)}>
            <option value="">Başka adres gir</option>
            {addresses.map(row => <option key={row.id} value={row.id}>
              {row.address_name || row.address_1} · {row.city} / {row.province}{row.is_default_shipping ? " (Varsayılan)" : ""}
            </option>)}
          </select>
        </label>
      </div>}
      <fieldset className="delivery" disabled={busy || member === undefined} key={addressId || member?.eposta || "guest"}>
        {fields.map(([key, label, autoComplete, maxLength]) => {
          const props = {
            name: key, autoComplete, required: key !== "posta_kodu", defaultValue: delivery?.[key] ?? (member && (key === "eposta" || key === "ad" || key === "soyad" || key === "telefon") ? member[key] ?? "" : ""),
            "aria-invalid": !!errors[key], "aria-describedby": errors[key] ? key + "-error" : undefined,
            onChange: () => { if (errors[key]) setErrors(prev => ({ ...prev, [key]: undefined })); },
          };
          return <label key={key} className={["eposta", "telefon", "acik_adres"].includes(key) ? "wide" : ""}>
            {label}
            {key === "il" ? <select {...props} defaultValue={undefined} value={city}
              onChange={e => {
                setCity(e.target.value);
                setDistrict("");
                setErrors(prev => ({ ...prev, il: undefined, ilce: undefined }));
              }}>
              <option value="">İl seç</option>
              {ILLER.map(il => <option key={il}>{il}</option>)}
            </select> : key === "ilce" ? <select {...props} defaultValue={undefined} value={district}
              disabled={!city} onChange={e => { setDistrict(e.target.value); props.onChange(); }}>
              <option value="">{city ? "İlçe seç" : "Önce il seç"}</option>
              {districtsFor(city).map(name => <option key={name}>{name}</option>)}
            </select> : key === "acik_adres"
              ? <textarea {...props} maxLength={maxLength} rows={3} placeholder="Mahalle, sokak, bina ve daire no" />
              : <input {...props} readOnly={key === "eposta" && !!member} maxLength={maxLength} type={key === "telefon" ? "tel" : key === "eposta" ? "email" : "text"}
                  inputMode={key === "posta_kodu" ? "numeric" : undefined} />}
            {errors[key] && <span className="warning" id={key + "-error"}>{errors[key]}</span>}
          </label>;
        })}
      </fieldset>
      <p className="hint">Teslimat Türkiye içi. Fatura için aynı adres kullanılacak.</p>
      {error && <p className="warning" role="alert">{error}</p>}
      <button className="primary" type="submit" disabled={busy || member === undefined}>
        {busy ? "Stok ve fiyat kontrol ediliyor…" : "Siparişi gözden geçir"}</button>
    </form> : <>
    <section className="address">
      <h3 tabIndex={-1} ref={heading}>Teslimat bilgileri</h3>
      <strong>{delivery.ad} {delivery.soyad}</strong>
      <p>{delivery.eposta} · {delivery.telefon}</p>
      <p>{delivery.acik_adres}, {delivery.posta_kodu} {delivery.ilce} / {delivery.il}</p>
      <button className="under" disabled={busy} onClick={() => { setServer(null); setError(""); }}>Bilgileri düzenle</button>
    </section>
    <fieldset className="methods">
      <legend>Ödeme yöntemi</legend>
      <label><input type="radio" name="method" checked readOnly />
        <CreditCard /> Kredi / Banka kartı</label>
      {/* iyzico logo bandı; PayTR açıkken karışıklık olmasın diye gösterilmez. */}
      {deneme && <img className="payment-logos" src="/odeme/iyzico-logo-band.svg" width={429} height={32}
        alt="iyzico ile Öde, Mastercard, Visa, American Express ve Troy" />}
    </fieldset>
    <Summary lines={lines} server={server} />
    {error ? <p className="warning" role="alert">{error}</p>
      : !server.uygun ? <p className="warning">Sepetinde stok veya fiyat değişikliği var. Sepete dönüp düzelt.</p>
      : deneme ? <p className="hint">Örnek bilgilerle deniyorsun. Ödeme deneme bankasında yapılır.</p>
      : <p className="hint">Kart bilgilerini bir sonraki adımda PayTR&apos;nin güvenli ödeme formuna gireceksin.</p>}
    <label className="consent">
      <input type="checkbox" checked={approved} onChange={e => setApproved(e.target.checked)} />
      <span><a className="under" href={"/yasal/on-bilgilendirme?sepet=" + server.id} target="_blank" rel="noopener">Ön Bilgilendirme Formu</a>’nu
        {" "}ve <a className="under" href={"/yasal/mesafeli-satis?sepet=" + server.id} target="_blank" rel="noopener">Mesafeli Satış Sözleşmesi</a>’ni
        {" "}okudum, onaylıyorum.</span>
    </label>
    <p className="hint">Kişisel verilerin <a className="under" href="/yasal/kvkk-aydinlatma" target="_blank" rel="noopener">KVKK Aydınlatma Metni</a> kapsamında işlenir.</p>
    <button className="primary" disabled={!server?.uygun || busy || !approved} onClick={pay}>
      {busy ? "Hazırlanıyor…" : "Kartla öde"}</button>
    </>}
    <button className="outline" disabled={busy} onClick={() => open(singleVariantId ? null : { type: "cart" })}>
      {singleVariantId ? "Ürüne dön" : "Sepete dön"}
    </button>
  </div>;
}
