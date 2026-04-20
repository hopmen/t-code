FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .

# Keep immutable copy of initial uploads so runtime tmpfs /app/uploads
# can be hydrated on container start.
RUN mkdir -p /app/bootstrap-uploads && \
  if [ -d /app/uploads ]; then cp -R /app/uploads/. /app/bootstrap-uploads/; fi

EXPOSE 3000

CMD ["npm", "run", "start:dev"]
