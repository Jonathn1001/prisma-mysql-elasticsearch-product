# Project Guidelines

## Architecture

NestJS 11 + TypeScript REST API with MySQL (Prisma) as the source of truth and Elasticsearch Cloud as the search layer.

**Module map:**
- `src/prisma/` — `PrismaService` extends `PrismaClient`, injected app-wide via `PrismaModule`
- `src/product/` — CRUD + search controller; `ProductService` uses `prisma.$transaction()` for all multi-step writes then calls `SyncService` fire-and-forget
- `src/sync/` — `SyncService` fetches from MySQL, transforms, and indexes into ES; replaces the previously sketched RabbitMQ worker
- `src/search/` — `SearchService` owns the ES `Client`, creates indices on `onModuleInit`, exposes query helpers
- `src/worker/` — separate entry point (`nest start --entryFile worker`), currently dormant; kept for future async processing

**Data model (see `prisma/schema.prisma`):**
- `Product` (SPU) → many `ProductVariant` (SKU)
- `Option` (e.g., "Color") → many `OptionValue` (e.g., "Red")
- `ProductVariantOptionValue` is the explicit join table; composite PK `[productVariantId, optionValueId]`

**Two ES indices:**
- `products` — SPU-level (one doc per product with aggregated options/price range)
- `products_v2` — SKU-level (one doc per variant with full `attrs[]`)

## Code Style

- TypeScript strict mode; `tsconfig.json` at root
- DTOs live in `src/<module>/dto/`; use `class-validator` decorators + `@Type()` from `class-transformer` for nested objects (see [`src/product/dto/create-product.dto.ts`](../src/product/dto/create-product.dto.ts))
- Services use `private readonly logger = new Logger(ServiceName.name)` for structured logging
- Code comments are written in Vietnamese — keep this convention when adding inline comments

## Build and Test

```bash
npm i
npx prisma migrate dev --name <migration_name>   # apply schema changes
npm run start:dev                                 # main app (watch mode)
npm run start:worker                             # worker entry point
npm run build                                    # compile to dist/
```

Manual API tests: [`test/api.test.http`](../test/api.test.http) (REST Client format)

## Project Conventions

- **Prisma client is generated to `generated/prisma/`**, not the default `node_modules/@prisma/client`. Import from `generated/prisma/client`, e.g.:
  ```ts
  import { PrismaClient } from 'generated/prisma/client';
  ```
- **Upsert pattern for Options/OptionValues** — always use `tx.option.upsert` / `tx.optionValue.upsert` with the composite unique key `optionId_value` to avoid duplicates across products
- **`ConfigModule.forRoot({ isGlobal: true })`** is set in `AppModule`; inject `ConfigService` directly without re-importing the module
- RabbitMQ (`@golevelup/nestjs-rabbitmq`) is installed but commented out; `SyncService` is the in-process replacement — do not re-introduce AMQP without discussion

## Integration Points

- **MySQL**: connection via `DATABASE_URL` env var (Prisma datasource)
- **Elasticsearch Cloud**: `ELASTIC_ENDPOINT` + `ELASTIC_API_KEY` env vars (currently hardcoded in `SearchService` — move to config before production)
- **Prisma migrations**: stored in `prisma/migrations/`; run `prisma migrate dev` during development, `prisma migrate deploy` in CI/prod

## Security

- Elasticsearch credentials are hardcoded in [`src/search/search.service.ts`](../src/search/search.service.ts) — must be moved to environment variables via `ConfigService` before any deployment
- No authentication middleware is present; add guards before exposing endpoints publicly
