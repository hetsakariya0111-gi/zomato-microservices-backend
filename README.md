# Zomato Microservices Backend

A Zomato-style food-delivery backend built as **4 independent Node.js services** that talk to each
other over **RabbitMQ (fanout exchange)** and store data in **PostgreSQL**. A single Express
**API Gateway** fronts all three microservices.

---

## Architecture

```
                        ┌──────────────────────────────┐
        Client  ───────▶│        API Gateway :4000      │
                        └───────────────┬──────────────┘
              ┌─────────────────────────┼─────────────────────────┐
              ▼                         ▼                         ▼
   ┌────────────────────┐   ┌────────────────────┐   ┌────────────────────┐
   │ User-Order :5001   │   │ Restaurant :5002   │   │ Delivery  :5003    │
   │ zomato_users       │   │ zomato_restaurants │   │ zomato_deliveries  │
   │ (users, orders)    │   │ (restaurants,foods)│   │ (deliveries)       │
   │ JWT auth           │   │                    │   │ JWT auth           │
   └─────────┬──────────┘   └─────────▲──────────┘   └─────────▲──────────┘
             │ publish                │ consume                │ consume
             └────────▶ order_exchange (fanout, durable) ──────┘
                         ├── restaurant_order_queue
                         └── delivery_order_queue
```

- **user-order-service** publishes `order.created` / `order.cancelled` to a **fanout** exchange.
- Every bound queue receives a copy — so the restaurant and delivery services both react to the
  same event without knowing about each other.

---

## Tech Stack

| Concern        | Choice                                                    |
| -------------- | --------------------------------------------------------- |
| Runtime        | Node.js (CommonJS)                                        |
| HTTP           | Express v5                                                |
| Database       | PostgreSQL via `pg`                                       |
| Auth           | JWT (`jsonwebtoken`) + `bcryptjs`                         |
| Messaging      | RabbitMQ via `amqplib` (fanout exchange)                  |
| Gateway        | `http-proxy-middleware`                                   |
| Dev runner     | `concurrently` + `node --watch`                           |

---

## Folder Structure

```text
zomato-microservices-backend/
├── package.json                 # root: install:all + dev scripts
├── render.yaml                  # Render Blueprint (deploy all 4 services)
├── .gitignore
├── api-gateway/
│   ├── package.json
│   ├── .env
│   └── src/server.js
└── services/
    ├── user-order-service/
    │   └── src/{config, middleware, rabbitmq, controllers, routes, server.js}
    ├── restaurant-service/
    │   └── src/{config, rabbitmq, controllers, routes, server.js}
    └── delivery-service/
        └── src/{config, middleware, rabbitmq, controllers, routes, server.js}
```

---

## Prerequisites

- Node.js 18+
- PostgreSQL running locally (or a cloud instance such as Neon)
- RabbitMQ (local, or a free CloudAMQP instance)

---

## Local Setup

1. **Install dependencies** (installs in root + all 4 apps):

   ```bash
   npm run install:all
   ```

2. **Create the three databases**:

   ```sql
   CREATE DATABASE zomato_users;
   CREATE DATABASE zomato_restaurants;
   CREATE DATABASE zomato_deliveries;
   ```

3. **Configure environment files.** Each service reads its own `.env`:

   | File | Purpose |
   | ---- | ------- |
   | `api-gateway/.env` | downstream service URLs |
   | `services/user-order-service/.env` | DB `zomato_users`, `JWT_SECRET`, `RABBITMQ_URL` |
   | `services/restaurant-service/.env` | DB `zomato_restaurants`, `RABBITMQ_URL` |
   | `services/delivery-service/.env` | DB `zomato_deliveries`, `JWT_SECRET`, `RABBITMQ_URL` |

   Common variables:

   ```ini
   DB_NAME=zomato_users
   DB_USER=postgres
   DB_PASSWORD=postgres
   DB_HOST=localhost
   DB_PORT=5432
   JWT_SECRET=my_super_secret_key
   RABBITMQ_URL=amqp://localhost:5672
   ```

   > `JWT_SECRET` must be identical in `user-order-service` and `delivery-service`,
   > because the delivery service verifies tokens issued by the user-order service.

4. **Run everything** from the project root:

   ```bash
   npm run dev
   ```

   This starts all four apps with a single `concurrently` command:

   | Service | URL |
   | ------- | --- |
   | API Gateway | http://localhost:4000 |
   | User-Order | http://localhost:5001 |
   | Restaurant | http://localhost:5002 |
   | Delivery | http://localhost:5003 |

Tables and the RabbitMQ exchange/queues are **created automatically on startup** — no manual
migration or queue setup is required.

---

## API Reference

All routes are called through the **API Gateway** (`http://localhost:4000`).
🔒 = requires header `Authorization: Bearer <token>`.

### Health

| Method | Path | Response |
| ------ | ---- | -------- |
| GET | `/health` | `{ "service": "api-gateway", "status": "OK" }` |

### Auth (user-order-service)

| Method | Path | Body | Response |
| ------ | ---- | ---- | -------- |
| POST | `/api/auth/register` | `{ name, email, password }` | `201 { user: { id, name, email, created_at } }` · `409` if email exists |
| POST | `/api/auth/login` | `{ email, password }` | `200 { token, user: { id, name, email } }` · `401` if invalid |

The token payload is `{ id, email }` and expires in **1 day**.

### Orders (user-order-service) 🔒

| Method | Path | Body | Response / Effect |
| ------ | ---- | ---- | ----------------- |
| POST | `/api/orders` | `{ restaurantId, items: [], totalAmount, deliveryAddress }` | `201 { order }` (status `PLACED`) → publishes `order.created` |
| GET | `/api/orders` | — | `200 { count, orders: [] }` |
| GET | `/api/orders/:id` | — | `200 { order }` · `404` |
| PATCH | `/api/orders/:id/cancel` | — | `200 { order }` (status `CANCELLED`, only from `PLACED`) → publishes `order.cancelled` |

### Restaurants & Foods (restaurant-service, public)

| Method | Path | Body | Response |
| ------ | ---- | ---- | -------- |
| POST | `/api/restaurants` | `{ name, address }` | `201 { restaurant }` |
| GET | `/api/restaurants` | — | `200 { count, restaurants: [] }` |
| GET | `/api/restaurants/:id` | — | `200 { restaurant, foods: [] }` · `404` |
| POST | `/api/restaurants/:restaurantId/foods` | `{ name, price }` | `201 { food }` · `404` if restaurant missing |
| GET | `/api/restaurants/:restaurantId/foods` | — | `200 { count, foods: [] }` |

### Deliveries (delivery-service) 🔒

| Method | Path | Body | Response |
| ------ | ---- | ---- | -------- |
| GET | `/api/deliveries/order/:orderId` | — | `200 { delivery }` · `404` |
| PATCH | `/api/deliveries/order/:orderId/status` | `{ status }` | `200 { delivery }` |

Allowed `status` values: `ASSIGNED`, `PICKED_UP`, `ON_THE_WAY`, `DELIVERED`.

---

## RabbitMQ Events

| Item | Value |
| ---- | ----- |
| Exchange | `order_exchange` (type `fanout`, durable) |
| Queues | `restaurant_order_queue`, `delivery_order_queue` |

```jsonc
// order.created
{ "type": "order.created", "orderId": 1, "userId": 2, "restaurantId": "1",
  "items": [{ "name": "Pizza", "qty": 2 }], "totalAmount": 499,
  "deliveryAddress": "Ahmedabad" }

// order.cancelled
{ "type": "order.cancelled", "orderId": 1, "userId": 2, "restaurantId": "1" }
```

On `order.created` the delivery service auto-inserts a delivery row (rider assigned).
On `order.cancelled` it marks that delivery `CANCELLED`.

---

## Deployment (free stack)

Recommended free services:

| Component | Provider |
| --------- | -------- |
| 4 Node services | **Render** (free web services) |
| PostgreSQL | **Neon** (free) |
| RabbitMQ | **CloudAMQP** (free "Little Lemur") |

### 1. PostgreSQL on Neon

1. Create a Neon project.
2. Create three databases: `zomato_users`, `zomato_restaurants`, `zomato_deliveries`.
3. Note the **host**, **user** and **password** from the Neon dashboard.

### 2. RabbitMQ on CloudAMQP

1. Create a free instance.
2. Copy the **AMQP URL** (looks like `amqps://user:pass@host/vhost`).

### 3. Deploy the services on Render

**Option A — Blueprint (one click):**

1. Push this folder to GitHub.
2. In Render: **New → Blueprint**, select the repo. Render reads `render.yaml` and creates
   all four services.
3. When prompted, fill in the secret env vars (`DB_HOST`, `DB_USER`, `DB_PASSWORD`,
   `RABBITMQ_URL`, `JWT_SECRET`).

**Option B — Manual:** create four **Web Services**, one per folder, using these settings:

| Service | Root Directory | Build | Start |
| ------- | -------------- | ----- | ----- |
| api-gateway | `api-gateway` | `npm install` | `npm start` |
| user-order | `services/user-order-service` | `npm install` | `npm start` |
| restaurant | `services/restaurant-service` | `npm install` | `npm start` |
| delivery | `services/delivery-service` | `npm install` | `npm start` |

Set the same env vars you use locally (with the Neon DB values and the CloudAMQP URL).

> If you deploy from the `Work` monorepo instead of a dedicated repo, prefix each
> **Root Directory** with `Class_Work/Microservices/zomato-microservices-backend/`.

### 4. Point the gateway at the deployed services

In the **api-gateway** service env vars, set:

```ini
USER_ORDER_SERVICE_URL=https://<user-order>.onrender.com
RESTAURANT_SERVICE_URL=https://<restaurant>.onrender.com
DELIVERY_SERVICE_URL=https://<delivery>.onrender.com
```

(Render manages `PORT` automatically; the code reads `process.env.PORT`.)

---

## Smoke Test

With the stack running, exercise the full event flow through the gateway:

```bash
# 1. register + login
curl -X POST http://localhost:4000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Hets","email":"hets@example.com","password":"secret123"}'

TOKEN=$(curl -s -X POST http://localhost:4000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"hets@example.com","password":"secret123"}' | jq -r .token)

# 2. create an order (publishes order.created)
curl -X POST http://localhost:4000/api/orders \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"restaurantId":"1","items":[{"name":"Pizza","qty":2}],"totalAmount":499,"deliveryAddress":"Ahmedabad"}'

# 3. the delivery service should have auto-assigned a rider
curl http://localhost:4000/api/deliveries/order/1 -H "Authorization: Bearer $TOKEN"
```
