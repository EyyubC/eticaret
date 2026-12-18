import type { Metadata } from "next";
import { OdemeSonucu } from "./sonuc";

// PayTR ödeme formu (iframe) işlem bitince bu sayfaya yönlenir: ?durum=tamam veya ?durum=hata.
// Sayfa ödeme kanıtı değildir; yalnız üstteki ödeme ekranına haber verir. Sipariş, PayTR'nin sunucuya
// gönderdiği bildirimle kurulur ve ödeme ekranı durumu sunucudan izler.
export const metadata: Metadata = { title: "Ödeme", robots: { index: false, follow: false } };

export default function Page() {
  return <OdemeSonucu />;
}
