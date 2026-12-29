FROM node:24-alpine
WORKDIR /app
COPY build.cjs server.cjs ./
COPY src/ ./src/
RUN node build.cjs
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8080
USER node
EXPOSE 8080
CMD ["node", "server.cjs"]
