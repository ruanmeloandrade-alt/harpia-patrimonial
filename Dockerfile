FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund --include=dev
COPY . .
RUN npm install --prefix /lab --no-audit --no-fund --ignore-scripts --no-package-lock @electric-sql/pglite@0.3.16
RUN NODE_PATH=/lab/node_modules node scripts/test-notification-recipients.cjs supabase/migrations/20261229104337_harpia_notification_recipients.sql supabase/rollback/20261229104337_harpia_notification_recipients.sql
RUN NODE_PATH=/lab/node_modules node scripts/test-client-signup.cjs
RUN NODE_PATH=/lab/node_modules node scripts/test-harpia-access.cjs
ARG VITE_SUPABASE_URL
ARG VITE_SUPABASE_PUBLISHABLE_KEY
RUN npm run typecheck && node --test scripts/*.test.mjs && node scripts/test-whatsapp-transport.mjs && node scripts/test-whatsapp-history.cjs && node scripts/test-edge-flow.cjs
RUN npm run build && node scripts/test-crm-http.mjs && npm prune --omit=dev --no-audit --no-fund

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
