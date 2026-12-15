// Vitrine yerel backend adresini, yayın anahtarını ve bölgeyi verir.
// Değerler backend'in `npm run seed` ile yazdığı ../backend/.yerel.json dosyasından okunur.
// İstenirse MEDUSA_URL, MEDUSA_PUBLISHABLE_KEY ve MEDUSA_REGION_ID ortam değişkenleri önce gelir.
import { readFile } from "node:fs/promises";
import path from "node:path";

export const dynamic = "force-dynamic";

export async function GET() {
  let yerel: { publishable_key?: string; region_id?: string } = {};
  try {
    yerel = JSON.parse(await readFile(path.join(process.cwd(), "..", "backend", ".yerel.json"), "utf8"));
  } catch { /* Ortam değişkenleri verilmiş olabilir. */ }
  const ayar = {
    backend: process.env.MEDUSA_URL || "http://127.0.0.1:9000",
    publishable_key: process.env.MEDUSA_PUBLISHABLE_KEY || yerel.publishable_key,
    region_id: process.env.MEDUSA_REGION_ID || yerel.region_id,
  };
  if (!ayar.publishable_key || !ayar.region_id) {
    return Response.json({ hata: "Mağaza kurulumu yapılmamış. Önce Kurulum.cmd dosyasını çalıştırın." }, { status: 503 });
  }
  return Response.json(ayar);
}
