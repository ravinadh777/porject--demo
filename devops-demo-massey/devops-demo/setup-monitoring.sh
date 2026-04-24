#!/usr/bin/env bash
# =============================================================================
#  setup-monitoring.sh  –  Configure the full monitoring stack
#  Run AFTER deploy.sh once containers are up
# =============================================================================
set -euo pipefail

GREEN='\033[0;32m'; CYAN='\033[0;36m'; YELLOW='\033[1;33m'; RED='\033[0;31m'; NC='\033[0m'
log()  { echo -e "${GREEN}[$(date '+%H:%M:%S')] ✅ $1${NC}"; }
info() { echo -e "${CYAN}[$(date '+%H:%M:%S')] ℹ  $1${NC}"; }
warn() { echo -e "${YELLOW}[$(date '+%H:%M:%S')] ⚠  $1${NC}"; }
die()  { echo -e "${RED}[$(date '+%H:%M:%S')] ❌ $1${NC}"; exit 1; }

GRAFANA_URL="http://localhost:3001"
GRAFANA_USER="${GRAFANA_USER:-admin}"
GRAFANA_PASS="${GRAFANA_PASSWORD:-admin123}"
PROMETHEUS_URL="http://localhost:9090"

wait_for_service() {
  local name="$1" url="$2" max_tries="${3:-30}"
  info "Waiting for $name to be ready at $url..."
  for i in $(seq 1 "$max_tries"); do
    if curl -sf "$url" > /dev/null 2>&1; then
      log "$name is ready"
      return 0
    fi
    echo -n "."
    sleep 3
  done
  echo ""
  warn "$name did not become ready in time – continuing anyway"
  return 1
}

# ─── 1. Wait for services ────────────────────────────────────────────────────
info "=== Step 1: Waiting for monitoring stack ==="
wait_for_service "Prometheus"  "${PROMETHEUS_URL}/-/ready"   20
wait_for_service "Grafana"     "${GRAFANA_URL}/api/health"   30

# ─── 2. Grafana: verify datasource ───────────────────────────────────────────
info "=== Step 2: Verifying Grafana Prometheus datasource ==="
DS_HEALTH=$(curl -sf \
  -u "${GRAFANA_USER}:${GRAFANA_PASS}" \
  "${GRAFANA_URL}/api/datasources/name/Prometheus" 2>/dev/null || echo '{}')

if echo "$DS_HEALTH" | grep -q '"name":"Prometheus"'; then
  log "Prometheus datasource already provisioned in Grafana"
else
  warn "Datasource not found – provisioning via API..."
  curl -sf -X POST \
    -H "Content-Type: application/json" \
    -u "${GRAFANA_USER}:${GRAFANA_PASS}" \
    "${GRAFANA_URL}/api/datasources" \
    -d '{
      "name":"Prometheus",
      "type":"prometheus",
      "access":"proxy",
      "url":"http://prometheus:9090",
      "isDefault":true,
      "jsonData":{"timeInterval":"15s"}
    }' > /dev/null
  log "Prometheus datasource created"
fi

# ─── 3. Grafana: import dashboards ───────────────────────────────────────────
info "=== Step 3: Importing Grafana dashboards ==="
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DASHBOARDS_DIR="${SCRIPT_DIR}/grafana/dashboards"

if [ ! -d "$DASHBOARDS_DIR" ]; then
  warn "Dashboards directory not found: $DASHBOARDS_DIR"
else
  for dash_file in "${DASHBOARDS_DIR}"/*.json; do
    [ -f "$dash_file" ] || continue
    dash_name=$(basename "$dash_file" .json)
    info "Importing dashboard: $dash_name"

    # Wrap dashboard JSON in Grafana import envelope
    payload=$(jq -n \
      --slurpfile dash "$dash_file" \
      '{dashboard: $dash[0], overwrite: true, folderId: 0}' 2>/dev/null)

    if [ -z "$payload" ]; then
      warn "Failed to parse $dash_file – skipping"
      continue
    fi

    result=$(curl -sf -X POST \
      -H "Content-Type: application/json" \
      -u "${GRAFANA_USER}:${GRAFANA_PASS}" \
      "${GRAFANA_URL}/api/dashboards/import" \
      -d "$payload" 2>/dev/null || echo '{"status":"failed"}')

    if echo "$result" | grep -q '"status":"success"\|"imported"'; then
      log "Dashboard imported: $dash_name"
    else
      warn "Dashboard import response for $dash_name: $result"
    fi
  done
fi

# ─── 4. Grafana: set home dashboard ──────────────────────────────────────────
info "=== Step 4: Setting Grafana home dashboard ==="
curl -sf -X PUT \
  -H "Content-Type: application/json" \
  -u "${GRAFANA_USER}:${GRAFANA_PASS}" \
  "${GRAFANA_URL}/api/org/preferences" \
  -d '{"homeDashboardUID":"ec2-server-health","theme":"dark"}' > /dev/null && \
  log "Home dashboard set to EC2 Server Health" || warn "Could not set home dashboard"

# ─── 5. Grafana: create alert notification channel ───────────────────────────
info "=== Step 5: Configuring Grafana contact points ==="
# This uses Grafana Unified Alerting API (Grafana 9+)
curl -sf -X POST \
  -H "Content-Type: application/json" \
  -u "${GRAFANA_USER}:${GRAFANA_PASS}" \
  "${GRAFANA_URL}/api/v1/provisioning/contact-points" \
  -d '{
    "name": "DevOps Alerts",
    "type": "email",
    "settings": {
      "addresses": "devops-team@yourdomain.com",
      "subject": "[DevOps Demo] {{ .GroupLabels.alertname }}"
    }
  }' > /dev/null 2>&1 && log "Email contact point configured" || warn "Contact point may already exist"

# ─── 6. Reload Prometheus config ─────────────────────────────────────────────
info "=== Step 6: Reloading Prometheus configuration ==="
curl -sf -X POST "${PROMETHEUS_URL}/-/reload" > /dev/null && \
  log "Prometheus configuration reloaded" || warn "Prometheus reload may have failed"

# ─── 7. Verify Prometheus targets ────────────────────────────────────────────
info "=== Step 7: Checking Prometheus targets ==="
TARGETS=$(curl -sf "${PROMETHEUS_URL}/api/v1/targets" 2>/dev/null | \
  python3 -c "
import sys, json
d = json.load(sys.stdin)
targets = d.get('data', {}).get('activeTargets', [])
for t in targets:
    job = t.get('labels', {}).get('job', 'unknown')
    state = t.get('health', 'unknown')
    print(f'  {job:30s} {state}')
" 2>/dev/null || echo "  (could not parse targets)")

echo ""
echo -e "${CYAN}Prometheus Scrape Targets:${NC}"
echo "$TARGETS"
echo ""

# ─── 8. Verify alert rules ───────────────────────────────────────────────────
info "=== Step 8: Checking Prometheus alert rules ==="
RULES_COUNT=$(curl -sf "${PROMETHEUS_URL}/api/v1/rules" 2>/dev/null | \
  python3 -c "
import sys, json
d = json.load(sys.stdin)
rules = [r for g in d.get('data', {}).get('groups', []) for r in g.get('rules', [])]
print(len(rules))
" 2>/dev/null || echo "0")

log "Prometheus alert rules loaded: $RULES_COUNT rules"

# ─── Done ────────────────────────────────────────────────────────────────────
EC2_IP=$(curl -sf http://169.254.169.254/latest/meta-data/public-ipv4 2>/dev/null || hostname -I | awk '{print $1}')
echo ""
echo -e "${GREEN}╔══════════════════════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║   ✅  Monitoring stack configured successfully!          ║${NC}"
echo -e "${GREEN}╠══════════════════════════════════════════════════════════╣${NC}"
echo -e "${GREEN}║  Grafana:      http://${EC2_IP}/grafana                  ║${NC}"
echo -e "${GREEN}║  Prometheus:   http://${EC2_IP}:9090                     ║${NC}"
echo -e "${GREEN}║  Alertmanager: http://${EC2_IP}:9093                     ║${NC}"
echo -e "${GREEN}║  cAdvisor:     http://${EC2_IP}:8080                     ║${NC}"
echo -e "${GREEN}╠══════════════════════════════════════════════════════════╣${NC}"
echo -e "${GREEN}║  Grafana login:  admin / ${GRAFANA_PASS}                 ║${NC}"
echo -e "${GREEN}╚══════════════════════════════════════════════════════════╝${NC}"
