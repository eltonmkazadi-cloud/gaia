FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev
COPY . .
USER node
ENV GAIA_HOST=0.0.0.0 GAIA_PORT=3717
EXPOSE 3717
CMD ["node", "server.js"]
