# Étape 1 : installation des dépendances
FROM node:22.11.0-alpine3.20 AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# Étape 2 : image finale
FROM node:22.11.0-alpine3.20
WORKDIR /app
COPY --from=build /app/node_modules ./node_modules
COPY src ./src
USER node
EXPOSE 3000
HEALTHCHECK --interval=5s --timeout=3s CMD wget -q --spider http://127.0.0.1:3000/health || exit 1
CMD ["node", "src/server.js"]
