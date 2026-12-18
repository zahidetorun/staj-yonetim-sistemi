#!/bin/sh
# Kapsayıcı açılışı: anahtarları hazırla, veritabanını güncelle, siteyi başlat.
set -eu
ANAHTARLAR="${VERI_KLASORU:-/veri}/anahtarlar.env"

if [ ! -f "$ANAHTARLAR" ]; then
  umask 077
  node -e '
    const r = () => require("crypto").randomBytes(32).toString("base64");
    console.log(["JWT_ANAHTARI", "VERI_ANAHTARI", "OZET_ANAHTARI"].map((a) => `${a}=${r()}`).join("\n"));
  ' > "$ANAHTARLAR.yeni"
  mv "$ANAHTARLAR.yeni" "$ANAHTARLAR"
  echo "Şifreleme anahtarları üretildi."
fi
set -a
. "$ANAHTARLAR"
set +a

npm run -s db:uygula
npm run -s db:ornek
exec node_modules/.bin/next start -p "${PORT:-3000}"
