import type { Allergen, Diet, MealRole, Tag } from "@/lib/catalog";

/** Fictional restaurants and menus. Every photo was checked against the dish it illustrates. */
export type SeedItem = {
  name: string; price: number; img: string; role: MealRole; desc: string;
  diet?: Diet; vegan?: boolean; spice?: 0 | 1 | 2 | 3; serves?: number;
  tags?: Tag[]; allergens?: Allergen[]; cuisine?: string;
  /** Names of option presets below. */
  opts?: (keyof typeof OPTION_PRESETS)[];
  stock?: number; off?: boolean; surplus?: { price: number; qty: number; grams: number };
};
export type SeedRestaurant = {
  slug: string; name: string; desc: string; cuisines: string[]; cover: string; line: string; area: string;
  lat: number; lng: number; level: 1 | 2 | 3; prep: number; fee: number; freeAbove?: number; min: number;
  pureVeg?: boolean; green?: boolean; owner: string; daily: number;
  menu: Record<string, SeedItem[]>; reviews: [number, string][];
};

type Preset = { name: string; kind: "portion" | "spice" | "addon" | "prep"; min: number; max: number; options: [string, number][] };
export const OPTION_PRESETS = {
  spice: { name: "Spice level", kind: "spice", min: 1, max: 1, options: [["Medium", 0], ["Mild", 0], ["Hot", 0]] },
  curryPortion: { name: "Portion", kind: "portion", min: 1, max: 1, options: [["Regular", 0], ["Family pack", 140]] },
  largePortion: { name: "Portion", kind: "portion", min: 1, max: 1, options: [["Regular", 0], ["Large", 60]] },
  pizzaSize: { name: "Size", kind: "portion", min: 1, max: 1, options: [["10 inch", 0], ["12 inch", 120]] },
  drinkSize: { name: "Size", kind: "portion", min: 1, max: 1, options: [["Regular", 0], ["Large", 40]] },
  indianPrep: { name: "Preparation", kind: "prep", min: 0, max: 3, options: [["Less oil", 0], ["No onion or garlic", 0], ["No coriander", 0]] },
  indianAddons: { name: "Add-ons", kind: "addon", min: 0, max: 3, options: [["Extra paneer", 60], ["Boondi raita", 45], ["Onion salad", 20]] },
  biryaniAddons: { name: "Add-ons", kind: "addon", min: 0, max: 3, options: [["Boiled egg", 25], ["Extra raita", 35], ["Mirchi ka salan", 40]] },
  pizzaAddons: { name: "Extra toppings", kind: "addon", min: 0, max: 4, options: [["Extra cheese", 60], ["Olives", 40], ["Jalapeños", 40], ["Mushrooms", 50]] },
  burgerAddons: { name: "Make it yours", kind: "addon", min: 0, max: 4, options: [["Cheese slice", 30], ["Fried egg", 30], ["Caramelised onions", 25], ["Make it a meal with fries", 89]] },
  burgerPrep: { name: "Preparation", kind: "prep", min: 0, max: 2, options: [["No mayo", 0], ["No pickles", 0]] },
  wokAddons: { name: "Add-ons", kind: "addon", min: 0, max: 3, options: [["Extra vegetables", 40], ["Tofu", 60], ["Chilli crisp", 30]] },
  wokPrep: { name: "Preparation", kind: "prep", min: 0, max: 2, options: [["Less oil", 0], ["No spring onion", 0]] },
  dosaAddons: { name: "Add-ons", kind: "addon", min: 0, max: 3, options: [["Extra sambar", 25], ["Podi and ghee", 30], ["Cheese", 40]] },
  bowlAddons: { name: "Add-ons", kind: "addon", min: 0, max: 3, options: [["Boiled egg", 30], ["Grilled tofu", 70], ["Avocado", 90]] },
  bowlPrep: { name: "Dressing", kind: "prep", min: 1, max: 1, options: [["On the side", 0], ["Tossed in", 0]] },
  sweet: { name: "Sweetness", kind: "prep", min: 1, max: 1, options: [["Regular", 0], ["Less sweet", 0]] },
  scoop: { name: "Add-ons", kind: "addon", min: 0, max: 2, options: [["Vanilla ice cream", 50], ["Hot fudge", 35]] },
} satisfies Record<string, Preset>;

export const RESTAURANTS: SeedRestaurant[] = [
  {
    slug: "saffron-lane", name: "Saffron Lane", owner: "Meher Kapoor", daily: 6,
    desc: "North Indian home cooking with a tandoor that never cools down.",
    cuisines: ["North Indian"], cover: "1585937421612-70a008356fbe", line: "14, 80 Feet Road", area: "Indiranagar",
    lat: 12.9698, lng: 77.6433, level: 2, prep: 20, fee: 25, freeAbove: 499, min: 129, green: true,
    menu: {
      "Thalis": [
        { name: "Dal and Roti Thali", price: 169, img: "1546833999-b9f581a1996d", role: "main", desc: "Yellow dal, seasonal sabzi, pickle and two laccha parathas on one steel plate.", spice: 1, tags: ["filling", "comfort", "bestseller"], allergens: ["gluten", "dairy"], opts: ["spice", "indianPrep"], stock: 40, surplus: { price: 99, qty: 8, grams: 450 } },
        { name: "Dark Copper Thali", price: 249, img: "1626777552726-4a6b54c97e46", role: "main", desc: "Two curries, dal, dry sabzi, rice, naan and salad. A full spread for one.", spice: 2, tags: ["filling"], allergens: ["gluten", "dairy", "nuts"], opts: ["spice"], stock: 24 },
      ],
      "Curries": [
        { name: "Paneer Butter Masala", price: 219, img: "1631452180519-c014fe946bc7", role: "curry", serves: 2, desc: "Paneer in a tomato and cashew gravy finished with butter and kasuri methi.", spice: 1, tags: ["comfort", "bestseller"], allergens: ["dairy", "nuts"], opts: ["curryPortion", "spice", "indianPrep", "indianAddons"], stock: 45 },
        { name: "Palak Paneer", price: 209, img: "1589647363585-f4a7d3877b10", role: "curry", serves: 2, desc: "Slow-cooked spinach with cubes of fresh paneer and a garlic tadka.", spice: 1, tags: ["high-protein", "low-oil"], allergens: ["dairy"], opts: ["curryPortion", "spice", "indianPrep"], stock: 30 },
        { name: "Kadhai Chana", price: 169, img: "1596797038530-2c107229654b", role: "curry", serves: 2, vegan: true, desc: "Chickpeas, peppers and crushed coriander seed tossed in an iron kadhai.", spice: 3, tags: ["high-protein", "low-oil"], opts: ["spice", "indianPrep"], stock: 35 },
        { name: "Malai Kofta", price: 239, img: "1606471191009-63994c53433b", role: "curry", serves: 2, desc: "Paneer and potato dumplings in a cream-streaked onion gravy.", spice: 1, tags: ["comfort"], allergens: ["dairy", "nuts", "gluten"], opts: ["curryPortion", "spice"], stock: 18 },
        { name: "Butter Chicken", price: 279, img: "1603894584373-5ac82b2ae398", role: "curry", serves: 2, diet: "non_veg", desc: "Tandoor-charred chicken in a silky tomato and butter sauce.", spice: 1, tags: ["bestseller", "high-protein"], allergens: ["dairy", "nuts"], opts: ["curryPortion", "spice", "indianPrep"], stock: 40 },
        { name: "Keema Masala", price: 289, img: "1505253758473-96b7015fcd40", role: "curry", serves: 2, diet: "non_veg", desc: "Coarse minced mutton with peas, green chilli and whole spices.", spice: 3, tags: ["high-protein"], allergens: ["dairy"], opts: ["spice"], stock: 4 },
      ],
      "Tandoor and breads": [
        { name: "Butter Naan", price: 45, img: "1640625314547-aee9a7696589", role: "bread", desc: "Blistered in the tandoor and brushed with butter. One piece.", allergens: ["gluten", "dairy"], stock: 160 },
        { name: "Steamed Basmati", price: 89, img: "1536304993881-ff6e9eefa2a6", role: "rice", serves: 2, vegan: true, desc: "Long-grain basmati, steamed and rested.", tags: ["light", "low-oil"], stock: 60 },
        { name: "Achari Paneer Tikka", price: 199, img: "1567188040759-fb8a883dc6d8", role: "starter", serves: 2, desc: "Paneer marinated in pickling spices and mustard oil, charred on skewers.", spice: 2, tags: ["high-protein"], allergens: ["dairy", "mustard"], opts: ["spice"], stock: 2 },
        { name: "Half Tandoori Chicken", price: 269, img: "1626074353765-517a681e40be", role: "starter", serves: 2, diet: "non_veg", desc: "Four pieces, overnight yoghurt marinade, Kashmiri chilli.", spice: 2, tags: ["high-protein", "low-oil"], allergens: ["dairy"], opts: ["spice"], stock: 20 },
        { name: "Punjabi Samosa Pair", price: 59, img: "1601050690597-df0568f70950", role: "side", vegan: true, desc: "Two pieces. Potato, peas and pomegranate seed in a short, crisp shell.", spice: 2, allergens: ["gluten"], stock: 50 },
      ],
    },
    reviews: [[5, "The paneer butter masala tastes like it was made for a family, not a delivery box."], [5, "Naan was still soft when it reached. That never happens."], [4, "Good thali, generous dal. I would like a bit more sabzi."], [5, "Palak paneer is not swimming in oil. Ordering again."], [4, "Butter chicken is on the sweeter side but very good."], [3, "Food was great, one naan was missing. They refunded it quickly."]],
  },
  {
    slug: "biryani-bureau", name: "Biryani Bureau", owner: "Faizan Qureshi", daily: 6,
    desc: "Sealed-pot dum biryani, cooked in small batches through the day.",
    cuisines: ["Biryani", "North Indian"], cover: "1589302168068-964664d93dc0", line: "3, 6th Block Main Road", area: "Koramangala",
    lat: 12.9377, lng: 77.6231, level: 2, prep: 22, fee: 30, freeAbove: 599, min: 149,
    menu: {
      "Dum biryani": [
        { name: "Hyderabadi Chicken Dum Biryani", price: 259, img: "1631515243349-e0cb75fb8d3a", role: "main", diet: "non_veg", desc: "Bone-in chicken, aged basmati and fried onions, sealed and slow-cooked.", spice: 3, tags: ["filling", "bestseller"], allergens: ["dairy"], cuisine: "Biryani", opts: ["largePortion", "spice", "biryaniAddons"], stock: 50, surplus: { price: 169, qty: 6, grams: 500 } },
        { name: "Lucknowi Chicken Biryani", price: 279, img: "1589302168068-964664d93dc0", role: "main", diet: "non_veg", desc: "Gentler and more fragrant, with kewra, saffron milk and no red chilli.", spice: 1, tags: ["filling"], allergens: ["dairy"], cuisine: "Biryani", opts: ["largePortion", "biryaniAddons"], stock: 30 },
        { name: "Subz Dum Biryani", price: 199, img: "1642821373181-696a54913e93", role: "main", desc: "Seasonal vegetables and mint layered in a clay handi, with raita.", spice: 2, tags: ["filling", "bestseller"], allergens: ["dairy"], cuisine: "Biryani", opts: ["largePortion", "spice", "biryaniAddons"], stock: 40 },
        { name: "Kolkata Aloo Biryani", price: 179, img: "1633945274405-b6c8069047b0", role: "main", diet: "egg", desc: "Whole potatoes and egg in lightly sweet, rose-scented rice.", spice: 1, tags: ["filling", "comfort"], allergens: ["dairy", "egg"], cuisine: "Biryani", opts: ["largePortion"], stock: 25 },
        { name: "Zafrani Pulao Family Pot", price: 329, img: "1697155406055-2db32d47ca07", role: "main", serves: 3, desc: "Saffron and mint pulao in a sharing pot. Feeds three.", spice: 1, tags: ["filling", "low-oil"], allergens: ["dairy", "nuts"], cuisine: "Biryani", stock: 14 },
      ],
      "Kebabs and sides": [
        { name: "Charcoal Boti Kebab", price: 229, img: "1599487488170-d11ec9c172f0", role: "starter", serves: 2, diet: "non_veg", cuisine: "North Indian", desc: "Chicken thigh skewers grilled over coal and finished with chaat masala.", spice: 2, tags: ["high-protein", "low-oil"], allergens: ["dairy"], opts: ["spice"], stock: 25 },
        { name: "Pepper Chicken Toss", price: 219, img: "1628294895950-9805252327bc", role: "starter", serves: 2, diet: "non_veg", cuisine: "North Indian", desc: "Boneless chicken with onion, tomato and cracked black pepper.", spice: 3, tags: ["high-protein"], allergens: ["sesame", "soy"], opts: ["spice"], stock: 22 },
        { name: "Tandoori Platter with Roti", price: 299, img: "1617692855027-33b14f061079", role: "main", serves: 2, diet: "non_veg", cuisine: "North Indian", desc: "Tandoori chicken on the bone with a basket of rotis and green chutney.", spice: 2, tags: ["high-protein", "filling"], allergens: ["dairy", "gluten"], opts: ["spice"], stock: 4 },
      ],
    },
    reviews: [[5, "Proper dum biryani. The masala was at the bottom where it belongs."], [4, "Spicy, as promised. Get the extra raita."], [5, "The veg biryani is not an afterthought here."], [4, "Portion is honest for one hungry person."], [3, "Tasty, but arrived ten minutes late on a Friday night."], [5, "Lucknowi version is lovely if you do not want heat."]],
  },
  {
    slug: "forno-rosso", name: "Forno Rosso", owner: "Ananya D'Souza", daily: 5,
    desc: "Slow-fermented pizza from a very hot oven, plus a short pasta list.",
    cuisines: ["Pizza", "Italian"], cover: "1574071318508-1cdbab80d002", line: "221, 12th Main", area: "Indiranagar",
    lat: 12.9735, lng: 77.6389, level: 3, prep: 18, fee: 35, freeAbove: 699, min: 199, green: true,
    menu: {
      "Pizza": [
        { name: "Margherita", price: 279, img: "1574071318508-1cdbab80d002", role: "main", serves: 2, desc: "Tomato, fior di latte and basil on a 48-hour dough.", tags: ["bestseller", "comfort"], allergens: ["gluten", "dairy"], cuisine: "Pizza", opts: ["pizzaSize", "pizzaAddons"], stock: 40 },
        { name: "Cherry Tomato and Basil", price: 319, img: "1595854341625-f33ee10dbf94", role: "main", serves: 2, desc: "Roasted cherry tomatoes, mozzarella and a lot of fresh basil.", tags: ["light"], allergens: ["gluten", "dairy"], cuisine: "Pizza", opts: ["pizzaSize", "pizzaAddons"], stock: 24 },
        { name: "Spinach and Ricotta", price: 349, img: "1593560708920-61dd98c46a4e", role: "main", serves: 2, desc: "Wilted spinach and spoonfuls of ricotta over a garlicky tomato base.", allergens: ["gluten", "dairy"], cuisine: "Pizza", opts: ["pizzaSize", "pizzaAddons"], stock: 18 },
        { name: "Farmhouse", price: 339, img: "1576458088443-04a19bb13da6", role: "main", serves: 2, desc: "Peppers, olives, tomato and jalapeño under a full layer of cheese.", spice: 1, tags: ["filling"], allergens: ["gluten", "dairy"], cuisine: "Pizza", opts: ["pizzaSize", "pizzaAddons"], stock: 26, surplus: { price: 199, qty: 5, grams: 420 } },
        { name: "Chicken Pepperoni", price: 399, img: "1628840042765-356cda07504e", role: "main", serves: 2, diet: "non_veg", desc: "Chicken pepperoni that cups and crisps at the edges.", spice: 1, tags: ["bestseller", "filling"], allergens: ["gluten", "dairy"], cuisine: "Pizza", opts: ["pizzaSize", "pizzaAddons"], stock: 30 },
        { name: "Smoked BBQ Chicken", price: 389, img: "1565299624946-b28f40a0ae38", role: "main", serves: 2, diet: "non_veg", desc: "Pulled chicken, red onion, coriander and a smoky glaze.", spice: 1, tags: ["filling", "high-protein"], allergens: ["gluten", "dairy", "mustard"], cuisine: "Pizza", opts: ["pizzaSize", "pizzaAddons"], stock: 20 },
      ],
      "Pasta and sides": [
        { name: "Penne Arrabbiata", price: 249, img: "1621996346565-e3dbc646d9a9", role: "main", vegan: true, desc: "Tomato, garlic and enough chilli to notice.", spice: 2, tags: ["filling"], allergens: ["gluten"], cuisine: "Italian", stock: 28 },
        { name: "Prawn Spaghetti", price: 379, img: "1563379926898-05f4575a45d8", role: "main", diet: "non_veg", desc: "Pan-tossed prawns, cherry tomato, garlic and parsley.", spice: 1, tags: ["high-protein"], allergens: ["gluten", "shellfish"], cuisine: "Italian", stock: 12 },
        { name: "Garlic Bread with Herbs", price: 129, img: "1619535860434-ba1d8fa12536", role: "side", serves: 2, desc: "Eight pieces, garlic butter, oregano and mozzarella.", tags: ["bestseller"], allergens: ["gluten", "dairy"], cuisine: "Italian", stock: 45 },
        { name: "Tiramisu", price: 179, img: "1571877227200-a0d98ea607e9", role: "dessert", diet: "egg", desc: "Coffee-soaked sponge, mascarpone and cocoa. No alcohol.", allergens: ["gluten", "dairy", "egg"], cuisine: "Desserts", stock: 5 },
        { name: "Mint and Lime Soda", price: 89, img: "1513558161293-cdaf765ed2fd", role: "drink", vegan: true, desc: "Fresh mint, lime and soda over ice.", tags: ["light"], cuisine: "Beverages", opts: ["sweet"], stock: 50 },
      ],
    },
    reviews: [[5, "The crust has real flavour. You can tell the dough was given time."], [4, "Margherita is the one to get. Simple and right."], [5, "Garlic bread vanished before the pizza was opened."], [4, "Pricier than the chains and worth it."], [3, "Lovely pizza, slightly cold at the edges on arrival."], [5, "Arrabbiata has a proper kick."]],
  },
  {
    slug: "smash-theory", name: "Smash Theory", owner: "Kabir Anand", daily: 6,
    desc: "Thin patties, hard sear, soft buns. Burgers with a method.",
    cuisines: ["Burgers", "American"], cover: "1551782450-a2132b4ba21d", line: "77, 27th Main", area: "HSR Layout",
    lat: 12.9141, lng: 77.6411, level: 2, prep: 14, fee: 29, freeAbove: 499, min: 149,
    menu: {
      "Burgers": [
        { name: "Paneer Crunch Burger", price: 179, img: "1520072959219-c595dc870360", role: "main", desc: "Crumbed paneer, tomato relish, rocket and herb mayo.", spice: 1, tags: ["filling", "bestseller"], allergens: ["gluten", "dairy", "sesame"], cuisine: "Burgers", opts: ["burgerAddons", "burgerPrep"], stock: 40 },
        { name: "Bean and Beet Burger", price: 169, img: "1550547660-d9450f859349", role: "main", vegan: true, desc: "Two sliders of black bean and beetroot with greens and mustard.", tags: ["light"], allergens: ["gluten", "sesame", "mustard"], cuisine: "Burgers", opts: ["burgerAddons", "burgerPrep"], stock: 22 },
        { name: "The Original Smash", price: 219, img: "1568901346375-23c9450c58cd", role: "main", diet: "non_veg", desc: "Double chicken patty, American cheese, pickles and theory sauce.", spice: 1, tags: ["bestseller", "filling"], allergens: ["gluten", "dairy", "egg", "mustard", "sesame"], cuisine: "Burgers", opts: ["burgerAddons", "burgerPrep"], stock: 50 },
        { name: "Lamb Stack", price: 299, img: "1553979459-d2229ba7433b", role: "main", diet: "non_veg", desc: "Three lamb patties, cheddar, turkey rashers and burger sauce.", spice: 1, tags: ["filling", "high-protein"], allergens: ["gluten", "dairy", "egg", "mustard", "sesame"], cuisine: "Burgers", opts: ["burgerAddons", "burgerPrep"], stock: 16 },
        { name: "Pulled Chicken Slaw Bun", price: 209, img: "1606755962773-d324e0a13086", role: "main", diet: "non_veg", desc: "Smoky pulled chicken and creamy slaw in a brioche bun.", spice: 2, tags: ["filling"], allergens: ["gluten", "dairy", "egg"], cuisine: "Burgers", opts: ["burgerAddons"], stock: 24, surplus: { price: 129, qty: 7, grams: 280 } },
      ],
      "Sides": [
        { name: "Salted Fries", price: 99, img: "1606755456206-b25206cde27e", role: "side", vegan: true, desc: "Skin-off, twice fried, properly salted.", tags: ["bestseller"], cuisine: "American", stock: 80 },
        { name: "Parmesan Herb Fries", price: 139, img: "1573080496219-bb080dd4f877", role: "side", desc: "Fries under parmesan, parsley and garlic oil.", allergens: ["dairy"], cuisine: "American", stock: 40 },
        { name: "Onion Rings", price: 119, img: "1639024471283-03518883512d", role: "side", serves: 2, desc: "Thick-cut, beer-free batter, very loud.", allergens: ["gluten"], cuisine: "American", stock: 6 },
        { name: "Chicken Tenders", price: 189, img: "1562967914-608f82629710", role: "starter", serves: 2, diet: "non_veg", desc: "Six buttermilk tenders with garlic dip.", spice: 1, tags: ["high-protein"], allergens: ["gluten", "dairy", "egg"], cuisine: "American", opts: ["spice"], stock: 30 },
        { name: "Cookies and Cream Shake", price: 159, img: "1572490122747-3968b75cc699", role: "drink", desc: "Vanilla ice cream blended with chocolate sandwich cookies.", allergens: ["dairy", "gluten"], cuisine: "Beverages", opts: ["sweet"], stock: 30 },
      ],
    },
    reviews: [[5, "Lacy, crisp edges on the patty. They know what they are doing."], [4, "The paneer burger is better than most chicken ones nearby."], [5, "Fries stayed crisp. Vented box, clever."], [3, "Good burger, sauce was heavy-handed today."], [4, "Fast. Twenty-two minutes to my door."], [5, "Lamb Stack is a commitment and I respect it."]],
  },
  {
    slug: "wok-and-ember", name: "Wok & Ember", owner: "Tenzin Lama", daily: 5,
    desc: "High-flame wok cooking and hand-pleated dumplings.",
    cuisines: ["Chinese", "Asian"], cover: "1534422298391-e4f8c172dddb", line: "45, 5th Block", area: "Koramangala",
    lat: 12.9339, lng: 77.6209, level: 2, prep: 16, fee: 29, freeAbove: 549, min: 149, green: true,
    menu: {
      "Noodles and rice": [
        { name: "Vegetable Hakka Noodles", price: 179, img: "1585032226651-759b368d7246", role: "main", vegan: true, desc: "Wok-tossed noodles with carrot, capsicum and spring onion.", spice: 1, tags: ["filling", "bestseller"], allergens: ["gluten", "soy"], cuisine: "Chinese", opts: ["spice", "wokAddons", "wokPrep"], stock: 45, surplus: { price: 109, qty: 6, grams: 380 } },
        { name: "Chilli Garlic Noodles", price: 189, img: "1612929633738-8fe44f7ec841", role: "main", vegan: true, desc: "Thin noodles, burnt garlic and dried red chilli.", spice: 3, tags: ["filling"], allergens: ["gluten", "soy"], cuisine: "Chinese", opts: ["wokAddons", "wokPrep"], stock: 35 },
        { name: "Egg Fried Rice", price: 189, img: "1603133872878-684f208fb84b", role: "main", diet: "egg", desc: "Day-old rice, scrambled egg, peas and white pepper.", tags: ["filling", "comfort"], allergens: ["egg", "soy"], cuisine: "Chinese", opts: ["wokAddons", "wokPrep"], stock: 35 },
        { name: "Burnt Garlic Lemon Rice", price: 199, img: "1512058564366-18510be2db19", role: "main", vegan: true, desc: "Charred garlic, broccoli, lemon and herbs through loose rice.", spice: 1, tags: ["low-oil"], allergens: ["soy"], cuisine: "Chinese", opts: ["wokAddons"], stock: 25 },
      ],
      "Dumplings": [
        { name: "Steamed Vegetable Momos", price: 139, img: "1496116218417-1a781b1c416c", role: "starter", vegan: true, desc: "Six thin-skinned parcels with a roasted tomato dip.", spice: 1, tags: ["light", "low-oil", "bestseller"], allergens: ["gluten", "soy", "sesame"], cuisine: "Chinese", stock: 40 },
        { name: "Pan-fried Gyoza", price: 169, img: "1583224994076-ae951d019af7", role: "starter", vegan: true, desc: "Cabbage and tofu gyoza, crisp on one side.", allergens: ["gluten", "soy", "sesame"], cuisine: "Asian", stock: 28 },
        { name: "Chicken Dim Sum Basket", price: 219, img: "1563245372-f21724e3856d", role: "starter", serves: 2, diet: "non_veg", desc: "Eight open-top dumplings with soy and ginger.", tags: ["high-protein", "low-oil"], allergens: ["gluten", "soy", "sesame"], cuisine: "Chinese", stock: 24 },
        { name: "Wontons in Chilli Oil", price: 199, img: "1541696432-82c6da8ce7bf", role: "starter", diet: "non_veg", desc: "Silky chicken wontons, black vinegar and coriander.", spice: 3, allergens: ["gluten", "soy", "sesame"], cuisine: "Chinese", stock: 20 },
      ],
      "Bowls and mains": [
        { name: "Orange Chicken", price: 269, img: "1525755662778-989d0524087e", role: "main", diet: "non_veg", desc: "Crisp chicken in citrus glaze with broccoli.", spice: 1, tags: ["high-protein", "bestseller"], allergens: ["gluten", "soy"], cuisine: "Chinese", opts: ["spice"], stock: 25 },
        { name: "Shoyu Ramen", price: 289, img: "1591814468924-caf88d1232e1", role: "main", diet: "non_veg", desc: "Soy broth, minced chicken, greens and a jammy egg.", spice: 1, tags: ["comfort", "filling"], allergens: ["gluten", "soy", "egg", "sesame"], cuisine: "Asian", stock: 18 },
        { name: "Coconut Laksa", price: 279, img: "1617093727343-374698b1b08d", role: "main", diet: "non_veg", desc: "Sliced chicken and noodles in spiced coconut broth.", spice: 2, tags: ["filling"], allergens: ["gluten", "soy", "shellfish"], cuisine: "Asian", stock: 0 },
      ],
    },
    reviews: [[5, "Actual wok smoke in the noodles. Rare in a delivery box."], [4, "Momos are delicate and the dip is great."], [4, "Chilli garlic noodles are not joking about the chilli."], [5, "Compostable boxes that did not leak. Nice touch."], [3, "Ramen travels okay, noodles softened a little."], [5, "Orange chicken stayed crisp."]],
  },
  {
    slug: "dakshin-tiffin-room", name: "Dakshin Tiffin Room", owner: "Lakshmi Narayan", daily: 6,
    desc: "Pure vegetarian tiffin, from first-light idlis to late-night dosa.",
    cuisines: ["South Indian", "Street Food"], cover: "1668236543090-82eba5ee5976", line: "9, 4th Block Market Road", area: "Jayanagar",
    lat: 12.9345, lng: 77.5921, level: 1, prep: 12, fee: 25, freeAbove: 399, min: 99, pureVeg: true, green: true,
    menu: {
      "Tiffin": [
        { name: "Masala Dosa Platter", price: 139, img: "1668236543090-82eba5ee5976", role: "main", desc: "Crisp dosa, potato masala, sambar and three chutneys.", spice: 1, tags: ["filling", "bestseller"], allergens: ["dairy", "mustard"], cuisine: "South Indian", opts: ["dosaAddons", "indianPrep"], stock: 60 },
        { name: "Ghee Roast Dosa", price: 129, img: "1694849789325-914b71ab4075", role: "main", desc: "Paper-thin, deep golden, with coconut chutney and sambar.", tags: ["comfort"], allergens: ["dairy", "mustard"], cuisine: "South Indian", opts: ["dosaAddons"], stock: 45 },
        { name: "Steamed Idli Trio", price: 79, img: "1589301760014-d929f3979dbc", role: "main", vegan: true, desc: "Three soft rice and urad cakes with fresh coconut chutney.", tags: ["light", "low-oil", "bestseller"], allergens: ["mustard"], cuisine: "South Indian", opts: ["dosaAddons"], stock: 70 },
        { name: "Idli Vada Combo", price: 109, img: "1630383249896-424e482df921", role: "main", vegan: true, desc: "Two idlis, one crisp vada, sambar and two chutneys.", spice: 1, tags: ["filling"], allergens: ["mustard"], cuisine: "South Indian", opts: ["dosaAddons"], stock: 50, surplus: { price: 65, qty: 10, grams: 300 } },
        { name: "Adai with Podi", price: 119, img: "1630409351241-e90e7f5e434d", role: "main", vegan: true, desc: "Thick mixed-lentil pancake, spiced and griddled.", spice: 2, tags: ["high-protein", "low-oil"], allergens: ["mustard"], cuisine: "South Indian", stock: 25 },
        { name: "Banana Leaf Meal", price: 189, img: "1625398407796-82650a8c135f", role: "main", vegan: true, desc: "Rice, sambar, poriyal, pickle and appalam on a leaf.", spice: 2, tags: ["filling", "bestseller"], allergens: ["mustard"], cuisine: "South Indian", stock: 30 },
      ],
      "Chaat and street food": [
        { name: "Pav Bhaji", price: 129, img: "1626132647523-66f5bf380027", role: "main", desc: "Buttery vegetable mash with four toasted pavs.", spice: 2, tags: ["filling", "comfort"], allergens: ["gluten", "dairy"], cuisine: "Street Food", opts: ["spice"], stock: 40 },
        { name: "Papdi Chaat", price: 89, img: "1610192244261-3f33de3f55e4", role: "side", desc: "Crisp papdi, chickpeas, yoghurt, tamarind and sev.", spice: 2, allergens: ["gluten", "dairy"], cuisine: "Street Food", stock: 35 },
        { name: "Cocktail Samosas", price: 79, img: "1601050690117-94f5f6fa8bd7", role: "side", serves: 2, vegan: true, desc: "Five bite-size samosas with mint and tamarind chutney.", spice: 2, allergens: ["gluten"], cuisine: "Street Food", stock: 40 },
      ],
      "Tea": [
        { name: "Sulaimani Chai", price: 39, img: "1571934811356-5cc061b6821f", role: "drink", vegan: true, desc: "Black tea with lemon, cardamom and a little sugar.", tags: ["light"], cuisine: "Beverages", opts: ["sweet"], stock: 90 },
      ],
    },
    reviews: [[5, "Dosa was crisp after a twenty minute ride. I do not know how."], [5, "Best value meal on this app."], [4, "Sambar has real depth. Chutney could be thicker."], [5, "Idlis like clouds."], [4, "Pav bhaji portion is generous."], [4, "Simple, quick, consistent."]],
  },
  {
    slug: "greenhouse-kitchen", name: "Greenhouse Kitchen", owner: "Ira Menon", daily: 4,
    desc: "Bowls, salads and grills built around whatever is good this week.",
    cuisines: ["Healthy"], cover: "1490645935967-10de6ba17061", line: "18, Inner Ring Road", area: "Domlur",
    lat: 12.9588, lng: 77.6412, level: 2, prep: 14, fee: 25, freeAbove: 599, min: 149, green: true,
    menu: {
      "Bowls": [
        { name: "Rainbow Chickpea Bowl", price: 229, img: "1512621776951-a57141f2eefd", role: "main", vegan: true, desc: "Chickpeas, avocado, sweet potato, cabbage and leaves with lemon tahini.", tags: ["high-protein", "low-oil", "bestseller"], allergens: ["sesame"], opts: ["bowlPrep", "bowlAddons"], stock: 30 },
        { name: "Quinoa Garden Bowl", price: 239, img: "1547592180-85f173990554", role: "main", vegan: true, desc: "Quinoa, green beans, tomato and roasted carrot with herb oil.", tags: ["light", "low-oil"], opts: ["bowlPrep", "bowlAddons"], stock: 24, surplus: { price: 149, qty: 4, grams: 350 } },
        { name: "Salmon Poke Bowl", price: 399, img: "1546069901-ba9599a7e63c", role: "main", diet: "non_veg", desc: "Seared salmon, egg, avocado, corn and greens.", tags: ["high-protein", "low-oil"], allergens: ["fish", "egg", "soy", "sesame"], opts: ["bowlPrep"], stock: 10 },
        { name: "Basil Tofu Skillet", price: 249, img: "1604908176997-125f25cc6f3d", role: "main", vegan: true, desc: "Golden tofu, cherry tomato and courgette with torn basil.", spice: 2, tags: ["high-protein", "low-oil"], allergens: ["soy"], opts: ["spice"], stock: 20 },
      ],
      "Grills": [
        { name: "Lemon Herb Grilled Chicken", price: 279, img: "1532550907401-a500c9a57435", role: "main", diet: "non_veg", desc: "Chicken breast, charred courgette, carrots and lemon.", tags: ["high-protein", "low-oil", "bestseller"], opts: ["bowlAddons"], stock: 28 },
        { name: "Peri Peri Chicken Plate", price: 249, img: "1598515214211-89d3c73ae83b", role: "main", diet: "non_veg", desc: "Grilled chicken with peri peri rub, corn, peas and mash.", spice: 2, tags: ["high-protein", "filling"], allergens: ["dairy"], opts: ["spice"], stock: 28 },
      ],
      "Salads and lighter plates": [
        { name: "Pomegranate Avocado Salad", price: 219, img: "1511690743698-d9d85f2fbf38", role: "main", vegan: true, desc: "Baby spinach, avocado, carrot and pomegranate.", tags: ["light", "low-oil"], opts: ["bowlPrep", "bowlAddons"], stock: 18 },
        { name: "Greek-style Feta Salad", price: 209, img: "1540189549336-e6e99c3679fe", role: "main", desc: "Mixed leaves, feta, red onion, walnut and croutons.", tags: ["light"], allergens: ["dairy", "gluten", "nuts"], opts: ["bowlPrep"], stock: 20 },
        { name: "Pea and Mint Soup", price: 149, img: "1626200419199-391ae4be7a41", role: "side", desc: "Blended peas and mint with a sesame breadstick.", tags: ["light", "low-oil"], allergens: ["gluten", "sesame", "dairy"], stock: 20 },
        { name: "Egg and Avocado Toast", price: 179, img: "1525351484163-7529414344d8", role: "main", diet: "egg", desc: "Sourdough, smashed avocado and a fried egg with chilli.", spice: 1, tags: ["high-protein"], allergens: ["gluten", "egg"], opts: ["bowlAddons"], stock: 25 },
      ],
      "Pressed and blended": [
        { name: "Kale and Apple Juice", price: 129, img: "1610970881699-44a5587cabec", role: "drink", vegan: true, desc: "Cold-pressed kale, green apple, cucumber and kiwi.", tags: ["light"], cuisine: "Beverages", stock: 30 },
        { name: "Mixed Berry Smoothie", price: 169, img: "1553530666-ba11a7da3888", role: "drink", desc: "Berries, banana and yoghurt. No added sugar.", allergens: ["dairy"], cuisine: "Beverages", stock: 25 },
      ],
    },
    reviews: [[5, "Finally a salad that is a full meal."], [4, "Grilled chicken was juicy, not gym-dry."], [5, "Dressing on the side by default. Thank you."], [4, "Slightly expensive, very fresh."], [5, "The tofu skillet converted my flatmate."], [3, "Good bowl, I wanted more quinoa."]],
  },
  {
    slug: "sugar-and-steam", name: "Sugar & Steam", owner: "Rhea Fernandes", daily: 4,
    desc: "A late-opening dessert bar with serious coffee.",
    cuisines: ["Desserts", "Beverages"], cover: "1567620905732-2d1ec7ab7445", line: "5, 17th Cross", area: "HSR Layout",
    lat: 12.9122, lng: 77.6446, level: 2, prep: 10, fee: 25, freeAbove: 449, min: 99,
    menu: {
      "Desserts": [
        { name: "Brownie Sundae", price: 189, img: "1624353365286-3f8d62daad51", role: "dessert", diet: "egg", desc: "Warm walnut brownie, two scoops and hot fudge.", tags: ["bestseller"], allergens: ["gluten", "dairy", "egg", "nuts"], cuisine: "Desserts", opts: ["scoop"], stock: 25 },
        { name: "Fudge Brownie Stack", price: 129, img: "1606313564200-e75d5e30476c", role: "dessert", desc: "Three small eggless brownies with chocolate drizzle.", allergens: ["gluten", "dairy"], cuisine: "Desserts", opts: ["scoop"], stock: 30, surplus: { price: 75, qty: 9, grams: 180 } },
        { name: "Blueberry Cheesecake", price: 199, img: "1533134242443-d4fd215305ad", role: "dessert", desc: "Eggless baked cheesecake with blueberry compote.", tags: ["bestseller"], allergens: ["gluten", "dairy"], cuisine: "Desserts", stock: 3 },
        { name: "Raspberry Layer Cake", price: 189, img: "1565958011703-44f9829ba187", role: "dessert", diet: "egg", desc: "Pistachio sponge, raspberry and light cream.", allergens: ["gluten", "dairy", "egg", "nuts"], cuisine: "Desserts", stock: 12 },
        { name: "Strawberry Crepes", price: 179, img: "1587314168485-3236d6710814", role: "dessert", diet: "egg", desc: "Thin crepes, whipped cream and fresh strawberries.", allergens: ["gluten", "dairy", "egg"], cuisine: "Desserts", stock: 15 },
        { name: "Buttermilk Pancakes", price: 199, img: "1567620905732-2d1ec7ab7445", role: "dessert", serves: 2, diet: "egg", desc: "A tall stack with maple syrup and mint.", tags: ["filling"], allergens: ["gluten", "dairy", "egg"], cuisine: "Desserts", opts: ["scoop"], stock: 20 },
        { name: "Belgian Waffles", price: 169, img: "1562376552-0d160a2f238d", role: "dessert", diet: "egg", desc: "Two crisp waffles with blueberries.", allergens: ["gluten", "dairy", "egg"], cuisine: "Desserts", opts: ["scoop"], stock: 22 },
        { name: "Blackberry Sorbet Pops", price: 119, img: "1488900128323-21503983a07e", role: "dessert", vegan: true, desc: "Two dairy-free pops made with blackberries and cane sugar.", tags: ["light"], cuisine: "Desserts", stock: 18 },
        { name: "Dark Chocolate Cookies", price: 109, img: "1499636136210-6f4ee915583e", role: "dessert", serves: 2, desc: "Three eggless cookies, sea salt on top.", allergens: ["gluten", "dairy"], cuisine: "Desserts", stock: 35 },
      ],
      "Coffee and coolers": [
        { name: "Cold Brew with Cream", price: 149, img: "1461023058943-07fcbe16d735", role: "drink", desc: "Sixteen-hour cold brew with a pour of cream.", tags: ["bestseller"], allergens: ["dairy"], cuisine: "Beverages", opts: ["drinkSize", "sweet"], stock: 40 },
        { name: "Cappuccino", price: 129, img: "1509042239860-f550ce710b93", role: "drink", desc: "Double shot, silky milk.", allergens: ["dairy"], cuisine: "Beverages", opts: ["drinkSize", "sweet"], stock: 50 },
        { name: "Mango Cooler", price: 129, img: "1546173159-315724a31696", role: "drink", vegan: true, desc: "Mango pulp, lime and crushed ice.", tags: ["bestseller", "light"], cuisine: "Beverages", opts: ["drinkSize", "sweet"], stock: 45 },
        { name: "Watermelon Mint Cooler", price: 119, img: "1527661591475-527312dd65f5", role: "drink", vegan: true, desc: "Watermelon, mint and kumquat over ice.", tags: ["light"], cuisine: "Beverages", opts: ["sweet"], stock: 30 },
        { name: "Fresh Orange Juice", price: 119, img: "1600271886742-f049cd451bba", role: "drink", vegan: true, desc: "Squeezed to order. Nothing added.", tags: ["light"], cuisine: "Beverages", opts: ["drinkSize"], stock: 30, off: true },
      ],
    },
    reviews: [[5, "Sundae arrived with the ice cream packed separately. Genius."], [4, "Cheesecake is dense and not too sweet."], [5, "Cold brew is the real deal."], [4, "Pancakes hold up well in delivery."], [5, "Our default after-dinner order."], [3, "Waffles softened a bit on the way."]],
  },
];

export const CUSTOMERS = ["Aarav Shetty", "Diya Raman", "Rohan Bose", "Sana Merchant", "Vikram Rao", "Nisha Pillai", "Arjun Malhotra", "Pooja Hegde", "Imran Sheikh", "Tara Kulkarni", "Dev Chatterjee", "Leela Thomas", "Karan Bedi"];
export const RIDERS: [string, string, string][] = [["Suresh Kumar", "Electric scooter", "KA 03 EV 4821"], ["Anil Gowda", "Motorcycle", "KA 51 HB 1174"], ["Fatima Begum", "Electric scooter", "KA 01 EV 9036"], ["Joseph Mathew", "Bicycle", "No plate"]];

export const COUPONS = [
  { code: "FLOW50", description: "₹50 off orders above ₹299", kind: "flat", value: 5000, minOrder: 29900, perUserLimit: 5 },
  { code: "FEAST20", description: "20% off up to ₹120 on orders above ₹499", kind: "percent", value: 20, maxDiscount: 12000, minOrder: 49900 },
  { code: "FREERIDE", description: "Free delivery on orders above ₹199", kind: "free_delivery", value: 0, minOrder: 19900 },
  { code: "WELCOME100", description: "₹100 off your first order above ₹249", kind: "flat", value: 10000, minOrder: 24900, firstOrderOnly: true, perUserLimit: 1 },
] as const;
