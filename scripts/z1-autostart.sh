#!/data/data/com.termux/files/usr/bin/bash
# Z1-Autostart: Z1 und Wächter starten, wenn sie nicht laufen. 🦁 n ❤️
cd "$HOME/Z1" || exit 1
if [ -f "$HOME/.z1-env" ]; then
  . "$HOME/.z1-env"
fi
if ! pgrep -f "runtime/z1-api.mjs" >/dev/null 2>&1; then
  nohup node runtime/z1-api.mjs > "$HOME/z1-api.log" 2>&1 &
fi
sleep 2
if ! pgrep -f "scripts/z1-waechter.mjs" >/dev/null 2>&1; then
  nohup node scripts/z1-waechter.mjs > "$HOME/z1-waechter-ausgabe.log" 2>&1 &
fi
echo "Autostart fertig. Herz ist Trumpf. 🦁 n ❤️"
