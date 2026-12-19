"use client";

import { useTabIndicator } from "./use-tab-indicator";

import Link from "next/link";
import { Photo } from "./gallery";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, Pause, Play, SlidersHorizontal, X } from "lucide-react";
import { all, cm, filterProducts, materialGroup, money, occasions, sizes, type Filters } from "../lib/shop";
import { useShop } from "./context";
import { facetCounts, showcaseCampaign, showcaseCampaignPrice, showcaseSlides, showcaseSwipeStep } from "../lib/discovery";
import styles from "./discovery.module.css";
import { RecentProducts, ProductCard } from "./product";
import { campaignSizes, CampaignStrip, useSimdi } from "./kampanya";

export function Catalog() {
  const { filters: f, favorites, change, open, products } = useShop();
  const tabs = useTabIndicator<HTMLDivElement>(f.occasion);
  const sizeCount = facetCounts(products, f, favorites, "size");
  const occasionCount = facetCounts(products, f, favorites, "occasion");
  const matches = filterProducts(products, f, favorites);
  const extra = Number(!!f.material) + Number(!!f.color) + Number(!!f.shape) + Number(f.heelCm != null);
  const title = f.favoritesOnly ? "Favorilerim" : f.search ? "Arama sonuçları" :
    f.category ? f.category : "Kadın ayakkabıları";
  const chips = [
    { label: f.search, reset: { search: "" } },
    { label: f.color, reset: { color: "" } },
    { label: f.heelCm == null ? "" : cm(f.heelCm), reset: { heelCm: null } },
    { label: f.material, reset: { material: "" } },
    { label: f.shape, reset: { shape: "" } },
  ].filter(chip => chip.label);

  return <>
    {!f.favoritesOnly && !f.search && !f.category && !f.occasion && !f.size && !extra &&
      f.sort === "featured" && <Showcase />}
    <CampaignStrip />
    <div className="catalog-heading">
      <h1>{title} <sup aria-live="polite">{matches.length} model</sup></h1>
      <div ref={tabs} className={"tabs " + styles.occasions} role="group" aria-label="Kullanım alanı">
        {(["", ...occasions] as const).map(occasion =>
          <button key={occasion} aria-pressed={f.occasion === occasion} onClick={() => change({ occasion })}>
            {occasion || "Tümü"} <small className={styles.count}>{occasionCount(occasion)}</small>
          </button>)}
      </div>
    </div>
    <div className="toolbar">
      <div className="size-heading">
        <strong>Numaranı seç</strong>
        {f.size && <button className="under" onClick={() => change({ size: null })}>Temizle</button>}
      </div>
      <div className={"sizes " + styles.sizes} role="group" aria-label="Numara filtresi">
        {sizes.map(size => <button key={size} aria-pressed={size === f.size}
          onClick={() => change({ size: size === f.size ? null : size })} aria-label={size + " numara, " + sizeCount(size) + " model"}>{size}<small>{sizeCount(size)}</small></button>)}
      </div>
      <div className="tools">
        <button onClick={() => open({ type: "filter" })}><SlidersHorizontal /> Filtrele{extra ? " (" + extra + ")" : ""}</button>
        <label>
          <select aria-label="Sıralama" value={f.sort} onChange={e => change({ sort: e.target.value as Filters["sort"] })}>
            <option value="featured">Önerilen</option>
            <option value="low">Fiyat artan</option>
            <option value="high">Fiyat azalan</option>
          </select>
          <ChevronDown />
        </label>
      </div>
    </div>
    {!!chips.length && <div className="chips">
      {chips.map((c, i) => <button key={i} onClick={() => change(c.reset)}>{c.label}<X /></button>)}
    </div>}
    {matches.length ? <section className="grid" aria-label="Modeller">
      {matches.map(p => <ProductCard key={p.handle} product={p} />)}
    </section> : <div role="status" className="empty">
      <h2>{f.favoritesOnly && !favorites.length ? "Henüz favorin yok" : "Bu seçimle eşleşen model yok"}</h2>
      <p>{f.favoritesOnly && !favorites.length ? "Beğendiğin modelin üzerindeki kalbe dokunarak buraya ekleyebilirsin."
        : "Seçimini değiştirerek diğer modellere göz atabilirsin."}</p>
      {f.size && <button className="outline" onClick={() => change({ ...all, size: f.size })}>
        {f.size} numaradaki tüm modeller
      </button>}
      <button className="primary" onClick={() => change(all)}>Tüm modelleri göster</button>
    </div>}
    {!f.favoritesOnly && !f.search && !f.category && !f.occasion && !f.size && !extra && <RecentProducts />}
  </>;
}

export function FilterPanel() {
  const { filters, change, favorites, open, products } = useShop();
  const [material, setMaterial] = useState(filters.material ?? "");
  const materials = [...new Set(products.map(materialGroup).filter(Boolean))].sort((a, b) => a.localeCompare(b, "tr"));
  const [color, setColor] = useState(filters.color);
  const [shape, setShape] = useState(filters.shape);
  const [heelCm, setHeelCm] = useState(filters.heelCm);
  const heights = [...new Set(products.flatMap(p => p.heelCm == null ? [] : [p.heelCm]))].sort((a, b) => a - b);
  const draft = { ...filters, color, material, shape, heelCm };
  const colors = facetCounts(products, draft, favorites, "color");
  const shapes = facetCounts(products, draft, favorites, "shape");
  const heels = facetCounts(products, draft, favorites, "heelCm");
  const count = filterProducts(products, draft, favorites).length;
  return <div className="filter-panel">
    <fieldset>
      <legend>Renk</legend>
      {[...new Set(products.map(p => p.color))].map(c =>
        <button key={c} aria-pressed={color === c} onClick={() => setColor(c === color ? "" : c)}>{c} ({colors(c)})</button>)}
    </fieldset>
    <fieldset>
      <legend>Malzeme</legend>
      {materials.map(m => {
        const total = filterProducts(products, { ...filters, color, shape, heelCm, material: m }, favorites).length;
        return <button key={m} aria-pressed={material === m}
          onClick={() => setMaterial(material === m ? "" : m)}>{m} ({total})</button>;
      })}
    </fieldset>
    <fieldset>
      <legend>Topuk tipi</legend>
      {[...new Set(products.map(p => p.shape))].map(h =>
        <button key={h} aria-pressed={h === shape} onClick={() => setShape(h === shape ? "" : h)}>{h} ({shapes(h)})</button>)}
    </fieldset>
    {!!heights.length && <fieldset>
      <legend>Topuk boyu</legend>
      {heights.map(h =>
        <button key={h} aria-pressed={heelCm === h} onClick={() => setHeelCm(h === heelCm ? null : h)}>{cm(h)} ({heels(h)})</button>)}
      {products.some(p => p.heelCm == null) && <p className="hint">Yalnızca ölçüsü bilinen modeller listelenir.</p>}
    </fieldset>}
    <button className="under" onClick={() => { setColor(""); setMaterial(""); setShape(""); setHeelCm(null); }}>Renk, malzeme ve topuk filtrelerini temizle</button>
    <button className="primary" onClick={() => { change({ color, material, shape, heelCm }); open(null); }}>
      {count ? count + " modeli göster" : "Sonuçları göster (0)"}
    </button>
  </div>;
}

function Showcase() {
  const { products } = useShop();
  const [handle, select] = useState<string>();
  const [paused, setPaused] = useState(false);
  const banner = useRef<HTMLElement>(null);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const suppressClickUntil = useRef(0);
  const now = useSimdi();
  const slides = showcaseSlides(products, now);
  const current = Math.max(0, slides.findIndex(p => p.handle === handle));
  const product = slides[current];
  const campaign = product ? showcaseCampaign(product, now) : null;
  const rotating = !!campaign && slides.length > 1;
  const next = slides[(current + 1) % slides.length]?.handle;
  const controls = useTabIndicator<HTMLDivElement>(slides.length > 1 && slides.length <= 5 && product
    ? product.handle + ":" + current : null);
  useEffect(() => {
    if (!rotating || paused || !next) return;
    const timer = window.setInterval(() => {
      if (document.hidden || touchStart.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
        (window.matchMedia("(hover: hover)").matches && banner.current?.matches(":hover")) ||
        banner.current?.matches(":has(:focus-visible)")) return;
      select(next);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [rotating, paused, next]);
  if (!product) return null;
  const productUrl = "/urun/" + product.handle;
  const promoPrice = campaign ? showcaseCampaignPrice(product, campaign) : null;
  const rate = promoPrice ? Math.round(100 * (promoPrice.compareAt - promoPrice.price) / promoPrice.compareAt) : campaign?.rate;
  return <section ref={banner} className="showcase" aria-label="Öne çıkan modeller">
    <div className="showcase-main"
      onTouchStart={event => {
        suppressClickUntil.current = 0;
        const first = event.touches[0];
        touchStart.current = slides.length > 1 && event.touches.length === 1 ? { x: first.clientX, y: first.clientY } : null;
      }}
      onTouchCancel={() => { touchStart.current = null; }}
      onTouchEnd={event => {
        const start = touchStart.current;
        touchStart.current = null;
        const end = event.changedTouches[0];
        if (!start || !end || event.touches.length || slides.length < 2) return;
        const step = showcaseSwipeStep(end.clientX - start.x, end.clientY - start.y);
        if (!step) return;
        suppressClickUntil.current = performance.now() + 450;
        select(slides[(current + step + slides.length) % slides.length].handle);
      }}
      onClickCapture={event => {
        // Bir kaydırma, ürün ya da kampanya bağlantısını yanlışlıkla açmamalı.
        if (event.detail > 0 && performance.now() < suppressClickUntil.current) {
          event.preventDefault();
          event.stopPropagation();
        }
      }}>
      <div className={campaign ? "showcase-copy showcase-copy-promo" : "showcase-copy"} aria-live={rotating && !paused ? "off" : "polite"}>
        {campaign ? <>
          <p className="showcase-campaign-name">{campaign.name}</p>
          <p className="showcase-offer">{rate && rate > 0 ? `%${rate} indirim` : "Kampanyalı fiyat"}</p>
          <p className="showcase-campaign-product">{product.name}</p>
          {promoPrice && <div className="showcase-prices">
            <s aria-label={"Normal fiyat " + money(promoPrice.compareAt)}>{money(promoPrice.compareAt)}</s>
            <b aria-label={"Kampanya fiyatı " + money(promoPrice.price)}>{money(promoPrice.price)}</b>
          </div>}
          {campaignSizes(product) && <p className="showcase-campaign-sizes">{campaignSizes(product)}</p>}
          <div className="showcase-actions">
            <Link className="showcase-campaign-link" href={"/kampanya/" + campaign.slug}>Kampanyayı gör <ChevronRight size={17} aria-hidden="true" /></Link>
            <Link className="showcase-product-link" href={productUrl}>Modeli incele</Link>
          </div>
        </> : <>
          <small>WALK WOMEN SEÇKİSİ</small>
          <strong>{product.name}</strong>
          <p>{product.color} · {product.category}</p>
          <Link className="showcase-product-link" href={productUrl}>Modeli incele →</Link>
        </>}
      </div>
      <Link className="slide-window" href={productUrl} aria-label={product.name + " modelini incele"}>
        <div className="slide-track" style={{ transform: "translateX(-" + current * 100 + "%)" }}>
          {slides.map((p, i) => <div className="slide-frame" key={p.handle} aria-hidden={i !== current}>
            <Photo product={p} />
          </div>)}
        </div>
      </Link>
    </div>
    {slides.length > 1 && <div ref={controls} className="slide-controls" role="group" aria-label="Model seç">
      {slides.length <= 5 ? slides.map((p, i) => <button key={p.handle} aria-label={p.name + " " + p.color}
        aria-pressed={current === i} onClick={() => select(p.handle)}>{String(i + 1).padStart(2, "0")}</button>)
        : <>
          <button type="button" aria-label="Önceki model" onClick={() => select(slides[(current + slides.length - 1) % slides.length].handle)}>
            <ChevronLeft aria-hidden="true" size={18} />
          </button>
          <output aria-live="off">{current + 1} / {slides.length}</output>
          <button type="button" aria-label="Sonraki model" onClick={() => select(next)}>
            <ChevronRight aria-hidden="true" size={18} />
          </button>
        </>}
      {rotating && <button className="slide-rotation" type="button" aria-label={paused ? "Banner’ı oynat" : "Banner’ı duraklat"}
        onClick={() => setPaused(value => !value)}>
        {paused ? <Play aria-hidden="true" size={16} /> : <Pause aria-hidden="true" size={16} />}
      </button>}
    </div>}
  </section>;
}
