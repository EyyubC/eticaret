"use client";

import { ShopFooter, helpLinks } from "./support";
import { useTabIndicator } from "./use-tab-indicator";

import { useCallback, useEffect, useRef, useState } from "react";
import { Chat } from "./chat";
import { UserRound, MessageCircle, Heart, Menu, Truck, Search, ShoppingBag, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { store } from "../lib/catalog";
import { reviewSummaries, type ReviewSummary } from "../lib/reviews";
import { accountRequest, BackendHatasi, katalogGetir } from "../lib/backend";
import type { Product } from "../lib/shop";
import { all, categories, changeCartSize, resolveCart, restore, setQuantity, type CartItem, type Filters } from "../lib/shop";
import { ShopContext, useShop, type Panel } from "./context";
import { FilterPanel } from "./catalog";
import { ProductOptions } from "./product";
import { CartPanel, CheckoutPanel } from "./cart";

const storageKey = "walk-women:magaza:v1";

export function Storefront({ children }: { children: React.ReactNode }) {
  const [filters, setFilters] = useState(all);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [guest, setGuest] = useState<string[]>([]);
  const [owner, setOwner] = useState<"guest" | "account" | "loading" | "error">("loading");
  const [favoriteError, setFavoriteError] = useState("");
  const [session, setSession] = useState(0);
  const generation = useRef(0);
  const queue = useRef(Promise.resolve());
  const [cart, setCart] = useState<CartItem[]>([]);
  const [ratings, setRatings] = useState<Record<string, ReviewSummary>>({});
  const [products, setProducts] = useState<Product[]>([]);
  const catalogRequest = useRef(0);
  const [catalog, setCatalog] = useState<"loading" | "ready" | "error">("loading");
  const [catalogError, setCatalogError] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [panel, open] = useState<Panel>(null);
  const pathname = usePathname();

  // Ürünler, fiyatlar ve stoklar yerel backend'den gelir.
  const reload = useCallback(() => {
    const request = ++catalogRequest.current;
    katalogGetir().then(list => {
      if (request !== catalogRequest.current) return;
      setProducts(list);
      setCatalog("ready");
      setCatalogError("");
    }).catch((e: Error) => {
      if (request !== catalogRequest.current) return;
      setCatalogError(e.message);
      setCatalog(c => c === "ready" ? c : "error");
    });
  }, []);
  useEffect(() => {
    reload();
    window.addEventListener("focus", reload);
    return () => {
      window.removeEventListener("focus", reload);
      catalogRequest.current++;
    };
  }, [reload]);
  useEffect(() => {
    let current = true;
    if (catalog === "ready") reviewSummaries()
      .then(summaries => { if (current) setRatings(summaries); })
      .catch(() => { /* Katalog, değerlendirme özeti olmadan da kullanılabilir. */ });
    return () => { current = false; };
  }, [catalog]);

  useEffect(() => {
    if (catalog !== "ready" || loaded) return;
    try {
      const saved = restore(products, localStorage.getItem(storageKey) || "{}");
      setGuest(saved.favorites);
      setCart(saved.cart);
    } catch { /* Private browsing can disable storage. */ }
    setLoaded(true);
  }, [catalog, products, loaded]);

  useEffect(() => {
    if (!loaded) return;
    try { localStorage.setItem(storageKey, JSON.stringify({ cart, favorites: guest })); }
    catch { /* Keep the in-memory cart usable. */ }
  }, [cart, guest, loaded]);

  function syncSession() {
    generation.current++;
    setFavorites([]);
    setOwner("loading");
    setSession(s => s + 1);
  }

  useEffect(() => {
    function otherTab(event: StorageEvent) {
      if (event.key === "ww-session-change") location.reload();
    }
    window.addEventListener("ww-session", syncSession);
    window.addEventListener("storage", otherTab);
    return () => {
      window.removeEventListener("ww-session", syncSession);
      window.removeEventListener("storage", otherTab);
    };
  }, []);

  type List = { favoriler: { handle: string }[]; yok_sayilan?: string[] };
  const guestRef = useRef(guest);
  useEffect(() => { guestRef.current = guest; }, [guest]);
  useEffect(() => {
    if (!loaded) return;
    const id = ++generation.current;
    const local = guestRef.current;
    setFavoriteError("");
    async function sync() {
      try {
        const data = local.length
          ? await accountRequest<List>("birlestir", { handles: local.slice(0, 200) })
          : await accountRequest<List>("favoriler");
        if (id !== generation.current) return;
        setFavorites(data.favoriler.map(item => item.handle));
        setOwner("account");
        if (local.length) setGuest([]);
        if (data.yok_sayilan?.length) setFavoriteError("Bazı modeller yayında olmadığı veya sınır aşıldığı için eklenemedi.");
      } catch (err) {
        if (id !== generation.current) return;
        if (err instanceof BackendHatasi && err.durum === 401) {
          setOwner("guest");
          setFavorites(local);
        } else {
          setOwner("error");
          setFavoriteError("Favoriler alınamadı.");
        }
      }
    }
    void sync();
    return () => { generation.current++; };
  }, [loaded, session]);

  useEffect(() => { open(null); }, [pathname]);

  function update(id: string, quantity: number) {
    const variant = products.flatMap(p => p.variants).find(v => v.id === id);
    if (variant) setCart(previous => setQuantity(previous, variant, quantity));
  }

  function toggle(handle: string) {
    if (owner === "loading" || owner === "error") return;
    const remove = favorites.includes(handle);
    if (!remove && favorites.length >= 200) { setFavoriteError("En fazla 200 favori ekleyebilirsin."); return; }
    const next = remove ? favorites.filter(h => h !== handle) : [handle, ...favorites];
    setFavoriteError("");
    setFavorites(next);
    if (owner === "guest") { setGuest(next); return; }

    const id = generation.current;
    queue.current = queue.current.then(async () => {
      if (id !== generation.current) return;
      try {
        await accountRequest(remove ? "favoriSil" : "favoriEkle", remove ? {} : { handle }, undefined, handle);
      } catch (err) {
        if (id !== generation.current) return;
        if (err instanceof BackendHatasi && err.durum === 401) { syncSession(); return; }
        setFavorites(list => remove ? [...new Set([handle, ...list])] : list.filter(h => h !== handle));
        setFavoriteError("Favori değişikliği kaydedilemedi.");
      }
    });
  }

  function change(patch: Partial<Filters>) {
    setFilters(previous => ({ ...previous, ...patch }));
  }

  // Mağaza paneli vitrinin başlığı, sepeti ve alt bilgisi olmadan açılır.
  if (pathname?.startsWith("/panel")) return <>{children}</>;

  return <ShopContext.Provider value={{
    filters, change, favorites, toggle, cart, lines: resolveCart(products, cart), update, open,
    resize: (product, from, to) => setCart(previous => changeCartSize(previous, product, from, to)),
    products, reviewSummaries: ratings, catalog, catalogError, reload, clearCart: () => setCart([]),
  }}>
    <a className="skip" href="#icerik">İçeriğe geç</a>
    <Header />
    {favoriteError && <div role="alert" className="wrap warning">{favoriteError}{" "}
      <button className="under" onClick={syncSession}>Yeniden yükle</button>
    </div>}
    <main className="wrap" id="icerik">
      {catalog === "ready" || pathname.startsWith("/hesap") || pathname.startsWith("/yasal") || helpLinks.some(([url]) => url === pathname) ? children : <div role="status" className="empty">
        <h2>{catalog === "loading" ? "Modeller yükleniyor" : "Mağaza sunucusuna ulaşılamadı"}</h2>
        {catalog === "error" && <>
          <p>{catalogError}</p>
          <p>Mağaza.cmd penceresinin açık olduğundan emin olup yeniden dene.</p>
          <button className="primary" onClick={reload}>Yeniden dene</button>
        </>}
      </div>}
    </main>
    <ShopFooter />
    <button className="chat-launch" aria-haspopup="dialog" onClick={() => open({ type: "chat" })}>
      <MessageCircle /> Sohbet
    </button>
    <Drawer key={pathname} panel={{ type: "chat" }} visible={panel?.type === "chat"} />
    {panel && panel.type !== "chat" && <Drawer key={panel.type} panel={panel} />}
  </ShopContext.Provider>;
}

function Header() {
  const { filters, change, cart, favorites, open } = useShop();
  const [searching, setSearching] = useState(false);
  const router = useRouter();
  const path = usePathname();
  const activeCategory = path === "/" && !filters.favoritesOnly ? filters.category : null;
  const nav = useTabIndicator<HTMLElement>(activeCategory);
  const count = cart.reduce((n, line) => n + line.quantity, 0);

  function catalog(patch: Partial<Filters>) {
    change(patch);
    if (path !== "/") router.push("/");
    else window.scrollTo({ top: 0 });
  }

  useEffect(() => { setSearching(false); }, [path]);

  return <header>
    <div className="announcement">Siparişler 3 iş gününde kargoda <span>·</span> DHL ile takipli gönderim</div>
    <div className="wrap mast">
      <Link className="logo" href="/" onClick={() => change(all)} aria-label="Ana sayfa">{store.brand}</Link>
      <nav ref={nav} aria-label="Kategoriler">
        {(["", ...categories] as const).map(category =>
          <button key={category} aria-pressed={activeCategory === category}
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
        <button className="icon" aria-label="Menü" aria-haspopup="dialog" onClick={() => open({ type: "menu" })}><Menu /></button>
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

function Drawer({ panel, visible = true }: { panel: NonNullable<Panel>; visible?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const { open, cart } = useShop();
  const count = cart.reduce((n, row) => n + row.quantity, 0);
  const heading = {
    chat: "Walk Women Asistan", menu: "Menü", cart: "Sepetim", quick: "Numara seç", checkout: "Ödeme", filter: "Filtrele",
  }[panel.type];

  useEffect(() => {
    const el = ref.current!;
    if (!visible) return;
    el.showModal();
    return () => el.close();
  }, [visible]);

  return <dialog ref={ref} data-panel={panel.type} aria-labelledby={panel.type + "-title"} onCancel={() => open(null)}
    onClick={e => { if (e.target === e.currentTarget) open(null); }}>
    <div className="drawer">
      <div className="drawer-top">
        <h2 id={panel.type + "-title"}>{heading}{panel.type === "cart" && count > 0 && " (" + count + ")"}</h2>
        <button className="icon" onClick={() => open(null)} aria-label="Kapat"><X /></button>
      </div>
      {panel.type === "chat" && <Chat visible={visible} />}
      {panel.type === "menu" && <CustomerMenu />}
      {panel.type === "filter" && <FilterPanel />}
      {panel.type === "cart" && <CartPanel />}
      {panel.type === "quick" && <ProductOptions product={panel.product} quick />}
      {panel.type === "checkout" && <CheckoutPanel singleVariantId={panel.singleVariantId} />}
    </div>
  </dialog>;
}

function CustomerMenu() {
  const { open, change, favorites, cart } = useShop();
  return <div className="customer-menu">
    <Link href="/takip" onClick={() => open(null)}><Truck /> Sipariş ve kargo takibi</Link>
    <p>Sipariş numaran ve alışverişte kullandığın e-posta adresiyle kargonu takip edebilirsin.</p>
    <button onClick={() => open({ type: "chat" })}><MessageCircle /> Asistanla sohbet et</button>
    {helpLinks.slice(1).map(([href, label]) =>
      <Link key={href} href={href} onClick={() => open(null)}>{label}</Link>)}
    <Link href="/hesap" onClick={() => open(null)}><UserRound /> Hesabım ve siparişlerim</Link>
    <p>Giriş yaptığında favorilerin hesabına eklenir. Sepetin bu tarayıcıda kalır.</p>
    <Link href="/" onClick={() => {
      change({ ...all, favoritesOnly: true });
      open(null);
      window.scrollTo({ top: 0 });
    }}><Heart /> Favorilerim ({favorites.length})</Link>
    <button onClick={() => open({ type: "cart" })}><ShoppingBag /> Sepetim ({cart.reduce((sum, line) => sum + line.quantity, 0)})</button>
  </div>;
}
