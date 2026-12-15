// Tek seferlik yerel kurulum: .env yazar, veritabanını açar, tabloları kurar ve deneme kataloğunu yükler.
// Kurulum.cmd çağırır; elle de çalışır: node scripts/kurulum.mjs
// Şifre yalnız bu bilgisayardaki backend/.env dosyasına yazılır (Git'e girmez).
import fs from "node:fs"
import path from "node:path"
import readline from "node:readline/promises"
import { spawnSync } from "node:child_process"
import { fileURLToPath } from "node:url"
import pg from "pg"

const kok = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
process.chdir(kok)
const DB = "eticaret_backend"

async function baglan(sifre) {
  const c = new pg.Client({ host: "localhost", port: 5432, user: "postgres", password: sifre, database: "postgres" })
  await c.connect()
  return c
}

let sifre = process.env.PGPASSWORD ?? ""
let istemci
for (let deneme = 0; !istemci; deneme++) {
  try {
    istemci = await baglan(sifre)
  } catch (e) {
    if (e.code === "ECONNREFUSED") {
      console.error("\nPostgreSQL'e bağlanılamadı (localhost:5432). PostgreSQL kurulu ve çalışıyor mu?")
      process.exit(1)
    }
    if (deneme >= 3) { console.error("\nŞifre kabul edilmedi: " + e.message); process.exit(1) }
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout })
    sifre = await rl.question("PostgreSQL kurarken belirlediğin şifreyi yaz ve Enter'a bas: ")
    rl.close()
  }
}

const var_mi = await istemci.query("select 1 from pg_database where datname = $1", [DB])
const yeniVeritabani = !var_mi.rowCount
if (yeniVeritabani) await istemci.query(`create database ${DB}`)
await istemci.end()
console.log("Veritabanı hazır: " + DB)

const url = `postgres://postgres${sifre ? ":" + encodeURIComponent(sifre) : ""}@localhost:5432/${DB}`
const sablon = fs.readFileSync(".env.template", "utf8")
fs.writeFileSync(".env", sablon.replace(/^DATABASE_URL=.*$/m, "DATABASE_URL=" + url))
console.log(".env yazıldı")

const npx = process.platform === "win32" ? "npx.cmd" : "npx"
const npm = process.platform === "win32" ? "npm.cmd" : "npm"
function calistir(komut, args) {
  const r = spawnSync(komut, args, { stdio: "inherit", shell: process.platform === "win32" })
  if (r.status !== 0) { console.error("\nAdım başarısız: " + [komut, ...args].join(" ")); process.exit(1) }
}
console.log("Tablolar kuruluyor…")
calistir(npx, ["medusa", "db:migrate"])
if (!yeniVeritabani && fs.existsSync(".yerel.json")) {
  console.log("Katalog daha önce yüklenmiş (.yerel.json var), tekrar yüklenmedi.")
} else {
  console.log("Deneme kataloğu yükleniyor…")
  calistir(npm, ["run", "seed"])
}
console.log("\nKurulum tamam.")
