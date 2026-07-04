FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY server/package.json ./server/package.json
RUN npm ci --omit=dev --workspace=server && rm -rf /app/server/node_modules/.cache

FROM node:22-alpine
WORKDIR /app
RUN apk add --no-cache tini
COPY package.json ./
COPY --from=deps /app/node_modules /app/node_modules
COPY server/ ./server
EXPOSE 5000
ENV NODE_ENV=production
ENTRYPOINT ["/sbin/tini", "--"]
CMD ["node", "server/src/index.js"]
