#!/usr/bin/env bash
# =============================================================================
#  install-tools.sh  –  Install all DevOps tools on a fresh EC2 Ubuntu 22.04
#  Run as: chmod +x install-tools.sh && sudo ./install-tools.sh
# =============================================================================
set -euo pipefail

RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'; CYAN='\033[0;36m'; NC='\033[0m'
log()  { echo -e "${GREEN}[$(date '+%H:%M:%S')] ✅ $1${NC}"; }
info() { echo -e "${CYAN}[$(date '+%H:%M:%S')] ℹ  $1${NC}"; }
warn() { echo -e "${YELLOW}[$(date '+%H:%M:%S')] ⚠  $1${NC}"; }
die()  { echo -e "${RED}[$(date '+%H:%M:%S')] ❌ $1${NC}"; exit 1; }

# Must run as root
[ "$(id -u)" -eq 0 ] || die "Please run as root: sudo $0"

UBUNTU_USER="${SUDO_USER:-ubuntu}"
HOME_DIR="/home/${UBUNTU_USER}"

info "=== DevOps Demo – Tool Installer ==="
info "Target user: $UBUNTU_USER"
info "Home: $HOME_DIR"

# ─── System Update ────────────────────────────────────────────────────────────
info "Updating system packages..."
apt-get update -qq
apt-get upgrade -y -qq
apt-get install -y -qq \
  curl wget git unzip ca-certificates gnupg lsb-release \
  apt-transport-https software-properties-common \
  htop net-tools jq tree vim build-essential
log "System packages installed"

# ─── Docker ──────────────────────────────────────────────────────────────────
if command -v docker &>/dev/null; then
  warn "Docker already installed: $(docker --version)"
else
  info "Installing Docker..."
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg | gpg --dearmor -o /etc/apt/keyrings/docker.gpg
  chmod a+r /etc/apt/keyrings/docker.gpg
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] \
    https://download.docker.com/linux/ubuntu $(lsb_release -cs) stable" \
    > /etc/apt/sources.list.d/docker.list
  apt-get update -qq
  apt-get install -y -qq docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
  systemctl enable docker
  systemctl start docker
  usermod -aG docker "$UBUNTU_USER"
  log "Docker installed: $(docker --version)"
fi

# ─── Docker Compose (standalone) ─────────────────────────────────────────────
if command -v docker-compose &>/dev/null; then
  warn "docker-compose already installed"
else
  info "Installing Docker Compose standalone..."
  COMPOSE_VERSION=$(curl -s https://api.github.com/repos/docker/compose/releases/latest | grep '"tag_name"' | cut -d'"' -f4)
  curl -fsSL "https://github.com/docker/compose/releases/download/${COMPOSE_VERSION}/docker-compose-linux-$(uname -m)" \
    -o /usr/local/bin/docker-compose
  chmod +x /usr/local/bin/docker-compose
  log "Docker Compose installed: $(docker-compose --version)"
fi

# ─── Git ─────────────────────────────────────────────────────────────────────
log "Git: $(git --version)"

# ─── Node.js 20 ──────────────────────────────────────────────────────────────
if command -v node &>/dev/null; then
  warn "Node.js already installed: $(node --version)"
else
  info "Installing Node.js 20..."
  curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
  apt-get install -y -qq nodejs
  log "Node.js installed: $(node --version), npm: $(npm --version)"
fi

# ─── Python 3 ────────────────────────────────────────────────────────────────
apt-get install -y -qq python3 python3-pip python3-venv
log "Python: $(python3 --version)"

# ─── Java 17 (for SonarQube Scanner) ─────────────────────────────────────────
if command -v java &>/dev/null; then
  warn "Java already installed: $(java -version 2>&1 | head -1)"
else
  info "Installing Java 17..."
  apt-get install -y -qq openjdk-17-jre-headless
  echo 'export JAVA_HOME=/usr/lib/jvm/java-17-openjdk-amd64' >> /etc/environment
  log "Java installed: $(java -version 2>&1 | head -1)"
fi

# ─── Nginx ───────────────────────────────────────────────────────────────────
if command -v nginx &>/dev/null; then
  warn "Nginx already installed"
else
  info "Installing Nginx..."
  apt-get install -y -qq nginx
  systemctl enable nginx
  log "Nginx installed: $(nginx -v 2>&1)"
fi

# ─── Trivy ───────────────────────────────────────────────────────────────────
if command -v trivy &>/dev/null; then
  warn "Trivy already installed: $(trivy --version | head -1)"
else
  info "Installing Trivy..."
  wget -qO - https://aquasecurity.github.io/trivy-repo/deb/public.key | gpg --dearmor | \
    tee /usr/share/keyrings/trivy.gpg > /dev/null
  echo "deb [signed-by=/usr/share/keyrings/trivy.gpg] https://aquasecurity.github.io/trivy-repo/deb \
    $(lsb_release -sc) main" > /etc/apt/sources.list.d/trivy.list
  apt-get update -qq
  apt-get install -y -qq trivy
  log "Trivy installed: $(trivy --version | head -1)"
fi

# ─── SonarQube Scanner ───────────────────────────────────────────────────────
SONAR_SCANNER_DIR="/opt/sonar-scanner"
if [ -d "$SONAR_SCANNER_DIR" ]; then
  warn "SonarQube Scanner already installed"
else
  info "Installing SonarQube Scanner..."
  SONAR_VERSION="6.0.0.4432"
  wget -q "https://binaries.sonarsource.com/Distribution/sonar-scanner-cli/sonar-scanner-cli-${SONAR_VERSION}-linux.zip" \
    -O /tmp/sonar-scanner.zip
  unzip -q /tmp/sonar-scanner.zip -d /opt/
  mv "/opt/sonar-scanner-${SONAR_VERSION}-linux" "$SONAR_SCANNER_DIR"
  ln -sf "${SONAR_SCANNER_DIR}/bin/sonar-scanner" /usr/local/bin/sonar-scanner
  rm /tmp/sonar-scanner.zip
  log "SonarQube Scanner installed"
fi

# ─── Helm ────────────────────────────────────────────────────────────────────
if command -v helm &>/dev/null; then
  warn "Helm already installed: $(helm version --short)"
else
  info "Installing Helm..."
  curl -fsSL https://raw.githubusercontent.com/helm/helm/main/scripts/get-helm-3 | bash
  log "Helm installed: $(helm version --short)"
fi

# ─── AWS CLI ─────────────────────────────────────────────────────────────────
if command -v aws &>/dev/null; then
  warn "AWS CLI already installed: $(aws --version)"
else
  info "Installing AWS CLI..."
  curl -fsSL "https://awscli.amazonaws.com/awscli-exe-linux-x86_64.zip" -o /tmp/awscliv2.zip
  unzip -q /tmp/awscliv2.zip -o -d /tmp/
  /tmp/aws/install
  rm -rf /tmp/aws /tmp/awscliv2.zip
  log "AWS CLI installed: $(aws --version)"
fi

# ─── Create project directory ─────────────────────────────────────────────────
PROJECT_DIR="/opt/devops-demo"
if [ ! -d "$PROJECT_DIR" ]; then
  mkdir -p "$PROJECT_DIR"
  chown "$UBUNTU_USER:$UBUNTU_USER" "$PROJECT_DIR"
  log "Created project directory: $PROJECT_DIR"
fi

# ─── Configure firewall ───────────────────────────────────────────────────────
info "Configuring UFW firewall..."
ufw --force reset > /dev/null 2>&1
ufw default deny incoming > /dev/null 2>&1
ufw default allow outgoing > /dev/null 2>&1
ufw allow 22/tcp   comment 'SSH'
ufw allow 80/tcp   comment 'HTTP'
ufw allow 443/tcp  comment 'HTTPS'
ufw allow 3000/tcp comment 'Frontend'
ufw allow 3001/tcp comment 'Grafana'
ufw allow 5001/tcp comment 'User Service'
ufw allow 5002/tcp comment 'Product Service'
ufw allow 9090/tcp comment 'Prometheus'
ufw allow 9093/tcp comment 'Alertmanager'
ufw allow 9100/tcp comment 'Node Exporter'
ufw allow 8080/tcp comment 'cAdvisor'
ufw --force enable
log "Firewall configured"

# ─── Done ────────────────────────────────────────────────────────────────────
echo ""
echo -e "${GREEN}╔══════════════════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║   ✅  All tools installed successfully!              ║${NC}"
echo -e "${GREEN}╠══════════════════════════════════════════════════════╣${NC}"
echo -e "${GREEN}║  Docker:    $(docker --version | awk '{print $3}' | tr -d ',')                                ${NC}"
echo -e "${GREEN}║  Node.js:   $(node --version)                                ${NC}"
echo -e "${GREEN}║  Python:    $(python3 --version | awk '{print $2}')                               ${NC}"
echo -e "${GREEN}║  Java:      $(java -version 2>&1 | awk -F '"' '/version/ {print $2}')                              ${NC}"
echo -e "${GREEN}║  Helm:      $(helm version --short)                          ${NC}"
echo -e "${GREEN}║  Trivy:     $(trivy --version | head -1 | awk '{print $2}')                               ${NC}"
echo -e "${GREEN}╚══════════════════════════════════════════════════════╝${NC}"
echo ""
warn "⚠  Please log out and log back in for Docker group membership to take effect."
warn "⚠  Or run: newgrp docker"
