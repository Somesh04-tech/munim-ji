# Munim Ji: Node server that serves the app and the agent API on port 3000.
FROM node:22-alpine
RUN apk add --no-cache tzdata
WORKDIR /app
ENV NODE_ENV=production PORT=3000 DATA_DIR=/app/data TZ=Asia/Kolkata
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY server ./server
COPY munim-ji.html ./
COPY public ./public
EXPOSE 3000
CMD ["node", "server/index.js"]
