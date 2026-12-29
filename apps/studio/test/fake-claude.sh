#!/bin/sh
# Fake Claude Code for tests: signed in only when $FAKE_CLAUDE_STATE says "in". Never calls Anthropic.
state=$(cat "$FAKE_CLAUDE_STATE" 2>/dev/null || echo out)
case "$1 $2" in
  "auth status")
    if [ "$state" = in ]; then echo '{"loggedIn":true,"authMethod":"claude.ai","subscriptionType":"max","email":"test@example.com"}'
    else echo '{"loggedIn":false,"authMethod":"none"}'; fi ;;
  "auth logout") echo out > "$FAKE_CLAUDE_STATE"; echo "Logged out" ;;
  "--version ") echo "0.0.0 (Fake Claude)" ;;
  *) echo "{\"type\":\"result\",\"is_error\":false,\"result\":\"{\\\"reply\\\":\\\"ok\\\"}\",\"total_cost_usd\":0}"; echo "spawned $*" >> "$FAKE_CLAUDE_STATE.calls" ;;
esac
