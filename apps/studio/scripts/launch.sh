#!/bin/zsh
# One-click start for Agent Studio: start the server if it is not running, then open it in the browser.
APP="${0:A:h:h}"
URL="http://localhost:4700"
LOG="${APP:h:h}/.studio/server.log"
NVM_BIN="$(ls -d "$HOME"/.nvm/versions/node/v*/bin 2>/dev/null | sort -V | tail -1)"
export PATH="${NVM_BIN:+$NVM_BIN:}/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! curl -s -m 2 -o /dev/null "$URL"; then
  cd "$APP" || exit 1
  [ -d .next ] || npm run build >> "$LOG" 2>&1
  NODE_ENV=production nohup node server.js >> "$LOG" 2>&1 &
  for i in {1..40}; do curl -s -m 1 -o /dev/null "$URL" && break; sleep 0.5; done
fi
open "$URL"
