# The web app is built here and served by the same server as the API, at one address.
FROM node:22-slim AS web
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY tsconfig.json vite.config.ts ./
COPY shared shared
COPY web web
RUN npx vite build

FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production NODE_NO_WARNINGS=1
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund
COPY shared shared
COPY server/src server/src
COPY --from=web /app/dist dist
# Node runs the TypeScript directly (type stripping, Node 22.18 and later).
CMD ["node", "server/src/index.ts"]
