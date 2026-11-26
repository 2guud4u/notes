# Notes — single image: build the SPA + server TS, run Node.
FROM node:22-bookworm AS build

WORKDIR /app
COPY package.json package-lock.json ./
# better-sqlite3 ships prebuilt binaries for node LTS x64; no toolchain needed.
RUN npm ci

COPY tsconfig.json tsconfig.server.json vite.config.ts index.html ./
COPY shared ./shared
COPY client ./client
COPY server ./server
RUN npm run build

FROM node:22-bookworm-slim

WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY --from=build /app/dist ./dist

ENV PORT=3210
ENV DB_PATH=/data/notes.db
EXPOSE 3210

# /data is bind-mounted from the host for the SQLite DB.
VOLUME /data
USER node
CMD ["node", "dist/server/index.js"]
