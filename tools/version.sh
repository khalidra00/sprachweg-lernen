#!/bin/sh
# Versionsnummer an CSS/JS hängen, damit Handys nach einem Update sofort die neue Version laden (kein alter Cache)
V=$(date -u +%Y%m%d%H%M)
sed -i -E "s#(css/style\.css|js/app\.js|js/config\.js)(\?v=[0-9]+)?\"#\1?v=$V\"#g" "$(dirname "$0")/../index.html"
echo "Version $V"
