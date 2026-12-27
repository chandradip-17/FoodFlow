/** Published demo credentials. They only work while DEMO_MODE=true (enforced in server/auth). */
export const DEMO_PASSWORD = "foodflow-demo";
export const DEMO_ACCOUNTS = {
  customer: { email: "customer@demo.foodflow.test", name: "Aarav Shetty", label: "Customer", blurb: "Orders dinner, chats with MealMate, tracks the rider.", home: "/" },
  restaurant: { email: "restaurant@demo.foodflow.test", name: "Meher Kapoor", label: "Restaurant partner", blurb: "Runs Saffron Lane: orders, menu, stock and forecasts.", home: "/partner/dashboard" },
  delivery: { email: "rider@demo.foodflow.test", name: "Suresh Kumar", label: "Delivery partner", blurb: "Accepts pickups and completes deliveries.", home: "/delivery/dashboard" },
  admin: { email: "admin@demo.foodflow.test", name: "Zoya Iyer", label: "Administrator", blurb: "Approves restaurants, watches orders and revenue.", home: "/admin/dashboard" },
} as const;
export type Role = keyof typeof DEMO_ACCOUNTS;
export const ROLES = Object.keys(DEMO_ACCOUNTS) as Role[];
export const EXAMPLE_PROMPTS = [
  "Find me a vegetarian dinner for two under ₹500",
  "I have ₹250 and want a filling vegetarian dinner",
  "Suggest a high-protein lunch under ₹300",
  "Something spicy but not too oily",
  "Build a meal for three people under ₹700",
  "Recommend something similar to my last order",
  "A quick meal that can arrive in 25 minutes",
];
