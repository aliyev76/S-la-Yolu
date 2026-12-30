#!/usr/bin/env bash
set -euo pipefail

OUT_DIR="/Users/aliyev/Documents/Startuplar/03_SilaYolu/experiments/results/k6_extended_60s"
mkdir -p "$OUT_DIR"
SCRIPT="/Users/aliyev/Documents/Startuplar/03_SilaYolu/experiments/k6_v2_benchmark.js"

run_case() {
  local name="$1"
  local mode="$2"
  local vus="$3"
  docker exec silayolu-redis redis-cli -a silayolu_redis_secret_2026 FLUSHDB >/dev/null 2>&1
  curl -sS "http://127.0.0.1:4000/api/v1/fuel/prices" >/dev/null
  echo ">>> Extended 60s k6: $name (MODE=$mode, VUS=$vus, 5s warmup + 60s steady)..."
  (sleep 35 && docker stats --no-stream --format "{{.Name}},{{.CPUPerc}},{{.MemUsage}},{{.MemPerc}}" silayolu-postgis silayolu-redis > "$OUT_DIR/${name}_docker_stats.csv" && ps -o %cpu,rss,comm -p $(lsof -ti :4000 | head -n 1) > "$OUT_DIR/${name}_node_stats.txt") &
  local mon_pid=$!
  k6 run \
    -e "MODE=$mode" \
    -e "VUS=$vus" \
    -e "DUR=60s" \
    --summary-trend-stats="min,avg,med,p(90),p(95),p(99),max" \
    --summary-export="$OUT_DIR/${name}_summary.json" \
    "$SCRIPT" > "$OUT_DIR/${name}_stdout.txt" 2>&1
  wait "$mon_pid" || true
  echo "DONE $name"
}

run_case "ext60_corridor_cache_on_100vu"  "corridor_cache_on"  100
run_case "ext60_corridor_cache_off_100vu" "corridor_cache_off" 100
run_case "ext60_mixed_v2_workload_100vu"  "mixed_v2_workload"  100

# Flush benchmark keys from Redis cleanly after run
docker exec silayolu-redis redis-cli -a silayolu_redis_secret_2026 FLUSHDB >/dev/null 2>&1

node -e '
const fs = require("fs");
const dir = "/Users/aliyev/Documents/Startuplar/03_SilaYolu/experiments/results/k6_extended_60s";
const out = {};
for (const c of ["ext60_corridor_cache_on_100vu","ext60_corridor_cache_off_100vu","ext60_mixed_v2_workload_100vu"]) {
  const j = JSON.parse(fs.readFileSync(`${dir}/${c}_summary.json`, "utf8"));
  const d = j.metrics.http_req_duration;
  const r = j.metrics.http_reqs;
  const fail = j.metrics.http_req_failed;
  const ds = fs.existsSync(`${dir}/${c}_docker_stats.csv`) ? fs.readFileSync(`${dir}/${c}_docker_stats.csv`, "utf8").trim().split("\n") : [];
  const ns = fs.existsSync(`${dir}/${c}_node_stats.txt`) ? fs.readFileSync(`${dir}/${c}_node_stats.txt`, "utf8").trim().split("\n").slice(1) : [];
  out[c] = {
    reqs_total: r.count,
    req_per_sec: Number(r.rate.toFixed(1)),
    fail_rate_pct: Number(((fail.value || 0)*100).toFixed(4)),
    avg_ms: Number(d.avg.toFixed(2)),
    min_ms: Number(d.min.toFixed(2)),
    p50_ms: Number(d.med.toFixed(2)),
    p90_ms: Number(d["p(90)"].toFixed(2)),
    p95_ms: Number(d["p(95)"].toFixed(2)),
    p99_ms: Number(d["p(99)"].toFixed(2)),
    max_ms: Number(d.max.toFixed(2)),
    docker_stats: ds,
    node_stats: ns,
  };
}
fs.writeFileSync("/Users/aliyev/Documents/Startuplar/03_SilaYolu/experiments/results/k6_extended_60s_summary.json", JSON.stringify(out, null, 2));
console.log(JSON.stringify(out, null, 2));
'
