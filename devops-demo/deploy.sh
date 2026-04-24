#!/usr/bin/env bash
# =============================================================================
#  deploy.sh  –  ONE-CLICK deployment for DevOps Demo
#
#  Usage:
#    ./deploy.sh                    # full deploy
#    ./deploy.sh --build            # build images locally (no registry)
#    ./deploy.sh --monitoring-only  # restart monitoring stack only
#    ./deploy.sh --app-only         # restart app services only
#    ./deploy.sh --down             # tear down everything
# =============================================================================
set -euo pipefail

# ─── Colours ─────────────────────────────────────────────────────────────────
RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'
CYAN='\033[0;36m'; BOLD='\033[1m'; NC='\033[0m'

log()     { echo -e "${GREEN}[$(date '+%H:%M:%S')] ✅ $*${NC}"; }
info()    { echo -e "${CYAN}[$(date '+%H:%M:%S')] ℹ  $*${NC}"; }
warn()    { echo -e "${YELLOW}[$(date '+%H:%M:%S')] ⚠  $*${NC}"; }
error()   { echo -e "${RED}[$(date '+%H:%M:%S')] ❌ $*${NC}"; }
heading() { echo -e "\n${BOLD}${CYAN}══════════════════════════════════════${NC}"; \
            echo -e "${BOLD}${CYAN}  $*${NC}"; \
            echo -e "${BOLD}${CYAN}══════════════════════════════════════${NC}\n"; }

# ─── Parse flags ─────────────────────────────────────────────────────────────
BUILD_LOCAL=false
MONITORING_ONLY=false
APP_ONLY=false
TEAR_DOWN=false

for arg in "$@"; do
  case $arg in
    --build)            BUILD_LOCAL=true ;;
    --monitoring-only)  MONITORING_ONLY=true ;;
    --app-only)         APP_ONLY=true ;;
    --down)             TEAR_DOWN=true ;;
    --help|-h)
      echo "Usage: $0 [--build] [--monitoring-only] [--app-only] [--down]"
      exit 0
      ;;
  esac
done

# ─── Load .env if present ────────────────────────────────────────────────────
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

if [ -f .env ]; then
  info "Loading environment from .env"
  set -a
  # shellcheck disable=SC1091
  source .env
  set +a
else
  warn ".env not found – using defaults (copy .env.example to .env to customise)"
fi

export DOCKER_USERNAME="${DOCKER_USERNAME:-devopsdemo}"
export IMAGE_TAG="${IMAGE_TAG:-latest}"
export GRAFANA_PASSWORD="${GRAFANA_PASSWORD:-admin123}"

# ─── Pre-flight checks ───────────────────────────────────────────────────────
heading "Pre-flight checks"

command -v docker         >/dev/null 2>&1 || { error "Docker not found – run install-tools.sh first"; exit 1; }
command -v docker-compose >/dev/null 2>&1 || \
  docker compose version  >/dev/null 2>&1 || { error "Docker Compose not found"; exit 1; }

# Use 'docker compose' (plugin) or 'docker-compose' (standalone)
if docker compose version >/dev/null 2>&1; then
  DC="docker compose"
else
  DC="docker-compose"
fi
log "Docker Compose command: $DC"

# Disk space check (require ≥ 5 GB free)
FREE_GB=$(df -BG "$SCRIPT_DIR" | awk 'NR==2 {print $4}' | tr -d 'G')
if [ "${FREE_GB:-0}" -lt 5 ]; then
  warn "Less than 5 GB free disk space (${FREE_GB}GB). Consider running: docker system prune"
fi

log "Pre-flight checks passed"

# ─── Tear down ───────────────────────────────────────────────────────────────
if $TEAR_DOWN; then
  heading "Tearing down all services"
  $DC down -v --remove-orphans
  log "All services stopped and volumes removed"
  exit 0
fi

# ─── Build images locally ────────────────────────────────────────────────────
if $BUILD_LOCAL; then
  heading "Building Docker images locally"
  info "Building frontend..."
  docker build -t "${DOCKER_USERNAME}/frontend:${IMAGE_TAG}" ./frontend
  info "Building user-service..."
  docker build -t "${DOCKER_USERNAME}/user-service:${IMAGE_TAG}" ./user-service
  info "Building product-service..."
  docker build -t "${DOCKER_USERNAME}/product-service:${IMAGE_TAG}" ./product-service
  log "All images built"
fi

# ─── Deploy monitoring only ───────────────────────────────────────────────────
if $MONITORING_ONLY; then
  heading "Deploying monitoring stack"
  $DC up -d prometheus alertmanager grafana node-exporter cadvisor
  log "Monitoring stack restarted"
  bash "$SCRIPT_DIR/setup-monitoring.sh"
  exit 0
fi

# ─── Deploy app only ─────────────────────────────────────────────────────────
if $APP_ONLY; then
  heading "Restarting application services"
  $DC up -d mongodb user-service product-service frontend nginx
  log "Application services restarted"
  exit 0
fi

# ─── Full Deployment ─────────────────────────────────────────────────────────
heading "Full Stack Deployment"

# Step 1: Create required directories
info "Creating runtime directories..."
mkdir -p monitoring grafana/dashboards grafana/provisioning/datasources grafana/provisioning/dashboards nginx
log "Directories ready"

# Step 2: Pull images (skip if building locally)
if ! $BUILD_LOCAL; then
  info "Pulling latest Docker images..."
  docker pull mongo:7.0           || warn "mongo pull failed – using cached"
  docker pull nginx:1.25-alpine   || warn "nginx pull failed – using cached"
  docker pull prom/prometheus:v2.48.0  || warn "prometheus pull failed"
  docker pull prom/alertmanager:v0.26.0 || warn "alertmanager pull failed"
  docker pull grafana/grafana:10.2.2   || warn "grafana pull failed"
  docker pull prom/node-exporter:v1.7.0 || warn "node-exporter pull failed"
  docker pull gcr.io/cadvisor/cadvisor:v0.47.2 || warn "cadvisor pull failed"

  # Pull app images (may fail if not yet pushed to registry)
  for svc in frontend user-service product-service; do
    docker pull "${DOCKER_USERNAME}/${svc}:${IMAGE_TAG}" 2>/dev/null && \
      log "Pulled ${svc}:${IMAGE_TAG}" || \
      warn "Could not pull ${svc}:${IMAGE_TAG} – will build locally"
  done
fi

# Step 3: Build any missing app images
for svc in frontend user-service product-service; do
  if ! docker image inspect "${DOCKER_USERNAME}/${svc}:${IMAGE_TAG}" > /dev/null 2>&1; then
    info "Building ${svc} locally (not found in registry)..."
    case $svc in
      frontend)        docker build -t "${DOCKER_USERNAME}/${svc}:${IMAGE_TAG}" ./frontend ;;
      user-service)    docker build -t "${DOCKER_USERNAME}/${svc}:${IMAGE_TAG}" ./user-service ;;
      product-service) docker build -t "${DOCKER_USERNAME}/${svc}:${IMAGE_TAG}" ./product-service ;;
    esac
    log "${svc} built"
  fi
done

# Step 4: Start all services
info "Starting all services with Docker Compose..."
$DC up -d --remove-orphans
log "All containers started"

# Step 5: Wait for critical services
heading "Health Checks"
info "Waiting for services to initialise..."
sleep 20

declare -A ENDPOINTS=(
  ["MongoDB"]="http://localhost:27017"
  ["User Service"]="http://localhost:5001/health"
  ["Product Service"]="http://localhost:5002/health"
  ["Frontend"]="http://localhost:3000/health"
  ["Nginx"]="http://localhost:80/nginx-health"
  ["Prometheus"]="http://localhost:9090/-/ready"
  ["Grafana"]="http://localhost:3001/api/health"
)

PASSED=0; FAILED=0
for name in "${!ENDPOINTS[@]}"; do
  url="${ENDPOINTS[$name]}"
  # MongoDB uses TCP, not HTTP
  if [ "$name" = "MongoDB" ]; then
    if docker exec devops-demo-mongodb mongosh --eval "db.adminCommand('ping')" > /dev/null 2>&1; then
      log "$name – connected"
      ((PASSED++))
    else
      warn "$name – not ready yet (may still be starting)"
      ((FAILED++))
    fi
    continue
  fi

  code=$(curl -sf -o /dev/null -w "%{http_code}" --max-time 8 "$url" 2>/dev/null || echo "000")
  if [[ "$code" =~ ^2 ]]; then
    log "$name – HTTP $code"
    ((PASSED++))
  else
    warn "$name – HTTP $code (may still be starting)"
    ((FAILED++))
  fi
done

echo ""
info "Health check summary: ${PASSED} passed, ${FAILED} issues"

# Step 6: Setup monitoring dashboards & alerts
heading "Configuring Monitoring"
if bash "$SCRIPT_DIR/setup-monitoring.sh"; then
  log "Monitoring stack configured"
else
  warn "Monitoring setup had warnings – check Grafana manually"
fi

# Step 7: Show container status
heading "Container Status"
$DC ps

# Step 8: Trivy scan (optional, non-blocking)
if command -v trivy &>/dev/null; then
  heading "Security Scan (Trivy)"
  for svc in frontend user-service product-service; do
    info "Scanning ${svc}..."
    trivy image --severity HIGH,CRITICAL --no-progress \
      "${DOCKER_USERNAME}/${svc}:${IMAGE_TAG}" 2>/dev/null || \
      warn "Trivy scan completed with findings for ${svc}"
  done
fi

# ─── Final Summary ────────────────────────────────────────────────────────────
EC2_IP=$(curl -sf http://169.254.169.254/latest/meta-data/public-ipv4 2>/dev/null || \
         wget -qO- http://169.254.169.254/latest/meta-data/public-ipv4 2>/dev/null || \
         hostname -I | awk '{print $1}')

echo ""
echo -e "${GREEN}╔══════════════════════════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║       🚀  DevOps Demo Deployed Successfully!                ║${NC}"
echo -e "${GREEN}╠══════════════════════════════════════════════════════════════╣${NC}"
echo -e "${GREEN}║  APPLICATION                                                ║${NC}"
echo -e "${GREEN}║  Frontend:       http://${EC2_IP}                           ║${NC}"
echo -e "${GREEN}║  Users API:      http://${EC2_IP}/api/users                 ║${NC}"
echo -e "${GREEN}║  Products API:   http://${EC2_IP}/api/products              ║${NC}"
echo -e "${GREEN}╠══════════════════════════════════════════════════════════════╣${NC}"
echo -e "${GREEN}║  MONITORING                                                 ║${NC}"
echo -e "${GREEN}║  Grafana:        http://${EC2_IP}/grafana  (admin/${GRAFANA_PASSWORD}) ║${NC}"
echo -e "${GREEN}║  Prometheus:     http://${EC2_IP}:9090                      ║${NC}"
echo -e "${GREEN}║  Alertmanager:   http://${EC2_IP}:9093                      ║${NC}"
echo -e "${GREEN}║  cAdvisor:       http://${EC2_IP}:8080                      ║${NC}"
echo -e "${GREEN}║  Node Exporter:  http://${EC2_IP}:9100/metrics              ║${NC}"
echo -e "${GREEN}╠══════════════════════════════════════════════════════════════╣${NC}"
echo -e "${GREEN}║  Image Tag: ${IMAGE_TAG}                               ║${NC}"
echo -e "${GREEN}╚══════════════════════════════════════════════════════════════╝${NC}"
echo ""
info "To view logs:  docker compose logs -f [service-name]"
info "To stop all:   ./deploy.sh --down"
info "To rebuild:    ./deploy.sh --build"
