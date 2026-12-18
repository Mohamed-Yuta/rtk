FROM node:22-bookworm-slim AS dependances

WORKDIR /application

COPY package.json package-lock.json ./
RUN npm install --no-audit --no-fund

FROM node:22-bookworm-slim AS construction

WORKDIR /application

ENV NEXT_TELEMETRY_DISABLED=1

COPY --from=dependances /application/node_modules ./node_modules
COPY . .
RUN npm run compiler

FROM node:22-bookworm-slim AS production

WORKDIR /application

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

COPY --from=construction /application/package.json ./package.json
COPY --from=construction /application/package-lock.json ./package-lock.json
COPY --from=construction /application/next.config.ts ./next.config.ts
COPY --from=construction /application/node_modules ./node_modules
COPY --from=construction /application/public ./public
COPY --from=construction /application/.next ./.next

EXPOSE 3000

CMD ["npm", "run", "servir"]
