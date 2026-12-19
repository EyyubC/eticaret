"use client";

import { useShop } from "./context";

export function CatalogStatus() {
  const { catalog, catalogError, reload } = useShop();
  return <div role="status" className="empty">
    <h2>{catalog === "loading" ? "Modeller yükleniyor" : "Mağaza sunucusuna ulaşılamadı"}</h2>
    {catalog === "error" && <>
      <p>{catalogError}</p>
      <p>Mağaza.cmd penceresinin açık olduğundan emin olup yeniden dene.</p>
      <button className="primary" onClick={reload}>Yeniden dene</button>
    </>}
  </div>;
}
