#!/bin/sh
# A trial copy of the Studio for looking at pages: test/trial.sh FOLDER PORT. The folder is a copy of the data, never the real one.
# It can not reach the Keychain, the real Claude Code or Codex, or open a browser: see safe-bin.
set -e
cd "$(dirname "$0")/.."; here=$PWD; root=$1; mkdir -p "$root/fake"
[ -n "$root" ] && [ "$(cd "$root" && pwd -P)" != "$(cd ../.. && pwd -P)" ] || { echo "Give the folder of a copy."; exit 1; }
# A copy of a running project still holds the numbers of real processes: take them out.
node -e 'const fs=require("fs"),p=require("path").join(process.argv[1],"projects");for(const d of fs.existsSync(p)?fs.readdirSync(p):[]){const f=p+"/"+d+"/run.json";if(!fs.existsSync(f))continue;const r=JSON.parse(fs.readFileSync(f));for(const s of r.stages||[]){delete s.pid;for(const i of Object.values(s.itemRun||{}))delete i.pid;}fs.writeFileSync(f,JSON.stringify(r));}' "$root"
exec env -i PATH="$here/test/safe-bin:$PATH" HOME="$HOME" USER="$USER" LOGNAME="$LOGNAME" TMPDIR="${TMPDIR:-/tmp}" LANG=en_US.UTF-8 SUITE_ROOT="$root" FAKE_DIR="$root/fake" FAKE_MCP="$root/fake" \
  CLAUDE_BIN="$here/test/${TRIAL_CLAUDE:-fake-agent.mjs}" CODEX_BIN="$here/test/fake-agent.mjs" GEMINI_BIN="$here/test/safe-bin/gemini" STUDIO_VAULT_NO_KEYCHAIN=1 STUDIO_VAULT_DIR="$root/.studio/vault" \
  STUDIO_CODE=terminal PORT="${2:-4821}" NODE_ENV=production NEXT_DIST_DIR="${NEXT_DIST_DIR:-.next}" node server.js
