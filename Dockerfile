FROM node:26-slim
ENV NODE_ENV=production PORT=3000 DB_PATH=/app/data/stampdoc.db
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY server ./server
COPY public ./public
# El volumen hereda este dueño al crearse por primera vez.
RUN mkdir data && chown node:node data
USER node
EXPOSE 3000
CMD ["node", "server/index.js"]
