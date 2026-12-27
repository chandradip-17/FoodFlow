# FoodFlow

Food ordering that starts from what you want to spend and eat, not from a list of 200 restaurants. Say "a vegetarian dinner for two under ₹500" and FoodFlow builds a complete meal from one kitchen, with delivery and tax inside the budget. The same app runs the kitchen, the rider and the platform, all live.

## Start it

Needs Node 20.12 or newer. No accounts, keys or database server.

```bash
npm install
npm run dev
```

Open http://localhost:3000/demo. The first load creates and fills an embedded Postgres database in `./.data`, which takes a few seconds.

**Open split view** puts the customer, the restaurant and the rider side by side, each signed in. Place an order on the left and work it through the other two.

| Demo account | Email |
|---|---|
| Customer | `customer@demo.foodflow.test` |
| Restaurant (Saffron Lane) | `restaurant@demo.foodflow.test` |
| Delivery partner | `rider@demo.foodflow.test` |
| Administrator | `admin@demo.foodflow.test` |

The password for all four is `foodflow-demo`. The login page and `/demo` also have one-click buttons. These accounts only work while demo mode is on.

Photos come from Unsplash and are cached after the first view, so click through the pages once before presenting.

## What is in it

**Customers** browse, filter and search; customise dishes; keep a cart as a guest; apply coupons; pay by UPI, card or cash; track the order on a map; review, reorder and save favourites.

- **MealMate** (`/meal-mate`) takes a request in plain words and answers with a full meal, the reason for each dish, and the cost split.
- **Smart Meal Builder** (`/smart-meal-builder`) does the same from a form.
- **Recommendations** say why each dish was picked.
- **Surplus deals** sell portions a kitchen would otherwise throw away.

**Restaurants** (`/partner/dashboard`) get orders live, set prep time, edit the menu and stock, publish surplus, and see sales, busy hours and a forecast for tomorrow.

**Riders** (`/delivery/dashboard`) accept offers, follow the route, share their position and see their earnings.

**Admins** (`/admin/dashboard`) approve restaurants, set commission, manage users and coupons, and watch every order.

## What is simulated

| Part | In the demo | With credentials |
|---|---|---|
| UPI and card payment | A labelled simulator where you choose approve or decline. It sends a signed event through the same code as a real gateway. | Razorpay test mode |
| Rider movement | A sample route sped up to about a minute, labelled on the map | The rider's phone location, once they switch sharing on |
| MealMate's language understanding | Built-in rules | Anthropic, or any OpenAI-compatible service |
| Past orders, reviews, ratings | Generated sample data | Your own |
| Password reset email | The link is shown on the page | Sent with Resend |

Carts, pricing, stock, order status, permissions and live updates are real in both cases. Restaurants and people are fictional.

## Settings

Everything is optional locally. Copy `.env.example` to `.env.local` to change something; the file explains each value.

| Variable | Purpose |
|---|---|
| `DEMO_MODE` | `true` turns on demo logins, sample data, reset and the payment simulator. Off unless set; `npm run dev` sets it. |
| `DATABASE_URL` | Any Postgres. Empty means the embedded one. |
| `AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL`, `AI_BASE_URL` | Language model for MealMate |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | Online payment |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_BUCKET` | Photo storage. Empty means photos go in the database. |
| `RESEND_API_KEY`, `EMAIL_FROM`, `APP_URL` | Password reset email |

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Development server in demo mode |
| `npm run build`, `npm start` | Production build and server. Demo mode is off unless `DEMO_MODE=true` is in `.env.local`. |
| `npm run typecheck` | TypeScript check |
| `npm test` | Unit and integration tests against an in-memory Postgres |
| `npm run test:e2e` | Builds, then runs browser tests. Uses the installed Microsoft Edge. |
| `npm run db:migrate` | Apply migrations |
| `npm run db:seed` | Fill an empty demo database |
| `npm run db:reset` | Erase everything and reload the demo data |
| `npm run db:admin -- you@example.com` | Turn an existing customer account into an administrator |

The embedded database allows one process at a time, so stop the dev server before running a `db:` command.

## Tests

- **Unit**: pricing, coupons, the meal optimiser, request parsing, status rules, recommendations.
- **Integration**: orders, stock, idempotency, payment signatures, access between accounts, demo mode off.
- **Browser**: one order from MealMate to delivered across three signed-in people; a new restaurant from signup to live; guest checkout; role isolation; keyboard use; and every page at phone and desktop size for errors, sideways overflow, overlapping header controls and unnamed buttons.

## Layout

```
src/app/            pages, and REST routes under api/
src/components/     ui/ primitives, shop/, portal/
src/lib/            pure logic shared by server and browser: pricing, optimizer, intent, order-status
src/server/         database, auth, payments, AI, services
drizzle/            SQL migrations, including row level security
tests/              unit/, integration/, e2e/
```

## More

- [Architecture, data model and security](docs/ARCHITECTURE.md)
- [API reference](docs/API.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Three-minute pitch and judge questions](docs/PITCH.md)

## Known limits

- Vercel with Neon Postgres is in use for the public demo. The other hosted paths (Supabase, Razorpay, a live language model, Resend) are written but have not been run against real accounts. Test them before relying on them.
- Sign-in is FoodFlow's own, not Supabase Auth. Supabase is used as the Postgres host and for photos.
- The delivery area is Bengaluru, with fixed neighbourhoods. Distances are straight lines adjusted for roads, not turn-by-turn routes.
- If Razorpay refuses a refund, the order stays marked as paid and the failure is only written to the server log. Someone has to follow it up.
- The forecast is the average of recent matching weekdays. It is not a trained model.
