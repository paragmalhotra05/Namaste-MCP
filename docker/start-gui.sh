#!/usr/bin/env bash
set -euo pipefail

export DISPLAY="${DISPLAY:-:1}"
export HOME="/home/kali"

mkdir -p /tmp/.X11-unix /var/log/namaste
chown -R kali:kali /home/kali

if ! pgrep -f "Xvfb ${DISPLAY}" >/dev/null 2>&1; then
  runuser -u kali -- env DISPLAY="${DISPLAY}" HOME="${HOME}" \
    Xvfb "${DISPLAY}" -screen 0 1280x800x24 -ac >/var/log/namaste/xvfb.log 2>&1 &
fi

sleep 1

if ! pgrep -f "xfce4-session" >/dev/null 2>&1; then
  runuser -u kali -- env DISPLAY="${DISPLAY}" HOME="${HOME}" \
    dbus-launch --exit-with-session startxfce4 >/var/log/namaste/xfce.log 2>&1 &
fi

if ! pgrep -f "x11vnc.*${DISPLAY}" >/dev/null 2>&1; then
  x11vnc -display "${DISPLAY}" -forever -shared -noshm -no6 -rfbport 5900 -nopw -listen 0.0.0.0 \
    >/var/log/namaste/x11vnc.log 2>&1 &
fi

if ! pgrep -f "websockify.*6080" >/dev/null 2>&1; then
  websockify --web=/usr/share/novnc/ 6080 127.0.0.1:5900 \
    >/var/log/namaste/novnc.log 2>&1 &
fi

echo "Namaste Kali desktop ready at http://127.0.0.1:6080/vnc.html"
exec tail -f /dev/null
