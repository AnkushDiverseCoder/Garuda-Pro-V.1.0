# Garuda Pro — single-service production image (same layout as Garuda Investment).
# Stage 1 builds the React frontend; Stage 2 runs the FastAPI backend which
# serves that build plus the /api. Deployed on Dokploy (or any Docker host).

# ---- Stage 1: build the frontend ----
FROM node:20-alpine AS frontend
WORKDIR /fe
COPY frontend/package.json frontend/package-lock.json* ./
RUN npm install --legacy-peer-deps
COPY frontend/ ./
RUN npm run build

# ---- Stage 2: backend + serve the built app ----
FROM python:3.12-slim
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends build-essential \
    && rm -rf /var/lib/apt/lists/*
COPY backend/requirements.txt ./backend/requirements.txt
RUN pip install --no-cache-dir -r backend/requirements.txt
COPY backend/ ./backend/
COPY --from=frontend /fe/dist ./frontend/dist
ENV FRONTEND_DIST=/app/frontend/dist

# ---- Persistent storage ----
# All app data (logins, journals, positions, scan history, AI balances, the
# daily Kite token) is written to /data. The VOLUME declaration makes Dokploy
# provision persistent storage for this path automatically, so the data
# survives every redeploy / rebuild.
ENV GARUDA_DATA_DIR=/data
RUN mkdir -p /data
VOLUME ["/data"]

WORKDIR /app/backend
EXPOSE 8000
# Dokploy/host sets $PORT; default to 8000 for local docker runs.
CMD uvicorn main:app --host 0.0.0.0 --port ${PORT:-8000}
