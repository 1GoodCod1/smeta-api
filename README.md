# Smeta API

Public, stateless estimate-calculation API extracted from `companii-api`. It has no authentication, database, cookies, customer profiles, or estimate persistence.

## Commands

```bash
npm install
npm run start:dev
npm test
npm run build
```

The local API runs at `http://localhost:4200/api/v1`.

## Docker environments

Development and production are intentionally separate projects. They use different
Compose project names, container names, environment files, ports, and Docker networks.

Create the shared development network once, then start the API in watch mode:

```bash
docker network create smeta-dev-shared
npm run docker:dev:up
```

Development uses `smeta-api-dev-stack`, container `smeta-api-dev`, host port `4200`,
and network `smeta-dev-shared`. Its settings live in `.env.docker`.

Production is started separately:

```bash
docker network create smeta-prod-shared
npm run docker:prod:up
```

Production uses `smeta-api-prod-stack`, container `smeta-api-prod`, host port `4201`,
and network `smeta-prod-shared`. Starting or stopping one environment does not affect
the other. Use `npm run docker:dev:down` or `npm run docker:prod:down` explicitly.

This stateless service has no database schema, Prisma Client, or migrations.

## Endpoints

- `GET /health` - service health
- `GET /categories?lang=ru|ro` - public category catalog
- `GET /categories/:slug?lang=ru|ro` - localized blueprint and defaults
- `POST /calculate` - stateless calculation

`POST /calculate` accepts a category, diagnostic values, an optional 2D room plan, and calculation modifiers. Bodies are capped at 96 KB, DTO fields are allow-listed, nested input is bounded and sanitized, and calculation calls are rate-limited.

## Source ownership

The pricing blueprints and calculation helpers were copied into this service so it can be deployed independently. Future pricing changes should be made here or moved into a separately versioned shared package; do not import runtime files from `companii-api`.
