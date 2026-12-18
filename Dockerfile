FROM node:22-bookworm-slim
WORKDIR /uygulama
ENV NEXT_TELEMETRY_DISABLED=1
# Göçleri scripts/goc.ts uyguladığı için Prisma'nın ek motoru indirilmez.
ENV PRISMA_SCHEMA_ENGINE_BINARY=/bin/true

COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev && mkdir -p /veri && chown -R node:node /veri .next

USER node
ENV NODE_ENV=production
EXPOSE 3000
CMD ["sh", "scripts/baslat.sh"]
