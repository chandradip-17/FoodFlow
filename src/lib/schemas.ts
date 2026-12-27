import { z } from "zod";
import { ALLERGENS, AREA_NAMES, CUISINES, DIETS, MEAL_ROLES, TAGS, type Area, type MealRole, type Diet, type Tag } from "./catalog";
import { ORDER_STATUSES } from "./order-status";

const keys = <T extends string>(o: Record<T, unknown>) => Object.keys(o) as [T, ...T[]];
const uuid = z.uuid();
const paise = z.number().int().min(0).max(10_000_000);
const shortText = (max: number) => z.string().trim().max(max);

export const emailSchema = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address."));
export const passwordSchema = z.string().min(8, "Use at least 8 characters.").max(128);
export const loginSchema = z.object({ email: emailSchema, password: z.string().min(1, "Enter your password.") });
export const signupSchema = z.discriminatedUnion("role", [
  z.object({ role: z.literal("customer"), fullName: shortText(80).min(2, "Enter your name."), email: emailSchema, password: passwordSchema }),
  z.object({
    role: z.literal("restaurant"), fullName: shortText(80).min(2, "Enter your name."), email: emailSchema, password: passwordSchema,
    restaurantName: shortText(80).min(2, "Enter the restaurant name."), cuisine: z.enum(CUISINES), area: z.enum(AREA_NAMES as [Area, ...Area[]]), addressLine: shortText(160).min(4, "Enter the street address."),
  }),
  z.object({ role: z.literal("delivery"), fullName: shortText(80).min(2, "Enter your name."), email: emailSchema, password: passwordSchema, vehicle: shortText(40).min(2, "Enter your vehicle."), plate: shortText(20).min(2, "Enter the plate, or “No plate”.") }),
]);
export const forgotSchema = z.object({ email: emailSchema });
export const resetSchema = z.object({ token: z.string().min(20), password: passwordSchema });

export const addressSchema = z.object({
  label: shortText(30).min(1, "Give this address a name."), line1: shortText(160).min(4, "Enter the flat, building and street."), landmark: shortText(100).nullish(),
  area: z.enum(AREA_NAMES as [Area, ...Area[]]), pincode: z.string().regex(/^\d{6}$/, "PIN code has 6 digits."), isDefault: z.boolean().default(false),
});
export const profileSchema = z.object({
  fullName: shortText(80).min(2, "Enter your name."), phone: z.string().trim().regex(/^\d{10}$/, "Enter a 10-digit mobile number.").nullish().or(z.literal("").transform(() => null)),
  budgetPerPerson: paise.nullish(),
  diet: z.enum(["any", "veg", "egg", "vegan"]), spiceLevel: z.number().int().min(0).max(3).nullish(),
  cuisines: z.array(z.enum(CUISINES)).max(13), avoidAllergens: z.array(z.enum(ALLERGENS)).max(9),
});

export const cartLineSchema = z.object({
  menuItemId: uuid, quantity: z.number().int().min(1).max(20).default(1), optionIds: z.array(uuid).max(20).default([]),
  instructions: shortText(200).nullish(), surplusOfferId: uuid.nullish(),
});
export const addToCartSchema = z.object({ lines: z.array(cartLineSchema).min(1).max(15), replace: z.boolean().default(false), source: z.enum(["menu", "mealmate", "builder", "reorder", "surplus"]).default("menu") });
export const cartPatchSchema = z.object({ itemId: uuid, quantity: z.number().int().min(0).max(20) });
export const couponApplySchema = z.object({ code: z.string().trim().toUpperCase().max(30).nullable() });

export const placeOrderSchema = z.object({
  addressId: uuid, paymentMethod: z.enum(["cod", "upi", "card"]), contactless: z.boolean().default(false), noCutlery: z.boolean().default(true),
  deliveryNote: shortText(200).nullish(), idempotencyKey: z.string().min(8).max(80), expectedTotal: paise,
});
export const transitionSchema = z.object({ status: z.enum(ORDER_STATUSES), prepMinutes: z.number().int().min(5).max(120).optional(), note: shortText(200).optional() });
export const reviewSchema = z.object({ rating: z.number().int().min(1).max(5), comment: shortText(500).nullish() });
export const favoriteSchema = z.union([z.object({ restaurantId: uuid }), z.object({ menuItemId: uuid })]);

export const mealmateSchema = z.object({ message: shortText(400).min(2, "Tell MealMate what you feel like eating.") });
export const builderSchema = z.object({
  budget: z.number().int().min(5000).max(1_000_000), people: z.number().int().min(1).max(10), diet: z.enum(["any", "veg", "egg", "vegan"]),
  spice: z.number().int().min(0).max(3).nullish(), cuisines: z.array(z.enum(CUISINES)).max(13).default([]), avoidAllergens: z.array(z.enum(ALLERGENS)).default([]),
  tags: z.array(z.enum(keys(TAGS as Record<Tag, string>))).default([]), maxMinutes: z.number().int().min(10).max(120).nullish(),
});

export const menuItemSchema = z.object({
  name: shortText(80).min(2, "Enter a name."), description: shortText(300).min(4, "Add a short description."), price: z.number().int().min(100, "Price must be at least ₹1.").max(1_000_000),
  image: z.string().max(500).nullish().refine((v) => !v || v.startsWith("/api/uploads/") || /^https:\/\/(images\.unsplash\.com|[a-z0-9-]+\.supabase\.co)\//.test(v), "Upload an image instead of linking to another site."),
  categoryId: uuid, diet: z.enum(keys(DIETS as Record<Diet, string>)), isVegan: z.boolean(), spiceLevel: z.number().int().min(0).max(3), serves: z.number().int().min(1).max(10),
  mealRole: z.enum(keys(MEAL_ROLES as Record<MealRole, string>)), cuisine: z.enum(CUISINES), allergens: z.array(z.enum(ALLERGENS)), tags: z.array(z.enum(keys(TAGS as Record<Tag, string>))),
  stock: z.number().int().min(0).max(10_000), isAvailable: z.boolean(),
  groups: z.array(z.object({
    name: shortText(40).min(1), kind: z.enum(["portion", "spice", "addon", "prep"]), minSelect: z.number().int().min(0).max(5), maxSelect: z.number().int().min(1).max(10),
    options: z.array(z.object({ name: shortText(40).min(1), priceDelta: z.number().int().min(0).max(100_000) })).min(1).max(12),
  }).refine((g) => g.minSelect <= g.maxSelect && g.minSelect <= g.options.length, "Required choices exceed the available options.")).max(6),
}).refine((i) => !i.isVegan || i.diet === "veg", { message: "Vegan dishes must be marked vegetarian.", path: ["isVegan"] });
export type MenuItemInput = z.infer<typeof menuItemSchema>;
export const itemPatchSchema = z.object({ isAvailable: z.boolean(), stock: z.number().int().min(0).max(10_000), lowStockAt: z.number().int().min(0).max(1000), price: z.number().int().min(100).max(1_000_000) }).partial();
export const categorySchema = z.object({ name: shortText(40).min(2, "Enter a category name.") });
export const surplusSchema = z.object({ menuItemId: uuid, price: z.number().int().min(100), quantity: z.number().int().min(1).max(200), portionGrams: z.number().int().min(50).max(3000) });
export const storefrontSchema = z.object({ isOpen: z.boolean(), sustainablePackaging: z.boolean() }).partial();

export const couponSchema = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{3,20}$/, "Use 3 to 20 letters or numbers."), description: shortText(120).min(4, "Describe the offer."),
  kind: z.enum(["percent", "flat", "free_delivery"]), value: z.number().int().min(0).max(1_000_000), maxDiscount: paise.nullish(), minOrder: paise,
  perUserLimit: z.number().int().min(1).max(100).nullish(), usageLimit: z.number().int().min(1).max(1_000_000).nullish(), firstOrderOnly: z.boolean().default(false),
}).refine((c) => c.kind !== "percent" || (c.value >= 1 && c.value <= 90), { message: "Percentage must be 1 to 90.", path: ["value"] });
export const adminUserSchema = z.object({ status: z.enum(["active", "suspended"]) });
export const adminRestaurantSchema = z.object({ status: z.enum(["pending", "approved", "suspended"]), commissionBps: z.number().int().min(0).max(4000) }).partial();
