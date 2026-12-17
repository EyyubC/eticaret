"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { store, studioSources } from "../lib/catalog";
import type { Product } from "../lib/shop";

export function Photo({ product, index = 0, small = false }: {
  product: Product; index?: number; small?: boolean;
}) {
  const photo = product.photos[index];
  const [failed, setFailed] = useState("");
  const studio = photo && studioSources.has(photo.src) && failed !== photo.src;
  const contain = photo?.fit === "contain";
  return <div className={contain ? "photo contain" : "photo"} style={{ backgroundColor: studio ? "#f8f6f4" : product.tone }}>
    {photo ? <Image src={studio ? "/studio" + photo.src : photo.src}
      onError={studio ? () => setFailed(photo.src) : undefined} alt={photo.alt} fill
      sizes={small ? "96px" : "(max-width: 720px) 100vw, 50vw"} />
      : <span className="watermark" aria-hidden="true">{store.brand}</span>}
  </div>;
}

export function Gallery({ product }: { product: Product }) {
  const [index, setIndex] = useState(0);
  const start = useRef<[number, number] | null>(null);
  const count = product.photos.length;
  function step(delta: number) { setIndex(i => (i + delta + count) % count); }
  return <section className="gallery" aria-label="Ürün fotoğrafları"
    onKeyDown={e => {
      if (count < 2) return;
      if (e.key === "ArrowLeft") step(-1);
      if (e.key === "ArrowRight") step(1);
    }}>
    <div className="frame"
      onTouchStart={e => {
        const t = e.touches[0];
        start.current = e.touches.length === 1 ? [t.clientX, t.clientY] : null;
      }}
      onTouchEnd={e => {
        if (!start.current || count < 2) return;
        const dx = e.changedTouches[0].clientX - start.current[0];
        const dy = e.changedTouches[0].clientY - start.current[1];
        if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1);
        start.current = null;
      }}>
      <Photo product={product} index={index} />
      {count > 1 && <>
        <button aria-label="Önceki fotoğraf" onClick={() => step(-1)}><ChevronLeft /></button>
        <button aria-label="Sonraki fotoğraf" onClick={() => step(1)}><ChevronRight /></button>
        <span className="counter" aria-live="polite">{index + 1} / {count}</span>
      </>}
    </div>
    {count > 1 && <div className="thumbs">
      {product.photos.map((photo, i) => <button key={photo.src} onClick={() => setIndex(i)}
        aria-pressed={i === index} aria-label={photo.alt}>
        <Photo product={product} index={i} small />
      </button>)}
    </div>}
  </section>;
}
