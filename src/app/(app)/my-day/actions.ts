"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { findCity } from "@/lib/weather";
import { savePhoto } from "@/lib/photos";
import { optStr, parseDate, str, today } from "@/lib/format";

export type CityState = { error?: string } | undefined;

/** Sets the home city, or a travel city until a date (mode=travel). */
export async function setCity(_prev: CityState, form: FormData): Promise<CityState> {
  const user = await requireUser();
  const travel = form.get("mode") === "travel";
  const q = str(form.get("city"));
  if (!q) return { error: "Type a city, like Nashville, TN" };
  const until = parseDate(form.get("until"));
  if (travel && !until) return { error: "Add the day you'll be back" };
  const found = await findCity(q);
  if (!found) return { error: "Couldn't find that city. Try \"City, ST\"." };
  await db.user.update({
    where: { id: user.id },
    data: travel
      ? { travelCity: found.name, travelLat: found.latitude, travelLon: found.longitude, travelUntil: until }
      : { city: found.name, latitude: found.latitude, longitude: found.longitude },
  });
  revalidatePath("/", "layout");
  return undefined;
}

export async function endTravel() {
  const user = await requireUser();
  await db.user.update({ where: { id: user.id }, data: { travelCity: null, travelLat: null, travelLon: null, travelUntil: null } });
  revalidatePath("/", "layout");
}

export async function saveJournal(form: FormData) {
  const user = await requireUser();
  const date = parseDate(form.get("date")) ?? today();
  const answer = optStr(form.get("answer"));
  const data = { high: optStr(form.get("high")), low: optStr(form.get("low")), note: optStr(form.get("note")), answer, prompt: answer ? optStr(form.get("prompt")) : null };
  await savePhoto(user.id, "JOURNAL", str(form.get("photo")) || null, { refDate: date });
  if (!data.high && !data.low && !data.note && !data.answer) {
    await db.journalEntry.deleteMany({ where: { userId: user.id, date } });
  } else {
    await db.journalEntry.upsert({ where: { userId_date: { userId: user.id, date } }, update: data, create: { ...data, date, userId: user.id } });
  }
  revalidatePath("/", "layout");
}
