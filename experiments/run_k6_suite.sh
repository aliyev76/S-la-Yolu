#!/usr/bin/env bash
set -euo pipefail

OUT_DIR="/Users/aliyev/Documents/Startuplar/03_SilaYolu/experiments/results/k6_raw"
mkdir -p "$OUT_DIR"
SCRIPT="/Users/aliyev/Documents/Startuplar/03_SilaYolu/experiments/k6_v2_benchmark.js"

# Clear Redis rate-limit keys cleanly before load tests
docker exec silayolu-redis redis-cli -a silayolu_redis_secret_2026 FLUSHDB >/dev/null 2>&1

# Pre-warm Tolls.eu fuel cache once so live external site is not spammed
curl -sS "http://127.0.0.1:4000/api/v1/fuel/prices" >/dev/null

run_case() {
  local name="$1"
  local mode="$2"
  local vus="$3"
  echo ">>> Running k6 case: $name (MODE=$mode, VUS=$vus)..."
  # Capture Docker CPU/RAM snapshot mid-run (at ~18s into 35s run) in background
  (sleep 18 && docker stats --no-stream --format "{{.Name}},{{.CPUPerc}},{{.MemUsage}},{{.MemPerc}}" silayolu-postgis silayolu-redis > "$OUT_DIR/${name}_docker_stats.csv" && ps -o %cpu,rss,comm -p $(lsof -ti :4000 | head -n 1) > "$OUT_DIR/${name}_node_stats.txt") &
  local mon_pid=$!
  k6 run \
    -e "MODE=$mode" \
    -e "VUS=$vus" \
    --summary-export="$OUT_DIR/${name}_summary.json" \
    "$SCRIPT" | tee "$OUT_DIR/${name}_stdout.txt"
  wait "$mon_pid" || true
}

run_case "01_corridor_cache_on_50vu"  "corridor_cache_on"  50
run_case "02_corridor_cache_off_50vu" "corridor_cache_off" 50
run_case "03_corridor_cache_on_100vu_t1"  "corridor_cache_on"  100
run_case "04_corridor_cache_on_100vu_t2"  "corridor_cache_on"  100
run_case "05_corridor_cache_off_100vu"    "corridor_cache_off" 100
run_case "06_mixed_v2_workload_100vu"     "mixed_v2_workload"  100

echo "ALL_K6_BENCHMARKS_COMPLETED"
