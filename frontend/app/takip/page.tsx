import type { Metadata } from "next";
import { SiparisTakip } from "../../components/takip";

export const metadata: Metadata = { title: "Sipariş takibi" };

export default function TakipSayfasi() {
  return <SiparisTakip />;
}
