// Simple lists that share one table. Each one gets its own page at /lists/<key>.
export type ListConfig = {
  key: string;
  title: string;
  area: string; // area slug
  blurb: string;
  itemLabel: string; // what one entry is called
  categoryLabel?: string;
  categories?: string[];
  doneLabel?: string; // e.g. "Read" — leave out for lists that don't get checked off
  withRating?: boolean;
  withLink?: boolean;
};

export const LISTS: ListConfig[] = [
  // Personal & Leisure
  { key: "favorite-finds", title: "Favorite Finds", area: "personal", blurb: "Stores and products you love, and what to get where", itemLabel: "Find", categoryLabel: "Kind", categories: ["Clothes", "Shoes", "Purses", "Jewelry", "Beauty", "Supplements", "Groceries", "Home", "Gifts"], withLink: true, withRating: true },
  { key: "books", title: "Books", area: "personal", blurb: "To read and read", itemLabel: "Book", categoryLabel: "Author / genre", doneLabel: "Read", withRating: true },
  { key: "movies", title: "Movies", area: "personal", blurb: "To watch and watched", itemLabel: "Movie", categoryLabel: "Genre", doneLabel: "Watched", withRating: true },
  { key: "shows", title: "Shows", area: "personal", blurb: "Series to start or finish", itemLabel: "Show", categoryLabel: "Where to watch", doneLabel: "Finished", withRating: true },
  { key: "places", title: "Places to Go", area: "personal", blurb: "Trips, restaurants, shops and spots nearby", itemLabel: "Place", categoryLabel: "Kind", categories: ["Big trip", "Weekend trip", "Restaurant", "Coffee", "Shop", "Activity"], doneLabel: "Been", withLink: true, withRating: true },
  { key: "packing", title: "Trips & Packing", area: "personal", blurb: "Packing lists for upcoming trips", itemLabel: "Item", categoryLabel: "Trip", doneLabel: "Packed" },
  { key: "wishlist", title: "Wish List", area: "personal", blurb: "Things you want to buy or make", itemLabel: "Item", categoryLabel: "Kind", doneLabel: "Got it", withLink: true },
  { key: "goals", title: "Goals", area: "personal", blurb: "Bigger goals for the year", itemLabel: "Goal", categoryLabel: "Area of life", categories: ["Faith", "Health", "Money", "Career", "Creator", "Home", "Relationships", "Fun"], doneLabel: "Achieved" },
  // Health & Wellness
  { key: "supplements", title: "Supplements & Medications", area: "health", blurb: "What you take, how much and when", itemLabel: "Supplement or medication", categoryLabel: "Type & dose", categories: ["Supplement", "Prescription", "Vitamin", "As needed"] },
  { key: "workouts", title: "Workouts", area: "health", blurb: "Routines and exercises you like", itemLabel: "Workout", categoryLabel: "Day or type", categories: ["Upper body", "Lower body", "Full body", "Cardio", "Pilates", "Yoga", "Walk"], withLink: true },
  { key: "recipes", title: "Recipes & Meals", area: "health", blurb: "Meals you like, how to make them and what you need", itemLabel: "Recipe", categoryLabel: "Meal", categories: ["Breakfast", "Lunch", "Dinner", "Snack", "Dessert", "Drink"], withLink: true, withRating: true },
  { key: "appointments", title: "Doctor & Dental", area: "health", blurb: "Doctors, dentists and when you're due", itemLabel: "Appointment or provider", categoryLabel: "Kind", categories: ["Primary care", "OB/GYN", "Dentist", "Eye doctor", "Dermatologist", "Specialist"], doneLabel: "Done" },
  // Home & Auto
  { key: "groceries", title: "Grocery List", area: "home", blurb: "What to pick up next time", itemLabel: "Item", categoryLabel: "Store", doneLabel: "Got it" },
  { key: "home-projects", title: "Home Projects", area: "home", blurb: "Repairs, upgrades and ideas for the house", itemLabel: "Project", categoryLabel: "Room", doneLabel: "Done", withLink: true },
  // Consumer Core
  { key: "brand-wishlist", title: "Dream Brands", area: "consumer", blurb: "Brands you want to work with", itemLabel: "Brand", categoryLabel: "Category", withLink: true },
  // Finance
  { key: "savings-goals", title: "Savings Goals", area: "finance", blurb: "What you're saving for and how much", itemLabel: "Goal", categoryLabel: "Target amount", doneLabel: "Reached" },
];

export const listByKey = (key: string) => LISTS.find((l) => l.key === key);
