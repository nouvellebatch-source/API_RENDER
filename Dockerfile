FROM node:22-bookworm-slim
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends curl && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production PORT=3000
COPY --chown=node:node app.js package.json ./
USER node
EXPOSE 3000
CMD ["node", "app.js"]
