import Link from "next/link";
import { SupportPage } from "../../components/support";
import { SaticiBilgileri } from "../../components/satici";
import { yasalListe } from "../../lib/yasal";
import { sayfaSeo } from "../../lib/seo";

export const dynamic = "force-dynamic";

export function generateMetadata() {
  return sayfaSeo("/iletisim", { title: "İletişim" });
}

export default async function Page() {
  const l = await yasalListe();
  return <SupportPage path="/iletisim">
    {l && <SaticiBilgileri satici={l.satici} />}
    <h2>Ürün hakkında soru sor</h2>
    <p><Link href="/">Modellerden</Link> birini seç. Ürün sayfasındaki “Soru ve cevaplar” bölümünden kalıp, numara veya malzeme hakkında mağazaya yazabilirsin. Yanıtı aynı sayfada görebilirsin.</p>
    <p>Sorun ve yazarsan adın herkese açık olabilir. Sipariş numaranı, adresini, telefonunu veya ödeme bilgilerini burada paylaşma.</p>
    <h2>Siparişinle ilgili yardım</h2>
    <p><Link href="/takip">Sipariş takibi</Link> için sipariş numaranı ve alışverişte kullandığın e-posta adresini gir. Numarayı sipariş tamamlandığında gösterilen özette bulabilirsin.</p>
    <p>Bu deneme sürümünde özel destek hattı ve kayıp sipariş numarası sorgulaması henüz açık değil.</p>
  </SupportPage>;
}
