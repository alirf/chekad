# syntax=docker/dockerfile:1.7

FROM node:26-alpine

ARG APP_ENV=development
ARG PUBLIC_SITE_ORIGIN=http://localhost:8080

ENV APP_ENV=$APP_ENV \
    PUBLIC_SITE_ORIGIN=$PUBLIC_SITE_ORIGIN

WORKDIR /app

COPY package.json package-lock.json ./

RUN --mount=type=cache,target=/root/.npm \
    npm ci

COPY . .

RUN npm run build

EXPOSE 3000

CMD ["npm", "start"]
