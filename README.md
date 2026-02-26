# Prisma MySQL Elasticsearch Product

NestJS 11 REST API with MySQL (Prisma) as the source of truth and Elasticsearch as the search layer.

## Tech Stack

- **NestJS 11** + TypeScript
- **MySQL 8** — primary data storage (via Prisma ORM)
- **Elasticsearch 8** — search layer
- **Docker** — runs MySQL and Elasticsearch locally

---

## Getting Started

### 1. Clone & install dependencies

```bash
git clone https://github.com/your-username/prisma-mysql-elasticsearch-product.git
cd prisma-mysql-elasticsearch-product
npm install
```

### 2. Configure environment variables

Create a `.env` file at the project root

### 3. Start required containers (MySQL + Elasticsearch)

```bash
# Start MySQL and Elasticsearch in the background
docker compose up -d

# Verify containers are running
docker compose ps
```

Wait **15–20 seconds** for the services to be ready, then verify the connections:

```bash
# Check Elasticsearch
curl http://localhost:9200/_cluster/health

# Check MySQL
docker exec -it product_mysql mysql -u elgnas -p elgnas_pwd product_search
```

### 4. Run Prisma migrations

```bash
npx prisma migrate dev --name init
```

### 5. Start the application

```bash
# Development (watch mode)
npm run start:dev

# Or build and run production
npm run build
npm run start:prod
```

---

## Scripts

| Command                  | Description                |
| ------------------------ | -------------------------- |
| `npm run start:dev`      | Run main app in watch mode |
| `npm run start:worker`   | Run worker entry point     |
| `npm run build`          | Compile to `dist/`         |
| `npx prisma migrate dev` | Apply schema changes       |
| `npx prisma studio`      | Open Prisma Studio GUI     |

---

## Docker

| Service         | Container       | Port   |
| --------------- | --------------- | ------ |
| MySQL 8         | `product_mysql` | `3306` |
| Elasticsearch 8 | `product_es`    | `9200` |

```bash
# Stop containers
docker compose stop

# Stop and remove containers (keeps data volumes)
docker compose down

# Stop and remove everything including volumes (deletes all data)
docker compose down -v
```

> **Note:** Elasticsearch runs with `xpack.security.enabled=false` in local Docker.
> No API key is required. For Elastic Cloud, set `ELASTIC_API_KEY` in your `.env`.

---

## Module Map

- `src/prisma/` — `PrismaService` injected app-wide via `PrismaModule`
- `src/product/` — CRUD + search controller; uses `prisma.$transaction()` for multi-step writes
- `src/sync/` — `SyncService` fetches from MySQL, transforms, and indexes into Elasticsearch
- `src/search/` — `SearchService` owns the ES `Client`, creates indices on `onModuleInit`
- `src/worker/` — separate entry point, currently dormant (reserved for future async processing)

---

## Elasticsearch Indices

| Index         | Level | Description                                                 |
| ------------- | ----- | ----------------------------------------------------------- |
| `products_v1` | SPU   | One doc per product with aggregated options and price range |
| `products_v2` | SKU   | One doc per variant with full `attrs[]` array               |

---

## API Testing

Use [`test/api.test.http`](test/api.test.http) with the [REST Client](https://marketplace.visualstudio.com/items?itemName=humao.rest-client) VS Code extension.
