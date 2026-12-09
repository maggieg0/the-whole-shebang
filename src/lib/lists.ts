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
  dateLabel?: string; // adds a date to each entry (e.g. Expires), sorted soonest first
  warnDays?: number; // flag entries whose date is within this many days
  pastLabel?: string; // shown when the date has passed (default "Past due")
  linkLabel?: string; // label for the link field (default "Link")
  extraLabel?: string; // adds a short text field with this label
  link2Label?: string; // adds a second link field with this label
  note?: string; // a standing note shown on the page
  inventoryPick?: boolean; // link each entry to an inventory item
  withPrice?: boolean; // price tracking (current and target price)
};

export const LISTS: ListConfig[] = [
  // Maisy
  { key: "maisy-vet", title: "Vet & Vaccines", area: "maisy", blurb: "Checkups, shots and when each one is due next", itemLabel: "Vet visit or vaccine", categoryLabel: "Kind", categories: ["Annual checkup", "Rabies", "DHPP (distemper/parvo)", "Bordetella", "Leptospirosis", "Lyme", "Canine influenza", "Dental cleaning", "Bloodwork / fecal test", "Sick visit", "Other"], dateLabel: "Next due", warnDays: 30, pastLabel: "Overdue", extraLabel: "Last given · vet", doneLabel: "Done" },
  { key: "maisy-meds", title: "Meds & Prevention", area: "maisy", blurb: "Flea and tick, heartworm and any medicine, with the next dose", itemLabel: "Medicine or prevention", categoryLabel: "Kind", categories: ["Flea & tick", "Heartworm", "Dewormer", "Prescription", "Supplement", "Other"], dateLabel: "Next dose", warnDays: 3, pastLabel: "Overdue", extraLabel: "Dose · how often", doneLabel: "Given", note: "When you give a monthly dose, check it off and add the next one, or add it as a repeating Maisy to-do." },
  { key: "maisy-grooming", title: "Grooming History", area: "maisy", blurb: "Every haircut, bath and nail trim, who did it and how it went", itemLabel: "Grooming visit", categoryLabel: "Kind", categories: ["Full groom & haircut", "Bath & brush", "Nail trim", "Teeth brushing", "Ears", "Other"], extraLabel: "Groomer · price", dateLabel: "Date", withRating: true },
  { key: "maisy-supplies", title: "Food & Supplies", area: "maisy", blurb: "Her food, treats and supplies, and when to reorder", itemLabel: "Item", categoryLabel: "Kind", categories: ["Food", "Treats", "Chews", "Pee pads / bags", "Shampoo & grooming", "Toys", "Bed & gear", "Medicine"], dateLabel: "Reorder by", warnDays: 5, pastLabel: "Reorder now", doneLabel: "Reordered", withLink: true, linkLabel: "Where to buy", extraLabel: "Size · how long it lasts", withPrice: true },
  { key: "maisy-contacts", title: "Care Contacts", area: "maisy", blurb: "Vet, emergency vet, groomer, sitter and anyone who cares for her", itemLabel: "Contact", categoryLabel: "Role", categories: ["Vet", "Emergency vet (24/7)", "Groomer", "Sitter", "Boarding / daycare", "Walker", "Trainer", "Pet insurance", "Poison control"], extraLabel: "Phone", withLink: true, linkLabel: "Website or booking link", note: "Put the address and hours in the notes. ASPCA Animal Poison Control: (888) 426-4435." },
  { key: "maisy-memories", title: "Photos & Memories", area: "maisy", blurb: "Favorite photos, firsts, birthdays and funny moments", itemLabel: "Memory", categoryLabel: "Kind", categories: ["Photo", "First", "Birthday / gotcha day", "Trip", "Funny", "Milestone"], dateLabel: "Date", note: "Attach photos to any memory with the paperclip." },
  // Personal & Leisure
  { key: "favorite-finds", title: "Favorite Finds", area: "personal", blurb: "Stores and products you love, and what to get where", itemLabel: "Find", categoryLabel: "Kind", categories: ["Clothes", "Dresses", "Shoes", "Purses", "Jewelry", "Beauty", "Supplements", "Groceries", "Home", "Gifts"], withLink: true, withRating: true },
  { key: "books", title: "Books", area: "personal", blurb: "To read and read", itemLabel: "Book", categoryLabel: "Author / genre", doneLabel: "Read", withRating: true },
  { key: "movies", title: "Movies", area: "personal", blurb: "To watch and watched", itemLabel: "Movie", categoryLabel: "Genre", doneLabel: "Watched", withRating: true },
  { key: "shows", title: "Shows", area: "personal", blurb: "Series to start or finish", itemLabel: "Show", categoryLabel: "Where to watch", doneLabel: "Finished", withRating: true },
  { key: "places", title: "Places to Go", area: "personal", blurb: "Trips, restaurants, shops and spots nearby", itemLabel: "Place", categoryLabel: "Kind", categories: ["Big trip", "Weekend trip", "Restaurant", "Coffee", "Shop", "Activity"], doneLabel: "Been", withLink: true, withRating: true },
  { key: "packing", title: "Trips & Packing", area: "personal", blurb: "Packing lists for upcoming trips", itemLabel: "Item", categoryLabel: "Trip", doneLabel: "Packed" },
  { key: "wishlist", title: "Wish List", area: "personal", blurb: "Things you want, with price tracking: set the price you'd pay and get an alert when it drops", itemLabel: "Item", categoryLabel: "Kind", doneLabel: "Got it", withLink: true, withPrice: true },
  { key: "someday", title: "Someday / Maybe", area: "personal", blurb: "Ideas and dreams that aren't for now, so they stop living in your head", itemLabel: "Idea", categoryLabel: "Kind", categories: ["Trip", "Project", "Learn", "Buy", "Experience", "Business"], doneLabel: "Doing it", withLink: true },
  { key: "prayers", title: "Prayer Requests", area: "personal", blurb: "Who and what you're praying for, and when prayers are answered", itemLabel: "Prayer request", categoryLabel: "For", categories: ["Family", "Friends", "Church", "Myself", "Work", "World"], doneLabel: "Answered", dateLabel: "Date" },
  { key: "goals", title: "Goals", area: "personal", blurb: "Bigger goals for the year", itemLabel: "Goal", categoryLabel: "Area of life", categories: ["Faith", "Health", "Money", "Career", "Creator", "Home", "Relationships", "Fun"], doneLabel: "Achieved" },
  // Health & Wellness
  { key: "supplements", title: "Supplements & Medications", area: "health", blurb: "What you take, how much and when", itemLabel: "Supplement or medication", categoryLabel: "Type & dose", categories: ["Supplement", "Prescription", "Vitamin", "As needed"] },
  { key: "workouts", title: "Workouts", area: "health", blurb: "Routines and exercises you like", itemLabel: "Workout", categoryLabel: "Day or type", categories: ["Upper body", "Lower body", "Full body", "Cardio", "Pilates", "Yoga", "Walk"], withLink: true },
  { key: "recipes", title: "Recipes & Meals", area: "health", blurb: "Meals you like, how to make them and what you need", itemLabel: "Recipe", categoryLabel: "Meal", categories: ["Breakfast", "Lunch", "Dinner", "Snack", "Dessert", "Drink"], withLink: true, withRating: true },
  { key: "appointments", title: "Doctor & Dental", area: "health", blurb: "Doctors, dentists and when you're due", itemLabel: "Appointment or provider", categoryLabel: "Kind", categories: ["Primary care", "OB/GYN", "Dentist", "Eye doctor", "Dermatologist", "Specialist"], doneLabel: "Done" },
  // Home & Auto
  { key: "pantry", title: "Pantry & Fridge Expirations", area: "health", blurb: "What's in the fridge, freezer and pantry, and when it expires", itemLabel: "Food", categoryLabel: "Where", categories: ["Fridge", "Freezer", "Pantry", "Counter"], doneLabel: "Used up", dateLabel: "Expires", warnDays: 3, pastLabel: "Expired" },
  { key: "groceries", title: "Grocery List", area: "home", blurb: "What to pick up next time", itemLabel: "Item", categoryLabel: "Store", doneLabel: "Got it" },
  { key: "home-projects", title: "Home Projects", area: "home", blurb: "Repairs, upgrades and ideas for the house", itemLabel: "Project", categoryLabel: "Room", doneLabel: "Done", withLink: true },
  { key: "returns", title: "Returns & Warranties", area: "home", blurb: "Return-by dates and warranty end dates, with reminders before they pass", itemLabel: "Item", categoryLabel: "Kind", categories: ["Return", "Exchange", "Warranty", "Price adjustment"], extraLabel: "Store or drop-off", doneLabel: "Handled", dateLabel: "Deadline", warnDays: 5, pastLabel: "Deadline passed", withLink: true, linkLabel: "Order or receipt link" },
  { key: "packages", title: "Package Tracking", area: "home", blurb: "Orders on the way: carrier, tracking link and when they should arrive", itemLabel: "Order", categoryLabel: "Carrier", categories: ["UPS", "USPS", "FedEx", "Amazon", "DHL", "Other"], doneLabel: "Delivered", dateLabel: "Expected", warnDays: 1, pastLabel: "Late, expected", withLink: true, linkLabel: "Tracking link" },
  { key: "renewals", title: "Renewals", area: "home", blurb: "Car registration, license or ID, passport and anything else that expires", itemLabel: "Renewal", categoryLabel: "Kind", categories: ["Car registration", "Driver's license / ID", "Passport", "Car insurance", "Professional license", "Other"], doneLabel: "Renewed", dateLabel: "Expires", warnDays: 60, pastLabel: "Expired", withLink: true, linkLabel: "Where to renew" },
  { key: "apartment-search", title: "Apartment Search", area: "home", blurb: "Places to look at: rent, neighborhood, tour dates and how you liked them", itemLabel: "Place", categoryLabel: "Neighborhood", extraLabel: "Rent", doneLabel: "Ruled out", dateLabel: "Tour", withLink: true, withRating: true },
  { key: "lending", title: "Lent & Borrowed", area: "home", blurb: "What you've lent out (or borrowed), to whom, and when it should come back", itemLabel: "Item", categoryLabel: "Lent or borrowed", categories: ["Lent to", "Borrowed from"], extraLabel: "Person", doneLabel: "Returned", dateLabel: "Due back", warnDays: 3, pastLabel: "Overdue, due back", inventoryPick: true },
  { key: "vaccines", title: "Vaccines", area: "health", blurb: "Every shot, when you got it and when the next is due", itemLabel: "Vaccine", categoryLabel: "Kind", categories: ["Flu", "COVID-19", "Tdap / Tetanus", "HPV", "Hepatitis A", "Hepatitis B", "MMR", "Shingles", "Pneumonia", "Travel", "Other"], extraLabel: "Where / lot #", dateLabel: "Given" },
  { key: "checkups", title: "Checkup History", area: "health", blurb: "Physicals, dental cleanings, eye exams, screenings and results", itemLabel: "Visit", categoryLabel: "Kind", categories: ["Physical", "Well-woman", "Dental cleaning", "Eye exam", "Dermatology", "Bloodwork", "Mammogram", "Specialist"], extraLabel: "Doctor", dateLabel: "Date", withLink: true },
  { key: "rooms", title: "Apartment Rooms", area: "home", blurb: "Rooms and spots for the inventory map", itemLabel: "Room", categoryLabel: "Floor", },
  // Consumer Core
  { key: "brand-wishlist", title: "Dream Brands", area: "consumer", blurb: "Brands you want to work with", itemLabel: "Brand", categoryLabel: "Category", withLink: true },
  // Finance
  { key: "accounts", title: "Accounts & Logins", area: "finance", blurb: "Every login, what it's for and where its password lives. Never the password itself", itemLabel: "Account", categoryLabel: "What it's for", categories: ["Bank", "Credit card", "Bills & utilities", "Shopping", "Work", "Creator", "Health", "Streaming", "Government", "Other"], withLink: true, linkLabel: "Website", extraLabel: "Email or username", link2Label: "Password manager entry", dateLabel: "Password changed", note: "Passwords stay in your password manager. Never type a password here; link to its entry instead." },
  { key: "savings-goals", title: "Savings Goals", area: "finance", blurb: "What you're saving for and how much", itemLabel: "Goal", categoryLabel: "Target amount", doneLabel: "Reached" },
];

export const listByKey = (key: string) => LISTS.find((l) => l.key === key);
