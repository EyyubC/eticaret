import Link from "next/link";
import { SupportPage } from "../../components/support";
import { sayfaSeo } from "../../lib/seo";

export function generateMetadata() {
  return sayfaSeo("/hakkimizda", { title: "Hakkımızda" });
}

export default function Page() {
  return <SupportPage path="/hakkimizda">
    <p>Walk Women’da günlük kullanım, ofis ve davetler için kadın ayakkabılarını bir araya getiriyoruz. Koleksiyonda blok topuklu klasik modeller, stilettolar ve çantalı takımlar bulabilirsin.</p>
    <h2>Seçime numarandan başla</h2>
    <p><Link href="/">Mağazada</Link> numaranı seçerek o numarada bulunan modelleri görebilirsin. Renk ve topuk tipine göre filtreleyebilir, beğendiğin modelleri bu tarayıcıda favorilerine kaydedebilirsin.</p>
  </SupportPage>;
}
