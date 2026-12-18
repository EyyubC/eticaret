#!/usr/bin/env bash
# GitHub main dalında yeni bir sürüm varsa sunucudaki mağazayı günceller. Zamanlayıcı 10 dakikada bir çalıştırır.
# Veritabanı, .env, yüklenen fotoğraflar ve deneme bankası kaydı korunur.
set -euo pipefail
KOK=/opt/magaza
cd "$KOK"
git config --global --get-all safe.directory | grep -qx "$KOK" || git config --global --add safe.directory "$KOK"
git fetch -q origin main
ESKI=$(git rev-parse HEAD); YENI=$(git rev-parse origin/main)
[ "$ESKI" = "$YENI" ] && exit 0
echo "Güncelleniyor: $ESKI -> $YENI"
git checkout -q -f -B main origin/main
chown -R magaza:magaza "$KOK"
as() { sudo -u magaza -H bash -c "cd '$1' && $2"; }
for k in backend frontend; do
  cmp -s "$KOK/$k/package-lock.json" "$KOK/$k/node_modules/.kurulan-kilit" \
    || as "$KOK/$k" "npm ci --no-audit --no-fund && cp package-lock.json node_modules/.kurulan-kilit"
done
as "$KOK/backend" "npx medusa db:migrate && npm run veri-guncelle"
as "$KOK/frontend" "NEXT_TELEMETRY_DISABLED=1 npm run build"
cp "$KOK/yayin/guncelle.sh" /usr/local/bin/magaza-guncelle
# Eski kurulumlarda zamanlayıcı (OnUnitActiveSec) hiç tetiklenmiyordu; takvim tabanlıya çevir.
T=/etc/systemd/system/magaza-guncelle.timer
if grep -q OnUnitActiveSec "$T" 2>/dev/null; then
  sed -i -e 's/^OnBootSec=.*/OnCalendar=*:0\/10/' -e 's/^OnUnitActiveSec=.*/Persistent=true/' "$T"
  systemctl daemon-reload && systemctl restart magaza-guncelle.timer
fi
systemctl restart magaza-banka magaza-sunucu magaza-vitrin
echo "Güncelleme tamam: $(git log -1 --format='%h %s')"
