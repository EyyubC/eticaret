import { CreateInventoryLevelInput, MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules, ProductStatus } from "@medusajs/framework/utils"
import {
  createApiKeysWorkflow, createInventoryLevelsWorkflow, createProductCategoriesWorkflow, createProductsWorkflow,
  createRegionsWorkflow, createSalesChannelsWorkflow, createShippingOptionsWorkflow, createShippingProfilesWorkflow,
  createStockLocationsWorkflow, createTaxRegionsWorkflow, linkSalesChannelsToApiKeyWorkflow,
  linkSalesChannelsToStockLocationWorkflow, updateStoresWorkflow,
} from "@medusajs/medusa/core-flows"
import { KARGO_TL, KARTLAR, KATEGORILER, KDV_ORANI, Kart, MAGAZA_STOK, SECKILER, StokAyari, sku } from "./katalog-verisi"

export type KurulumSonucu = { publishable_key: string; region_id: string; location_id: string; sales_channel_id: string }

// Boş bir veritabanına Türkiye bölgesi, kargo, satış kanalı, yayın anahtarı ve ayakkabı kataloğunu kurar.
// Hem `npm run seed` hem de entegrasyon testleri bunu kullanır.
export async function katalogKur(container: MedusaContainer, kartlar: Kart[] = KARTLAR, stok: StokAyari = MAGAZA_STOK): Promise<KurulumSonucu> {
  const link = container.resolve(ContainerRegistrationKeys.LINK)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const fulfillment = container.resolve(Modules.FULFILLMENT)
  const storeService = container.resolve(Modules.STORE)

  const [store] = await storeService.listStores()
  const { result: [channel] } = await createSalesChannelsWorkflow(container).run({
    input: { salesChannelsData: [{ name: "Web sitesi" }] },
  })
  await updateStoresWorkflow(container).run({
    input: {
      selector: { id: store.id },
      update: {
        name: "Yerel deneme mağazası",
        supported_currencies: [{ currency_code: "try", is_default: true, is_tax_inclusive: true }],
        default_sales_channel_id: channel.id,
      },
    },
  })

  const { result: [region] } = await createRegionsWorkflow(container).run({
    input: { regions: [{ name: "Türkiye", currency_code: "try", countries: ["tr"], automatic_taxes: true, is_tax_inclusive: true, payment_providers: ["pp_system_default", "pp_iyzico-sim_iyzico-sim", "pp_havale-sim_havale-sim"] }] },
  })
  await createTaxRegionsWorkflow(container).run({
    input: [{ country_code: "tr", provider_id: "tp_system", default_tax_rate: { name: "KDV (örnek)", code: "KDV", rate: KDV_ORANI } }],
  })

  const { result: [location] } = await createStockLocationsWorkflow(container).run({
    input: { locations: [{ name: "Depo", address: { city: "İstanbul", country_code: "TR", address_1: "" } }] },
  })
  await updateStoresWorkflow(container).run({ input: { selector: { id: store.id }, update: { default_location_id: location.id } } })
  await link.create({ [Modules.STOCK_LOCATION]: { stock_location_id: location.id }, [Modules.FULFILLMENT]: { fulfillment_provider_id: "manual_manual" } })

  let [profile] = await fulfillment.listShippingProfiles({ type: "default" })
  if (!profile) {
    const { result } = await createShippingProfilesWorkflow(container).run({ input: { data: [{ name: "Varsayılan", type: "default" }] } })
    profile = result[0]
  }
  const set = await fulfillment.createFulfillmentSets({
    name: "Türkiye kargo", type: "shipping",
    service_zones: [{ name: "Türkiye", geo_zones: [{ country_code: "tr", type: "country" }] }],
  })
  await link.create({ [Modules.STOCK_LOCATION]: { stock_location_id: location.id }, [Modules.FULFILLMENT]: { fulfillment_set_id: set.id } })
  // Sabit ücret (KDV dahil): sepet başına bir kez alınır, çift sayısından bağımsız.
  await createShippingOptionsWorkflow(container).run({
    input: [{
      name: "Standart kargo", price_type: "flat", provider_id: "manual_manual",
      service_zone_id: set.service_zones[0].id, shipping_profile_id: profile.id,
      type: { label: "Standart", description: "1-3 iş günü (örnek)", code: "standart" },
      prices: [{ currency_code: "try", amount: KARGO_TL }, { region_id: region.id, amount: KARGO_TL }],
      rules: [{ attribute: "enabled_in_store", value: "true", operator: "eq" }, { attribute: "is_return", value: "false", operator: "eq" }],
    }],
  })
  await linkSalesChannelsToStockLocationWorkflow(container).run({ input: { id: location.id, add: [channel.id] } })

  const { result: [key] } = await createApiKeysWorkflow(container).run({
    input: { api_keys: [{ title: "Vitrin", type: "publishable", created_by: "" }] },
  })
  await linkSalesChannelsToApiKeyWorkflow(container).run({ input: { id: key.id, add: [channel.id] } })

  const { result: kategoriler } = await createProductCategoriesWorkflow(container).run({
    input: { product_categories: SECKILER.map((s) => ({ name: s.ad, handle: s.handle, is_active: true, is_internal: false })) },
  })
  const kategoriId = Object.fromEntries(kategoriler.map((k) => [k.handle, k.id]))

  await kartlariEkle(container, kartlar, kategoriId, profile.id, channel.id)

  const { data: items } = await query.graph({ entity: "inventory_item", fields: ["id", "sku"] })
  const levels: CreateInventoryLevelInput[] = items.map((i: any) => ({
    location_id: location.id, inventory_item_id: i.id, stocked_quantity: stok.ozel[i.sku] ?? stok.varsayilan,
  }))
  await createInventoryLevelsWorkflow(container).run({ input: { inventory_levels: levels } })

  return { publishable_key: key.token, region_id: region.id, location_id: location.id, sales_channel_id: channel.id }
}

export async function kartlariEkle(container: MedusaContainer, kartlar: Kart[], kategoriId: Record<string, string>, profileId: string, channelId: string) {
  await createProductsWorkflow(container).run({
    input: {
      products: kartlar.map((k) => ({
        title: k.ad, handle: k.handle, status: ProductStatus.PUBLISHED,
        shipping_profile_id: profileId,
        metadata: { ...k.metadata, model: k.model, kategori: k.kategori, kategori_ad: KATEGORILER[k.kategori] },
        category_ids: k.seckiler.map((s) => kategoriId[s]),
        options: [{ title: "Renk", values: [k.renk.ad] }, { title: "Numara", values: k.numaralar }],
        variants: k.numaralar.map((n) => ({
          title: `${k.renk.ad} / ${n}`, sku: sku(k, n), manage_inventory: true,
          options: { Renk: k.renk.ad, Numara: n }, prices: [{ amount: k.fiyat, currency_code: "try" }],
        })),
        sales_channels: [{ id: channelId }],
      })),
    },
  })
}
