# LifeLink – Blood Donation Application | Server

REST API for **LifeLink**, a blood donation platform that connects voluntary
donors with people who need blood. This repository contains the Express +
MongoDB backend built with a strict modular pattern (routes → controllers →
services → models).

> Repository: [github.com/ahnaf-ahmed24/blood-donation-server](https://github.com/ahnaf-ahmed24/blood-donation-server)
> Client repository: [github.com/ahnaf-ahmed24/blood-donation-client](https://github.com/ahnaf-ahmed24/blood-donation-client)
> Live API: **https://lifelink-api.vercel.app/api** — client: **https://lifelink-blood-donation-app.vercel.app**

## Purpose

- Expose every private data API behind **JWT + role based authorization**
  (donor / volunteer / admin)
- Store donation requests, funding contributions, contact messages and the
  user directory in MongoDB
- Aggregate dashboard statistics and chart data for the admin & volunteer home
- Power the AI blood-donation chatbot and the Stripe funding flow

## Tech stack

| Concern | Choice |
| --- | --- |
| Runtime | Node.js 20+ |
| Framework | Express 4 (modular pattern) |
| Language | TypeScript (strict) |
| Database | MongoDB via Mongoose |
| Auth | JWT (`jsonwebtoken`) verified with role claims |
| Payments | Stripe PaymentIntents |
| Chatbot | OpenAI-compatible LLM + curated knowledge base fallback |
| Testing | Dependency-free API smoke test (`src/tests/smoke.ts`) |

## Getting started

```bash
# 1. install dependencies
npm install

# 2. configure the environment
cp .env.example .env        # then edit the values

# 3. start MongoDB – pick ONE option
npm run mongo:local         # (a) bundled persistent local MongoDB on :27017
# or set MONGODB_URI to your Atlas cluster in .env

# 4. (optional) load demo donation requests + funding rows
npm run seed

# 5. run the API in watch mode
npm run dev                 # → http://localhost:5001
```

### Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the API with hot reload (tsx) |
| `npm run build` | Compile TypeScript to `dist/` |
| `npm start` | Run the compiled production build |
| `npm run typecheck` | Strict `tsc --noEmit` check |
| `npm run test:api` | End-to-end API smoke test (server must be running) |
| `npm run seed` | Insert demo requests & fundings (`-- --force` to re-seed) |
| `npm run make-admin -- --email=you@example.com` | Promote an account to admin from the database |
| `npm run mongo:local` | Boot a persistent local MongoDB (no Atlas needed) |

## Environment variables

| Key | Required | Description |
| --- | --- | --- |
| `PORT` | no (5001) | Port the API listens on |
| `MONGODB_URI` | **yes** | MongoDB connection string – never commit the real value |
| `JWT_SECRET` | **yes** | Shared secret; **must match `JWT_SECRET` in the client** |
| `JWT_EXPIRES_IN` | no (7d) | Access-token lifetime |
| `CLIENT_URL` | yes | Frontend origin allowed by CORS |
| `CORS_ORIGINS` | yes | Extra comma-separated allowed origins (add the live site URL) |
| `STRIPE_SECRET_KEY` | no | Stripe secret key – falls back to demo checkout when empty |
| `STRIPE_CURRENCY` | no (usd) | Currency used for funding |
| `AI_API_KEY` | no | OpenAI-compatible key; empty → knowledge-base answers |
| `AI_BASE_URL` / `AI_MODEL` | no | Any OpenAI compatible endpoint & model |

## API reference

Base URL: `/api`

### Public
| Method | Path | Notes |
| --- | --- | --- |
| GET | `/health` | Liveness + DB state |
| GET | `/donation-requests/public` | Pending requests only (`page`, `limit`, `bloodGroup`) |
| GET | `/users/search` | Donor directory (`bloodGroup`, `district`, `upazila`) |
| POST | `/contact` | Contact-us form |
| POST | `/chatbot/chat` | AI blood-donation assistant (rate limited) |

### Private (require `Authorization: Bearer <jwt>`)
| Method | Path | Access |
| --- | --- | --- |
| GET / PATCH | `/users/me` | any signed-in user (email is never editable) |
| GET | `/users?status=&page=` | admin |
| PATCH | `/users/:id` | admin – block / unblock / make volunteer / make admin |
| GET | `/donation-requests/mine` | own requests (`status`, `page`, `limit`) |
| GET | `/donation-requests/recent` | own 3 most recent requests |
| GET | `/donation-requests/all` | admin & volunteer – every request |
| POST | `/donation-requests` | **active** users only |
| GET / PATCH / DELETE | `/donation-requests/:id` | owner or admin |
| PATCH | `/donation-requests/:id/status` | role-aware transition rules |
| POST | `/donation-requests/:id/donate` | pending → inprogress + donor info |
| GET | `/fundings` | funding history |
| POST | `/fundings/checkout` | create Stripe PaymentIntent (or demo session) |
| POST | `/fundings` | record a confirmed contribution |
| GET | `/fundings/summary` | admin & volunteer – total raised |
| GET | `/stats/overview` | admin & volunteer – stat cards + chart series |

### Status transition rules

| Actor | Allowed |
| --- | --- |
| admin | any request, any status |
| volunteer | any request, any status (their only write on the shared page) |
| donor | **own** request only, and only `inprogress → done \| canceled` |

## Testing

```bash
npm run dev          # terminal 1
npm run test:api     # terminal 2  →  ✅ 41 passed  ❌ 0 failed
```

## Deployment

Both apps deploy to **Vercel** — `vercel.json` pins `framework: express` and
`regions: ["iad1"]` so the API runs next to the Atlas cluster.

1. Create an **Atlas** cluster and put its connection string in `MONGODB_URI`.
   A non-SRV URI must carry `tls=true`; Atlas rejects plaintext handshakes.
2. Deploy this folder to Vercel:
   - root directory `server/`
   - build command: `npm install && npm run build`
   - start command: `npm start`
3. Set every variable from the table above, especially:
   - `CORS_ORIGINS=https://lifelink-blood-donation-app.vercel.app`
   - `JWT_SECRET` = the same value used by the client
4. Smoke-check `https://lifelink-api.vercel.app/api/health` – it must return
   `{"success":true,...,"database":"connected"}` with no CORS / 404 / 504 errors.

## Making an account an admin

Registration always creates a **donor**. To promote someone:

```bash
npm run make-admin -- --email=donor@example.com            # → role: admin
npm run make-admin -- --list                               # inspect accounts
```

…or straight from the database:

```js
db.user.updateOne({ email: "donor@example.com" }, { $set: { role: "admin" } })
```

## License

MIT
