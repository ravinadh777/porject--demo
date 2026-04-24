# 🚀 DevOps Demo – Full-Stack Microservices Platform

> **Your Credentials Quick Reference**
> | Item | Value |
> |---|---|
> | Docker Hub Username | `massey` |
> | EC2 Public IP | `13.126.188.18` |
> | Grafana Login | `admin` / `massey123` |
> | Frontend | `http://13.126.188.18` |
> | Grafana | `http://13.126.188.18/grafana` |
> | Prometheus | `http://13.126.188.18:9090` |

---

A production-style, beginner-friendly DevOps demo running **3 microservices** on a **single AWS EC2 Ubuntu server** with a complete CI/CD pipeline, monitoring, security scanning, and reverse proxy — deployed with one command.

---

## 📐 Architecture Overview

```
                        ┌─────────────────────────────────┐
                        │         AWS EC2 Ubuntu 22.04     │
                        │                                  │
  User Browser ────────▶│  Nginx (Port 80)                 │
                        │    ├─ /           → Frontend:3000│
                        │    ├─ /api/users  → UserSvc:5001 │
                        │    ├─ /api/products→ ProdSvc:5002│
                        │    └─ /grafana    → Grafana:3001 │
                        │                                  │
                        │  ┌──────────────────────────┐   │
                        │  │  Application Stack         │   │
                        │  │  React.js   (port 3000)   │   │
                        │  │  Node.js    (port 5001)   │   │
                        │  │  Flask      (port 5002)   │   │
                        │  │  MongoDB    (port 27017)  │   │
                        │  └──────────────────────────┘   │
                        │                                  │
                        │  ┌──────────────────────────┐   │
                        │  │  Monitoring Stack          │   │
                        │  │  Prometheus  (port 9090)  │   │
                        │  │  Grafana     (port 3001)  │   │
                        │  │  Alertmanager(port 9093)  │   │
                        │  │  Node Exporter(port 9100) │   │
                        │  │  cAdvisor    (port 8080)  │   │
                        │  └──────────────────────────┘   │
                        └─────────────────────────────────┘
```

## 🗂 Project Structure

```
devops-demo/
├── frontend/                     # React.js UI
│   ├── src/
│   │   ├── App.js                # Router + sidebar + health checks
│   │   ├── components/
│   │   │   ├── Dashboard.js      # Stats, charts, service status
│   │   │   ├── UserList.js       # Full CRUD UI for users
│   │   │   └── ProductList.js    # Full CRUD UI for products
│   │   └── App.test.js
│   ├── nginx.conf                # SPA serving config (inside container)
│   └── Dockerfile                # Multi-stage: Node build → Nginx serve
│
├── user-service/                 # Node.js + Express
│   ├── src/
│   │   ├── index.js              # Express app + Prometheus metrics
│   │   ├── models/User.js        # Mongoose schema
│   │   └── routes/users.js       # Full CRUD routes + validation
│   ├── tests/users.test.js
│   └── Dockerfile                # Multi-stage
│
├── product-service/              # Python Flask
│   ├── app.py                    # Flask app + Prometheus metrics + CRUD
│   ├── requirements.txt
│   ├── tests/test_products.py
│   └── Dockerfile                # Multi-stage
│
├── monitoring/
│   ├── prometheus.yml            # Scrape configs for all services
│   ├── alert.rules.yml           # 15 alert rules (CPU, Memory, Disk, etc.)
│   └── alertmanager.yml          # Email + Slack routing
│
├── grafana/
│   ├── dashboards/
│   │   ├── ec2-health.json       # CPU, Memory, Disk, Network gauges
│   │   ├── docker-containers.json# Per-container CPU/mem/net
│   │   └── app-api-monitoring.json# Request rates, latency, error rates
│   └── provisioning/             # Auto-provisioned datasources & dashboards
│
├── helm/
│   ├── frontend/                 # Helm chart for React frontend
│   ├── user-service/             # Helm chart for Node.js service
│   ├── product-service/          # Helm chart for Flask service
│   └── mongodb/                  # Helm chart for MongoDB
│
├── nginx/nginx.conf              # Reverse proxy config
├── docker-compose.yml            # Full stack (8 services)
├── .github/workflows/ci-cd.yml   # GitHub Actions 7-job pipeline
├── install-tools.sh              # EC2 bootstrap script
├── setup-monitoring.sh           # Grafana + Prometheus setup
├── deploy.sh                     # One-click deployment
├── sonar-project.properties      # SonarQube config
└── .env.example                  # Environment template
```

---

## ⚡ Quick Start (One Command Deploy)

### Step 1 – Launch EC2

1. Launch **Ubuntu 22.04 LTS** on AWS EC2 (`t2.medium` or larger recommended)
2. Open inbound ports: **22, 80, 443, 3001, 5001, 5002, 9090, 9093, 8080, 9100**
3. Connect via SSH:

```bash
ssh -i your-key.pem ubuntu@YOUR-EC2-IP
```

### Step 2 – Install Tools

```bash
# Clone the repo
git clone https://github.com/YOUR_USERNAME/devops-demo.git
cd devops-demo

# Install all DevOps tools (Docker, Nginx, Trivy, Helm, etc.)
chmod +x install-tools.sh
sudo ./install-tools.sh

# Apply Docker group (no re-login needed)
newgrp docker
```

### Step 3 – Configure Environment

```bash
cp .env.example .env
nano .env   # Set DOCKER_USERNAME, GRAFANA_PASSWORD, etc.
```

### Step 4 – Deploy (One Click)

```bash
chmod +x deploy.sh setup-monitoring.sh
./deploy.sh
```

That's it! The script will:
- Build/pull all Docker images
- Start all 8 containers via Docker Compose
- Run health checks on every service
- Auto-configure Grafana dashboards
- Run Trivy security scans
- Print all access URLs

---

## 🔗 Access URLs

After deployment, your EC2 IP is **13.126.188.18**:

| Service | URL | Credentials |
|---|---|---|
| **Frontend** | `http://13.126.188.18` | — |
| **Users API** | `http://13.126.188.18/api/users` | — |
| **Products API** | `http://13.126.188.18/api/products` | — |
| **Grafana** | `http://13.126.188.18/grafana` | admin / massey123 |
| **Prometheus** | `http://13.126.188.18:9090` | — |
| **Alertmanager** | `http://13.126.188.18:9093` | — |
| **cAdvisor** | `http://13.126.188.18:8080` | — |
| **Node Exporter** | `http://13.126.188.18:9100/metrics` | — |

---

## 🔧 CI/CD Pipeline (GitHub Actions)

Set these **repository secrets** in GitHub → Settings → Secrets:

| Secret | Description | Your Value |
|---|---|---|
| `DOCKER_USERNAME` | Docker Hub username | `massey` |
| `DOCKER_PASSWORD` | Docker Hub PAT token | `dckr_pat_i0ScZD3...` |
| `EC2_HOST` | EC2 public IP address | `13.126.188.18` |
| `EC2_SSH_KEY` | Private SSH key (full contents of .pem file) | *(paste .pem contents)* |
| `SONAR_TOKEN` | SonarQube authentication token | *(when ready)* |
| `SONAR_HOST_URL` | SonarQube server URL | *(when ready)* |
| `GRAFANA_PASSWORD` | Grafana admin password | `massey123` |

### Pipeline Jobs

```
Push to main
     │
     ├─► test-user-service    (Node.js tests + coverage)
     ├─► test-product-service (Python tests + coverage)
     ├─► test-frontend        (React tests + coverage)
     │
     └─► sonarqube            (code quality gate)
     │
     └─► build-and-push       (Docker Hub – parallel matrix)
     │        ├─ frontend
     │        ├─ user-service
     │        └─ product-service
     │
     └─► trivy-scan           (CVE scan – parallel matrix)
     │        ├─ frontend
     │        ├─ user-service
     │        └─ product-service
     │
     └─► deploy               (SSH → EC2 → docker compose up)
```

---

## 📊 Grafana Dashboards

Three dashboards are auto-provisioned on deploy:

1. **EC2 Server Health** – CPU/Memory/Disk gauges + Network I/O timeseries
2. **Docker Containers** – Per-container CPU, Memory, Network RX/TX
3. **Application & API Monitoring** – Request rates, P50/P90/P99 latency, error rates, service up/down status

---

## 🚨 Prometheus Alerts

| Alert | Condition | Severity |
|---|---|---|
| HighCPUUsage | CPU > 80% for 2min | critical |
| HighMemoryUsage | RAM > 85% for 2min | warning |
| CriticalMemoryUsage | RAM > 95% for 1min | critical |
| HighDiskUsage | Disk > 90% for 5min | critical |
| HighDiskUsageWarning | Disk > 75% for 10min | warning |
| ContainerDown | Any devops-demo container missing | critical |
| ContainerHighCPU | Container CPU > 80% for 2min | warning |
| ContainerRestarting | Container restart detected | warning |
| UserServiceDown | User service scrape failing 1min | critical |
| ProductServiceDown | Product service scrape failing 1min | critical |
| HighAPIErrorRate | 5xx error rate > 10% for 2min | warning |
| HighAPILatency | P95 latency > 2s for 2min | warning |
| HighNetworkTraffic | RX > 100MB/s for 5min | warning |

---

## ⛵ Helm Deployment (Kubernetes)

If you have a Kubernetes cluster (e.g., AWS EKS):

```bash
# Install MongoDB first
helm install mongodb ./helm/mongodb -n devops-demo --create-namespace

# Install microservices
helm install frontend      ./helm/frontend      -n devops-demo \
  --set image.repository=YOUR_DOCKERHUB/frontend \
  --set image.tag=latest

helm install user-service  ./helm/user-service  -n devops-demo \
  --set image.repository=YOUR_DOCKERHUB/user-service

helm install product-service ./helm/product-service -n devops-demo \
  --set image.repository=YOUR_DOCKERHUB/product-service

# Verify
kubectl get pods -n devops-demo
helm list -n devops-demo
```

---

## 🛠 Useful Commands

```bash
# View all container status
docker compose ps

# Follow logs for a service
docker compose logs -f user-service
docker compose logs -f product-service

# Restart a single service
docker compose restart frontend

# Rebuild and redeploy
./deploy.sh --build

# Monitoring stack only
./deploy.sh --monitoring-only

# Full teardown
./deploy.sh --down

# Run Trivy scan manually
trivy image devopsdemo/user-service:latest

# Run SonarQube scan locally
sonar-scanner -Dsonar.host.url=http://YOUR-SONAR:9000 -Dsonar.login=YOUR-TOKEN

# Reload Prometheus config (after editing alert.rules.yml)
curl -X POST http://localhost:9090/-/reload
```

---

## 📡 API Reference

### User Service (`/api/users`)

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/users` | List all users |
| GET | `/api/users/:id` | Get user by ID |
| POST | `/api/users` | Create user (`{name, email, role?, department?}`) |
| PUT | `/api/users/:id` | Update user |
| DELETE | `/api/users/:id` | Delete user |
| GET | `/health` | Health check |
| GET | `/metrics` | Prometheus metrics |

### Product Service (`/api/products`)

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/products` | List all products |
| GET | `/api/products/:id` | Get product by ID |
| POST | `/api/products` | Create product (`{name, price, category?, stock?, description?}`) |
| PUT | `/api/products/:id` | Update product |
| DELETE | `/api/products/:id` | Delete product |
| GET | `/health` | Health check |
| GET | `/metrics` | Prometheus metrics |

---

## 🔒 Security Notes

- All Docker images use **non-root users**
- **Multi-stage builds** minimise image size and attack surface
- **Helmet.js** adds security headers to Node.js API
- **Nginx rate limiting** protects API endpoints (30 req/s)
- **Trivy** scans for OS and library CVEs on every CI run
- Secrets are stored as **GitHub Actions secrets** and **Docker environment variables** (never in code)
- Change default `GRAFANA_PASSWORD` in production

---

## 📦 Tech Stack Summary

| Layer | Technology | Version |
|---|---|---|
| Frontend | React.js + Recharts | 18.x |
| User API | Node.js + Express + Mongoose | 20.x / 4.x |
| Product API | Python + Flask + PyMongo | 3.12 / 3.x |
| Database | MongoDB | 7.0 |
| Containers | Docker + Docker Compose | Latest |
| Reverse Proxy | Nginx | 1.25 |
| CI/CD | GitHub Actions | — |
| Code Quality | SonarQube Scanner | 6.x |
| Security Scan | Trivy | Latest |
| Metrics | Prometheus | 2.48 |
| Dashboards | Grafana | 10.2 |
| Alerting | Prometheus Alertmanager | 0.26 |
| Host Metrics | Node Exporter | 1.7 |
| Container Metrics | cAdvisor | 0.47 |
| K8s Packaging | Helm | 3.x |
