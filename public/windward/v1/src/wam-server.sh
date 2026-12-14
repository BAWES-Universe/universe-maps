#!/usr/bin/env bash
# In the folder containing windward.wam and windward.tmj, run:
# bash src/wam-server.sh /path/to/disposable-game-checkout [--prepare] [test-command ...]
# Node 22, npm, git, Bash, curl, Python 3. Use only on a trusted, isolated development host.
set -euo pipefail
export NO_PROXY=localhost,127.0.0.1,::1 no_proxy=localhost,127.0.0.1,::1
GAME=$(cd "${1:?Provide the path to the pinned workadventure-universe checkout}" && pwd)
shift
PIN=1a8895e257a6e8997e5028f3d4f24884dc3d3540
[[ $(git -C "$GAME" rev-parse HEAD) == "$PIN" ]] || { echo "Expected Game $PIN" >&2; exit 1; }
[[ -f windward.wam && -f windward.tmj ]] || { echo 'Run in the Windward runtime directory.' >&2; exit 1; }
if [[ ${1:-} == --prepare ]]; then
  shift
  (
    cd "$GAME"
    export GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=url.https://github.com/.insteadOf GIT_CONFIG_VALUE_0=ssh://git@github.com/
    npm ci --workspace=play --workspace=back --workspace=map-storage --include-workspace-root --ignore-scripts --no-audit --no-fund
    npm run postinstall
    (cd messages && npm ci --ignore-scripts --no-fund --no-audit && npm rebuild grpc-tools && npm run ts-proto)
    (cd play && npm run typesafe-i18n && npm run build-iframe-api)
  )
fi
here=$PWD
check=$(cd "$(dirname "$0")" && pwd)/wam-check.cjs
(cd "$GAME" && node --import tsx "$check" "$here/windward.wam")

# The pinned map-storage implementation uses 3000 and 50053 unconditionally.
# Refuse a port conflict rather than reaching an unrelated local service.
python3 - <<'PY'
import socket
for port in [3000, 50053, 18180, 18181, 18182, 18188, 50161]:
    with socket.socket() as s:
        s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        try:
            s.bind(('0.0.0.0', port))
        except OSError:
            raise SystemExit(f'Local port {port} is occupied. Nothing started.')
PY
work=$(mktemp -d)
echo "Temporary store and logs in $work"
pids=()
stop() {
  trap - EXIT INT TERM
  if (( ${#pids[@]} )); then
    kill "${pids[@]}" 2>/dev/null || true
    wait || true
  fi
  rm -rf -- "$work"
}
trap stop EXIT
trap 'exit 130' INT TERM
store="$work/store"
mkdir -p "$store/windward/v1"
python3 - "$store/windward/v1" <<'PY'
import hashlib, pathlib, json, sys
dest = pathlib.Path(sys.argv[1])
# Only the manifest-listed files go into this fresh room's directory.
for line in pathlib.Path("runtime.sha256").read_text().splitlines():
    expected, name = line.split()
    path = pathlib.Path(name)
    if path.name != name or path.is_symlink() or not path.is_file():
        raise SystemExit(f'Invalid runtime path: {name}')
    contents = path.read_bytes()
    if hashlib.sha256(contents).hexdigest() != expected:
        raise SystemExit(f'Runtime hash mismatch: {name}')
    (dest / name).write_bytes(contents)
# A brand-new world has no uploaded custom entities.
collection = dest / 'assets/entities/entities.json'
collection.parent.mkdir(parents=True, exist_ok=True)
if not collection.exists():
    collection.write_text(json.dumps(dict(collectionName="Custom", tags=[], collection=[], version="1.0")))
PY

# Do not inherit account, cloud storage, media, webhook or admin configuration.
local_env=(env -i PATH="$PATH" HOME="$HOME" NO_PROXY=localhost,127.0.0.1,::1 NODE_OPTIONS=--dns-result-order=ipv4first
  SECRET_KEY="$(node -p "require('node:crypto').randomBytes(32).toString('hex')")"
  MAP_STORAGE_API_TOKEN="$(node -p "require('node:crypto').randomBytes(24).toString('hex')")"
  ENABLE_BEARER_AUTHENTICATION=true AUTHENTICATION_TOKEN="$(node -p "require('node:crypto').randomBytes(32).toString('hex')")"
  UPLOADER_URL= ICON_URL= PLAY_URL=http://localhost:18180 FRONT_URL=http://localhost:18180 PUSHER_URL=http://localhost:18180
  VITE_URL=http://localhost:18188 WS_URL=http://localhost:18181
  API_URL=127.0.0.1:50161 HTTP_PORT=18182 PUSHER_HTTP_PORT=18180 PUSHER_WS_PORT=18181 GRPC_PORT=50161
  ENABLE_TELEMETRY=false DISABLE_NOTIFICATIONS=true DISABLE_LEGACY_BROWSERS=true
  STORAGE_DIRECTORY="$store" PUBLIC_MAP_STORAGE_URL=http://localhost:3000 INTERNAL_MAP_STORAGE_URL=http://127.0.0.1:3000
  MAP_STORAGE_URL=127.0.0.1:50053 ENABLE_MAP_EDITOR=false MAP_EDITOR_ALLOW_ALL_USERS=false
  START_ROOM_URL=/~/windward/v1/windward.wam)

(cd "$GAME/map-storage"; exec "${local_env[@]}" TSX_TSCONFIG_PATH=tsconfig-node.json node --import tsx src/index.ts) >"$work/storage.log" 2>&1 &
pids+=($!)
(cd "$GAME/back"; exec "${local_env[@]}" node --import tsx src/server.ts) >"$work/back.log" 2>&1 &
pids+=($!)
(cd "$GAME/play"; exec "${local_env[@]}" TSX_TSCONFIG_PATH=tsconfig-pusher.json node --import tsx src/server.ts) >"$work/pusher.log" 2>&1 &
pids+=($!)
(cd "$GAME/play"; exec "${local_env[@]}" node --input-type=module -e 'import {createServer} from "vite"; const vite=await createServer({server:{host:"localhost",port:18188,strictPort:true,hmr:{clientPort:18188}}}); await vite.listen()') >"$work/vite.log" 2>&1 &
pids+=($!)
for ((i=0; ; i++)); do
  for pid in "${pids[@]}"; do
    if ! kill -0 "$pid" 2>/dev/null || ((i>90)); then
      tail -n 25 "$work"/*.log >&2
      exit 1
    fi
  done
  if curl -fsS http://localhost:18180/ping >/dev/null 2>&1 \
    && curl -fsS http://localhost:18188/ >/dev/null 2>&1 \
    && curl -fsS http://localhost:3000/windward/v1/windward.wam >/dev/null 2>&1; then
    break
  fi
  sleep 1
done
echo 'Play http://localhost:18180/~/windward/v1/windward.wam'
if (( $# )); then "$@"; else wait -n; fi
