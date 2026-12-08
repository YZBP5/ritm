#!/bin/sh
set -eu
umask 077
BASE=/opt/rhythm
mkdir -p "$BASE/runtime" "$BASE/tls" "$BASE/.private/data"
chmod 755 "$BASE" "$BASE/runtime" "$BASE/tls"
if ! id rhythm >/dev/null 2>&1; then useradd --system --home-dir "$BASE" --shell /usr/sbin/nologin rhythm; fi
if [ ! -x "$BASE/runtime/bin/node" ]; then
  curl --fail --silent --show-error --location https://nodejs.org/dist/v22.23.4/node-v22.23.4-linux-x64.tar.xz -o /tmp/rhythm-node-v22.23.4.tar.xz
  printf '%s\n' '1805bcd35e6815559bd2eb97db438d3fdb0eb3a5e6a977b7c1badca76337e9ce  /tmp/rhythm-node-v22.23.4.tar.xz' | sha256sum -c -
  tar -xJf /tmp/rhythm-node-v22.23.4.tar.xz --strip-components=1 -C "$BASE/runtime"
fi
if [ -f "$BASE/production-server.json" ]; then
  if [ ! -f "$BASE/.private/server.json" ]; then mv "$BASE/production-server.json" "$BASE/.private/server.json"; else mv "$BASE/production-server.json" "$BASE/.private/last-deploy-config.json"; fi
fi
find "$BASE/web" "$BASE/server" "$BASE/scripts" -type d -exec chmod 755 {} \;
find "$BASE/web" "$BASE/server" "$BASE/scripts" -type f -exec chmod 644 {} \;
install -m 600 -o rhythm -g rhythm /root/.acme.sh/panel.cinema-pro.online_ecc/panel.cinema-pro.online.key "$BASE/tls/key.pem"
install -m 600 -o rhythm -g rhythm /root/.acme.sh/panel.cinema-pro.online_ecc/fullchain.cer "$BASE/tls/cert.pem"
chown -R rhythm:rhythm "$BASE/.private"
chmod 700 "$BASE/.private"
cat > /etc/systemd/system/rhythm.service <<'UNIT'
[Unit]
Description=Rhythm personal calendar and assistant API
After=network-online.target
Wants=network-online.target
[Service]
Type=simple
User=rhythm
Group=rhythm
WorkingDirectory=/opt/rhythm
Environment=RHYTHM_CONFIG=/opt/rhythm/.private/server.json
Environment=TZ=Europe/Moscow
ExecStart=/opt/rhythm/runtime/bin/node /opt/rhythm/server/server.mjs
Restart=on-failure
RestartSec=5
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=true
ReadWritePaths=/opt/rhythm/.private
UMask=0077
[Install]
WantedBy=multi-user.target
UNIT
cat > /etc/systemd/system/rhythm-cert-refresh.service <<'UNIT'
[Unit]
Description=Refresh Rhythm TLS certificate from existing ACME renewal
[Service]
Type=oneshot
ExecStart=/bin/sh /opt/rhythm/server/refresh-certificate.sh
UNIT
cat > /etc/systemd/system/rhythm-cert-refresh.timer <<'UNIT'
[Unit]
Description=Daily Rhythm certificate refresh
[Timer]
OnCalendar=daily
Persistent=true
[Install]
WantedBy=timers.target
UNIT
systemctl daemon-reload
systemctl enable --now rhythm.service rhythm-cert-refresh.timer
systemctl restart rhythm.service
sleep 2
systemctl is-active rhythm.service
curl --fail --silent --show-error https://panel.cinema-pro.online:9444/api/health
