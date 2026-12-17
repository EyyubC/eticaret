// Yerel test kataloğunu kurar ve vitrin için gereken anahtarları .yerel.json dosyasına yazar.
// Çalıştırma: npm run seed (boş veritabanında bir kez).
import fs from "node:fs"
import { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { katalogKur } from "../lib/katalog-kur"

import { KARTLAR } from "../lib/katalog-verisi"
import { STUDYO } from "../lib/studyo"

export default async function seed({ container }: ExecArgs) {
  const sonuc = await katalogKur(container, [...KARTLAR, ...STUDYO])
  fs.writeFileSync(".yerel.json", JSON.stringify(sonuc, null, 2))
  container.resolve(ContainerRegistrationKeys.LOGGER).info("Katalog kuruldu; anahtarlar .yerel.json dosyasında")
}
