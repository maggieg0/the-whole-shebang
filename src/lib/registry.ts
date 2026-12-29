// The map of the whole app: every area ("company"), its groups of modules, and the
// pages that span every area. Navigation, area homes and the home screen read from here.
// A module with no href shows as "Coming soon".
// Everything reads from this one list, so a future per-person "turn sections on/off"
// setting only has to filter AREAS (and their modules) here.
import { LISTS } from "./lists";
import { TRACKERS } from "./trackers";
import type { TaskArea } from "@prisma/client";

export type Module = { title: string; blurb: string; href?: string };
export type Group = { title: string; modules: Module[] };
export type Area = {
  slug: string;
  title: string;
  tagline: string;
  icon: string; // lucide icon name, see components/Icon.tsx
  tone: "sage" | "rose" | "oat" | "gold" | "mist" | "blush";
  taskArea: TaskArea;
  groups: Group[];
};

const list = (key: string): Module => {
  const l = LISTS.find((x) => x.key === key)!;
  return { title: l.title, blurb: l.blurb, href: `/lists/${l.key}` };
};
const track = (key: string): Module => {
  const t = TRACKERS.find((x) => x.key === key)!;
  return { title: t.title, blurb: t.blurb, href: `/track/${t.key}` };
};
const soon = (title: string, blurb: string): Module => ({ title, blurb });

export const AREAS: Area[] = [
  {
    slug: "work",
    title: "Work",
    tagline: "MedWorks · ThrIV · Alabama Heart",
    icon: "briefcase",
    tone: "sage",
    taskArea: "WORK",
    groups: [
      { title: "Your work", modules: [
        { title: "Work To-dos", blurb: "Everything on your plate, by due date", href: "/tasks/work" },
        { title: "My Day", blurb: "Today's to-dos and schedule across your life", href: "/my-day" },
        soon("Projects", "Bigger efforts with steps, owners and target dates"),
        soon("End-of-Day Report", "What you finished, what's in progress, what's blocked"),
      ] },
      { title: "Companies", modules: [
        soon("MedWorks", "Its own space once work is split out"),
        soon("ThrIV", "Its own space once work is split out"),
        soon("Alabama Heart", "Its own space once work is split out"),
      ] },
      { title: "Connections", modules: [
        { title: "Work Email", blurb: "Important mail only, promos and newsletters filtered out", href: "/connections" },
        { title: "Work Calendar", blurb: "Outlook or Google calendar on My Day", href: "/connections" },
      ] },
    ],
  },
  {
    slug: "consumer",
    title: "Consumer Core",
    tagline: "Content, clients and growth",
    icon: "sparkles",
    tone: "rose",
    taskArea: "CONSUMER",
    groups: [
      { title: "Content", modules: [
        // Maggie's own order, used by the menu and the Consumer Core page.
        { title: "Content Calendar", blurb: "Drag ideas and gifted videos onto a day, and see what's scheduled and posted", href: "/content/calendar" },
        { title: "Content Ideas & Pipeline", blurb: "Ideas, gifted packages to film, videoed, edited & ready, scheduled, posted", href: "/content" },
        { title: "Series & Long-term Projects", blurb: "The full plan for each one: ideas, what's done and what's left to prepare", href: "/content/series" },
        { title: "Brand Gifting", blurb: "Every PR package from offer to delivery to the unboxing and wear videos", href: "/brand-gifts" },
        { title: "The Archive", blurb: "Everything posted everywhere, by the date it went up", href: "/content/archive" },
        { title: "Growth & Streaks", blurb: "Followers, engagement, link clicks and money made on every platform, plus your posting streaks", href: "/growth" },
        { title: "Creator To-dos", blurb: "Tasks for the content business", href: "/tasks/consumer" },
      ] },
      { title: "Platforms", modules: [
        { title: "ShopMy", blurb: "Your Spotlights and discount codes, kept current from ShopMy's emails", href: "/shopmy" },
        soon("LTK", "Posts, sales and commissions"),
        soon("Amazon Storefront", "Lists, clicks and earnings"),
        soon("Instagram", "Followers, posts and reels"),
        soon("TikTok", "Followers, videos and views"),
        soon("Pinterest", "Pins, boards and outbound clicks"),
        soon("Facebook", "Page and group growth"),
        soon("YouTube", "Videos, subscribers and views"),
      ] },
      { title: "Clients & Growth", modules: [
        { title: "Clients & Prospects", blurb: "Every brand, its socials and website, with its own dashboard", href: "/clients" },
        { title: "Brand Contacts", blurb: "PR and partnership people at every brand", href: "/brand-contacts" },
        list("brand-wishlist"),
        { title: "Rate Card", blurb: "What you charge for each deliverable, plus add-ons", href: "/rate-card" },
        { title: "Media Kit", blurb: "Your stats, rates and partners in one page to send brands", href: "/media-kit" },
        soon("Agreements", "Contracts, deliverables and usage rights"),
      ] },
      { title: "Money", modules: [
        { title: "Receivables", blurb: "Brand payments and commissions you're owed", href: "/receivables" },
        soon("Invoicing", "Create and send invoices to brands"),
      ] },
    ],
  },
  {
    slug: "home",
    title: "Home & Auto",
    tagline: "The house, your things and the car",
    icon: "home",
    tone: "oat",
    taskArea: "HOME",
    groups: [
      { title: "Home", modules: [
        { title: "Chores & Home To-dos", blurb: "Cleaning and chores, with repeats", href: "/tasks/home" },
        list("groceries"),
        list("home-projects"),
        { title: "Inventory & Apartment Map", blurb: "Every room and spot, and every item in it", href: "/inventory" },
        { title: "Closet & Outfits", blurb: "Your pieces, outfits you love and what goes together", href: "/closet" },
        list("lending"),
        list("pantry"),
      ] },
      { title: "Lease & Moving", modules: [
        { title: "Lease & Rent", blurb: "Lease details and every rent payment", href: "/lease" },
        list("apartment-search"),
      ] },
      { title: "Orders & Deadlines", modules: [
        list("packages"),
        list("returns"),
        list("renewals"),
      ] },
      { title: "Auto", modules: [
        { title: "Car Maintenance", blurb: "Service log, odometer and what's coming up", href: "/car" },
        { title: "Registration & License", blurb: "Car registration, license, ID and passport renewal dates", href: "/lists/renewals" },
      ] },
    ],
  },
  {
    slug: "finance",
    title: "Finance",
    tagline: "Bills, spending, income and saving",
    icon: "landmark",
    tone: "gold",
    taskArea: "FINANCE",
    groups: [
      { title: "Money out", modules: [
        { title: "Accounts Payable", blurb: "Every bill and subscription: overdue, due soon, pending and paid this year", href: "/bills" },
        { title: "Unnecessary Spending", blurb: "DoorDash and the other little things, by month", href: "/unnecessary" },
        { title: "Subscriptions", blurb: "Every subscription, what it's for, what it costs and when it renews", href: "/subscriptions" },
        { title: "Expense Management", blurb: "Spending tracker and budget for everything", href: "/money" },
        { title: "Finance To-dos", blurb: "Money tasks and reminders", href: "/tasks/finance" },
      ] },
      { title: "Money in", modules: [
        { title: "Accounts Receivable", blurb: "Paychecks, commissions, brand deals and things you sold", href: "/receivables" },
        { title: "Resale", blurb: "Vinted, Marketplace and more: listed, sold, shipped and paid", href: "/resale" },
        soon("Salary & Paychecks", "Yearly salary, what it breaks into and when it's paid"),
        soon("Other Income Streams", "Side income in one view"),
      ] },
      { title: "Accounts & Net Worth", modules: [
        { title: "Net Worth", blurb: "What you own minus what you owe, over time", href: "/net-worth" },
        { title: "Credit Card Payoff", blurb: "Card balances and your progress paying them off", href: "/cards" },
        track("credit-score"),
        track("401k"),
        track("savings"),
        list("savings-goals"),
        list("accounts"),
        soon("Investments", "Opportunities and holdings"),
      ] },
      { title: "Protection", modules: [
        { title: "Insurance Hub", blurb: "Health, dental, vision, gap, car and renters: what each plan covers", href: "/insurance" },
      ] },
      { title: "Giving & Taxes", modules: [
        soon("Giving & Tithing", "Church tithing and donations"),
        soon("Taxes & W-2s", "Upload W-2s and tax documents to the Vault"),
      ] },
    ],
  },
  {
    slug: "health",
    title: "Health & Wellness",
    tagline: "Body, mind and routines",
    icon: "heart",
    tone: "mist",
    taskArea: "HEALTH",
    groups: [
      { title: "Daily trackers", modules: [track("energy"), track("mood"), track("steps"), track("water"), track("sleep")] },
      { title: "Fitness", modules: [
        track("weight"),
        list("workouts"),
        soon("Lifts & PRs", "Weights and progress for each lift"),
        soon("Measurements & Progress Photos", "Monthly check-ins"),
      ] },
      { title: "Care", modules: [
        { title: "Emergency Info", blurb: "Allergies, conditions, meds, contacts and insurance in one card", href: "/emergency" },
        { title: "Symptom Log", blurb: "Headaches, digestion, bruising and every other symptom", href: "/symptoms" },
        list("supplements"),
        list("appointments"),
        list("checkups"),
        list("vaccines"),
        { title: "Insurance Hub", blurb: "What your health, dental and vision plans cover", href: "/insurance" },
        soon("Cycle Tracker", "Cycle days and symptoms"),
        { title: "Morning & Night Routines", blurb: "Skincare and daily routines, by day of the week", href: "/routines" },
        { title: "Health To-dos", blurb: "Things to schedule and remember", href: "/tasks/health" },
      ] },
      { title: "Kitchen", modules: [list("pantry"), list("recipes"), list("groceries")] },
    ],
  },
  {
    slug: "personal",
    title: "Personal & Leisure",
    tagline: "Your life outside of work",
    icon: "flower",
    tone: "blush",
    taskArea: "PERSONAL",
    groups: [
      { title: "Personal", modules: [
        { title: "Personal To-dos", blurb: "Errands, appointments, life admin", href: "/tasks/personal" },
        list("goals"),
        { title: "Review & Reset", blurb: "Weekly, monthly, quarterly, 6-month and yearly check-ins", href: "/review" },
        { title: "Routines", blurb: "Morning, night and day-of-week routines", href: "/routines" },
        list("someday"),
        { title: "Journal", blurb: "A high, a low, or anything memorable from the day", href: "/journal" },
        { title: "Memory Book", blurb: "Highs, lows, photos and On This Day flashbacks", href: "/memories" },
        soon("Habits", "Daily habits with streaks"),
      ] },
      { title: "Faith", modules: [
        list("prayers"),
        soon("Church & Study Notes", "Sermon notes, Bible study and verses to remember"),
        soon("Giving & Tithing", "Tithes and donations, shared with Finance"),
      ] },
      { title: "Fun", modules: [
        list("favorite-finds"),
        { title: "Gift History", blurb: "Every gift given and every idea, by person", href: "/gifts" },
        list("places"),
        list("packing"),
        list("wishlist"),
        soon("Events", "Parties and plans coming up, with what to buy or make"),
      ] },
      { title: "Watch & Read", modules: [list("books"), list("movies"), list("shows")] },
    ],
  },
  {
    slug: "maisy",
    title: "Maisy",
    tagline: "Her care, appointments and everything Maisy",
    icon: "paw",
    tone: "oat",
    taskArea: "PET",
    groups: [
      { title: "Care", modules: [
        { title: "Maisy To-dos", blurb: "Grooming, vet visits and reminders, on My Day and in alerts", href: "/tasks/maisy" },
        list("maisy-vet"),
        list("maisy-meds"),
        list("maisy-grooming"),
      ] },
      { title: "Her things", modules: [
        list("maisy-supplies"),
        track("maisy-weight"),
        { title: "Pet Insurance", blurb: "Her plan and what it covers", href: "/insurance" },
      ] },
      { title: "About her", modules: [
        { title: "Maisy's Profile", blurb: "Breed, birthday, microchip, weight, food and quirks", href: "/maisy" },
        list("maisy-contacts"),
        list("maisy-memories"),
      ] },
    ],
  },
];

export const areaBySlug = (slug: string) => AREAS.find((a) => a.slug === slug);
export const areaByTask = (t: TaskArea) => AREAS.find((a) => a.taskArea === t)!;

/** Pages that span every area. */
export const HUBS = [
  { href: "/executive", title: "Executive Dashboard", icon: "layout" },
  { href: "/my-day", title: "My Day", icon: "sun" },
  { href: "/calendar", title: "Calendar", icon: "calendar" },
  { href: "/operations", title: "Operations", icon: "repeat" },
  { href: "/errands", title: "Errands", icon: "pin" },
  { href: "/inbox", title: "Inbox", icon: "inbox" },
  { href: "/people", title: "People", icon: "users" },
  { href: "/notes", title: "Notes", icon: "note" },
  { href: "/vault", title: "Vault", icon: "lock" },
] as const;

export const ADMIN = [
  { href: "/notifications", title: "Notifications", icon: "bell" },
  { href: "/texts", title: "Text Messages", icon: "message" },
  { href: "/status", title: "System Status", icon: "activity" },
  { href: "/admin", title: "Admin", icon: "settings" },
] as const;

/** Find which area a URL belongs to, so the sidebar can open it. */
export function areaForPath(path: string): Area | undefined {
  if (path.startsWith("/a/")) return areaBySlug(path.split("/")[2]);
  if (path.startsWith("/tasks/")) return areaBySlug(path.split("/")[2]);
  for (const a of AREAS) {
    for (const g of a.groups) for (const m of g.modules) if (m.href && !["/my-day", "/operations", "/routines", "/lists/groceries", "/lists/pantry", "/lists/renewals", "/insurance"].includes(m.href) && path.startsWith(m.href)) return a;
  }
  return undefined;
}

export const TONE: Record<Area["tone"], { bg: string; text: string; ring: string }> = {
  sage: { bg: "bg-mist", text: "text-olive", ring: "border-sage" },
  rose: { bg: "bg-blush", text: "text-burgundy", ring: "border-dusty" },
  oat: { bg: "bg-champagne", text: "text-mocha", ring: "border-oat" },
  gold: { bg: "bg-champagne", text: "text-espresso", ring: "border-gold" },
  mist: { bg: "bg-mist", text: "text-eucalyptus", ring: "border-sage" },
  blush: { bg: "bg-blush", text: "text-rosewood", ring: "border-dusty" },
};
