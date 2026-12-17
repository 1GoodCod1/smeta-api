FROM node:22-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-alpine AS dependencies
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev --omit=optional --ignore-scripts
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma

FROM node:22-alpine AS production
RUN apk add --no-cache dumb-init ca-certificates \
  && addgroup -S nodejs -g 1001 \
  && adduser -S nodejs -u 1001
WORKDIR /app
COPY --from=dependencies --chown=nodejs:nodejs /app/node_modules ./node_modules
COPY --from=builder --chown=nodejs:nodejs /app/dist ./dist
COPY --from=builder --chown=nodejs:nodejs /app/assets ./assets
COPY --chown=nodejs:nodejs package*.json ./
USER nodejs
ENV NODE_ENV=production
EXPOSE 4200
ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "dist/src/main.js"]

FROM node:22-alpine AS migration
RUN apk add --no-cache dumb-init ca-certificates
WORKDIR /app
COPY --from=builder --chown=node:node /app/node_modules ./node_modules
COPY --from=builder --chown=node:node /app/prisma ./prisma
COPY --from=builder --chown=node:node /app/prisma.config.ts ./prisma.config.ts
COPY --chown=node:node package*.json ./
USER node
ENV NODE_ENV=production
ENTRYPOINT ["dumb-init", "--"]
CMD ["npm", "run", "prisma:deploy"]

FROM node:22-alpine AS development
RUN apk add --no-cache dumb-init ca-certificates
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run prisma:generate
EXPOSE 4200
ENTRYPOINT ["dumb-init", "--"]
CMD ["npm", "run", "start:dev"]
