"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

export function OdemeSonucu() {
  const [durum, setDurum] = useState<"tamam" | "hata" | null>(null);
  const [cerceve, setCerceve] = useState(true);
  useEffect(() => {
    const d = new URLSearchParams(window.location.search).get("durum") === "tamam" ? "tamam" : "hata";
    setDurum(d);
    const ust = window.parent !== window;
    setCerceve(ust);
    if (ust) window.parent.postMessage({ kaynak: "walkwomen-odeme", durum: d }, window.location.origin);
  }, []);
  if (!durum || cerceve) return <p style={{ padding: 16, fontFamily: "system-ui, sans-serif" }}>Lütfen bekle…</p>;
  // Sayfa ayrı sekmede açıldıysa (ör. telefonda 3D Secure dönüşü) müşteriye yol göster.
  return <main style={{ padding: 24, maxWidth: 520, margin: "40px auto", fontFamily: "system-ui, sans-serif" }}>
    <h1>{durum === "tamam" ? "Ödemen alındı" : "Ödeme tamamlanmadı"}</h1>
    <p>{durum === "tamam"
      ? "Siparişin birkaç saniye içinde onaylanır. Onay e-postası gelecek; siparişini takip sayfasından da görebilirsin."
      : "Kartından para çekilmedi. Sepetin duruyor; tekrar deneyebilirsin."}</p>
    <p><Link href={durum === "tamam" ? "/takip" : "/"}>{durum === "tamam" ? "Siparişimi takip et" : "Mağazaya dön"}</Link></p>
  </main>;
}
