// One place that lists every area of the app. The nav and dashboard read from here,
// so adding a new area later is mostly adding a line.
export type Section = {
  href: string;
  label: string;
  emoji: string;
  blurb: string;
  color: string; // tailwind color stem used for accents
};

export const SECTIONS: Section[] = [
  { href: "/tasks/work", label: "Work", emoji: "💼", blurb: "Work to-dos", color: "indigo" },
  { href: "/tasks/home", label: "Home & chores", emoji: "🏡", blurb: "Cleaning, chores, the house", color: "emerald" },
  { href: "/tasks/personal", label: "Personal", emoji: "✨", blurb: "Personal to-dos", color: "pink" },
  { href: "/content", label: "Content", emoji: "🎬", blurb: "Ideas to posted", color: "violet" },
  { href: "/money", label: "Money & spending", emoji: "💰", blurb: "Budget and spending tracker", color: "amber" },
  { href: "/bills", label: "Bills", emoji: "🧾", blurb: "What's due and when", color: "rose" },
  { href: "/inventory", label: "Inventory", emoji: "📦", blurb: "Everything you own and where it is", color: "sky" },
  { href: "/car", label: "Car", emoji: "🚗", blurb: "Maintenance and service log", color: "slate" },
];

export const TASK_AREAS = {
  work: { area: "WORK", label: "Work", emoji: "💼", placeholder: "e.g. Send Q1 report to Dad" },
  home: { area: "HOME", label: "Home & chores", emoji: "🏡", placeholder: "e.g. Clean the fridge" },
  personal: { area: "PERSONAL", label: "Personal", emoji: "✨", placeholder: "e.g. Book dentist appointment" },
} as const;

export type TaskAreaSlug = keyof typeof TASK_AREAS;
