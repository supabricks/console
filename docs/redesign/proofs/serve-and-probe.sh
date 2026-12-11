#!/bin/bash
# Serve a built console from a source-built supabricks binary in both profiles
# and run csp-probe.mjs against each. Restores the platform's own console build
# on exit.
#
#   PLATFORM=<platform checkout> DIST=<built dist> WORK=<scratch dir> ./serve-and-probe.sh
#
# Needs: platform/target/release/supabricks, platform/build/native (engine
# bundle and helpers), node with playwright-core next to csp-probe.mjs.
set -euo pipefail
: "${PLATFORM:?}" "${DIST:?}" "${WORK:?}"
HERE=$(cd "$(dirname "$0")" && pwd)
BIN=$PLATFORM/target/release/supabricks
LIVE=$PLATFORM/console/dist
KEEP=$PLATFORM/build/console-dist.keep
GOVERNED_PORT=${GOVERNED_PORT:-47311}
mkdir -p "$WORK"; mkdir -p -m 700 "$WORK/data" "$WORK/project"
export SUPABRICKS_DATA_DIR=$WORK/data
unset PGHOST PGPORT PGUSER PGDATABASE PGPASSWORD || true

python3 - "$DIST" <<'PY'
import sys, os, hashlib, json
root = sys.argv[1]; files = {}
for d, _, names in os.walk(root):
    for n in names:
        if n == 'console.json': continue
        p = os.path.join(d, n)
        files[os.path.relpath(p, root)] = hashlib.sha256(open(p, 'rb').read()).hexdigest()
json.dump({"api_version": 1, "files": dict(sorted(files.items()))}, open(os.path.join(root, 'console.json'), 'w'), indent=1)
PY

restore() {
  [ -f "$WORK/governed.pid" ] && kill "$(cat "$WORK/governed.pid")" 2>/dev/null || true
  "$BIN" down --project "$WORK/project" >/dev/null 2>&1 || true
  if [ -d "$KEEP" ]; then rm -rf "$LIVE"; mv "$KEEP" "$LIVE"; echo "restored platform console build"; fi
}
trap restore EXIT
[ -e "$KEEP" ] && { echo "a kept console build already exists at $KEEP; resolve it first" >&2; trap - EXIT; exit 1; }
mv "$LIVE" "$KEEP"; cp -R "$DIST" "$LIVE"

[ -f "$WORK/project/supabricks.toml" ] || "$BIN" init console-spike --project "$WORK/project" >/dev/null
"$BIN" up --bundle "$PLATFORM/build/native/supabricks-engine-macos-arm64" --helpers "$PLATFORM/build/native" --project "$WORK/project" >"$WORK/up.json" 2>"$WORK/up.err"
"$BIN" console --no-open --project "$WORK/project" >"$WORK/console.json" 2>"$WORK/console.err"
LOCAL=$(python3 -c "import json,sys;print(json.load(open(sys.argv[1]))['url'].split('#')[0])" "$WORK/console.json")
"$BIN" console --governed --provider spike --redirect "http://127.0.0.1:$GOVERNED_PORT/auth/v1/callback" --data-dir "$WORK/data" >"$WORK/governed.log" 2>&1 &
echo $! >"$WORK/governed.pid"; sleep 3

cd "$HERE"
BASE=$LOCAL node csp-probe.mjs routes.json "$WORK/local" >"$WORK/local-summary.json"
BASE=http://127.0.0.1:$GOVERNED_PORT/ ENTRY=/auth/v1/console node csp-probe.mjs routes.json "$WORK/governed" >"$WORK/governed-summary.json"
echo "probes finished"
