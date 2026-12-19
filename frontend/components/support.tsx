import Link from "next/link";
import { store } from "../lib/catalog";
import { DenemeNotu } from "./deneme-notu";
import styles from "./support.module.css";

export const helpLinks = [
  ["/takip", "Sipariş takibi"],
  ["/iade-degisim", "İade ve değişim"],
  ["/iletisim", "İletişim"],
  ["/hakkimizda", "Hakkımızda"],
] as const;

export const yasalLinks = [
  ["/yasal/kvkk-aydinlatma", "KVKK aydınlatma metni"],
  ["/yasal/gizlilik-politikasi", "Gizlilik politikası"],
  ["/yasal/mesafeli-satis", "Mesafeli satış sözleşmesi"],
  ["/yasal/iade-degisim", "İade koşulları"],
  ["/yasal/cerez-politikasi", "Çerez politikası"],
  ["/yasal", "Tüm yasal bilgiler"],
] as const;

export function ShopFooter() {
  return <footer className={styles.footer}>
    <div className={`wrap ${styles.columns}`}>
      <div>
        <Link href="/" className="logo">{store.brand}</Link>
        <p>Üye olmadan alışveriş · Kartla ödeme</p>
      </div>
      <div>
        <h3>Alışveriş</h3>
        <Link href="/">Modellere göz at</Link>
        {helpLinks.slice(0, 2).map(([href, label]) => <Link key={href} href={href}>{label}</Link>)}
      </div>
      <div>
        <h3>Walk Women</h3>
        {helpLinks.slice(2).map(([href, label]) => <Link key={href} href={href}>{label}</Link>)}
      </div>
      <div>
        <h3>Yasal</h3>
        {yasalLinks.map(([href, label]) => <Link key={href} href={href}>{label}</Link>)}
      </div>
      <img className={styles.payments} src="/odeme/iyzico-logo-band.svg" width={429} height={32}
        alt="iyzico ile Öde, Mastercard, Visa, American Express ve Troy" />
      <DenemeNotu><small>Ödeme sistemi deneme aşamasında.</small></DenemeNotu>
    </div>
  </footer>;
}

export function SupportPage({ path, children }: {
  path: typeof helpLinks[number][0];
  children: React.ReactNode;
}) {
  return <article className={styles.page}>
    <Link className="under" href="/">← Mağazaya dön</Link>
    <h1>{helpLinks.find(([url]) => url === path)?.[1]}</h1>
    {children}
    <div className={styles.more}>
      {helpLinks.filter(([url]) => url !== path).map(([url, label]) =>
        <Link key={url} href={url}>{label} →</Link>)}
    </div>
  </article>;
}
