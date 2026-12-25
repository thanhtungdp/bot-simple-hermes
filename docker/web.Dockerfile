# Giao diện web và cổng vào duy nhất của cả hệ thống.
FROM node:24-alpine AS build
WORKDIR /repo
RUN npm install -g pnpm@10.28.0
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY apps/web/package.json apps/web/
COPY packages/contracts/package.json packages/contracts/
COPY packages/brand/package.json packages/brand/
COPY packages/i18n/package.json packages/i18n/
COPY packages/ui-web/package.json packages/ui-web/
COPY packages/chat-core/package.json packages/chat-core/
RUN pnpm install --frozen-lockfile --filter @simple/web...
COPY . .
RUN pnpm --filter @simple/web build

FROM caddy:2-alpine
COPY docker/Caddyfile /etc/caddy/Caddyfile
COPY docker/web-start.sh /web-start.sh
COPY --from=build /repo/apps/web/dist /srv
CMD ["sh", "/web-start.sh"]
