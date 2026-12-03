FROM node:22-bookworm-slim AS dependencies
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM dependencies AS build
COPY . .
RUN npm run build

FROM node:22-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/package.json /app/package-lock.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/public ./public
COPY --from=build /app/.openai ./.openai
COPY --from=build /app/wrangler.jsonc ./wrangler.jsonc
EXPOSE 3000
CMD ["npx", "wrangler", "dev", "--local", "--ip", "0.0.0.0", "--port", "3000", "--show-interactive-dev-session=false"]
