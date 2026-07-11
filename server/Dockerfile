# syntax=docker/dockerfile:1
# ── Stage 1: Base Environment ──
FROM node:20-alpine AS base
WORKDIR /app
# Corepack natively provisions the correct pnpm wrapper instantly
RUN corepack enable && corepack prepare pnpm@latest --activate
# Alpine requires openssl and libc engine configurations for Prisma binaries
RUN apk add --no-cache openssl libc6-compat

# ── Stage 2: Dependencies & Build ──
FROM base AS builder
COPY package.json pnpm-lock.yaml ./
# Leverage Docker mount caching to speed up subsequent pnpm installs
RUN --mount=type=cache,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile

COPY . .

# Pass a local placeholder URL; Prisma only checks syntax, not live connections
ENV DATABASE_URL="postgresql://dummy:dummy@localhost:5432/dummy"
RUN pnpm prisma generate
RUN pnpm run build

# ── Stage 3: Production Runtime ──
FROM base AS runner
ENV NODE_ENV=production

# Copy production-ready node_modules and built bundle from builder
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/package.json ./package.json

# Copy Prisma schema and historical migration files needed for deploy runtime
COPY --from=builder /app/prisma ./prisma
# Copy config files if your app bundle checks them at startup
COPY --from=builder /app/prisma.config.ts ./prisma.config.ts

# Enforce secure container execution under non-privileged built-in user
USER node

# Render dynamically maps the PORT variable; we expose 3000 as local fallback
EXPOSE 3000

# Applies missing database migrations sequentially, then launches server
CMD ["sh", "-c", "pnpm prisma migrate deploy && node dist/index.js"]
