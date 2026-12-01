#!/bin/sh
# Renderiza as imagens da Chrome Web Store com o Chrome headless (mesmo método do carrossel):
#   sh render.sh                      (todas)
#   sh render.sh 01-icone promo-440   (só algumas)
# O painel aceita prints e blocos promocionais só em JPEG ou PNG de 24 bits, sem alfa: o Chrome salva
# RGBA, então o ffmpeg converte para rgb24. O icone-128 fica com alfa (margem transparente, como pede a
# documentação); o icone-128-creme é a reserva em rgb24, caso o painel recuse o alfa.
cd "$(dirname "$0")"
CHROME="${CHROME:-/c/Program Files/Google/Chrome/Application/chrome.exe}"
DIR="$(pwd -W 2>/dev/null || pwd)"
for nome in ${@:-01-icone 02-popup 03-configurar promo-440 marquee-1400 icone-128 icone-128-creme}; do
  case "$nome" in
    promo-440) tam=440,280 ;;
    marquee-1400) tam=1400,560 ;;
    icone-128*) tam=128,128 ;;
    *) tam=1280,800 ;;
  esac
  "$CHROME" --headless --disable-gpu --hide-scrollbars --allow-file-access-from-files \
    --virtual-time-budget=3000 --force-device-scale-factor=1 --window-size=$tam \
    --default-background-color=00000000 \
    --screenshot="$DIR/$nome.png" "file:///$DIR/$nome.html" 2>&1 | grep -v ERROR
  if [ "$nome" != icone-128 ]; then
    ffmpeg -loglevel error -y -i "$nome.png" -pix_fmt rgb24 "$nome.rgb.png" && mv -f "$nome.rgb.png" "$nome.png"
  fi
done
