FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY index.html ./
COPY src ./src
COPY public ./public
COPY scripts/build.mjs ./scripts/build.mjs
RUN npm run build

FROM node:24-alpine
ENV NODE_ENV=production HOST=0.0.0.0 PORT=5173
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev && mkdir .data && chown node:node .data
COPY server ./server
COPY --from=build /app/dist ./dist
USER node
EXPOSE 5173
CMD ["npm", "start"]
