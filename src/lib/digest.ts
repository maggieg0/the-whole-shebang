// The words in the morning text and the Sunday digest.
import { db } from "./db";
import { addDays, money, shortDate, today, TZ } from "./format";
import { eventsBetween, dayKey } from "./calendar";
import { getWeather, PLACE_SELECT, weatherPlace } from "./weather";
import { getBrief, eventsOnDay } from "./connect/brief";
import { nextBirthday } from "./people";

const time = (d: Date) => d.toLocaleTimeString("en-US", { timeZone: TZ, hour: "numeric", minute: "2-digit" });

export async function morningText(userId: string) {
  const t = today();
  const [user, routines, todos, bills, contacts, inbox] = await Promise.all([
    db.user.findUnique({ where: { id: userId }, select: { name: true, ...PLACE_SELECT } }),
    db.task.count({ where: { userId, done: false, repeat: { not: "NONE" }, dueDate: { lte: t } } }),
    db.task.findMany({ where: { userId, done: false, repeat: "NONE", dueDate: { lte: t } }, orderBy: [{ dueDate: "asc" }, { priority: "asc" }], take: 5 }),
    db.bill.findMany({ where: { userId, active: true, dueDate: { lte: addDays(t, 1) } }, orderBy: { dueDate: "asc" } }),
    db.contact.findMany({ where: { userId, birthday: { not: null } }, select: { name: true, birthday: true } }),
    db.inboxItem.count({ where: { userId } }),
  ]);
  const place = weatherPlace(user, t);
  const [weather, events, brief] = await Promise.all([getWeather(place.latitude, place.longitude), eventsOnDay(userId, t).catch(() => []), getBrief(userId, t).catch(() => null)]);
  const first = (user?.name ?? "").split(" ")[0];
  const lines = [`Good morning${first ? `, ${first}` : ""}! ${t.toLocaleDateString("en-US", { timeZone: "UTC", weekday: "long", month: "short", day: "numeric" })}`];
  if (weather) lines.push(`${weather.label}, ${weather.high}°/${weather.low}°${weather.rainChance ? `, ${weather.rainChance}% rain` : ""} in ${place.name.split(",")[0]}`);
  if (events.length) lines.push("", "Today:", ...events.slice(0, 6).map((e) => `• ${e.allDay ? "All day" : time(e.start)} ${e.title}`));
  if (todos.length) lines.push("", "To-dos:", ...todos.map((x) => `• ${x.title}${x.dueDate && x.dueDate < t ? " (overdue)" : ""}`));
  if (routines) lines.push(`${routines} routine${routines > 1 ? "s" : ""} on My Day`);
  if (bills.length) lines.push("", ...bills.map((b) => `$ ${b.name} ${money(b.amountCents)} ${b.dueDate < t ? "is past due" : b.dueDate.getTime() === t.getTime() ? "due today" : "due tomorrow"}${b.autopay ? " (autopay)" : ""}`));
  const bdays = contacts.filter((c) => nextBirthday(c.birthday!).getTime() === t.getTime());
  if (bdays.length) lines.push("", ...bdays.map((c) => `🎂 ${c.name}'s birthday is today`));
  if (brief?.urgent.length) lines.push("", `${brief.urgent.length} urgent email${brief.urgent.length > 1 ? "s" : ""}: ${brief.urgent.slice(0, 2).map((m) => m.subject).join("; ")}`);
  if (brief?.deadlines.length) lines.push(`${brief.deadlines.length} deadline${brief.deadlines.length > 1 ? "s" : ""} from email this week`);
  if (inbox >= 5) lines.push(`${inbox} items waiting in your Inbox`);
  if (lines.length === 2 || lines.length === 1) lines.push("Nothing urgent on the books. Enjoy your day!");
  return lines.join("\n");
}

export async function sundayDigestText(userId: string) {
  const t = today();
  const end = addDays(t, 7);
  const [events, bills, tasks, contacts, renewals, giftPosts, errands] = await Promise.all([
    eventsBetween(userId, addDays(t, 1), end),
    db.bill.findMany({ where: { userId, active: true, dueDate: { gte: t, lt: end } }, orderBy: { dueDate: "asc" } }),
    db.task.count({ where: { userId, done: false, repeat: "NONE", dueDate: { gte: t, lt: end } } }),
    db.contact.findMany({ where: { userId, birthday: { not: null } }, select: { name: true, birthday: true } }),
    db.listItem.findMany({ where: { userId, done: false, list: { in: ["returns", "renewals", "packages"] }, date: { gte: t, lt: end } }, orderBy: { date: "asc" } }),
    db.brandGift.findMany({ where: { userId, postBy: { gte: t, lt: end }, OR: [{ unboxing: { not: "POSTED" } }, { usingVideo: { not: "POSTED" } }] }, orderBy: { postBy: "asc" } }),
    db.errand.findMany({ where: { userId, done: false, OR: [{ dueDate: null }, { dueDate: { lt: end } }] }, select: { place: true } }),
  ]);
  const lines = ["Your week ahead"];
  for (let i = 1; i <= 6; i++) {
    const d = addDays(t, i);
    const list = (events.get(dayKey(d)) ?? []).filter((e) => e.kind !== "Task" || i <= 6).slice(0, 4);
    if (list.length) lines.push(`${d.toLocaleDateString("en-US", { timeZone: "UTC", weekday: "short" })}: ${list.map((e) => e.title).join(", ")}`);
  }
  if (bills.length) lines.push("", `Bills this week: ${bills.map((b) => `${b.name} ${money(b.amountCents)} (${shortDate(b.dueDate)})`).join(", ")}`);
  const bdays = contacts.filter((c) => nextBirthday(c.birthday!) < end);
  if (bdays.length) lines.push(`Birthdays: ${bdays.map((c) => `${c.name} ${shortDate(nextBirthday(c.birthday!))}`).join(", ")}`);
  if (renewals.length) lines.push(`Deadlines: ${renewals.map((r) => `${r.title} ${shortDate(r.date)}`).join(", ")}`);
  if (giftPosts.length) lines.push(`Gifted posts due: ${giftPosts.map((g) => `${g.brand} ${shortDate(g.postBy)}`).join(", ")}`);
  if (errands.length) {
    const stops = [...new Set(errands.map((e) => e.place).filter(Boolean))];
    lines.push(`Errands: ${errands.length}${stops.length ? ` across ${stops.slice(0, 4).join(", ")}${stops.length > 4 ? "…" : ""}` : ""}`);
  }
  if (tasks) lines.push(`${tasks} to-do${tasks > 1 ? "s" : ""} due this week`);
  lines.push("", "Time for your weekly review & reset when you're ready.");
  return lines.join("\n");
}
