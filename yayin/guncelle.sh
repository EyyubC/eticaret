#!/usr/bin/env bash
# GitHub main dalında yeni bir sürüm varsa sunucudaki mağazayı günceller. Zamanlayıcı 10 dakikada bir çalıştırır.
# Veritabanı, .env, yüklenen fotoğraflar ve deneme bankası kaydı korunur. Değişiklikten önce yedek alınır.
#
# Tüm iş aşağıdaki ana() içinde: bash işlevi baştan sona okuyup öyle çalıştırır, böylece betik çalışırken
# kendi kopyası değişse de etkilenmez. Kopya ayrıca yeni dosya + mv ile (yerinde yazmadan) değiştirilir.
#
# GEÇİŞ SATIRI (T-CL-025): Eski sürüm bu dosyayı çalışırken üzerine kopyalıyordu ve bash kaldığı bayt
# konumundan (1063) okumayı sürdürüyordu. Aşağıdaki "if [ -n ESKI ]" satırı tam o konumda durur: yalnız eski
# betik içinden okunduğunda (ESKI tanımlıyken) servisleri yeniden başlatıp çıkar. Yeni betik ESKI adını
# kullanmaz, satır onun için etkisizdir. Bu satırın konumu bozulmasın diye yukarıdaki metni değiştirmeyin;
# ilk geçişten sonra (sunucu bu sürüme geçince) satır ve bu açıklama silinebilir.
#--
if [ -n "${ESKI:-}" ]; then systemctl restart magaza-banka magaza-sunucu magaza-vitrin; echo "Güncelleme tamam (geçiş): $(git log -1 --format='%h %s')"; exit 0; fi
set -euo pipefail
KOK=/opt/magaza

ana() {
  cd "$KOK"
  git config --global --get-all safe.directory | grep -qx "$KOK" || git config --global --add safe.directory "$KOK"
  # Günlük yedek zamanlayıcısı (T-CL-025) yoksa kur. Erken çıkıştan önce: yeni sürüm gelmese de bir kez kurulur.
  [ -f /etc/systemd/system/magaza-yedek.timer ] || bash "$KOK/yayin/yedek.sh" kur || echo "Yedek zamanlayıcısı kurulamadı"
  git fetch -q origin main
  # Son BAŞARILI yayın ayrıca kaydedilir. Bir adım hata verirse kayıt değişmez ve sonraki çalışma yeniden dener.
  # (Eskiden HEAD'e bakılıyordu; checkout'tan sonra hata olursa güncelleme bir daha denenmiyordu.)
  local son=/var/lib/magaza/son-basarili-surum onceki yeni
  mkdir -p /var/lib/magaza
  # İlk çalışmada kayıt yoksa şu an kurulu sürüm başarılı sayılır (checkout'tan ÖNCE yazılır).
  [ -s "$son" ] || git rev-parse HEAD > "$son"
  onceki=$(cat "$son"); yeni=$(git rev-parse origin/main)
  [ "$onceki" = "$yeni" ] && return 0
  echo "Güncelleniyor: $onceki -> $yeni"
  # Veritabanı değişmeden önce yedek (son 5 tanesi saklanır). Yedek alınamazsa güncelleme yine sürer.
  /usr/local/bin/magaza-yedek guncelleme || echo "Güncelleme öncesi yedek alınamadı"
  git checkout -q -f -B main origin/main
  chown -R magaza:magaza "$KOK"
  as() { sudo -u magaza -H bash -c "cd '$1' && $2"; }
  for k in backend frontend; do
    cmp -s "$KOK/$k/package-lock.json" "$KOK/$k/node_modules/.kurulan-kilit" \
      || as "$KOK/$k" "npm ci --no-audit --no-fund && cp package-lock.json node_modules/.kurulan-kilit"
  done
  as "$KOK/backend" "npx medusa db:migrate && npm run veri-guncelle"
  as "$KOK/frontend" "NEXT_TELEMETRY_DISABLED=1 npm run build"
  # Betiklerin yeni kopyaları: önce yanına yazılır, sonra mv ile yer değiştirir (çalışan kopya bozulmaz).
  install -m 755 "$KOK/yayin/guncelle.sh" /usr/local/bin/.magaza-guncelle.yeni && mv -f /usr/local/bin/.magaza-guncelle.yeni /usr/local/bin/magaza-guncelle
  install -m 755 "$KOK/yayin/yedek.sh" /usr/local/bin/.magaza-yedek.yeni && mv -f /usr/local/bin/.magaza-yedek.yeni /usr/local/bin/magaza-yedek
  # Eski kurulumlarda zamanlayıcı (OnUnitActiveSec) hiç tetiklenmiyordu; takvim tabanlıya çevir.
  local t=/etc/systemd/system/magaza-guncelle.timer
  if grep -q OnUnitActiveSec "$t" 2>/dev/null; then
    sed -i -e 's/^OnBootSec=.*/OnCalendar=*:0\/10/' -e 's/^OnUnitActiveSec=.*/Persistent=true/' "$t"
    systemctl daemon-reload && systemctl restart magaza-guncelle.timer
  fi
  systemctl restart magaza-banka magaza-sunucu magaza-vitrin
  echo "$yeni" > "$son"
  echo "Güncelleme tamam: $(git log -1 --format='%h %s')"
}

ana "$@"
exit $?
