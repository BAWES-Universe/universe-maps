#!/usr/bin/env bash
# Local development only. From the universe-maps root use:
#   bash public/windward/v1/src/review-client.sh ../game [--prepare]
# Pin ../game to CLIENT below. Use Node 22, npm, Python 3, bash, curl, git.
# Optional arguments after [--prepare] are a test command to run once ready.
set -euo pipefail
CLIENT=1a8895e257a6e8997e5028f3d4f24884dc3d3540
GAME=$(cd "${1:?Provide a checkout of workadventure-universe}" && pwd)
shift
[[ $(git -C "$GAME" rev-parse HEAD) = "$CLIENT" ]] || { echo "Expected $CLIENT" >&2; exit 1; }
[[ -f public/windward/v1/windward.tmj ]] || { echo 'Run from the root of universe-maps' >&2; exit 1; }

if [[ ${1:-} = --prepare ]]; then
    shift
    (
        cd "$GAME"
        export GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=url.https://github.com/.insteadOf GIT_CONFIG_VALUE_0=ssh://git@github.com/
        npm ci --workspace=play --workspace=back --include-workspace-root --ignore-scripts --no-audit --no-fund
        npm run postinstall
        (cd messages && npm ci --ignore-scripts --no-fund --no-audit && npm rebuild grpc-tools && npm run ts-proto)
        (cd play && npm run typesafe-i18n && npm run build-iframe-api)
    )
fi

export SECRET_KEY=$(node -p "require('node:crypto').randomBytes(32).toString('hex')")
export MAP_STORAGE_API_TOKEN=$(node -p "require('node:crypto').randomBytes(24).toString('hex')")
export UPLOADER_URL="" ICON_URL=""
export PLAY_URL=http://localhost:8000 FRONT_URL=http://localhost:8000 PUSHER_URL=http://localhost:8000
export VITE_URL=http://localhost:8080 WS_URL=http://localhost:8001
export API_URL=127.0.0.1:50051 HTTP_PORT=8082 PUSHER_HTTP_PORT=8000 PUSHER_WS_PORT=8001 GRPC_PORT=50051
export ENABLE_TELEMETRY=false DISABLE_NOTIFICATIONS=true DISABLE_LEGACY_BROWSERS=true
export START_ROOM_URL=/_/global/localhost:8787/windward/v1/windward.tmj
export NO_PROXY=localhost,127.0.0.1,::1 no_proxy=localhost,127.0.0.1,::1
export NODE_OPTIONS=--dns-result-order=ipv4first

# Keep dev logs and processes out of the map directory.
LOG=$(mktemp -d)
echo "Local service logs in $LOG"
pids=()
stop_servers() { kill "${pids[@]}" 2>/dev/null || true; }
trap stop_servers EXIT
(cd "$GAME/back"; exec node --import tsx src/server.ts) > "$LOG/back.log" 2>&1 &
pids+=($!)
(cd "$GAME/play"; export TSX_TSCONFIG_PATH=tsconfig-pusher.json; exec node --import tsx ./src/server.ts) > "$LOG/pusher.log" 2>&1 &
pids+=($!)
(cd "$GAME/play"; exec node --input-type=module -e 'import {createServer} from "vite"; const vite=await createServer({server:{host:"localhost",strictPort:true,hmr:{clientPort:8080}}}); await vite.listen()') > "$LOG/vite.log" 2>&1 &
pids+=($!)
python3 - > "$LOG/map.log" 2>&1 <<'PY' &
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
os.chdir("public")
class LocalMap(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Cache-Control", "no-store")
        super().end_headers()
ThreadingHTTPServer(("127.0.0.1", 8787), LocalMap).serve_forever()
PY
pids+=($!)
for ((i=0; ; i++)); do
    for pid in "${pids[@]}"; do
        if ! kill -0 "$pid" 2>/dev/null || ((i>100)); then
            tail -n 20 "$LOG"/*.log >&2
            exit 1
        fi
    done
    if curl -fsS http://localhost:8000/ping >/dev/null 2>&1 \
        && curl -fsS http://localhost:8080/ >/dev/null 2>&1 \
        && curl -fsS http://localhost:8787/windward/v1/windward.tmj >/dev/null 2>&1; then
        break
    fi
    sleep 1
done
echo "Local game at $PLAY_URL$START_ROOM_URL"
if (( $# )); then "$@"; else wait; fi
