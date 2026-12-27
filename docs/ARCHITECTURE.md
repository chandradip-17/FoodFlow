# Architecture

One Next.js application serves the pages and the REST API. Postgres holds all state and also carries the live updates, so there is no queue, cache or socket server to run.

```mermaid
flowchart LR
  subgraph Browser
    C[Customer]
    K[Restaurant]
    R[Rider]
    A[Admin]
  end
  subgraph App[Next.js on Node]
    P[Server-rendered pages]
    API[REST API<br/>Zod, sessions, rate limits]
    S[Services<br/>cart, orders, delivery, partner, admin]
    L[Pure logic<br/>pricing, optimizer, status rules]
    E[Event stream<br/>/api/events]
  end
  DB[(Postgres<br/>embedded, Neon or other)]
  LLM[Language model<br/>optional]
  PAY[Razorpay test mode<br/>or simulator]
  IMG[Supabase Storage<br/>or the database]
  C & K & R & A --> P & API
  P & API --> S --> L
  S --> DB
  DB -- NOTIFY --> E
  E -- server-sent events --> Browser
  S -. sentence in, constraints out .-> LLM
  S <-- signed events --> PAY
  S --> IMG
```

## How MealMate works

```mermaid
sequenceDiagram
  actor U as Customer
  participant M as MealMate API
  participant P as Language model or rules
  participant D as Postgres
  participant O as Optimizer
  U->>M: Vegetarian dinner for two under ₹500
  M->>P: The sentence and the previous constraints
  P-->>M: budget 500, people 2, diet veg
  M->>D: Dishes that are open, in stock, in range and allowed
  D-->>M: Candidates with live prices
  M->>O: Candidates and constraints
  O-->>M: Best bundles, priced with delivery and tax
  M-->>U: Meal, reasons and cost split
  U->>M: Adds the meal to the cart
```

- The model only turns a sentence into constraints. It never sees or names a dish, price or restaurant, so it cannot invent one.
- Its answer must match a schema. If it is late, malformed or refused, the built-in rules parse the sentence instead.
- Diet and allergens are filters applied before scoring. No score can bring an excluded dish back.
- Requests a menu cannot prove, such as calorie limits or halal, are reported back as unsupported.
- MealMate can fill a cart when the customer presses the button. It cannot place an order or charge anyone.

**The optimizer** (`src/lib/optimizer.ts`) works per kitchen. It lists the ways to feed everyone with up to three dishes, pairs curries with bread or rice, then tries extras while the full price stays inside the budget. Bundles are scored on dish fit (50%), use of the budget (14%), extras (12%), variety, rating, speed and surplus. The same input always gives the same answer.

**Recommendations** (`src/lib/recommend.ts`) are a weighted sum: favourite cuisine 20%, similar to past orders 18%, kitchen rating 14%, and 12% each for favourites, budget, time of day and popularity. The strongest signals become the reasons on the card.

## Life of an order

```mermaid
stateDiagram-v2
  [*] --> pending_payment: online payment
  [*] --> placed: cash
  pending_payment --> placed: verified payment
  pending_payment --> cancelled
  placed --> confirmed: restaurant
  placed --> rejected: restaurant
  placed --> cancelled: customer or admin
  confirmed --> preparing: restaurant
  preparing --> ready: restaurant
  ready --> out_for_delivery: rider
  out_for_delivery --> delivered: rider
  confirmed --> cancelled: admin
  preparing --> cancelled: admin
  ready --> cancelled: admin
  delivered --> [*]
```

Placing an order is one transaction: re-price the cart, lock and reduce stock, claim the coupon, and copy names and prices onto the order. If the total differs from the one the customer saw, it stops and shows the new total. An idempotency key makes a double click harmless. Declined and cancelled orders return their stock.

When a kitchen accepts, one online rider is offered the trip. If they decline, the next is asked.

## Data model

Money is stored in whole paise. All 31 tables are created by `drizzle/0000_init.sql`. The diagram leaves out most columns.

```mermaid
erDiagram
  roles ||--o{ users : has
  users ||--|| profiles : has
  users ||--o{ sessions : opens
  users ||--o{ password_resets : requests
  users ||--o{ addresses : saves
  users ||--o| dietary_preferences : sets
  users ||--o| delivery_partners : "rides as"
  users ||--o{ restaurant_staff : "works as"
  users ||--o{ favorites : keeps
  users ||--o{ notifications : receives
  users ||--o{ mealmate_messages : writes
  users ||--o| carts : owns
  users ||--o{ orders : places
  restaurants ||--o{ restaurant_staff : employs
  restaurants ||--o{ menu_categories : has
  restaurants ||--o{ menu_items : sells
  restaurants ||--o{ orders : receives
  restaurants ||--o{ reviews : gets
  restaurants ||--o{ coupons : "may limit"
  menu_categories ||--o{ menu_items : groups
  menu_items ||--|| inventory : "stock in"
  menu_items ||--o{ customization_groups : offers
  customization_groups ||--o{ customization_options : contains
  menu_items ||--o{ surplus_offers : "reduced as"
  carts ||--o{ cart_items : contains
  menu_items ||--o{ cart_items : "added as"
  orders ||--|{ order_items : contains
  menu_items ||--o{ order_items : "sold as"
  surplus_offers ||--o{ order_items : "sold as"
  orders ||--o{ order_status_history : logs
  orders ||--o{ payments : "paid by"
  orders ||--o| coupon_redemptions : uses
  coupons ||--o{ coupon_redemptions : "claimed in"
  orders ||--o{ delivery_assignments : "offered as"
  users ||--o{ delivery_assignments : answers
  orders ||--o| reviews : "reviewed in"

  users {
    uuid id PK
    text email UK
    text role FK
    text status
    boolean is_demo
  }
  menu_items {
    uuid id PK
    uuid restaurant_id FK
    int price
    text diet
    text meal_role
    boolean is_available
  }
  orders {
    uuid id PK
    uuid user_id FK
    uuid restaurant_id FK
    text status
    int subtotal
    int discount
    int total
  }
  payments {
    uuid id PK
    uuid order_id FK
    text status
    int amount
  }
```

`rate_limits` and `payment_events` (processed gateway events, so a repeat is ignored) stand alone.

## Security

| Concern | What is done |
|---|---|
| Passwords | scrypt with a salt per user. Login takes the same work for unknown emails. |
| Sessions | Random token in an HttpOnly, SameSite cookie; only its hash is stored. Each role has its own cookie. |
| Permissions | Every API route checks the role on the server. Restaurant routes take the restaurant from the session, not the request. Riders only reach orders assigned to them. |
| Prices | The browser never sends a price. Totals are recalculated from the database. |
| Payments | Signatures are checked in constant time. Card details never reach FoodFlow. |
| Input | Zod on request bodies. Uploads are identified by their bytes, capped at 4 MB. |
| Other websites | Writes from another origin are refused. |
| Guessing | Rate limits on login, signup, reset, coupons, orders, uploads and MealMate. |
| Database | Row level security denies by default on every table, for any access through Supabase's own API. The app connects as the owner, so its own checks are what protect the app. |
| Demo mode | Off unless `DEMO_MODE=true`. When off, demo routes return 404 and demo accounts cannot sign in. |

## Green Score

Out of 100, from three things a kitchen controls: sustainable packaging (40), a surplus offer live now (30), and portions rescued, one point each up to 30. Food saved is portions sold multiplied by the weight the kitchen entered, shown as an estimate. Carbon is not calculated, because there is no measured data for it.
