#!/bin/sh
set -eu
SOURCE=/root/.acme.sh/panel.cinema-pro.online_ecc
TARGET=/opt/rhythm/tls
if ! cmp -s "$SOURCE/fullchain.cer" "$TARGET/cert.pem"; then
  install -m 600 -o rhythm -g rhythm "$SOURCE/panel.cinema-pro.online.key" "$TARGET/key.pem"
  install -m 600 -o rhythm -g rhythm "$SOURCE/fullchain.cer" "$TARGET/cert.pem"
  systemctl restart rhythm.service
fi
