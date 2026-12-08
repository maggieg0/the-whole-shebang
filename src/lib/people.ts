import { today } from "./format";

/** Next time this birthday comes around (today counts). */
export function nextBirthday(b: Date): Date {
  const t = today();
  let d = new Date(Date.UTC(t.getUTCFullYear(), b.getUTCMonth(), b.getUTCDate()));
  if (d < t) d = new Date(Date.UTC(t.getUTCFullYear() + 1, b.getUTCMonth(), b.getUTCDate()));
  return d;
}

export const CONTACT_GROUPS = ["Family", "Friends", "Church", "Work", "Brands", "Consumer Core", "Services", "Doctors"];
