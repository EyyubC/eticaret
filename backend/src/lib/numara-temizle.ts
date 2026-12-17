import { deleteProductVariantsWorkflow } from "@medusajs/medusa/core-flows"
import { KALDIRILAN_NUMARALAR, KARTLAR } from "./katalog-verisi"

// Mağazada olmayan numaraları (Eyyüb, 2026-12-17: 35 ve 41) katalog kartlarından siler.
// Eski siparişler etkilenmez: sipariş satırı ürün bilgisinin kopyasını tutar. Tekrar çalışması zararsızdır.
export async function kaldirilanNumaralariSil(container: any, numaralar = KALDIRILAN_NUMARALAR): Promise<number> {
  const { data: varyantlar } = await container.resolve("query").graph({ entity: "product_variant",
    fields: ["id", "options.value", "options.option.title", "product.handle"] })
  const kartHandle = new Set(KARTLAR.map((k) => k.handle))
  const silinecek = (varyantlar as any[]).filter((v) => kartHandle.has(v.product?.handle) &&
    v.options?.some((o: any) => o.option?.title === "Numara" && numaralar.includes(o.value))).map((v) => v.id)
  if (silinecek.length) await deleteProductVariantsWorkflow(container).run({ input: { ids: silinecek } })
  return silinecek.length
}
