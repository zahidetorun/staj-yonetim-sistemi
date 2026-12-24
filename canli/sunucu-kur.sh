#!/usr/bin/env bash
# Azure'daki Ubuntu sunucusunda çalışır: Docker'ı kurar, .env dosyasını hazırlar, siteyi açar.
# Yeniden çalıştırmak siteyi depodaki son sürüme günceller; hesaplar ve belgeler korunur.
# Kullanım: sunucu-kur.sh <alan adı> <deneme|gercek> [ilk yöneticinin e-postası]
set -euo pipefail
cd "$(dirname "$(readlink -f "$0")")/.."
umask 077

if [ ! -f .env ]; then
  ALAN="${1:?Alan adı gerekli}" MOD="${2:?deneme ya da gercek}" YONETICI="${3:-}"
  case "$MOD" in
    deneme) ORNEK=1 YONETICI="" ;;
    gercek) ORNEK=0; [ -n "$YONETICI" ] || { echo "Gerçek kullanımda ilk yöneticinin e-postası gerekli." >&2; exit 1; } ;;
    *) echo "İkinci değer deneme ya da gercek olmalı." >&2; exit 1 ;;
  esac
  cat > .env.yeni <<AYAR
ALAN=$ALAN
ORNEK_VERI=$ORNEK
ILK_YONETICI_EPOSTA=$YONETICI
SERVIS_ANAHTARI=$(openssl rand -hex 24)
ORNEK_SIFRE=$(openssl rand -hex 8)
AYAR
  mv .env.yeni .env
fi

if ! command -v docker >/dev/null; then
  export DEBIAN_FRONTEND=noninteractive
  mkdir -p /etc/docker
  echo '{"log-driver":"json-file","log-opts":{"max-size":"10m","max-file":"5"}}' > /etc/docker/daemon.json
  apt-get update -q
  apt-get install -yq docker.io docker-compose-v2 docker-buildx
fi

# 4 GB bellekli sunucuda derleme sırasında yer kalsın
if [ ! -f /takas ]; then
  fallocate -l 4G /takas && chmod 600 /takas && mkswap /takas >/dev/null && swapon /takas
  echo "/takas none swap sw 0 0" >> /etc/fstab
fi

chmod a+r canli/Caddyfile scripts/yedek.sh
docker compose -f docker-compose.yml -f docker-compose.canli.yml up -d --build --remove-orphans
docker image prune -f >/dev/null
