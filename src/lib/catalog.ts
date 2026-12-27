/** Shared vocabulary. Used by filters, forms, the intent parser and the seed. */
export const photo = (id: string, w = 1200) => `https://images.unsplash.com/photo-${id}?w=${w}&q=75&auto=format&fit=crop`;

export const CATEGORIES = [
  { slug: "pizza", label: "Pizza", cuisines: ["Pizza"], image: photo("1574071318508-1cdbab80d002", 600) },
  { slug: "burgers", label: "Burgers", cuisines: ["Burgers"], image: photo("1568901346375-23c9450c58cd", 600) },
  { slug: "biryani", label: "Biryani", cuisines: ["Biryani"], image: photo("1631515243349-e0cb75fb8d3a", 600) },
  { slug: "indian", label: "Indian", cuisines: ["North Indian", "South Indian", "Street Food"], image: photo("1631452180519-c014fe946bc7", 600) },
  { slug: "chinese", label: "Chinese", cuisines: ["Chinese"], image: photo("1585032226651-759b368d7246", 600) },
  { slug: "healthy", label: "Healthy", cuisines: ["Healthy"], image: photo("1512621776951-a57141f2eefd", 600) },
  { slug: "desserts", label: "Desserts", cuisines: ["Desserts"], image: photo("1624353365286-3f8d62daad51", 600) },
  { slug: "beverages", label: "Beverages", cuisines: ["Beverages"], image: photo("1546173159-315724a31696", 600) },
] as const;

export const CUISINES = ["North Indian", "South Indian", "Street Food", "Biryani", "Chinese", "Asian", "Pizza", "Italian", "Burgers", "American", "Healthy", "Desserts", "Beverages"] as const;

export const ALLERGENS = ["gluten", "dairy", "nuts", "egg", "soy", "sesame", "fish", "shellfish", "mustard"] as const;
export type Allergen = (typeof ALLERGENS)[number];

/** Declared by the restaurant, never verified by FoodFlow. The UI says so wherever they appear. */
export const TAGS = {
  "high-protein": "High protein",
  filling: "Filling",
  light: "Light",
  "low-oil": "Less oily",
  comfort: "Comfort food",
  bestseller: "Bestseller",
} as const;
export type Tag = keyof typeof TAGS;

export const DIETS = { veg: "Vegetarian", egg: "Contains egg", non_veg: "Non-vegetarian" } as const;
export type Diet = keyof typeof DIETS;
/** What the customer asks for: which item diets that permits. */
export const DIET_PREFS = { any: "No restriction", veg: "Vegetarian", egg: "Vegetarian + egg", vegan: "Vegan" } as const;
export type DietPref = keyof typeof DIET_PREFS;
export function dietAllows(pref: DietPref, item: { diet: Diet; isVegan: boolean }) {
  if (pref === "any") return true;
  if (pref === "vegan") return item.isVegan;
  if (pref === "egg") return item.diet !== "non_veg";
  return item.diet === "veg";
}

export const SPICE = ["Not spicy", "Mild", "Medium", "Hot"] as const;
export const MEAL_ROLES = { main: "Complete main", curry: "Curry or gravy", bread: "Bread", rice: "Rice", starter: "Starter", side: "Side", dessert: "Dessert", drink: "Drink" } as const;
export type MealRole = keyof typeof MEAL_ROLES;

/** Delivery areas (Bengaluru). Picking one gives us coordinates without a paid geocoder. */
export const AREAS = {
  Indiranagar: { lat: 12.9719, lng: 77.6412, pincode: "560038" },
  Domlur: { lat: 12.961, lng: 77.6387, pincode: "560071" },
  Koramangala: { lat: 12.9352, lng: 77.6245, pincode: "560034" },
  "HSR Layout": { lat: 12.9116, lng: 77.6389, pincode: "560102" },
  "MG Road": { lat: 12.9756, lng: 77.6068, pincode: "560001" },
  Jayanagar: { lat: 12.9308, lng: 77.5838, pincode: "560041" },
  "Frazer Town": { lat: 12.9968, lng: 77.6131, pincode: "560005" },
  Bellandur: { lat: 12.9304, lng: 77.6784, pincode: "560103" },
} as const;
export type Area = keyof typeof AREAS;
export const AREA_NAMES = Object.keys(AREAS) as Area[];
export const DEFAULT_AREA: Area = "Domlur";
