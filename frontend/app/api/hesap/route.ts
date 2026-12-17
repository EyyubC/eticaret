import { NextRequest, NextResponse } from "next/server";
import { GET as settings } from "../ayar/route";

const session = "ww-session";
const routes = {
  giris: "/auth/customer/emailpass",
  kayit: "/store/uyelik/kayit",
  unuttum: "/auth/customer/emailpass/reset-password",
  yenile: "/auth/customer/emailpass/update",
  dogrula: "/store/uyelik/dogrula",
  hesap: "/store/hesap",
  siparisler: "/store/hesap/siparisler",
  gonder: "/store/hesap/dogrulama-gonder",
  bagla: "/store/hesap/siparisleri-bagla",
  profil: "/store/customers/me",
};

export async function POST(req: NextRequest) {
  const reply = (data: unknown, status = 200, token?: string) => {
    const res = NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
    if (token !== undefined) res.cookies.set(session, token, {
      path: "/api/hesap", httpOnly: true, sameSite: "lax", secure: req.nextUrl.protocol === "https:",
      ...(token ? {} : { maxAge: 0 }),
    });
    return res;
  };
  if (req.headers.get("x-ww") !== "1" || req.headers.get("sec-fetch-site") === "cross-site") return reply({}, 403);
  const input = await req.json().catch(() => null);
  const op = input?.op;
  if (op === "cikis") return reply({}, 200, "");
  const cookie = req.cookies.get(session)?.value;
  const guest = ["giris", "kayit", "unuttum", "yenile", "dogrula"].includes(op);
  if (!guest && !cookie) return reply({}, 401);
  let path: string;
  if (op === "sepet" && /^cart_[a-zA-Z0-9]+$/.test(input.id)) path = "/store/carts/" + input.id + "/customer";
  else if (typeof op === "string" && Object.hasOwn(routes, op)) path = routes[op as keyof typeof routes];
  else return reply({}, 400);
  const token = op === "yenile" ? input.key : guest ? undefined : cookie;
  const read = op === "hesap" || op === "siparisler";
  const body = input.body ?? {};
  try {
    const cfg = await (await settings()).json();
    if (!cfg.publishable_key) return reply({}, 503);
    const result = await fetch(cfg.backend + path, {
      method: read ? "GET" : "POST", cache: "no-store", signal: AbortSignal.timeout(15000),
      headers: { "content-type": "application/json", "x-publishable-api-key": cfg.publishable_key,
        ...(token ? { authorization: "Bearer " + token } : {}) },
      body: read ? undefined : JSON.stringify(op === "profil"
        ? { first_name: body.first_name, last_name: body.last_name, phone: body.phone }
        : op === "sepet" ? {} : body),
    });
    const data = await result.json().catch(() => ({}));
    if (!result.ok) return reply({ alanlar: data.alanlar }, result.status, result.status === 401 && !guest ? "" : undefined);
    if (op === "giris") return data.token ? reply({}, 200, data.token) : reply({}, 502);
    if (op === "yenile") return reply({}, 200, "");
    return reply(["sepet", "profil", "unuttum"].includes(op) ? {} : data);
  } catch { return reply({}, 502); }
}
