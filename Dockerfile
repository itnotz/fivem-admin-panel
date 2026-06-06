# syntax=docker/dockerfile:1

# ---- Stage 1: build the Vue client ----
FROM node:20-alpine AS client
WORKDIR /build/client
COPY client/package*.json ./
RUN npm ci --no-audit --no-fund || npm install --no-audit --no-fund
COPY client/ ./
RUN npm run build

# ---- Stage 2: server runtime ----
FROM node:20-alpine AS runtime
ENV NODE_ENV=production
ENV PORT=3001
WORKDIR /app/server

# Install server production deps
COPY server/package*.json ./
RUN npm ci --omit=dev --no-audit --no-fund || npm install --omit=dev --no-audit --no-fund

# Server source
COPY server/ ./

# Built client (server serves ../client/dist relative to /app/server)
COPY --from=client /build/client/dist /app/client/dist

EXPOSE 3001
CMD ["node", "index.js"]
