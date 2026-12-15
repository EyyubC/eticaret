import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { KARTLAR, FOTOGRAFSIZ_TEST_KARTI } from "../../src/lib/katalog-verisi"
import { ortamKur } from "./yardimci"

jest.setTimeout(120 * 1000)

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    it("fotoğrafsız ürün katalogda görünür, görsel alanı boş", async () => {
      const o = await ortamKur(getContainer(), [...KARTLAR, FOTOGRAFSIZ_TEST_KARTI])
      const { data } = await api.get("/store/katalog?handle=test-fotografsiz", o.h)
      expect(data.urunler).toHaveLength(1)
      expect(data.urunler[0]).toMatchObject({ gorsel: null, diger_renkler: [] })
    })
  },
})
