"use client";

import { useEffect, useRef, useState } from "react";
import { Heart, Search, ShoppingBag, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { products, store } from "../lib/catalog";
import { all, categories, resolveCart, restore, setQuantity, type CartItem, type Filters } from "../lib/shop";
import { ShopContext, useShop, type Panel } from "./context";
import { FilterPanel } from "./catalog";
import { ProductOptions } from "./product";
import { CartPanel, CheckoutPanel } from "./cart";

const storageKey = "walk-women:preview:v1";

export function Storefront({ children }: { children: React.ReactNode }) {
  const [filters, setFilters] = useState(all);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [panel, open] = useState<Panel>(null);
  const pathname = usePathname();

  useEffect(() => {
    try {
      const saved = restore(products, localStorage.getItem(storageKey) || "{}");
      setFavorites(saved.favorites);
      setCart(saved.cart);
    } catch { /* Private browsing can disable storage. */ }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try { localStorage.setItem(storageKey, JSON.stringify({ cart, favorites })); }
    catch { /* Keep the in-memory cart usable. */ }
  }, [cart, favorites, loaded]);

  useEffect(() => { open(null); }, [pathname]);

  function update(id: string, quantity: number) {
    const variant = products.flatMap(p => p.variants).find(v => v.id === id);
    if (variant) setCart(previous => setQuantity(previous, variant, quantity));
  }

  function toggle(handle: string) {
    setFavorites(previous => previous.includes(handle)
      ? previous.filter(h => h !== handle) : [...previous, handle]);
  }

  function change(patch: Partial<Filters>) {
    setFilters(previous => ({ ...previous, ...patch }));
  }

  return <ShopContext.Provider value={{
    filters, change, favorites, toggle, cart, lines: resolveCart(products, cart), update, open,
  }}>
    <a className="skip" href="#icerik">İçeriğe geç</a>
    <Header />
    <main className="wrap" id="icerik">{children}</main>
    <footer className="wrap">
      <span className="logo">{store.brand}</span>
      <span>Üye olmadan alışveriş · Kart veya havale / EFT · Bu önizlemede sipariş alınmaz.</span>
    </footer>
    {panel && <Drawer key={panel.type} panel={panel} />}
  </ShopContext.Provider>;
}

function Header() {
  const { filters, change, cart, favorites, open } = useShop();
  const [searching, setSearching] = useState(false);
  const router = useRouter();
  const path = usePathname();
  const count = cart.reduce((n, line) => n + line.quantity, 0);

  function catalog(patch: Partial<Filters>) {
    change(patch);
    if (path !== "/") router.push("/");
    else window.scrollTo({ top: 0 });
  }

  useEffect(() => { setSearching(false); }, [path]);

  return <header>
    <div className="announcement">Yerel önizleme <span>·</span> Fiyat ve stoklar örnektir</div>
    <div className="wrap mast">
      <Link className="logo" href="/" onClick={() => change(all)} aria-label="Ana sayfa">{store.brand}</Link>
      <nav aria-label="Kategoriler">
        {(["", ...categories] as const).map(category =>
          <button key={category} aria-pressed={path === "/" && !filters.favoritesOnly && filters.category === category}
            onClick={() => catalog({ ...all, size: filters.size, category })}>
            {category || "Tüm modeller"}
          </button>
        )}
      </nav>
      <div className="actions">
        <button className="search-button" aria-label="Ara" aria-expanded={searching}
          onClick={() => setSearching(!searching)}><Search /><span>Ara</span></button>
        <button className="icon" aria-label="Favorilerim" aria-pressed={filters.favoritesOnly && path === "/"}
          onClick={() => catalog({ ...all, favoritesOnly: !(path === "/" && filters.favoritesOnly) })}>
          <Heart fill={favorites.length ? "currentColor" : "none"} />
          {favorites.length > 0 && <small>{favorites.length}</small>}
        </button>
        <button className="bag" aria-label={"Sepetim, " + count + " çift"} onClick={() => open({ type: "cart" })}>
          <ShoppingBag /><span>Sepetim</span><small>{count}</small>
        </button>
      </div>
    </div>
    {searching && <form role="search" className="wrap search-line" onSubmit={e => {
      e.preventDefault();
      const search = String(new FormData(e.currentTarget).get("search") || "").trim();
      catalog({ ...all, size: filters.size, search });
      setSearching(false);
    }}>
      <Search />
      <input autoFocus type="search" name="search" placeholder="Model, renk veya numara ara"
        aria-label="Model, renk veya numara" defaultValue={filters.search} maxLength={80}
        onKeyDown={e => { if (e.key === "Escape") setSearching(false); }} />
      <button type="submit">Ara</button>
      <button className="icon" type="button" onClick={() => setSearching(false)} aria-label="Aramayı kapat"><X /></button>
    </form>}
  </header>;
}

function Drawer({ panel }: { panel: NonNullable<Panel> }) {
  const ref = useRef<HTMLDialogElement>(null);
  const { open, cart } = useShop();
  const count = cart.reduce((n, row) => n + row.quantity, 0);
  const heading = {
    cart: "Sepetim", quick: "Numara seç", checkout: "Üyeliksiz alışveriş", filter: "Filtrele",
  }[panel.type];

  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);

  return <dialog ref={ref} aria-labelledby="drawer-title" onCancel={() => open(null)}
    onClick={e => { if (e.target === e.currentTarget) open(null); }}>
    <div className="drawer">
      <div className="drawer-top">
        <h2 id="drawer-title">{heading}{panel.type === "cart" && count > 0 && " (" + count + ")"}</h2>
        <button className="icon" onClick={() => open(null)} aria-label="Kapat"><X /></button>
      </div>
      {panel.type === "filter" && <FilterPanel />}
      {panel.type === "cart" && <CartPanel />}
      {panel.type === "quick" && <ProductOptions product={panel.product} quick />}
      {panel.type === "checkout" && <CheckoutPanel singleVariantId={panel.singleVariantId} />}
    </div>
  </dialog>;
}
