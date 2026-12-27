# API

All routes are under `/api` and speak JSON. Request bodies are checked with Zod (`src/lib/schemas.ts`). Money is in paise, except budgets typed by a person, which are in rupees.

Errors look like this, with `fields` present when a form value is wrong:

```json
{ "error": { "code": "invalid", "message": "Check the highlighted fields.", "fields": { "email": "Enter a valid email" } } }
```

`401` means not signed in for that role, `409` that something changed (stock, price, status), `429` too many attempts.

## Anyone

| Method | Route | Purpose |
|---|---|---|
| POST | `/auth/signup`, `/auth/login`, `/auth/logout` | Accounts. Signup covers customers, restaurants and riders. |
| POST | `/auth/forgot`, `/auth/reset` | Password reset |
| GET | `/restaurants`, `/restaurants/:id` | Browse and menu |
| GET | `/search/suggest?q=` | Search suggestions |
| POST | `/place` | Choose the delivery area |
| GET, POST, PATCH, DELETE | `/cart` | Read, add, change, empty. Works for guests. |
| PUT | `/cart/coupon` | Apply or remove a code |
| GET, POST, DELETE | `/mealmate` | Conversation |
| POST | `/meal-builder` | Build a meal from a form |
| GET | `/uploads/:name` | Locally stored photo |
| GET | `/health` | Database check |

## Customer

| Method | Route | Purpose |
|---|---|---|
| GET | `/checkout/quote` | Price for a chosen address |
| GET, POST | `/orders` | History, place an order |
| GET, DELETE | `/orders/:id` | Details, cancel |
| POST | `/orders/:id/reorder`, `/orders/:id/review` | |
| POST | `/payments/verify` | Confirm a Razorpay payment |
| POST | `/favorites` | Save or remove |
| PUT | `/account/profile` | Details and tastes |
| GET, POST | `/account/addresses` | |
| PATCH, DELETE | `/account/addresses/:id` | Make default, remove |

## Restaurant

| Method | Route | Purpose |
|---|---|---|
| PATCH | `/partner/orders/:id` | Accept, decline, cook, mark ready |
| PATCH | `/partner/storefront` | Open or close, packaging |
| POST | `/partner/categories`, `/partner/items`, `/partner/surplus`, `/partner/uploads` | Create |
| PATCH, DELETE | `/partner/categories/:id` | |
| PUT, PATCH, DELETE | `/partner/items/:id` | Edit, availability and stock, remove |
| DELETE | `/partner/surplus/:id` | End an offer |

## Rider

| Method | Route | Purpose |
|---|---|---|
| PATCH | `/delivery/status` | Online or offline |
| PATCH | `/delivery/assignments/:id` | Accept or decline |
| PATCH | `/delivery/orders/:id` | Collected, delivered |
| POST | `/delivery/position` | Share location |

## Admin

| Method | Route | Purpose |
|---|---|---|
| PATCH | `/admin/users/:id`, `/admin/restaurants/:id` | Suspend, approve, set commission |
| DELETE | `/admin/orders/:id` | Cancel an order |
| POST, PATCH | `/admin/coupons`, `/admin/coupons/:id` | Create, switch on or off |

## Signed in, any role

| Method | Route | Purpose |
|---|---|---|
| GET | `/events?as=<role>` | Live updates as server-sent events |
| GET, POST | `/notifications?as=<role>` | Read, mark as read |

## Payment gateway

`POST /payments/webhook` accepts Razorpay events and rejects a wrong signature. Repeats are ignored.

## Demo mode only (404 otherwise)

`POST /demo/login`, `POST /demo/reset`, `POST /demo/orders/:id/advance`, `POST /payments/simulate`
