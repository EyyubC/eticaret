import { siteHaritasi } from "../../lib/seo";

export async function GET() {
  const harita = await siteHaritasi();
  return new Response(harita?.robots ?? "Robots bilgisi geçici olarak kullanılamıyor.\n", {
    status: harita ? 200 : 503,
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
