import { CampaignPage } from "../../../components/kampanya";
import { sayfaSeo } from "../../../lib/seo";

type Props = { params: Promise<{ adres: string }> };

export async function generateMetadata({ params }: Props) {
  return sayfaSeo("/kampanya/" + encodeURIComponent((await params).adres));
}

// Kampanya sayfası (T-CL-011). Bilgiler ve fiyatlar tarayıcıda yerel backend'den yüklenir.
export default async function Kampanya({ params }: Props) {
  const { adres } = await params;
  return <CampaignPage slug={adres} />;
}
