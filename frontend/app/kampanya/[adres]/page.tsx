import { CampaignPage } from "../../../components/kampanya";

type Props = { params: Promise<{ adres: string }> };

// Kampanya sayfası (T-CL-011). Bilgiler ve fiyatlar tarayıcıda yerel backend'den yüklenir.
export default async function Kampanya({ params }: Props) {
  const { adres } = await params;
  return <CampaignPage slug={adres} />;
}
