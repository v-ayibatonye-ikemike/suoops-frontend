# syntax=docker/dockerfile:1
ARG NODE_VERSION=22
FROM node:${NODE_VERSION}-bookworm-slim AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
RUN --mount=type=secret,id=npmrc,target=/app/.npmrc npm ci
COPY . .
ARG NEXT_PUBLIC_API_BASE_URL=https://api.suoops.com
ARG NEXT_PUBLIC_API_URL=https://api.suoops.com
ARG NEXT_PUBLIC_APP_URL=https://suoops.com
ARG NEXT_PUBLIC_FRONTEND_URL=https://suoops.com
ARG NEXT_PUBLIC_MAPBOX_TOKEN
ARG NEXT_PUBLIC_HIOBUY_ENABLED=false
ARG NEXT_PUBLIC_SENTRY_DSN
ARG NEXT_PUBLIC_ENV=production
ARG NEXT_PUBLIC_GADS_SIGNUP_LABEL
ARG NEXT_PUBLIC_GADS_PURCHASE_LABEL
ARG NEXT_PUBLIC_GADS_INVOICE_LABEL
# The same build recipe serves the main frontend and support app.
RUN mkdir -p public && npm run build

FROM node:${NODE_VERSION}-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
COPY --from=builder --chown=node:node /app/public ./public
USER node
EXPOSE 3000
CMD ["node", "server.js"]
