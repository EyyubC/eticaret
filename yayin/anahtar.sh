#!/usr/bin/env bash
# Depo gizliyken de otomatik güncellemenin çalışması için sunucuya salt okunur bir "deploy key" kurar.
# Kullanım (Hetzner konsolu): bash /opt/magaza/yayin/anahtar.sh
# Sonra https://walkwomen.com/sunucu-anahtari.txt adresindeki satır GitHub'da
# Settings → Deploy keys → Add deploy key bölümüne yapıştırılır (Allow write access İŞARETLENMEZ).
# Bu satır açık anahtardır, gizli değildir. Tekrar çalıştırmak zararsızdır.
set -euo pipefail
KOK=/opt/magaza
K=/root/.ssh/magaza_deploy
mkdir -p /root/.ssh && chmod 700 /root/.ssh
[ -f "$K" ] || ssh-keygen -q -t ed25519 -N "" -C walkwomen-sunucu -f "$K"
git config --global --get-all safe.directory | grep -qx "$KOK" || git config --global --add safe.directory "$KOK"
git -C "$KOK" config core.sshCommand "ssh -i $K -o IdentitiesOnly=yes -o StrictHostKeyChecking=accept-new"
git -C "$KOK" remote set-url origin git@github.com:EyyubC/eticaret.git
mkdir -p /var/lib/magaza-anahtar
cp "$K.pub" /var/lib/magaza-anahtar/sunucu-anahtari.txt
chmod 755 /var/lib/magaza-anahtar && chmod 644 /var/lib/magaza-anahtar/sunucu-anahtari.txt
# Açık anahtarı tarayıcıdan kopyalanabilsin diye vitrin adresinde yayınla (Caddyfile'a bir kez eklenir).
if ! grep -q sunucu-anahtari /etc/caddy/Caddyfile; then
  ALAN=$(head -n1 /etc/caddy/Caddyfile | cut -d' ' -f1)
  sed -i "0,/^$ALAN {/s//$ALAN {\n\thandle \/sunucu-anahtari.txt {\n\t\troot * \/var\/lib\/magaza-anahtar\n\t\tfile_server\n\t}/" /etc/caddy/Caddyfile
  systemctl reload caddy
fi
echo
echo "Açık anahtar: https://$(head -n1 /etc/caddy/Caddyfile | cut -d' ' -f1)/sunucu-anahtari.txt"
echo "GitHub'a ekledikten sonra deneme:"
if git -C "$KOK" ls-remote origin HEAD >/dev/null 2>&1; then echo "  GitHub bağlantısı ÇALIŞIYOR"; else echo "  Henüz bağlanamadı (anahtar GitHub'a eklenince bu komutu tekrar çalıştır)"; fi
