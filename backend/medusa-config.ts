import { loadEnv, defineConfig } from "@medusajs/framework/utils"

loadEnv(process.env.NODE_ENV || "development", process.cwd())

// Yerel ödeme benzetimi (sim/sim-banka.mjs). Gerçek iyzico/banka bağlantısı yok.
const sim = {
  baseUrl: process.env.SIM_BANK_URL || "http://127.0.0.1:9500",
  webhookSecret: process.env.SIM_WEBHOOK_SECRET || "yalnizca-yerel-imza",
}

// REDIS_URL verilirse olay kuyruğu, iş akışı motoru ve kilitler Redis'e taşınır:
// ödeme bildirimi sunucu yeniden başlasa da kaybolmaz, birden çok süreçte kilit ortak olur.
// Verilmezse Medusa'nın bellek içi modülleri kullanılır (yalnız tek süreçli yerel deneme için).
const redisUrl = process.env.REDIS_URL
const redisModules = redisUrl
  ? [
      { resolve: "@medusajs/medusa/event-bus-redis", options: { redisUrl } },
      { resolve: "@medusajs/medusa/workflow-engine-redis", options: { redis: { redisUrl } } },
      {
        resolve: "@medusajs/medusa/locking",
        options: { providers: [{ resolve: "@medusajs/medusa/locking-redis", id: "locking-redis", is_default: true, options: { redisUrl } }] },
      },
    ]
  : []

module.exports = defineConfig({
  projectConfig: {
    databaseUrl: process.env.DATABASE_URL,
    redisUrl,
    http: {
      storeCors: process.env.STORE_CORS!,
      // Panel vitrinle aynı adreste (/panel) çalışır; eski .env dosyalarında bu adres yok.
      adminCors: [process.env.ADMIN_CORS, "http://localhost:3000", "http://127.0.0.1:3000"].filter(Boolean).join(","),
      authCors: process.env.AUTH_CORS!,
      jwtSecret: process.env.JWT_SECRET || "yalnizca-yerel",
      cookieSecret: process.env.COOKIE_SECRET || "yalnizca-yerel",
    },
  },
  // Yönetici paneli bu aşamada kapalı; vitrin Store API ile çalışır.
  admin: { disable: true },
  modules: [
    {
      resolve: "@medusajs/medusa/payment",
      options: {
        providers: [
          { resolve: "./src/modules/iyzico-sim", id: "iyzico-sim", options: sim },
          // Gerçek ödeme: PayTR iFrame API. Mağaza bilgileri panelden girilince açılır (src/lib/paytr.ts).
          { resolve: "./src/modules/paytr", id: "paytr" },
        ],
      },
    },
    {
      // E-postalar (üyelik onayı, şifre yenileme, sipariş ve kargo). Her zaman backend/private/giden-epostalar/
      // klasörüne yazılır ve panelde görünür. Panelden Resend API anahtarı girilince (src/lib/eposta-ayar.ts)
      // ayrıca müşteriye gerçekten gönderilir.
      resolve: "@medusajs/medusa/notification",
      options: {
        providers: [
          { resolve: "./src/modules/eposta-dosya", id: "eposta-dosya", options: { channels: ["email"], klasor: process.env.EPOSTA_KLASORU } },
        ],
      },
    },
    {
      // Panelden yüklenen ürün fotoğrafları (T-CL-014): backend/static/ klasörüne yazılır, /static adresinden sunulur.
      // Sunucu 127.0.0.1'de dinlediği için adres de öyle (Windows'ta "localhost" bazen IPv6'ya gider).
      // Alan adı / bulut depolama gelince BACKEND_URL ya da S3 sağlayıcısı ile değişir.
      resolve: "@medusajs/medusa/file",
      options: {
        providers: [{
          resolve: "@medusajs/medusa/file-local", id: "local",
          options: { backend_url: `${process.env.BACKEND_URL || "http://127.0.0.1:9000"}/static` },
        }],
      },
    },
    { resolve: "./src/modules/odeme-izleme" },
    { resolve: "./src/modules/urun-soru" },
    { resolve: "./src/modules/urun-yorum" },
    { resolve: "./src/modules/iade" },
    { resolve: "./src/modules/kampanya" },
    ...redisModules,
  ],
})
