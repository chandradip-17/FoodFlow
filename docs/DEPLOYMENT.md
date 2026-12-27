# Deployment

FoodFlow is a standard Next.js server plus a Postgres database. The public demo runs on Vercel with a Neon database.

## 1. Database

Create a Neon project, or any Postgres 14 or newer. Copy the **direct** connection string. Live updates need `LISTEN`, which connection poolers do not support: on Neon turn off "Connection pooling" so the host has no `-pooler`, on Supabase use port 5432, not 6543.

```bash
DATABASE_URL="postgres://..." npm run db:migrate
```

This creates the tables, the roles and row level security. Vercel does not run migrations, so run it again **before** pushing any change that adds a file to `drizzle/`.

## 2. Host

| Host | Notes |
|---|---|
| A long-running Node server (Railway, Render, Fly.io, a VPS) | Best fit. Live updates hold one open connection per visible tab. |
| Vercel | Used by the public demo. Live connections end after under five minutes because of the function time limit; the browser reconnects and refreshes by itself. Every running instance holds up to six database connections. Set `regions` in `vercel.json` to the one nearest the database (`cle1` is next to Neon `us-east-2`). |

Do not use the embedded database on a host: it needs a permanent disk and a single process.

Build with `npm run build` and start with `npm start`. Point the health check at `/api/health`.

## 3. Settings

| Set | To |
|---|---|
| `DATABASE_URL` | The direct connection string |
| `APP_URL` | The public `https://` address |
| `DEMO_MODE` | Leave unset for real use |
| `RAZORPAY_*` | Without them, only cash on delivery is offered |
| `SUPABASE_*` | Optional. A public bucket named `menu-images`, for photos. Without it they are stored in the database. |
| `RESEND_API_KEY`, `EMAIL_FROM` | Without them, nobody can reset a password |
| `AI_PROVIDER`, `AI_API_KEY` | Optional. MealMate uses its rules without them. |

Keep every key on the server. None is read by the browser except the Razorpay key id, which is public by design.

In Razorpay, add a webhook to `https://your-domain/api/payments/webhook` and use its secret for `RAZORPAY_WEBHOOK_SECRET`.

## 4. First administrator

There is no public way to become an administrator. Sign up on the site as a customer, then run this where `DATABASE_URL` is set:

```bash
npm run db:admin -- you@example.com
```

## Hosting a public demo

Set `DEMO_MODE=true` and use a separate, empty database. It fills itself on first load. Anyone who visits can sign in to all four roles and reset the data, so never point a demo at a real database. This includes accounts visitors create: whoever opens the admin demo can see them.

## Before taking real orders

- Put the app behind a proxy that overwrites `X-Forwarded-For`. Rate limits use it, and a visitor could otherwise fake it.
- Replace the Unsplash photos and the OpenStreetMap tile server, which is not meant for heavy commercial traffic.
- Run a test payment, a failed payment and a refund in Razorpay test mode.
- Turn on database backups.
