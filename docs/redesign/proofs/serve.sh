#!/bin/bash
# Serve a built console from a source-built supabricks binary in both profiles,
# and leave it running for probes.
#
#   PLATFORM=<platform checkout> DIST=<built dist> WORK=<scratch dir> [DATA=<short data dir>] ./serve.sh start
#   PLATFORM=<platform checkout> WORK=<scratch dir> ./serve.sh stop
#
# `start` puts DIST where the binary reads console assets and keeps the
# platform's own build aside; `stop` puts it back. Always run `stop`.
set -euo pipefail
: "${PLATFORM:?}" "${WORK:?}"
BIN=$PLATFORM/target/release/supabricks
LIVE=$PLATFORM/console/dist
KEEP=$PLATFORM/build/console-dist.keep
GOVERNED_PORT=${GOVERNED_PORT:-47311}
# The data directory must be short: the engine puts PostgreSQL sockets under it
# and refuses a root longer than about 43 characters. Set DATA if WORK is long.
DATA=${DATA:-$WORK/data}
export SUPABRICKS_DATA_DIR=$DATA
unset PGHOST PGPORT PGUSER PGDATABASE PGPASSWORD || true

stop() {
  [ -f "$WORK/governed.pid" ] && kill "$(cat "$WORK/governed.pid")" 2>/dev/null || true
  rm -f "$WORK/governed.pid"
  "$BIN" down --project "$WORK/project" >/dev/null 2>&1 || true
  if [ -d "$KEEP" ]; then rm -rf "$LIVE"; mv "$KEEP" "$LIVE"; echo "restored platform console build"; fi
}

case "${1:-}" in
  stop) stop ;;
  start)
    : "${DIST:?}"
    [ -e "$KEEP" ] && { echo "a kept console build already exists at $KEEP; run stop first" >&2; exit 1; }
    mkdir -p "$WORK"; mkdir -p -m 700 "$DATA" "$WORK/project"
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
    mv "$LIVE" "$KEEP"; cp -R "$DIST" "$LIVE"
    trap 'stop' ERR
    [ -f "$WORK/project/supabricks.toml" ] || "$BIN" init console-spike --project "$WORK/project" >/dev/null
    "$BIN" up --bundle "$PLATFORM/build/native/supabricks-engine-macos-arm64" --helpers "$PLATFORM/build/native" --project "$WORK/project" >"$WORK/up.json" 2>"$WORK/up.err"
    "$BIN" console --no-open --project "$WORK/project" >"$WORK/console.json" 2>"$WORK/console.err"
    nohup "$BIN" console --governed --provider spike --redirect "http://127.0.0.1:$GOVERNED_PORT/auth/v1/callback" --data-dir "$DATA" >"$WORK/governed.log" 2>&1 &
    echo $! >"$WORK/governed.pid"
    python3 "$(dirname "$0")/warm.py" "$GOVERNED_PORT" >/dev/null
    python3 -c "import json,sys;print('local   ', json.load(open(sys.argv[1]))['url'].split('#')[0])" "$WORK/console.json"
    echo "governed http://127.0.0.1:$GOVERNED_PORT/auth/v1/console"
    ;;
  *) echo "usage: serve.sh start|stop" >&2; exit 2 ;;
esac
