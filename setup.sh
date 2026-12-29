#!/bin/sh
# Agent Studio setup for Mac and Linux. The same as "npm run setup", and it also gets Node.js when that is missing.
set -e
cd "$(dirname "$0")"
PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"; export PATH
if ! command -v node >/dev/null 2>&1; then
  case "$(uname -s)-$(uname -m)" in
    Darwin-arm64) sys=darwin-arm64 ;; Darwin-x86_64) sys=darwin-x64 ;; Linux-x86_64) sys=linux-x64 ;; Linux-aarch64) sys=linux-arm64 ;;
    *) echo "Install Node.js 24 or newer from https://nodejs.org first."; exit 1 ;;
  esac
  printf '\n  Node.js is missing. It runs the Studio.\n  Get it from nodejs.org now, only for your user? [Y/n] '
  case " $* " in *" --yes "*) echo yes ;; *) read -r a || a=n; case "$a" in ''|y|Y|yes) ;; *) exit 1 ;; esac ;; esac
  tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT; from=https://nodejs.org/dist/latest-v24.x
  curl -fsSL "$from/SHASUMS256.txt" -o "$tmp/sums"; file=$(sed -n "s/^[0-9a-f]*  \(node-v[0-9.]*-$sys\.tar\.gz\)$/\1/p" "$tmp/sums")
  [ -n "$file" ] || { echo "  Could not find Node.js for this system. Install it from https://nodejs.org."; exit 1; }
  curl -f --progress-bar "$from/$file" -o "$tmp/$file"
  (cd "$tmp" && grep "  $file\$" sums > sum && if command -v sha256sum >/dev/null; then sha256sum -c sum >/dev/null; else shasum -a 256 -c sum >/dev/null; fi) || { echo "  The download is damaged. Try again."; exit 1; }
  home="$HOME/.local/share/agent-studio-node"; rm -rf "$home"; mkdir -p "$home" "$HOME/.local/bin"; tar -xzf "$tmp/$file" -C "$home" --strip-components=1
  for b in node npm npx; do ln -sf "$home/bin/$b" "$HOME/.local/bin/$b"; done
  case ":$PATH:" in *":$HOME/.local/bin:"*) ;; esac
  rm -rf "$tmp"; trap - EXIT
fi
exec node apps/studio/scripts/setup.mjs "$@"
