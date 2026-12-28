# Một image dùng chung cho api, worker và lệnh quản trị.
FROM node:24-alpine AS build
WORKDIR /repo
RUN npm install -g pnpm@10.28.0
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY apps/server/package.json apps/server/
COPY packages/contracts/package.json packages/contracts/
COPY packages/db/package.json packages/db/
COPY packages/i18n/package.json packages/i18n/
COPY packages/agent-core/package.json packages/agent-core/
COPY packages/agent-hermes/package.json packages/agent-hermes/
COPY packages/connector/package.json packages/connector/
RUN pnpm install --frozen-lockfile --filter @simple/server...
COPY . .
RUN pnpm --filter @simple/connector build \
  && pnpm --filter @simple/server build \
  && pnpm --filter @simple/server deploy --prod --legacy /out

# Công cụ sao lưu phải cùng phiên bản với PostgreSQL trong compose.yaml. Hai image cùng dùng Alpine
# nên chỉ cần mang theo các thư viện mà công cụ cần.
FROM postgres:19-alpine AS postgres-tools
RUN mkdir -p /tools/bin /tools/lib && cd /usr/local/bin && cp pg_dump pg_restore psql /tools/bin/ \
  && for tool in pg_dump pg_restore psql; do ldd $tool; done | awk '$2 == "=>" && $1 !~ /musl/ { print $3 }' | sort -u \
  | xargs -I{} cp -L {} /tools/lib/

FROM node:24-alpine
WORKDIR /app
COPY --from=postgres-tools /tools/ /usr/local/
RUN pg_dump --version && pg_restore --version && psql --version
ENV NODE_ENV=production MIGRATIONS_DIR=/app/migrations
COPY --from=build /out/package.json ./
COPY --from=build /out/node_modules ./node_modules
COPY --from=build /repo/apps/server/dist ./dist
COPY --from=build /repo/packages/connector/dist/connector.cjs ./dist/
COPY --from=build /repo/packages/db/migrations ./migrations
USER node
EXPOSE 3000
CMD ["node", "--enable-source-maps", "dist/api.js"]
