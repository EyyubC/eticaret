"use client";

import { useTabIndicator } from "./use-tab-indicator";

import { useState } from "react";
import { ChevronDown, SlidersHorizontal, X } from "lucide-react";
import { all, filterProducts, occasions, sizes, type Filters } from "../lib/shop";
import { useShop } from "./context";
import { ProductCard } from "./product";

export function Catalog() {
  const { filters: f, favorites, change, open, products } = useShop();
  const tabs = useTabIndicator<HTMLDivElement>(f.occasion);
  const matches = filterProducts(products, f, favorites);
  const extra = Number(!!f.color) + Number(!!f.shape);
  const title = f.favoritesOnly ? "Favorilerim" : f.search ? "Arama sonuçları" :
    f.category ? f.category : "Kadın ayakkabıları";
  const chips = [
    { label: f.search, reset: { search: "" } },
    { label: f.color, reset: { color: "" } },
    { label: f.shape, reset: { shape: "" } },
  ].filter(chip => chip.label);

  return <>
    <div className="catalog-heading">
      <h1>{title} <sup aria-live="polite">{matches.length} model</sup></h1>
      <div ref={tabs} className="tabs" role="group" aria-label="Kullanım alanı">
        {(["", ...occasions] as const).map(occasion =>
          <button key={occasion} aria-pressed={f.occasion === occasion} onClick={() => change({ occasion })}>
            {occasion || "Tümü"}
          </button>)}
      </div>
    </div>
    <div className="toolbar">
      <div className="size-heading">
        <strong>Numaranı seç</strong>
        {f.size && <button className="under" onClick={() => change({ size: null })}>Temizle</button>}
      </div>
      <div className="sizes" role="group" aria-label="Numara filtresi">
        {sizes.map(size => <button key={size} aria-pressed={size === f.size}
          onClick={() => change({ size: size === f.size ? null : size })}>{size}</button>)}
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
  </>;
}

export function FilterPanel() {
  const { filters, change, favorites, open, products } = useShop();
  const [color, setColor] = useState(filters.color);
  const [shape, setShape] = useState(filters.shape);
  const count = filterProducts(products, { ...filters, color, shape }, favorites).length;
  return <div className="filter-panel">
    <fieldset>
      <legend>Renk</legend>
      {[...new Set(products.map(p => p.color))].map(c =>
        <button key={c} aria-pressed={color === c} onClick={() => setColor(c === color ? "" : c)}>{c}</button>)}
    </fieldset>
    <fieldset>
      <legend>Topuk tipi</legend>
      {[...new Set(products.map(p => p.shape))].map(h =>
        <button key={h} aria-pressed={h === shape} onClick={() => setShape(h === shape ? "" : h)}>{h}</button>)}
    </fieldset>
    <button className="under" onClick={() => { setColor(""); setShape(""); }}>Renk ve topuk filtresini temizle</button>
    <button className="primary" onClick={() => { change({ color, shape }); open(null); }}>
      {count ? count + " modeli göster" : "Sonuçları göster (0)"}
    </button>
  </div>;
}
