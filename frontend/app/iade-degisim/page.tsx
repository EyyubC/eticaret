import Link from "next/link";
import { DenemeNotu } from "../../components/deneme-notu";
import { SupportPage } from "../../components/support";
import { sayfaSeo } from "../../lib/seo";

export function generateMetadata() {
  return sayfaSeo("/iade-degisim", { title: "İade ve değişim" });
}

export default function Page() {
  return <SupportPage path="/iade-degisim">
    <DenemeNotu><p>Şu an deneme mağazasındasın. Buradaki siparişler için gerçek gönderim, ücret iadesi veya numara değişimi yapılmıyor.</p></DenemeNotu>
    <h2>Sepetteki numarayı değiştirmek istiyorum</h2>
    <p>Sepetteki ürünü açıp istediğin numarayı seç ve sepete ekle. Ardından eski numarayı sepetten çıkar. Devam etmeden önce numarayı ve çift sayısını kontrol et.</p>
    <h2>Hangi numarayı seçmeliyim?</h2>
    <p>Ürün sayfasındaki “Numaramı nasıl seçerim?” bölümünden ölçüm adımlarına bakabilirsin. İki numara arasında kaldıysan mağazaya <Link href="/iletisim">ürün hakkında soru sor</Link>.</p>
    <h2>Sipariş sonrası</h2>
    <p>İade süresi, kargo masrafı ve numara değişimi kuralları <Link href="/yasal/iade-degisim">İade ve Değişim Koşulları</Link> sayfasında. Cayma hakkının ayrıntıları <Link href="/yasal/mesafeli-satis">Mesafeli Satış Sözleşmesi</Link>’nde yer alır.</p>
    <p>Teslim edilen siparişin için <Link href="/hesap">Hesabım</Link> → Siparişlerim’den veya misafir alışverişi yaptıysan <Link href="/takip?iade=1">Misafir iade ve değişim</Link> ekranından talep oluşturabilirsin.</p>
  </SupportPage>;
}
