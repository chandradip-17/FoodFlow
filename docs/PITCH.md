# Three-minute pitch

## Before you go on

1. Open `/demo`, press **Reset demo data**, then **Open split view**.
2. Click through the pages once so the photos are cached.
3. Turn the laptop's sound on. The kitchen chimes when an order arrives.
4. Keep a second tab on `/partner/analytics`.

## Script

**0:00 The problem.** *Split view, customer on the left.*
"It's eight o'clock. Two of us, one's vegetarian, we've got 500 rupees. Every food app answers that with a list of restaurants, and leaves the arithmetic to us. Then the delivery fee and tax push us over anyway."

**0:20 MealMate.** *Type: Find me a vegetarian dinner for two under ₹500.*
"I just say it. FoodFlow gives me a whole meal for two, from one kitchen. The total includes delivery and tax, and it's inside my budget. It tells me why it picked each dish. And it can't make a dish up: the AI only reads my sentence. Our own optimizer picks from what's in stock right now."

**0:55 Order.** *Add this meal to cart, Checkout, UPI, Approve payment.*
"One tap for the bundle. The server prices it again before I pay. This payment is a simulator, and it says so, but it goes through the same signed path a real gateway uses."

**1:20 The kitchen.** *Middle pane: Accept, Start cooking.*
"The restaurant already has it. No refresh. I accept, and the customer's screen moves."

**1:40 The rider.** *Right pane: Accept delivery. Middle: Mark as ready. Right: I have collected it.*
"A rider gets the offer, collects it, and the customer sees them on the map. The movement is simulated here. With a rider's phone it's their real position."

**2:10 The business.** *Second tab: Demand.*
"This is what the kitchen gets that it doesn't get today. Tomorrow's likely orders, dish by dish, against tonight's stock. And what's running low right now. What's left over goes out as a surplus deal instead of in the bin."

**2:40 Close.** *Back to split view: Mark as delivered.*
"The diner gets a decision instead of a list. The kitchen wastes less. The platform earns a commission on every order. That's FoodFlow, and everything you saw is running."

## If something goes wrong

- **No internet:** the map and any uncached photos will be blank. Ordering still works.
- **An order gets stuck:** press Reset demo data. It takes a few seconds and signs everyone back in.
- **Someone asks for another request:** the prompts listed on `/demo` are good ones.

## Questions judges may ask

**Is the AI real?**
There are two parts. Understanding the sentence uses a language model when a key is set, and built-in rules when it isn't. The screen says which is running. Choosing the meal is always our optimizer, on purpose: it's repeatable, explainable and free to run.

**What stops it hallucinating?**
The model never sees the menu and never names a dish or price. It returns constraints like budget 500, people 2, vegetarian. Everything on screen comes from the database.

**What about allergies?**
Allergens are a hard filter, not a preference. But restaurants declare them, so the app tells people with a serious allergy to call the kitchen.

**How is this different from Swiggy or Zomato?**
They're built for browsing. We start from the constraint: this much money, these people, this diet. And the same demand data helps kitchens plan stock and sell surplus.

**Why wouldn't they copy it?**
They could copy the chat box. The harder part is reliable structured menus: what serves how many, what goes with what, what's in stock. That improves with every kitchen we add. It's a head start, not a wall.

**How do you make money?**
Commission on food sales, 15% by default and adjustable per restaurant. Later, possibly paid forecasting tools for kitchens. We haven't tested that price with real restaurants yet.

**Is this data real?**
No. Restaurants, orders and reviews are generated samples and are labelled. The software running on them is real.

**How good is the forecast?**
It's the average of the last four matching weekdays. We chose something a restaurant owner can check by hand. With real history we'd measure it against better models.

**How does it scale?**
The app holds no state, so you add servers. Postgres carries the live updates today. The first thing to replace would be that, with a dedicated message service, and only when connection counts demand it. We haven't load tested it.

**What if two people buy the last portion?**
Stock is locked and reduced inside the order transaction. The second person is told before they're charged, and nothing is oversold. There's a test for it.

**Is payment safe?**
Card details never touch our servers. An order is only confirmed by a signed event, which we verify. Repeated events are ignored.

**What does the Green Score mean?**
It's packaging, surplus offers and portions rescued, and the page shows the sums. We don't claim carbon savings because we haven't measured any.

**What's next?**
A pilot with a few kitchens in one neighbourhood, to learn whether people order faster and whether surplus actually sells.
