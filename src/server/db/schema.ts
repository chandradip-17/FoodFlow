import { sql } from "drizzle-orm";
import {
  boolean, check, customType, doublePrecision, index, integer, jsonb, numeric, pgEnum, pgTable,
  primaryKey, serial, text, timestamp, unique, uniqueIndex, uuid,
} from "drizzle-orm/pg-core";

/** All money columns are integer paise (₹1 = 100). */
const id = () => uuid("id").primaryKey().defaultRandom();
const ts = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });
const createdAt = () => ts("created_at").notNull().defaultNow();
const updatedAt = () => ts("updated_at").notNull().defaultNow().$onUpdate(() => new Date());

export const userStatus = pgEnum("user_status", ["active", "suspended"]);
export const restaurantStatus = pgEnum("restaurant_status", ["pending", "approved", "suspended"]);
export const dietKind = pgEnum("diet_kind", ["veg", "egg", "non_veg"]);
export const mealRole = pgEnum("meal_role", ["main", "curry", "bread", "rice", "starter", "side", "dessert", "drink"]);
export const customizationKind = pgEnum("customization_kind", ["portion", "spice", "addon", "prep"]);
export const orderStatus = pgEnum("order_status", [
  "pending_payment", "placed", "confirmed", "preparing", "ready", "out_for_delivery", "delivered", "rejected", "cancelled",
]);
export const paymentMethod = pgEnum("payment_method", ["cod", "upi", "card"]);
export const paymentStatus = pgEnum("payment_status", ["pending", "paid", "failed", "refunded"]);
export const assignmentStatus = pgEnum("assignment_status", ["offered", "accepted", "picked_up", "delivered", "declined", "cancelled"]);
export const couponKind = pgEnum("coupon_kind", ["percent", "flat", "free_delivery"]);

// ---------------------------------------------------------------- identity
export const roles = pgTable("roles", {
  key: text("key").primaryKey(), // customer | restaurant | delivery | admin
  label: text("label").notNull(),
});

export const users = pgTable("users", {
  id: id(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: text("role").notNull().references(() => roles.key),
  status: userStatus("status").notNull().default("active"),
  isDemo: boolean("is_demo").notNull().default(false),
  createdAt: createdAt(),
}, (t) => [index("users_role_idx").on(t.role)]);

export const profiles = pgTable("profiles", {
  userId: uuid("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  fullName: text("full_name").notNull(),
  phone: text("phone"),
  budgetPerPerson: integer("budget_per_person"),
  updatedAt: updatedAt(),
});

export const sessions = pgTable("sessions", {
  tokenHash: text("token_hash").primaryKey(), // sha-256 of the cookie value
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: ts("expires_at").notNull(),
  createdAt: createdAt(),
}, (t) => [index("sessions_user_idx").on(t.userId)]);

export const passwordResets = pgTable("password_resets", {
  tokenHash: text("token_hash").primaryKey(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: ts("expires_at").notNull(),
  usedAt: ts("used_at"),
}, (t) => [index("password_resets_user_idx").on(t.userId)]);

export const rateLimits = pgTable("rate_limits", {
  key: text("key").notNull(),
  windowStart: ts("window_start").notNull(),
  hits: integer("hits").notNull().default(1),
}, (t) => [primaryKey({ columns: [t.key, t.windowStart] })]);

const bytea = customType<{ data: Buffer; driverData: Uint8Array }>({ dataType: () => "bytea", fromDriver: (v) => Buffer.from(v) });

/** Menu photos when no object storage is configured. Works on hosts without a writable disk. */
export const uploads = pgTable("uploads", {
  name: text("name").primaryKey(),
  bytes: bytea("bytes").notNull(),
  createdAt: createdAt(),
});

export const addresses = pgTable("addresses", {
  id: id(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  label: text("label").notNull(),
  line1: text("line1").notNull(),
  landmark: text("landmark"),
  area: text("area").notNull(),
  pincode: text("pincode").notNull(),
  lat: doublePrecision("lat").notNull(),
  lng: doublePrecision("lng").notNull(),
  isDefault: boolean("is_default").notNull().default(false),
  createdAt: createdAt(),
}, (t) => [index("addresses_user_idx").on(t.userId)]);

export const dietaryPreferences = pgTable("dietary_preferences", {
  userId: uuid("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  diet: text("diet").notNull().default("any"), // any | veg | egg | vegan
  avoidAllergens: text("avoid_allergens").array().notNull().default(sql`'{}'`),
  cuisines: text("cuisines").array().notNull().default(sql`'{}'`),
  spiceLevel: integer("spice_level"),
  updatedAt: updatedAt(),
});

// ---------------------------------------------------------------- restaurants
export const restaurants = pgTable("restaurants", {
  id: id(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  cuisines: text("cuisines").array().notNull(),
  coverImage: text("cover_image").notNull(),
  addressLine: text("address_line").notNull(),
  area: text("area").notNull(),
  lat: doublePrecision("lat").notNull(),
  lng: doublePrecision("lng").notNull(),
  priceLevel: integer("price_level").notNull().default(2),
  prepMinutes: integer("prep_minutes").notNull().default(20),
  baseDeliveryFee: integer("base_delivery_fee").notNull(),
  freeDeliveryAbove: integer("free_delivery_above"),
  minOrder: integer("min_order").notNull().default(0),
  isPureVeg: boolean("is_pure_veg").notNull().default(false),
  sustainablePackaging: boolean("sustainable_packaging").notNull().default(false),
  isOpen: boolean("is_open").notNull().default(true),
  status: restaurantStatus("status").notNull().default("pending"),
  commissionBps: integer("commission_bps").notNull().default(1500),
  ratingAvg: numeric("rating_avg", { precision: 3, scale: 2, mode: "number" }).notNull().default(0),
  ratingCount: integer("rating_count").notNull().default(0),
  createdAt: createdAt(),
}, (t) => [index("restaurants_status_idx").on(t.status), index("restaurants_cuisines_idx").using("gin", t.cuisines)]);

export const restaurantStaff = pgTable("restaurant_staff", {
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  restaurantId: uuid("restaurant_id").notNull().references(() => restaurants.id, { onDelete: "cascade" }),
}, (t) => [primaryKey({ columns: [t.userId, t.restaurantId] }), index("staff_restaurant_idx").on(t.restaurantId)]);

export const menuCategories = pgTable("menu_categories", {
  id: id(),
  restaurantId: uuid("restaurant_id").notNull().references(() => restaurants.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  sort: integer("sort").notNull().default(0),
}, (t) => [unique("menu_categories_name_uq").on(t.restaurantId, t.name)]);

export const menuItems = pgTable("menu_items", {
  id: id(),
  restaurantId: uuid("restaurant_id").notNull().references(() => restaurants.id, { onDelete: "cascade" }),
  categoryId: uuid("category_id").notNull().references(() => menuCategories.id),
  name: text("name").notNull(),
  description: text("description").notNull(),
  price: integer("price").notNull(),
  image: text("image"),
  diet: dietKind("diet").notNull(),
  isVegan: boolean("is_vegan").notNull().default(false),
  spiceLevel: integer("spice_level").notNull().default(0), // 0 none .. 3 hot
  serves: integer("serves").notNull().default(1),
  mealRole: mealRole("meal_role").notNull(),
  cuisine: text("cuisine").notNull(),
  allergens: text("allergens").array().notNull().default(sql`'{}'`),
  tags: text("tags").array().notNull().default(sql`'{}'`), // restaurant-declared, see lib/catalog.ts
  isAvailable: boolean("is_available").notNull().default(true),
  isArchived: boolean("is_archived").notNull().default(false),
  soldCount: integer("sold_count").notNull().default(0),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [
  index("menu_items_restaurant_idx").on(t.restaurantId),
  index("menu_items_category_idx").on(t.categoryId),
  check("menu_items_price_ck", sql`${t.price} > 0`),
  check("menu_items_spice_ck", sql`${t.spiceLevel} between 0 and 3`),
]);

export const customizationGroups = pgTable("customization_groups", {
  id: id(),
  menuItemId: uuid("menu_item_id").notNull().references(() => menuItems.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  kind: customizationKind("kind").notNull(),
  minSelect: integer("min_select").notNull().default(0),
  maxSelect: integer("max_select").notNull().default(1),
  sort: integer("sort").notNull().default(0),
}, (t) => [index("customization_groups_item_idx").on(t.menuItemId)]);

export const customizationOptions = pgTable("customization_options", {
  id: id(),
  groupId: uuid("group_id").notNull().references(() => customizationGroups.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  priceDelta: integer("price_delta").notNull().default(0),
  isDefault: boolean("is_default").notNull().default(false),
  sort: integer("sort").notNull().default(0),
}, (t) => [index("customization_options_group_idx").on(t.groupId), check("option_price_ck", sql`${t.priceDelta} >= 0`)]);

export const inventory = pgTable("inventory", {
  menuItemId: uuid("menu_item_id").primaryKey().references(() => menuItems.id, { onDelete: "cascade" }),
  quantity: integer("quantity").notNull(),
  lowStockAt: integer("low_stock_at").notNull().default(8),
  updatedAt: updatedAt(),
}, (t) => [check("inventory_quantity_ck", sql`${t.quantity} >= 0`)]);

export const surplusOffers = pgTable("surplus_offers", {
  id: id(),
  menuItemId: uuid("menu_item_id").notNull().references(() => menuItems.id, { onDelete: "cascade" }),
  price: integer("price").notNull(),
  quantityTotal: integer("quantity_total").notNull(),
  quantityLeft: integer("quantity_left").notNull(),
  portionGrams: integer("portion_grams").notNull(), // restaurant's own portion estimate
  endsAt: ts("ends_at").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: createdAt(),
}, (t) => [index("surplus_item_idx").on(t.menuItemId), check("surplus_left_ck", sql`${t.quantityLeft} between 0 and ${t.quantityTotal}`)]);

// ---------------------------------------------------------------- carts
export const carts = pgTable("carts", {
  id: id(),
  userId: uuid("user_id").unique().references(() => users.id, { onDelete: "cascade" }),
  guestToken: text("guest_token").unique(),
  restaurantId: uuid("restaurant_id").references(() => restaurants.id, { onDelete: "set null" }),
  couponCode: text("coupon_code"),
  source: text("source").notNull().default("menu"), // menu | mealmate | builder | reorder
  updatedAt: updatedAt(),
}, (t) => [check("carts_owner_ck", sql`(${t.userId} is null) <> (${t.guestToken} is null)`)]);

export const cartItems = pgTable("cart_items", {
  id: id(),
  cartId: uuid("cart_id").notNull().references(() => carts.id, { onDelete: "cascade" }),
  menuItemId: uuid("menu_item_id").notNull().references(() => menuItems.id, { onDelete: "cascade" }),
  surplusOfferId: uuid("surplus_offer_id").references(() => surplusOffers.id, { onDelete: "cascade" }),
  quantity: integer("quantity").notNull(),
  optionIds: uuid("option_ids").array().notNull().default(sql`'{}'`),
  instructions: text("instructions"),
  createdAt: createdAt(),
}, (t) => [index("cart_items_cart_idx").on(t.cartId), check("cart_items_qty_ck", sql`${t.quantity} between 1 and 20`)]);

export const coupons = pgTable("coupons", {
  id: id(),
  code: text("code").notNull().unique(),
  description: text("description").notNull(),
  kind: couponKind("kind").notNull(),
  value: integer("value").notNull().default(0), // percent, or paise for flat
  maxDiscount: integer("max_discount"),
  minOrder: integer("min_order").notNull().default(0),
  restaurantId: uuid("restaurant_id").references(() => restaurants.id, { onDelete: "cascade" }),
  firstOrderOnly: boolean("first_order_only").notNull().default(false),
  usageLimit: integer("usage_limit"),
  perUserLimit: integer("per_user_limit"),
  usedCount: integer("used_count").notNull().default(0),
  endsAt: ts("ends_at"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: createdAt(),
});

// ---------------------------------------------------------------- orders
export type AddressSnapshot = { label: string; line1: string; landmark?: string | null; area: string; pincode: string; lat: number; lng: number };
export type OptionSnapshot = { name: string; group: string; priceDelta: number };

export const orders = pgTable("orders", {
  id: id(),
  number: serial("number").notNull().unique(),
  userId: uuid("user_id").notNull().references(() => users.id),
  restaurantId: uuid("restaurant_id").notNull().references(() => restaurants.id),
  status: orderStatus("status").notNull(),
  address: jsonb("address").$type<AddressSnapshot>().notNull(),
  subtotal: integer("subtotal").notNull(),
  discount: integer("discount").notNull().default(0),
  deliveryFee: integer("delivery_fee").notNull(),
  tax: integer("tax").notNull(),
  total: integer("total").notNull(),
  commissionBps: integer("commission_bps").notNull(),
  couponCode: text("coupon_code"),
  paymentMethod: paymentMethod("payment_method").notNull(),
  paymentStatus: paymentStatus("payment_status").notNull().default("pending"),
  contactless: boolean("contactless").notNull().default(false),
  noCutlery: boolean("no_cutlery").notNull().default(true),
  deliveryNote: text("delivery_note"),
  source: text("source").notNull().default("menu"),
  prepMinutes: integer("prep_minutes").notNull(),
  travelMinutes: integer("travel_minutes").notNull(),
  etaAt: ts("eta_at"),
  idempotencyKey: text("idempotency_key").notNull(),
  isSimulated: boolean("is_simulated").notNull().default(false), // seeded demo history
  createdAt: createdAt(),
  updatedAt: updatedAt(),
  deliveredAt: ts("delivered_at"),
}, (t) => [
  uniqueIndex("orders_idempotency_uq").on(t.userId, t.idempotencyKey),
  index("orders_user_idx").on(t.userId, t.createdAt.desc()),
  index("orders_restaurant_idx").on(t.restaurantId, t.createdAt.desc()),
  index("orders_status_idx").on(t.status),
  check("orders_total_ck", sql`${t.total} = ${t.subtotal} - ${t.discount} + ${t.deliveryFee} + ${t.tax}`),
]);

/** Name, price and options are snapshots: later menu edits never rewrite history. */
export const orderItems = pgTable("order_items", {
  id: id(),
  orderId: uuid("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  menuItemId: uuid("menu_item_id").references(() => menuItems.id, { onDelete: "set null" }),
  surplusOfferId: uuid("surplus_offer_id").references(() => surplusOffers.id, { onDelete: "set null" }),
  name: text("name").notNull(),
  category: text("category").notNull(),
  image: text("image"),
  diet: dietKind("diet").notNull(),
  unitPrice: integer("unit_price").notNull(),
  quantity: integer("quantity").notNull(),
  options: jsonb("options").$type<OptionSnapshot[]>().notNull().default([]),
  instructions: text("instructions"),
}, (t) => [index("order_items_order_idx").on(t.orderId), index("order_items_menu_idx").on(t.menuItemId)]);

export const orderStatusHistory = pgTable("order_status_history", {
  id: id(),
  orderId: uuid("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  status: orderStatus("status").notNull(),
  actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }),
  actorRole: text("actor_role").notNull(), // customer | restaurant | delivery | admin | system | simulator
  note: text("note"),
  createdAt: createdAt(),
}, (t) => [index("order_history_order_idx").on(t.orderId, t.createdAt)]);

export const payments = pgTable("payments", {
  id: id(),
  orderId: uuid("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  provider: text("provider").notNull(), // cod | simulator | razorpay
  method: paymentMethod("method").notNull(),
  status: paymentStatus("status").notNull().default("pending"),
  amount: integer("amount").notNull(),
  providerOrderId: text("provider_order_id").unique(),
  providerPaymentId: text("provider_payment_id").unique(),
  failureReason: text("failure_reason"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [index("payments_order_idx").on(t.orderId)]);

/** Webhook de-duplication. */
export const paymentEvents = pgTable("payment_events", {
  eventId: text("event_id").primaryKey(),
  type: text("type").notNull(),
  createdAt: createdAt(),
});

export const couponRedemptions = pgTable("coupon_redemptions", {
  orderId: uuid("order_id").primaryKey().references(() => orders.id, { onDelete: "cascade" }),
  couponId: uuid("coupon_id").notNull().references(() => coupons.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  createdAt: createdAt(),
}, (t) => [index("redemptions_coupon_user_idx").on(t.couponId, t.userId)]);

// ---------------------------------------------------------------- delivery
export const deliveryPartners = pgTable("delivery_partners", {
  userId: uuid("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  vehicle: text("vehicle").notNull(),
  plate: text("plate").notNull(),
  isOnline: boolean("is_online").notNull().default(true),
  lat: doublePrecision("lat"),
  lng: doublePrecision("lng"),
  locatedAt: ts("located_at"),
});

export const deliveryAssignments = pgTable("delivery_assignments", {
  id: id(),
  orderId: uuid("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  partnerId: uuid("partner_id").notNull().references(() => users.id),
  status: assignmentStatus("status").notNull().default("offered"),
  payout: integer("payout").notNull(),
  createdAt: createdAt(),
  pickedUpAt: ts("picked_up_at"),
  deliveredAt: ts("delivered_at"),
}, (t) => [
  unique("assignment_order_partner_uq").on(t.orderId, t.partnerId),
  uniqueIndex("assignment_one_live_uq").on(t.orderId).where(sql`${t.status} not in ('declined', 'cancelled')`),
  index("assignment_partner_idx").on(t.partnerId, t.status),
]);

// ---------------------------------------------------------------- engagement
export const reviews = pgTable("reviews", {
  id: id(),
  orderId: uuid("order_id").notNull().unique().references(() => orders.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  restaurantId: uuid("restaurant_id").notNull().references(() => restaurants.id, { onDelete: "cascade" }),
  rating: integer("rating").notNull(),
  comment: text("comment"),
  createdAt: createdAt(),
}, (t) => [index("reviews_restaurant_idx").on(t.restaurantId, t.createdAt.desc()), check("reviews_rating_ck", sql`${t.rating} between 1 and 5`)]);

export const favorites = pgTable("favorites", {
  id: id(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  restaurantId: uuid("restaurant_id").references(() => restaurants.id, { onDelete: "cascade" }),
  menuItemId: uuid("menu_item_id").references(() => menuItems.id, { onDelete: "cascade" }),
  createdAt: createdAt(),
}, (t) => [
  unique("favorites_restaurant_uq").on(t.userId, t.restaurantId),
  unique("favorites_item_uq").on(t.userId, t.menuItemId),
  check("favorites_target_ck", sql`(${t.restaurantId} is null) <> (${t.menuItemId} is null)`),
]);

export const notifications = pgTable("notifications", {
  id: id(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  body: text("body").notNull(),
  href: text("href"),
  readAt: ts("read_at"),
  createdAt: createdAt(),
}, (t) => [index("notifications_user_idx").on(t.userId, t.createdAt.desc())]);

export const mealmateMessages = pgTable("mealmate_messages", {
  id: id(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
  guestToken: text("guest_token"),
  role: text("role").notNull(), // user | assistant
  content: text("content").notNull(),
  payload: jsonb("payload"),
  createdAt: createdAt(),
}, (t) => [index("mealmate_user_idx").on(t.userId, t.createdAt), index("mealmate_guest_idx").on(t.guestToken, t.createdAt)]);
