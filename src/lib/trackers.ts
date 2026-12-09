import { money } from "./format";

// Numbers tracked over time. Each one gets a page at /track/<key>.
export type TrackerConfig = {
  key: string;
  title: string;
  area: string;
  blurb: string;
  unit: string;
  step?: string;
  daily?: boolean; // one entry per day makes sense (steps, water)
  goal?: number;
  money?: boolean;
  scale?: string[]; // labels for 1..n (mood)
};

export const TRACKERS: TrackerConfig[] = [
  { key: "maisy-weight", title: "Maisy's Weight", area: "maisy", blurb: "Her weigh-ins at home and at the vet", unit: "lb", step: "0.1" },
  { key: "weight", title: "Weight", area: "health", blurb: "Weigh-ins over time", unit: "lb", step: "0.1" },
  { key: "steps", title: "Steps", area: "health", blurb: "Daily step count", unit: "steps", daily: true, goal: 8000 },
  { key: "water", title: "Hydration", area: "health", blurb: "Ounces of water a day", unit: "oz", daily: true, goal: 80 },
  { key: "sleep", title: "Sleep", area: "health", blurb: "Hours of sleep", unit: "hrs", step: "0.25", daily: true, goal: 8 },
  { key: "energy", title: "Energy", area: "health", blurb: "Your energy level, 1 to 5", unit: "", daily: true, scale: ["Drained", "Low", "Steady", "Good", "Energized"] },
  { key: "mood", title: "Mood", area: "health", blurb: "How you're feeling, 1 to 5", unit: "", daily: true, scale: ["Rough", "Low", "Okay", "Good", "Great"] },
  { key: "followers-instagram", title: "Instagram Followers", area: "consumer", blurb: "Followers over time", unit: "" },
  { key: "followers-tiktok", title: "TikTok Followers", area: "consumer", blurb: "Followers over time", unit: "" },
  { key: "followers-youtube", title: "YouTube Subscribers", area: "consumer", blurb: "Subscribers over time", unit: "" },
  { key: "followers-pinterest", title: "Pinterest Followers", area: "consumer", blurb: "Followers over time", unit: "" },
  { key: "followers-facebook", title: "Facebook Followers", area: "consumer", blurb: "Followers over time", unit: "" },
  { key: "followers-ltk", title: "LTK Followers", area: "consumer", blurb: "Followers over time", unit: "" },
  { key: "credit-score", title: "Credit Score", area: "finance", blurb: "Check it monthly", unit: "" },
  { key: "401k", title: "401(k) Balance", area: "finance", blurb: "Balance over time", unit: "", money: true },
  { key: "savings", title: "Savings Balance", area: "finance", blurb: "Total in savings", unit: "", money: true },
];

export const trackerByKey = (key: string) => TRACKERS.find((t) => t.key === key);

export function fmtMetric(cfg: TrackerConfig, v: number | undefined | null) {
  if (v == null) return "—";
  if (cfg.money) return money(Math.round(v * 100));
  if (cfg.scale) return cfg.scale[Math.round(v) - 1] ?? String(v);
  return `${Number.isInteger(v) ? v.toLocaleString() : v.toFixed(1)}${cfg.unit ? ` ${cfg.unit}` : ""}`;
}


export const FOLLOWER_TRACKERS = TRACKERS.filter((t) => t.key.startsWith("followers-"));
export const platformOf = (key: string) => key.replace("followers-", "").replace(/^\w/, (c) => c.toUpperCase()).replace("Tiktok", "TikTok").replace("Youtube", "YouTube").replace("Ltk", "LTK");
