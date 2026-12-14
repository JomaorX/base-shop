# Backend de Medusa para producción (servidor + panel de administración).
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npx medusa build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production MEDUSA_DISABLE_TELEMETRY=true
COPY --from=build /app/.medusa/server ./
COPY --from=build /app/demo ./demo
RUN npm ci --omit=dev
EXPOSE 9000
# Aplica migraciones (y, la primera vez, los datos iniciales) y arranca.
CMD ["sh", "-c", "npx medusa db:migrate && npx medusa start"]
