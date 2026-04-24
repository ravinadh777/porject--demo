# ─── Stage 1: Builder ──────────────────────────────────────────────────────
FROM python:3.12-slim AS builder

WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir --user -r requirements.txt

# ─── Stage 2: Production ────────────────────────────────────────────────────
FROM python:3.12-slim

WORKDIR /app

# Create non-root user
RUN groupadd -g 1001 pyapp && useradd -u 1001 -g pyapp -s /bin/sh pyapp

COPY --from=builder /root/.local /home/pyapp/.local
COPY app.py .

ENV PATH=/home/pyapp/.local/bin:$PATH
ENV PYTHONUNBUFFERED=1
ENV PYTHONDONTWRITEBYTECODE=1

USER pyapp
EXPOSE 5002

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://localhost:5002/health')"

CMD ["gunicorn", "--bind", "0.0.0.0:5002", "--workers", "2", "--timeout", "60", "--access-logfile", "-", "app:app"]
