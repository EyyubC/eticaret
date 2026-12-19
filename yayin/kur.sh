#!/usr/bin/env bash
# Hetzner (Ubuntu 24.04) sunucusunda mağazayı ilk kez kurar. Sunucu oluşturulurken "Cloud config"
# kutusuna yapıştırılan metin bu dosyayı çalıştırır; elle de çalışır: sudo bash yayin/kur.sh
# Ortam değişkenleri (hepsi isteğe bağlı): ALAN_ADI (varsayılan walkwomen.com), EK_ALAN_ADI (varsayılan
# walkwomen.com.tr, ana adrese yönlendirilir), PANEL_KODU (panel ilk kurulum kodu; verilmezse üretilir ve
# /etc/magaza/panel-kodu dosyasına yazılır, sonda ekrana basılır).
# Konsoldan en kısa kullanım: bash /opt/magaza/yayin/kur.sh
# Tekrar çalıştırmak zararsızdır: şifreler ve veriler korunur.
set -euo pipefail
ALAN_ADI="${ALAN_ADI:-walkwomen.com}"
EK_ALAN_ADI="${EK_ALAN_ADI-walkwomen.com.tr}"
mkdir -p /etc/magaza && chmod 700 /etc/magaza
if [ -z "${PANEL_KODU:-}" ]; then
  [ -f /etc/magaza/panel-kodu ] || openssl rand -hex 6 > /etc/magaza/panel-kodu
  PANEL_KODU=$(cat /etc/magaza/panel-kodu)
fi
KOK=/opt/magaza
export DEBIAN_FRONTEND=noninteractive

echo "== 1/7 Sistem paketleri"
apt-get update -q
apt-get install -yq ca-certificates curl gnupg git postgresql redis-server debian-keyring debian-archive-keyring apt-transport-https ufw
if ! command -v node >/dev/null || ! node -v | grep -q '^v22'; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -yq nodejs
fi
if ! command -v caddy >/dev/null; then
  curl -1sLf https://dl.cloudsmith.io/public/caddy/stable/gpg.key | gpg --dearmor --yes -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt > /etc/apt/sources.list.d/caddy-stable.list
  apt-get update -q && apt-get install -yq caddy
fi
# 4 GB bellekte vitrin derlemesi için yedek bellek.
if [ ! -f /swapfile ]; then fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile && echo '/swapfile none swap sw 0 0' >> /etc/fstab; fi

echo "== 2/7 Güvenlik duvarı (yalnız SSH, HTTP, HTTPS)"
ufw allow OpenSSH && ufw allow 80/tcp && ufw allow 443/tcp && ufw --force enable

echo "== 3/7 Kullanıcı ve veritabanı"
# Depo magaza kullanıcısına ait olacak; root'un güncellemede git kullanabilmesi için.
git config --global --get-all safe.directory | grep -qx "$KOK" || git config --global --add safe.directory "$KOK"
id magaza >/dev/null 2>&1 || useradd --system --create-home --home-dir /home/magaza --shell /usr/sbin/nologin magaza
chown -R magaza:magaza "$KOK"
SIRLAR=/etc/magaza/sirlar.env
if [ ! -f "$SIRLAR" ]; then
  r() { openssl rand -hex 24; }
  printf 'DB_SIFRE=%s\nJWT_SECRET=%s\nCOOKIE_SECRET=%s\nSIM_WEBHOOK_SECRET=%s\n' "$(r)" "$(r)" "$(r)" "$(r)" > "$SIRLAR"
  chmod 600 "$SIRLAR"
fi
# shellcheck disable=SC1090
. "$SIRLAR"
sudo -u postgres psql -tAc "select 1 from pg_roles where rolname='magaza'" | grep -q 1 \
  || sudo -u postgres psql -c "create role magaza login password '$DB_SIFRE'"
sudo -u postgres psql -tAc "select 1 from pg_database where datname='magaza'" | grep -q 1 \
  || sudo -u postgres createdb -O magaza magaza

echo "== 4/7 Ayar dosyası (.env)"
V="https://$ALAN_ADI"
CORS="$V,https://www.$ALAN_ADI"
cat > "$KOK/backend/.env" <<ENV
# Bu dosya yayin/kur.sh tarafından yazıldı. Git'e girmez.
DATABASE_URL=postgres://magaza:$DB_SIFRE@127.0.0.1:5432/magaza
REDIS_URL=redis://127.0.0.1:6379
STORE_CORS=$CORS
ADMIN_CORS=$CORS
AUTH_CORS=$CORS
JWT_SECRET=$JWT_SECRET
COOKIE_SECRET=$COOKIE_SECRET
MEDUSA_DISABLE_TELEMETRY=true
VITRIN_URL=$V
BACKEND_URL=https://api.$ALAN_ADI
SEO_ACIK=1
MAGAZA_ADI=Walk Women
PANEL_KURULUM_KODU=$PANEL_KODU
SIM_BANK_URL=http://127.0.0.1:9500
SIM_WEBHOOK_SECRET=$SIM_WEBHOOK_SECRET
SIM_SAYFA_URL=https://deneme-odeme.$ALAN_ADI
ENV
ln -sf .env "$KOK/backend/.env.production"
chown magaza:magaza "$KOK/backend/.env" && chmod 600 "$KOK/backend/.env"

echo "== 5/7 Paketler, tablolar, katalog, vitrin derlemesi"
as() { sudo -u magaza -H bash -c "cd '$1' && $2"; }
as "$KOK/backend" "npm ci --no-audit --no-fund && cp package-lock.json node_modules/.kurulan-kilit"
as "$KOK/backend" "npx medusa db:migrate"
if [ ! -f "$KOK/backend/.yerel.json" ]; then as "$KOK/backend" "npm run seed"; fi
as "$KOK/backend" "npm run veri-guncelle"
as "$KOK/frontend" "npm ci --no-audit --no-fund && cp package-lock.json node_modules/.kurulan-kilit"
as "$KOK/frontend" "NEXT_TELEMETRY_DISABLED=1 npm run build"

echo "== 6/7 Servisler"
servis() { # ad, klasör, komut, ek ortam
  cat > "/etc/systemd/system/$1.service" <<UNIT
[Unit]
Description=Walk Women $1
After=network.target postgresql.service redis-server.service

[Service]
User=magaza
WorkingDirectory=$KOK/$2
EnvironmentFile=$KOK/backend/.env
Environment=NEXT_TELEMETRY_DISABLED=1 $4
ExecStart=/usr/bin/env bash -c '$3'
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
UNIT
}
servis magaza-banka backend "node sim/sim-banka.js" "MEDUSA_URL=http://127.0.0.1:9000"
servis magaza-sunucu backend "npx medusa start --host 127.0.0.1 --port 9000" ""
servis magaza-vitrin frontend "npx next start --hostname 127.0.0.1 --port 3000" "MEDUSA_URL=https://api.$ALAN_ADI"
cp "$KOK/yayin/guncelle.sh" /usr/local/bin/magaza-guncelle && chmod 755 /usr/local/bin/magaza-guncelle
cat > /etc/systemd/system/magaza-guncelle.service <<UNIT
[Unit]
Description=Walk Women: GitHub main dalından otomatik güncelleme
[Service]
Type=oneshot
ExecStart=/usr/local/bin/magaza-guncelle
UNIT
cat > /etc/systemd/system/magaza-guncelle.timer <<UNIT
[Unit]
Description=Walk Women: 10 dakikada bir güncelleme kontrolü
[Timer]
OnCalendar=*:0/10
Persistent=true
[Install]
WantedBy=timers.target
UNIT
bash "$KOK/yayin/yedek.sh" kur
systemctl daemon-reload
systemctl enable --now magaza-banka magaza-sunucu magaza-vitrin magaza-guncelle.timer
systemctl restart magaza-banka magaza-sunucu magaza-vitrin

echo "== 7/7 Caddy (HTTPS sertifikası kendiliğinden alınır)"
YONLENDIR="www.$ALAN_ADI"
[ -n "$EK_ALAN_ADI" ] && YONLENDIR="$YONLENDIR, $EK_ALAN_ADI, www.$EK_ALAN_ADI"
cat > /etc/caddy/Caddyfile <<CADDY
$ALAN_ADI {
	encode zstd gzip
	reverse_proxy 127.0.0.1:3000
}
api.$ALAN_ADI {
	encode zstd gzip
	reverse_proxy 127.0.0.1:9000
}
# Deneme bankası: yalnız tarayıcı sayfaları dışarı açık, yönetim uçları kapalı.
deneme-odeme.$ALAN_ADI {
	@sayfa path_regexp ^/(cf|havale)/page/[A-Za-z0-9_]+$
	handle @sayfa {
		reverse_proxy 127.0.0.1:9500
	}
	handle {
		respond 404
	}
}
$YONLENDIR {
	redir https://$ALAN_ADI{uri} permanent
}
CADDY
systemctl reload caddy || systemctl restart caddy
echo "Kurulum tamam: $V"
echo "Panel ilk kurulum bağlantısı: $V/panel?kod=$PANEL_KODU"
