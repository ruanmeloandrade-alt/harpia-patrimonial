FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund --include=dev
COPY . .
ARG VITE_SUPABASE_URL
ARG VITE_SUPABASE_PUBLISHABLE_KEY
RUN npm run typecheck && node scripts/test-whatsapp-transport.mjs && node scripts/test-whatsapp-history.cjs && node scripts/test-edge-flow.cjs
RUN npm run build && npm prune --omit=dev --no-audit --no-fund

FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/dist ./dist
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/package.json /app/server.mjs /app/campaign-worker.mjs ./
COPY --from=build /app/src/features/crm/campaignSteps.ts /app/src/features/crm/manualContactPhone.ts ./src/features/crm/
COPY --from=build /app/src/core/router/crm-routes.ts ./src/core/router/
COPY --from=build /app/src/core/workspace/crm.ts ./src/core/workspace/
USER node
CMD ["node","server.mjs"]
