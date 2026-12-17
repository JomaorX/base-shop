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
# pg_dump y pg_restore para las copias de seguridad. La versión de Alpine (17 o más) puede copiar
# una base de datos 16; las diferencias menores al restaurar ya las tolera copias.mjs.
RUN apk add --no-cache postgresql-client && pg_dump --version
COPY --from=build /app/.medusa/server ./
COPY --from=build /app/demo ./demo
COPY --from=build /app/copias ./copias
RUN npm ci --omit=dev
EXPOSE 9000
# Aplica migraciones (y, la primera vez, los datos iniciales) y arranca.
CMD ["sh", "-c", "npx medusa db:migrate && npx medusa start"]
