import { z } from "zod";
import { ALLERGENS, CUISINES, TAGS, type Allergen, type DietPref, type Tag } from "./catalog";

/** What a request means, before anything is looked up. Both the LLM and the rule parser must produce this shape. */
export const intentSchema = z.object({
  budget: z.number().int().nullable().describe("Total budget in rupees for everyone, or null"),
  people: z.number().int().nullable().describe("How many people will eat, or null"),
  diet: z.enum(["any", "veg", "egg", "vegan"]).nullable().describe("any = explicitly wants meat or has no restriction; null = not stated"),
  spice: z.number().int().nullable().describe("0 none, 1 mild, 2 medium, 3 hot, null = not stated"),
  tags: z.array(z.enum(Object.keys(TAGS) as [Tag, ...Tag[]])),
  cuisines: z.array(z.enum(CUISINES)),
  avoidAllergens: z.array(z.enum(ALLERGENS)),
  keywords: z.array(z.string()).describe("Dishes or ingredients the customer asked for, singular, lowercase"),
  exclude: z.array(z.string()).describe("Dishes or ingredients the customer does not want"),
  maxMinutes: z.number().int().nullable().describe("Delivery time limit in minutes, or null"),
  mealTime: z.enum(["breakfast", "lunch", "snack", "dinner", "late"]).nullable().describe("When they want to eat, if stated"),
  style: z.enum(["meal", "snack", "dessert", "drink"]),
  similarToLast: z.boolean().describe("Asked for something like their previous order"),
  cheaper: z.boolean().describe("Asked for a cheaper version of the last suggestion"),
  unsupported: z.array(z.string()).describe("Requirements we cannot verify, such as calories, jain or halal"),
});
export type Intent = z.infer<typeof intentSchema>;
export const emptyIntent: Intent = { budget: null, people: null, diet: null, spice: null, tags: [], cuisines: [], avoidAllergens: [], keywords: [], exclude: [], maxMinutes: null, mealTime: null, style: "meal", similarToLast: false, cheaper: false, unsupported: [] };

const NUM: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const N = "(\\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten)";
const num = (s: string) => NUM[s] ?? Number(s);
const amount = (s: string) => (/k$/i.test(s) ? Math.round(parseFloat(s) * 1000) : Number(s.replace(/,/g, "")));

const CUISINE_WORDS: [RegExp, Intent["cuisines"]][] = [
  [/\bsouth indian\b/, ["South Indian"]], [/\b(north indian|punjabi|mughlai)\b/, ["North Indian"]], [/(?<!south |north )\bindian\b/, ["North Indian", "South Indian"]],
  [/\b(chinese|indo-chinese)\b/, ["Chinese"]], [/\b(asian|japanese|thai)\b/, ["Asian", "Chinese"]], [/\bitalian\b/, ["Italian", "Pizza"]], [/\bpizzas?\b/, ["Pizza"]],
  [/\bburgers?\b/, ["Burgers"]], [/\bbiryanis?\b/, ["Biryani"]], [/\b(street food|chaat)\b/, ["Street Food"]],
];
const ALLERGEN_WORDS: [RegExp, Allergen][] = [
  [/^(pea)?nuts?$|^cashews?$|^almonds?$|^walnuts?$/, "nuts"], [/^(dairy|milk|lactose|cheese)$/, "dairy"], [/^(gluten|wheat|maida)$/, "gluten"], [/^eggs?$/, "egg"], [/^soya?$/, "soy"],
  [/^fish$/, "fish"], [/^(shellfish|prawns?|shrimps?)$/, "shellfish"], [/^sesame$/, "sesame"], [/^mustard$/, "mustard"],
];
const DISHES = /\b(dosa|idli|vada|thali|paneer|kofta|chana|naan|samosa|pav bhaji|momo|dumpling|gyoza|noodle|ramen|laksa|fried rice|pasta|penne|spaghetti|salad|soup|bowl|kebab|tikka|butter chicken|chicken|lamb|mutton|keema|salmon|prawn|tofu|quinoa|fries|brownie|cheesecake|pancake|waffle|cookie|crepe|tiramisu|coffee|cappuccino|chai|smoothie|juice|shake|cooler|toast)(?:e?s)?\b/g;

/** Rule-based parser: no network, no key, same input gives the same output. */
export function parseIntent(raw: string, previous?: Intent | null): Intent {
  const t = raw.toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, " ").trim();
  const i: Intent = structuredClone(emptyIntent);

  // Budget
  const money = t.match(/(?:₹|\brs\.?|\binr)\s*(\d[\d,]*(?:\.\d+)?k?)/) ?? t.match(/(\d[\d,]*(?:\.\d+)?k?)\s*(?:₹|rs\b|rupees?|bucks|inr\b|\/-)/)
    ?? t.match(/(?:under|below|within|less than|max(?:imum)?|budget(?: is| of)?|up ?to|around|only have|i have)\s*(\d[\d,]{1,6}k?)(?!\s*(?:min|people|person|friends|km|of us))/);
  if (money) i.budget = amount(money[1]);

  // People
  const people = t.match(new RegExp(`\\b${N}\\s*(?:people|persons?|friends|adults|guests|pax|of us|ppl)\\b`)) ?? t.match(new RegExp(`\\b(?:family|group|party) of ${N}\\b`))
    ?? t.match(new RegExp(`\\b(?:for|feeds?|serves?)\\s+${N}\\b(?!\\s*(?:min|hour|rs|rupee|₹|,?\\d))`));
  if (people) i.people = num(people[1]);
  else if (/\b(couple|date night|me and my (wife|husband|partner|girlfriend|boyfriend|friend|mom|dad|sister|brother))\b/.test(t)) i.people = 2;
  else if (/\b(just me|myself|alone|solo)\b/.test(t)) i.people = 1;
  if (i.budget && /\b(per (person|head)|each|a head|apiece)\b/.test(t)) i.budget *= i.people ?? previous?.people ?? 1;

  // Diet
  if (/\bnon[- ]?veg(etarian)?\b/.test(t)) i.diet = "any";
  else if (/\bvegan|plant[- ]based\b/.test(t)) i.diet = "vegan";
  else if (/\beggetarian\b|\bveg\w* (with|and|plus) eggs?\b|\beggs? (is|are) (ok|okay|fine)\b/.test(t)) i.diet = "egg";
  else if (/\b(veg|veggie|vegetarian|pure[- ]veg|meatless|no meat|without meat|jain)\b/.test(t)) i.diet = "veg";

  // Exclusions and allergies
  const avoid = [...t.matchAll(/\b(?:no|without|avoid|not|except|allergic to|allergy to|intolerant to)\s+(?:any\s+)?([a-z]+)(?:\s*(?:,|and|or)\s*([a-z]+))?/g)].flatMap((m) => [m[1], m[2]]).filter(Boolean);
  const free = [...t.matchAll(/\b(nut|dairy|gluten|egg|soy|lactose)[- ]free\b/g)].map((m) => m[1]);
  const removed: string[] = [];
  for (const w of [...avoid, ...free]) {
    const hit = ALLERGEN_WORDS.find(([re]) => re.test(w));
    if (hit) { if (!i.avoidAllergens.includes(hit[1])) i.avoidAllergens.push(hit[1]); removed.push(w); }
    else if (new RegExp(DISHES.source).test(w) || CUISINE_WORDS.some(([re]) => re.test(w)) || /^(onions?|garlic|mushrooms?|potato(es)?|spinach|olives?)$/.test(w)) { i.exclude.push(w.replace(/s$/, "")); removed.push(w); }
  }
  const positive = removed.reduce((s, w) => s.replace(new RegExp(`\\b${w}\\b`, "g"), " "), t);

  // Spice
  if (/\b(not|non|no|without|zero|isn't)[- ](?:too |very |so )?(spic[ey]\w*|chill?i)\b/.test(t)) i.spice = 0;
  else if (/\b(mild|less spicy|lightly spiced|for (?:my )?kids?)\b/.test(t)) i.spice = 1;
  else if (/\bmedium[- ]?(spic[ey]\w*|hot)?\b/.test(t)) i.spice = 2;
  else if (/\b(spicy|spicier|fiery|extra hot|teekha)\b/.test(t)) i.spice = 3;

  // Qualities
  const tag = (re: RegExp, v: Tag) => { if (re.test(t) && !i.tags.includes(v)) i.tags.push(v); };
  tag(/protein|\bgym\b|post[- ]workout/, "high-protein");
  tag(/\b(filling|hearty|heavy|starving|very hungry|wholesome)\b/, "filling");
  tag(/(not|less|low|without|no|isn't)[^.]{0,14}\b(oil|oily|greasy)\b|oil[- ]free/, "low-oil");
  tag(/\blight(er)?\b/, "light");
  if (/\b(healthy|healthier|clean eating)\b/.test(t)) tag(/./, "low-oil");
  tag(/\bcomfort/, "comfort");

  for (const [re, c] of CUISINE_WORDS) if (re.test(positive)) i.cuisines.push(...c.filter((x) => !i.cuisines.includes(x)));
  i.keywords = [...new Set([...positive.matchAll(DISHES)].map((m) => m[1]))].filter((k) => !(k === "chicken" && positive.includes("butter chicken")));

  // Time
  const mins = t.match(/(\d{2,3})\s*-?\s*min/);
  if (mins) i.maxMinutes = Number(mins[1]);
  else if (/half an hour/.test(t)) i.maxMinutes = 30;
  else if (/\b(quick|fast|asap|in a hurry|soon)\b/.test(t)) i.maxMinutes = 30;

  i.mealTime = /\bbreakfast|brunch\b/.test(t) ? "breakfast" : /\blunch/.test(t) ? "lunch" : /\b(dinner|supper|tonight)\b/.test(t) ? "dinner" : /\b(late night|midnight)\b/.test(t) ? "late" : /\b(evening snack|tea time|teatime)\b/.test(t) ? "snack" : null;

  if (/\b(dessert|something sweet|sweet tooth|sweets?)\b/.test(t)) i.style = "dessert";
  else if (/\b(something to drink|drinks?|beverages?|thirsty)\b/.test(t)) i.style = "drink";
  else if (/\b(snacks?|munch|bites|starters?|appeti[sz]ers?)\b/.test(t)) i.style = "snack";

  i.similarToLast = /\b(similar|like|same as|again)\b.*\b(last|previous|usual)\b|\b(my usual|order again)\b/.test(t);
  i.cheaper = /\b(cheaper|less expensive|lower price|too (expensive|much|pricey))\b/.test(t);
  for (const [re, label] of [[/\bjain\b/, "Jain preparation"], [/\bhalal\b/, "halal certification"], [/\bkosher\b/, "kosher certification"], [/calori|\bkcal\b|\bmacros?\b/, "calorie counts"], [/\bketo\b/, "keto suitability"], [/\bdiabeti/, "suitability for diabetes"], [/\borganic\b/, "organic sourcing"]] as const) if (re.test(t)) i.unsupported.push(label);

  return previous && isFollowUp(t, i) ? merge(previous, i) : i;
}

const isFollowUp = (t: string, i: Intent) =>
  i.cheaper || /^(make it|make that|what about|how about|but|and|also|instead|actually|with|without|no |less|more|add|only|for |under |spicier|milder|something else|change|raise|increase|lower)/.test(t) || /\binstead$/.test(t);

/** Later words win; anything not mentioned is carried over. */
export function merge(prev: Intent, next: Intent): Intent {
  const newDish = next.keywords.length || next.cuisines.length;
  return {
    budget: next.budget ?? prev.budget, people: next.people ?? prev.people, diet: next.diet ?? prev.diet, spice: next.spice ?? prev.spice, maxMinutes: next.maxMinutes ?? prev.maxMinutes, mealTime: next.mealTime ?? prev.mealTime,
    tags: next.tags.length ? next.tags : prev.tags, cuisines: newDish ? next.cuisines : prev.cuisines, keywords: newDish ? next.keywords : prev.keywords,
    avoidAllergens: [...new Set([...prev.avoidAllergens, ...next.avoidAllergens])], exclude: [...new Set([...prev.exclude, ...next.exclude])],
    style: next.style !== "meal" ? next.style : prev.style, similarToLast: next.similarToLast || (prev.similarToLast && !newDish), cheaper: next.cheaper, unsupported: next.unsupported,
  };
}

/** Bounds that apply whoever produced the intent. An LLM's numbers are never trusted as-is. */
export function normalise(i: Intent): Intent & { diet: DietPref | null } {
  const clamp = (v: number | null, lo: number, hi: number) => (v == null || !Number.isFinite(v) ? null : Math.min(hi, Math.max(lo, Math.round(v))));
  const words = (xs: string[]) => [...new Set(xs.map((x) => x.toLowerCase().trim()).filter((x) => x.length > 1 && x.length < 40))].slice(0, 6);
  return { ...i, budget: i.budget && i.budget > 0 ? clamp(i.budget, 1, 20_000) : null, people: i.people && i.people > 0 ? clamp(i.people, 1, 10) : null, spice: clamp(i.spice, 0, 3), maxMinutes: i.maxMinutes && i.maxMinutes > 0 ? clamp(i.maxMinutes, 5, 180) : null, keywords: words(i.keywords), exclude: words(i.exclude), unsupported: i.unsupported.map((u) => u.slice(0, 60)).slice(0, 4) };
}
