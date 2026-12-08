// Today's weather from Open-Meteo (free, no account or key needed).
import { TZ } from "./format";

export type Weather = { high: number; low: number; rainChance: number | null; label: string; icon: string; severe: boolean };

// WMO weather codes → words and an icon.
function describe(code: number): { label: string; icon: string; severe: boolean } {
  if (code === 0) return { label: "Sunny", icon: "sun", severe: false };
  if (code <= 2) return { label: "Partly cloudy", icon: "partly", severe: false };
  if (code === 3) return { label: "Cloudy", icon: "cloud", severe: false };
  if (code === 45 || code === 48) return { label: "Foggy", icon: "fog", severe: false };
  if (code >= 51 && code <= 57) return { label: "Drizzle", icon: "rain", severe: false };
  if (code >= 61 && code <= 67) return { label: code >= 65 ? "Heavy rain" : "Rain", icon: "rain", severe: false };
  if (code >= 71 && code <= 77) return { label: "Snow", icon: "snow", severe: code === 75 };
  if (code >= 80 && code <= 82) return { label: code === 82 ? "Heavy showers" : "Showers", icon: "rain", severe: code === 82 };
  if (code >= 85 && code <= 86) return { label: "Snow showers", icon: "snow", severe: false };
  if (code >= 95) return { label: code === 95 ? "Thunderstorms" : "Severe storms", icon: "storm", severe: true };
  return { label: "Mixed", icon: "cloud", severe: false };
}

export async function getWeather(lat: number, lon: number): Promise<Weather | null> {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&temperature_unit=fahrenheit&timezone=${encodeURIComponent(TZ)}&forecast_days=1`;
  try {
    const res = await fetch(url, { next: { revalidate: 1800 }, signal: AbortSignal.timeout(4000) });
    if (!res.ok) return null;
    const d = (await res.json()).daily;
    return {
      high: Math.round(d.temperature_2m_max[0]),
      low: Math.round(d.temperature_2m_min[0]),
      rainChance: d.precipitation_probability_max?.[0] ?? null,
      ...describe(d.weather_code[0]),
    };
  } catch {
    return null;
  }
}

/** Looks up a city name ("Tuscaloosa, AL") and returns its name and coordinates. */
export async function findCity(query: string): Promise<{ name: string; latitude: number; longitude: number } | null> {
  const name = query.split(",")[0].trim();
  const hint = query.split(",")[1]?.trim().toLowerCase();
  try {
    const res = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=10&country=US`, { signal: AbortSignal.timeout(4000) });
    if (!res.ok) return null;
    const results: { name: string; admin1?: string; latitude: number; longitude: number }[] = (await res.json()).results ?? [];
    const STATES: Record<string, string> = { al: "alabama", ga: "georgia", tn: "tennessee", ms: "mississippi", fl: "florida", tx: "texas", il: "illinois", ca: "california", ny: "new york", nc: "north carolina", sc: "south carolina", la: "louisiana" };
    const want = hint ? STATES[hint] ?? hint : null;
    const r = (want && results.find((x) => x.admin1?.toLowerCase().startsWith(want))) || results[0];
    return r ? { name: `${r.name}${r.admin1 ? `, ${r.admin1}` : ""}`, latitude: r.latitude, longitude: r.longitude } : null;
  } catch {
    return null;
  }
}

export const HOME_CITY = { name: "Birmingham, Alabama", latitude: 33.5186, longitude: -86.8104 };

type Place = { city: string | null; latitude: number | null; longitude: number | null; travelCity: string | null; travelLat: number | null; travelLon: number | null; travelUntil: Date | null };

/**
 * Where to show weather for today: the travel city while a trip is set, otherwise home (Birmingham unless changed).
 * When calendars are connected, a trip on the calendar will fill in the travel fields automatically.
 */
export function weatherPlace(u: Place | null, day: Date) {
  if (u?.travelCity && u.travelLat != null && u.travelLon != null && u.travelUntil && u.travelUntil >= day) {
    return { name: u.travelCity, latitude: u.travelLat, longitude: u.travelLon, traveling: true, until: u.travelUntil };
  }
  if (u?.latitude != null && u.longitude != null && u.city) return { name: u.city, latitude: u.latitude, longitude: u.longitude, traveling: false, until: null };
  return { ...HOME_CITY, traveling: false, until: null };
}

export const PLACE_SELECT = { city: true, latitude: true, longitude: true, travelCity: true, travelLat: true, travelLon: true, travelUntil: true } as const;
