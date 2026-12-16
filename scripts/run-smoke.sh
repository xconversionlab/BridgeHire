#!/usr/bin/env bash
set -uo pipefail
cd "$(dirname "$0")/.."

# Ensure DB is up
service postgresql start >/dev/null 2>&1 || true
sleep 1

# Fresh deterministic data
echo "▶ reseeding…"
npm run db:seed || { echo "✗ seed failed"; exit 1; }

# Kill only a previous smoke server, never every Next process on the machine.
if [ -f /tmp/bh-smoke.pid ]; then
  kill -9 "$(cat /tmp/bh-smoke.pid)" >/dev/null 2>&1 || true
  rm -f /tmp/bh-smoke.pid
fi

echo "▶ starting server…"
env PORT=3100 node node_modules/next/dist/bin/next start --hostname 127.0.0.1 > /tmp/bh-server.log 2>&1 &
SERVER_PID=$!
echo "$SERVER_PID" > /tmp/bh-smoke.pid

cleanup() {
  kill -9 "$SERVER_PID" >/dev/null 2>&1 || true
  rm -f /tmp/bh-smoke.pid
}
trap cleanup EXIT

# Wait for readiness (max ~25s)
UP=0
for i in $(seq 1 25); do
  if curl -fs -m 2 http://127.0.0.1:3100/api/health >/dev/null 2>&1; then
    echo "▶ server ready after ${i}s"
    UP=1
    break
  fi
  sleep 1
done

if [ "$UP" -ne 1 ]; then
  echo "✗ server failed to start; log:"
  tail -20 /tmp/bh-server.log
  exit 1
fi

# Run smoke
BASE=http://127.0.0.1:3100 node --import tsx scripts/smoke.ts
RESULT=$?

exit $RESULT
