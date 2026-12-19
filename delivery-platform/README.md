# Kwality Delivery Partner (Rider) App & Dispatch Platform

Full-stack **Delivery Partner PWA + Express/Socket.io Dispatch Backend** for **Kwality Indian Cuisine & Ice Cream, Bakersfield, CA** (`kwalitybakersfield.com`).

## Pickup Branches (Only Two)
1. **California Ave**: `5625 California Ave, Suite 200, Bakersfield, CA 93309` • `+1 661-447-4088` • `11:00 AM – 10:00 PM PT`
2. **Panama Lane**: `3541 Panama Ln #100, Bakersfield, CA 93313` • `+1 661-501-1317` • `11:00 AM – 10:30 PM PT`

## Folder Structure
```text
delivery-platform/
├── docker-compose.yml              # PostgreSQL 16 + Redis 7
├── README.md
├── backend/                        # Node.js + Express + Socket.io + PG + Redis
│   ├── migrations/001_init.sql     # Complete schema (10 tables + enums + indexes)
│   ├── .env.example
│   ├── package.json
│   ├── tsconfig.json
│   └── src/
│       ├── config/
│       │   ├── env.ts              # Environment configuration
│       │   └── dispatchConfig.ts   # Weights w1..w5, cold-chain, batching, settlement, hours
│       ├── db/
│       │   ├── pool.ts             # PostgreSQL pool
│       │   └── redis.ts            # Redis GEO live locations + 30s offer TTL timers
│       ├── types/domain.ts
│       ├── utils/
│       │   ├── geo.ts              # Haversine miles/meters, America/Los_Angeles hours
│       │   └── auth.ts             # JWT + integration API key + admin key middleware
│       ├── services/
│       │   ├── coldChain.ts        # HOT / COLD / AMBIENT classification & melt penalty
│       │   ├── prediction.ts       # ML-ready prep time, OSRM/haversine travel, accept probability
│       │   ├── hungarian.ts        # Exact O(n^3) Kuhn-Munkres rectangular min-cost assignment
│       │   ├── stateMachine.ts     # Strict backend-only order state transitions
│       │   ├── batching.ts         # Same-branch 2-order batching with cold-chain enforcement
│       │   ├── supply.ts           # Per-branch demand/supply surge multiplier
│       │   ├── settlement.ts       # Payout breakdown (KWALITY10 never reduces rider payout)
│       │   ├── locationService.ts  # 5s GPS ingestion + impossible-jump rejection
│       │   ├── orderRepo.ts        # PG queries & hydrators
│       │   ├── orderCreator.ts     # Shared inbound order ingestion
│       │   ├── dispatchEngine.ts   # 10s dispatch tick, Redis TTL offers, retry bump
│       │   └── seed.ts             # Nominatim geocoding (2 branches), 10 riders, 30 items, 20 orders
│       ├── routes/
│       │   ├── auth.ts             # POST /auth/otp/send, /auth/otp/verify
│       │   ├── rider.ts            # GET /rider/me, POST /status, POST /location, GET /active, /earnings
│       │   ├── orders.ts           # GET /orders/:id, reached-restaurant (100m), pickup, reached-customer, deliver
│       │   ├── integrations.ts     # POST /api/integrations/orders (API-key protected)
│       │   └── admin.ts            # POST /admin/orders, /dispatch/run, GET /dispatch/debug, /riders/live
│       ├── scripts/
│       │   ├── runMigration.ts
│       │   └── testDispatch.ts     # Standalone 5-order × 3-rider Hungarian verification script
│       ├── socket.ts               # Socket.io JWT server (offer:new/accept/reject/expired, order:status)
│       └── server.ts               # Express + Socket.io bootstrap & timers
└── frontend/                       # Next.js (App Router) + Tailwind Mobile-First PWA (Capacitor-ready)
    ├── capacitor.config.ts         # Native Android/iOS wrapper config
    ├── next.config.ts
    ├── postcss.config.mjs
    ├── public/
    │   ├── manifest.json
    │   ├── sw.js
    │   └── icons/icon.svg
    └── src/
        ├── theme/tokens.ts         # SINGLE file for all saffron/maroon/cream brand tokens
        ├── types/domain.ts
        ├── lib/
        │   ├── api.ts
        │   └── socket.ts
        ├── hooks/useRiderSession.tsx
        ├── components/
        │   ├── AppShell.tsx
        │   ├── IncomingOfferModal.tsx
        │   ├── RouteMap.tsx        # Leaflet + OpenStreetMap + OSRM polyline + 100m geofence
        │   ├── CountdownRing.tsx   # 30s offer ring, melt countdown, waiting timer
        │   ├── TempBadges.tsx      # HOT/COLD/MIXED badges & cold-chain alerts
        │   └── PwaRegistrar.tsx
        └── app/
            ├── layout.tsx
            ├── globals.css
            ├── page.tsx
            ├── login/page.tsx
            ├── home/page.tsx
            ├── earnings/page.tsx
            ├── admin/page.tsx
            └── orders/[id]/
                ├── navigate-branch/page.tsx
                ├── pickup/page.tsx
                ├── navigate-customer/page.tsx
                └── deliver/page.tsx
```

## Quick Start (Local)

### 1. Start PostgreSQL + Redis
```bash
cd delivery-platform
docker compose up -d
```

### 2. Run Backend Migration, Seed (Nominatim Geocoding), & Server
```bash
cd backend
cp .env.example .env
pnpm install --ignore-workspace
pnpm run migrate
pnpm run seed       # Geocodes 5625 California Ave & 3541 Panama Ln via Nominatim
pnpm run dev        # http://localhost:4000
```

> **Off-hours local testing**: Set `ALLOW_OFF_HOURS_DEV=true` in `backend/.env` if testing outside `11:00 AM – 10:30 PM PT`.

### 3. Run the Standalone Dispatch Verification Script (No DB/Redis Needed)
```bash
cd backend
pnpm run test:dispatch
```
Prints the full 3×5 cost matrix, cold-chain melt risk & missing thermal-bag penalties, same-branch batching checks, optimal Hungarian matching, surge multiplier, and `KWALITY10` payout invariance verification.

### 4. Run Rider PWA + Admin Dispatch Console
```bash
cd ../frontend
cp .env.example .env.local
pnpm install --ignore-workspace
pnpm run dev        # http://localhost:3001
```
- **Rider Login** (`http://localhost:3001/login`): Use `+16615550101` (Arjun, Cal Ave) or `+16615550106` (Gurpreet, Panama Ln) with dev OTP **`123456`**.
- **Owner / Admin Debug Console** (`http://localhost:3001/admin`): View live Leaflet fleet map, surge counters, Hungarian cost matrix, inject fake HOT/COLD/MIXED orders, and inspect GPS jump anomalies.

## Website / Customer App Integration (`POST /api/integrations/orders`)
When `kwalitybakersfield.com/order` confirms a paid delivery order, POST to:
```bash
curl -X POST http://localhost:4000/api/integrations/orders \
  -H "Content-Type: application/json" \
  -H "x-api-key: kwality-web-integration-dev-key" \
  -d '{
    "externalOrderRef": "KW-WEB-10042",
    "branchId": "california-ave",
    "customer": { "fullName": "Asha Mehta", "phone": "+1 661-555-8821" },
    "dropAddress": "5800 Stockdale Hwy, Bakersfield, CA 93309",
    "dropLat": 35.3541,
    "dropLng": -119.0762,
    "promoCode": "KWALITY10",
    "tipUsd": 5.50,
    "items": [
      { "menuItemId": "shahi-paneer", "name": "Shahi Paneer", "category": "North Indian", "quantity": 1, "unitPriceUsd": 16.99 },
      { "menuItemId": "badshah-falooda", "name": "Badshah Falooda", "category": "Ice Creams, Kulfi & Falooda", "quantity": 1, "unitPriceUsd": 9.99 }
    ]
  }'
```

## Wrapping with Capacitor (Android / iOS)
```bash
cd delivery-platform/frontend
npm install @capacitor/core @capacitor/cli @capacitor/android @capacitor/ios
npx cap init "Kwality Rider" "com.kwalitybakersfield.rider"
npx cap add android
npx cap add ios
npx cap sync
```
Configure `capacitor.config.ts` `server.url` to your deployed HTTPS frontend URL (or export statically with `output: 'export'` when bundling offline assets).
