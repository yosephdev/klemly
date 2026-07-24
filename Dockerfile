# --- Stage 1: build native modules (better-sqlite3 needs python+gcc) ---
FROM node:20-slim AS builder
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ \
 && rm -rf /var/lib/apt/lists/*
COPY package*.json ./
RUN npm ci --omit=dev --legacy-peer-deps

# --- Stage 2: minimal runtime ---
FROM node:20-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production DB_PATH=/data/klemly.db

# Run as non-root for defense in depth.
RUN useradd --create-home --shell /usr/sbin/nologin --uid 10001 klemly \
 && mkdir -p /data \
 && chown -R klemly:klemly /app /data

COPY --from=builder --chown=klemly:klemly /app/node_modules ./node_modules
COPY --chown=klemly:klemly . .

USER klemly
EXPOSE 3000
CMD ["node", "server.js"]
