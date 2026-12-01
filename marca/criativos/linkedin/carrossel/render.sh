#!/bin/sh
# Renderiza as imagens do carrossel com o Chrome headless: sh render.sh [01-icone 02-popup 03-landing]
cd "$(dirname "$0")"
CHROME="${CHROME:-/c/Program Files/Google/Chrome/Application/chrome.exe}"
for nome in ${@:-01-icone 02-popup 03-landing}; do
  "$CHROME" --headless --disable-gpu --hide-scrollbars --allow-file-access-from-files \
    --virtual-time-budget=3000 --force-device-scale-factor=1 --window-size=1080,1350 \
    --screenshot="$(pwd -W 2>/dev/null || pwd)/$nome.png" "file:///$(pwd -W 2>/dev/null || pwd)/$nome.html" 2>&1 | grep -v ERROR
done
