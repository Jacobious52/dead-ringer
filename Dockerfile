FROM node:24-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts --omit=dev --no-audit --no-fund
COPY build.cjs server.cjs version.cjs ./
COPY src/ ./src/
COPY sfx/*.mp3 ./sfx/
COPY music/ ./music/
ARG BUILD_COMMIT
RUN node build.cjs --hosted
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8080
USER node
EXPOSE 8080
CMD ["node", "server.cjs"]
