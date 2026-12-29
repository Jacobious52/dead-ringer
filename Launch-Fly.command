#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
export PATH="$HOME/.fly/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
app="${FLY_APP:?Set FLY_APP to your app name}"
org="${FLY_ORG:?Set FLY_ORG to your organization slug}"
if ! command -v fly >/dev/null; then
  if command -v flyctl >/dev/null; then
    fly() { flyctl "$@"; }
  else
    curl -fsSL https://fly.io/install.sh | sh
  fi
fi
fly version
if ! fly auth whoami >/dev/null 2>&1; then fly auth login; fi
apps="$(fly apps list --org "$org" --quiet)"
if ! printf '%s\n' "$apps" | grep -Fxq "$app"; then
  fly apps create "$app" --org "$org"
fi
revision="$(git rev-parse HEAD 2>/dev/null || true)"
fly deploy --app "$app" --remote-only --ha=false --build-arg "BUILD_COMMIT=$revision"
fly status --app "$app"
base="https://$app.fly.dev"
curl -fsS --retry 8 --retry-delay 2 --max-time 15 "$base/healthz" >/dev/null
if command -v node >/dev/null && node -e "process.exit(parseInt(process.versions.node,10)>=22?0:1)"; then node verify-live.cjs "$base"; fi
room="$(openssl rand -hex 4 | tr '[:lower:]' '[:upper:]')"
link="$base/?online&room=$room&mode=ffa&map=rotate&loot=wild&skill=1"
echo "Share this room with up to three friends"
echo "$link"
if [ "$(uname)" = Darwin ]; then open -a 'Google Chrome' "$link"; fi
