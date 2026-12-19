"use client";

import { useEffect, useRef, useState } from "react";
import { DenemeNotu } from "./deneme-notu";
import Link from "next/link";
import { ProductReviews, Rating } from "./reviews";
import reviewStyles from "./reviews.module.css";
import { UrunSorulari } from "./sorular";
import { ArrowLeft, Heart, Plus, ShoppingBag, Truck } from "lucide-react";
import { store } from "../lib/catalog";
import { cm, materialGroup, money, priceOf, type Product } from "../lib/shop";
import { recentHandles, similar } from "../lib/discovery";
import discovery from "./discovery.module.css";
import { useShop } from "./context";
import { CatalogStatus } from "./catalog-status";
import { sizeRows, heelLabel } from "../lib/measurements";
import styles from "./measurements.module.css";
import { Gallery, Photo } from "./gallery";
import { CampaignLink, campaignSizes, Price } from "./kampanya";

type Props = { product: Product };

function Favorite({ product }: Props) {
  const { favorites, toggle } = useShop();
  const active = favorites.includes(product.handle);
  const [leaving, setLeaving] = useState(false);
  function press() {
    if (leaving) return;
    if (active && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setLeaving(true);
      // Keep the card in the favorites grid until the fill has faded out.
      window.setTimeout(() => { toggle(product.handle); setLeaving(false); }, 190);
    } else toggle(product.handle);
  }
  return <button className="icon favorite" aria-label={product.name + " " + product.color + " favori"}
    aria-pressed={active && !leaving} onClick={press}>
    <Heart aria-hidden="true" />
    <Heart className="heart-fill" aria-hidden="true" fill="currentColor" />
  </button>;
}

export function ProductCard({ product: p }: Props) {
  const { open, filters, reviewSummaries } = useShop();
  return <article className="card" data-handle={p.handle}>
    <Link href={"/urun/" + p.handle}>
      <Photo product={p} />
      <div className="card-info">
        <h3>{p.name}</h3>
        <Price product={p} />
        {!!reviewSummaries[p.handle]?.adet && <div className={reviewStyles.cardRating}><Rating summary={reviewSummaries[p.handle]} /></div>}
        {campaignSizes(p) && <p className="card-campaign-sizes">İndirim {campaignSizes(p)}</p>}
        <p>{p.color}{materialGroup(p) && " · " + materialGroup(p)} <span>·</span> {p.shape}{p.heelCm != null && " · " + cm(p.heelCm)}</p>
      </div>
    </Link>
    {p.category === "Çantalı takımlar" && <span className="set-tag">Ayakkabı + Çanta</span>}
    {filters.size && p.variants.some(v => v.size === filters.size && v.stock > 0) &&
      <span className="in-stock">{filters.size} numara var</span>}
    <Favorite product={p} />
    <button className="quick" onClick={() => open({ type: "quick", product: p })}
      aria-label={p.name + " " + p.color + " sepete ekle"}><Plus /><span>Sepete ekle</span></button>
  </article>;
}

export function ProductOptions({ product: p, quick = false, onSize }: Props & { quick?: boolean; onSize?: (n: number) => void }) {
  const { filters, cart, open, update } = useShop();
  const [size, select] = useState<number | null>(filters.size);
  const legend = useRef<HTMLLegendElement>(null);
  const [prompt, setPrompt] = useState(false);
  const selected = p.variants.find(v => v.size === size);
  const rows = sizeRows(p);
  const measurement = rows.find(row => row.size === size);
  const quantity = cart.find(row => row.variantId === selected?.id)?.quantity ?? 0;
  const limit = selected && selected.stock > 0 && quantity >= selected.stock;
  const soldOut = !!size && !selected?.stock;
  const fiyat = priceOf(p, selected).price;
  // Numaraya özel kampanyada seçilen numaranın fiyatı farklı olabilir.
  const farkliFiyat = !!selected && p.variants.some(v => v.price != null);

  const [belowFold, setBelowFold] = useState(false);
  useEffect(() => {
    const heading = legend.current;
    if (quick || !heading) return;
    const observer = new IntersectionObserver(([entry]) => {
      setBelowFold(entry.boundingClientRect.top > (entry.rootBounds?.bottom ?? window.innerHeight));
    }, { rootMargin: "0px 0px -175px 0px" });
    observer.observe(heading);
    return () => observer.disconnect();
  }, [quick]);

  function buy(single: boolean) {
    if (!selected?.stock) {
      setPrompt(true);
      legend.current?.scrollIntoView({ block: "center" });
      return;
    }
    if (single) { open({ type: "checkout", singleVariantId: selected.id }); return; }
    if (!limit) update(selected.id, quantity + 1);
    open({ type: "cart" });
  }

  return <div className="options">
    {quick && <div className="mini"><Photo product={p} small />
      <div><h3>{p.name}</h3><p>{p.color} · {money(fiyat)}</p><p>{heelLabel(p)}</p></div>
    </div>}
    {belowFold && <div className="mobile-option">
      <span>Kargo dahil<strong>{money(store.shipping + fiyat)}</strong></span>
      <button className="primary" onClick={() => {
        if (selected?.stock) buy(false);
        else legend.current?.scrollIntoView({ block: "center" });
      }}>
        {limit ? "Sepeti gör" : selected?.stock ? size + " · Sepete ekle" : "Numara seç"}
      </button>
    </div>}
    {p.fitNote && <p className="fit-note">{p.fitNote}</p>}
    <fieldset>
      <legend ref={legend}>Numara {size ? " · " + size : ""}</legend>
      <div className="sizes">{p.variants.map(v =>
        <button key={v.id} disabled={!v.stock} aria-pressed={size === v.size && v.stock > 0}
          aria-label={v.stock ? String(v.size) : v.size + " tükendi"}
          onClick={() => { select(v.size); onSize?.(v.size); setPrompt(false); }}>{v.size}</button>)}</div>
    </fieldset>
    {farkliFiyat && <p className="size-price">{selected!.size} numara: <Price product={p} variant={selected} /></p>}
    <p className={prompt || soldOut ? "warning" : "hint"} role="status">
      {soldOut ? size + " numara tükendi. Başka bir numara seçebilirsin."
        : prompt ? "Devam etmek için numaranı seç."
        : limit ? "Bu numaradaki tüm stok sepetinde."
        : selected?.stock === 1 ? "Bu numarada son çift."
        : selected ? selected.size + " numara seçildi" : "Üzeri çizili numaralar tükendi."}
    </p>
    <details className="size-guide">
      <summary>Numara rehberi{measurement && !soldOut ? " · " + measurement.label : ""}</summary>
      <div className={styles.guide}>
        <p>İki ayağınızı da ayakta, topuktan en uzun parmağın ucuna kadar ölçün. Uzun olan ayağı esas alın.</p>
        {rows.some(row => row.known) ? <table>
          <caption>{p.name} · {p.color}</caption>
          <thead><tr><th scope="col">Numara</th><th scope="col">Model ölçüsü</th></tr></thead>
          <tbody>{rows.map(row => <tr key={row.size} aria-current={row.size === size && !soldOut || undefined}>
            <th scope="row">{row.size}{row.size === size && !soldOut && " · Seçili"}</th>
            <td>{row.label}</td>
          </tr>)}</tbody>
        </table> : <p>Bu model ve renk için henüz doğrulanmış numara ölçüsü yok.</p>}
        <p>İki numara arasında kaldıysanız ayak uzunluğunuzu ve genelde giydiğiniz numarayı belirterek kalıbı sorabilirsiniz.</p>
        {quick ? <Link className="under" href={"/urun/" + p.handle} onClick={() => open(null)}>Ürün detaylarını incele</Link>
          : <a className="under" href="#sorular-baslik">Mağazaya sor</a>}
      </div>
    </details>
    <div className="fee"><Truck /> Kargo {money(store.shipping)}
      <strong>Toplam {money(store.shipping + fiyat)}</strong></div>
    {p.shipDays ? <p className="hint">Tahmini {p.shipDays} iş gününde kargoya verilir.</p> : null}
    <div className="buy">
      <button className="primary" onClick={() => buy(false)}><ShoppingBag />
        {limit ? "Sepeti gör" : "Sepete ekle"}</button>
      {!quick && <button className="outline" onClick={() => buy(true)}>Hemen al</button>}
    </div>
    {quick ? <Link className="under" href={"/urun/" + p.handle} onClick={() => open(null)}>Ürüne git</Link>
      : <p className="hint">Hemen al ile yalnız bu çifti alırsın. Sepetindeki diğer ürünler saklı kalır.</p>}
  </div>;
}

// Ürün adresi: ürün backend'den yüklendikten sonra handle ile bulunur.
export function ProductRoute({ handle, hasSeo }: { handle: string; hasSeo: boolean }) {
  const { products, catalog } = useShop();
  const product = products.find(p => p.handle === handle);
  useEffect(() => {
    if (product && !hasSeo) document.title = product.name + " · " + product.color + " · " + store.brand;
  }, [product, hasSeo]);
  if (catalog !== "ready") return <CatalogStatus />;
  if (!product) return <div role="status" className="empty">
    <h2>Bu model bulunamadı</h2>
    <Link className="primary" href="/">Modellere dön</Link>
  </div>;
  return <ProductPage key={product.handle} product={product} />;
}

export function ProductPage({ product: p }: Props) {
  const { filters, products } = useShop();
  const colors = products.filter(q => q.family === p.family);
  const [size, setSize] = useState(filters.size);
  const related = similar(products, p, size);
  return <>
    <Link className="back" href="/"><ArrowLeft /> Modellere dön</Link>
    <div className="details">
      <Gallery product={p} />
      <section className="info">
        <span className="eyebrow">{p.category} · {p.occasions.join(" / ")}</span>
        <div className="row"><h1>{p.name}</h1><Favorite product={p} /></div>
        <p className="detail-price"><Price product={p} /></p>
        <CampaignLink product={p} />
        <p>{p.color} <span>·</span> {p.shape} · {heelLabel(p)}</p>
        {p.description && <p className="product-copy">{p.description}</p>}
        {p.material && <p className="product-copy">Malzeme · {p.material}</p>}
        {p.category === "Çantalı takımlar" && <p className="bundle">Bir çift ayakkabı ve aynı renkte zincirli çanta birlikte. {p.bagNote}</p>}
        {colors.length > 1 && <div className="colors" aria-label="Renk seçenekleri">
          {colors.map(q => <Link key={q.handle} href={"/urun/" + q.handle}
            aria-current={p.handle === q.handle ? "page" : undefined}>{q.color}</Link>)}
        </div>}
        <ProductOptions product={p} onSize={setSize} />
        <details className="size-guide">
          <summary>İade ve değişim</summary>
          <DenemeNotu><p>Bu deneme mağazasında gerçek iade ve değişim işlemi yapılmıyor.</p></DenemeNotu>
          <Link className="under" href="/iade-degisim">İade ve değişim bilgileri</Link>
        </details>
      </section>
    </div>
    <ProductReviews key={p.handle} handle={p.handle} />
    <UrunSorulari handle={p.handle} />
    {!!related.length && <section className="related">
      <h2>{size ? size + " numarada benzer modeller" : "Benzer modeller"}</h2>
      <div className="grid">{related.map(product => <ProductCard key={product.handle} product={product} />)}</div>
    </section>}
    <RecentProducts current={p.handle} exclude={related} />
  </>;
}

const recentKey = "walk-women:recent:v1";

export function RecentProducts({ current, exclude = [] }: { current?: string; exclude?: Product[] }) {
  const { products } = useShop();
  const [handles, setHandles] = useState<string[]>([]);
  useEffect(() => {
    try {
      const next = recentHandles(localStorage.getItem(recentKey) ?? "[]", current);
      setHandles(next);
      if (current) localStorage.setItem(recentKey, JSON.stringify(next));
    } catch { /* Tarayıcı depolaması kapalıysa ürün sayfası çalışmaya devam eder. */ }
  }, [current]);
  const items = handles.flatMap(handle => {
    const product = products.find(p => p.handle === handle);
    return product && handle !== current && !exclude.includes(product)
      && product.variants.some(v => v.stock > 0) ? [product] : [];
  }).slice(0, 4);
  if (!items.length) return null;
  return <section className="related">
    <div className={discovery.recentHeading}>
      <h2>Son baktığın modeller</h2>
      <button className="under" onClick={() => {
        setHandles([]);
        try { localStorage.removeItem(recentKey); } catch { /* Yalnızca ekrandan kaldır. */ }
      }}>Geçmişi temizle</button>
    </div>
    <div className="grid">{items.map(product => <ProductCard key={product.handle} product={product} />)}</div>
  </section>;
}
