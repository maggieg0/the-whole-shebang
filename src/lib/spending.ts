// Spending you'd like to see less of. These are flagged automatically; flag anything else by hand.
export const UNNECESSARY_WORDS = ["doordash", "uber eats", "ubereats", "grubhub", "postmates", "instacart", "gopuff", "seamless", "caviar", "favor delivery", "waitr", "shipt"];

export const looksUnnecessary = (description: string) => {
  const d = description.toLowerCase();
  return UNNECESSARY_WORDS.some((w) => d.includes(w));
};

/** "DOORDASH*CHIPOTLE 123" → "DoorDash" style grouping by the first word. */
export function merchantOf(description: string) {
  const d = description.toLowerCase();
  const hit = UNNECESSARY_WORDS.find((w) => d.includes(w));
  if (hit) return { doordash: "DoorDash", "uber eats": "Uber Eats", ubereats: "Uber Eats", grubhub: "Grubhub", instacart: "Instacart" }[hit] ?? hit.replace(/\b\w/g, (c) => c.toUpperCase());
  return description.split(/[\s*#·-]+/)[0].replace(/\b\w/g, (c) => c.toUpperCase()) || description;
}
