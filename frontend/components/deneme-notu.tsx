"use client";

import { useEffect, useState, type ReactNode } from "react";
import { odemeYontemi } from "../lib/backend";

// "Deneme mağazası" uyarıları (T-CL-026): yalnız gerçek ödeme kapalıyken görünür. Gerçek ödeme = PayTR mağaza
// bilgileri girilmiş ve panelde test modu kapatılmış. Böylece canlıya geçişte bu yazılar elle silinmeden kalkar.
// Sunucuya ulaşılamazsa uyarı gösterilir (müşteri gerçek ödeme sanmasın).
export function useGercekOdeme(): boolean | null {
  const [gercek, setGercek] = useState<boolean | null>(null);
  useEffect(() => {
    let acik = true;
    odemeYontemi().then(y => { if (acik) setGercek(y.saglayici === "paytr" && !y.test_modu); })
      .catch(() => { if (acik) setGercek(false); });
    return () => { acik = false; };
  }, []);
  return gercek;
}

export function DenemeNotu({ children }: { children: ReactNode }) {
  const gercek = useGercekOdeme();
  return gercek === false ? <>{children}</> : null;
}
