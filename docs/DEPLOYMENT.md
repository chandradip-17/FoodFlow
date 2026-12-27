# Deployment

FoodFlow is a standard Next.js server plus a Postgres database. These steps have been checked up to a local production build. They have not been run against hosted services yet, so try them on a staging copy first.

## 1. Database

Create a Supabase project, or any Postgres 14 or newer. Copy the **session** connection string (port 5432). The transaction pooler on port 6543 cannot `LISTEN`, which live updates need.

```bash
DATABASE_URL="postgres://..." npm run db:migrate
```

This creates the tables, the roles and row level security.

## 2. Host

| Host | Notes |
|---|---|
| A long-running Node server (Railway, Render, Fly.io, a VPS) | Best fit. Live updates hold one open connection per visible tab. |
| Vercel | Works in principle. Functions have a time limit, so live connections are cut and the browser reconnects and refreshes by itself. Every running instance holds database connections. |

Do not use the embedded database on a host: it needs a permanent disk and a single process.

Build with `npm run build` and start with `npm start`. Point the health check at `/api/health`.

## 3. Settings

| Set | To |
|---|---|
| `DATABASE_URL` | The session connection string |
| `APP_URL` | The public `https://` address |
| `DEMO_MODE` | Leave unset for real use |
| `RAZORPAY_*` | Without them, only cash on delivery is offered |
| `SUPABASE_*` | A public bucket named `menu-images`, for photos |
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

Set `DEMO_MODE=true` and use a separate, empty database. It fills itself on first load. Anyone who visits can sign in to all four roles and reset the data, so never point a demo at a real database.

## Before taking real orders

- Put the app behind a proxy that overwrites `X-Forwarded-For`. Rate limits use it, and a visitor could otherwise fake it.
- Replace the Unsplash photos and the OpenStreetMap tile server, which is not meant for heavy commercial traffic.
- Run a test payment, a failed payment and a refund in Razorpay test mode.
- Turn on database backups.
