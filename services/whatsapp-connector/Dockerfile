FROM node:22-bookworm-slim AS build

WORKDIR /app

COPY package.json tsconfig.json ./
RUN npm install

COPY src ./src
RUN npm run build

# O ensaio é efêmero e não recebe credenciais nem dados do ambiente.
COPY test ./test
RUN npm install --prefix /lab --no-audit --no-fund --ignore-scripts --no-package-lock @electric-sql/pglite@0.3.16
RUN node --test test/groups.test.mjs && NODE_PATH=/lab/node_modules node test/schema.cjs test/history.sql && touch dist/schema-tested

FROM node:22-bookworm-slim AS runtime

ENV NODE_ENV=production
WORKDIR /app

COPY package.json ./
RUN npm install --omit=dev && npm cache clean --force

COPY --from=build /app/dist ./dist

USER node

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || '8080') + '/health').then(r=>{if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))"

CMD ["node", "dist/server.js"]
