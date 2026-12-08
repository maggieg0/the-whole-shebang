"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { optStr, parseDate, parseMoney, str } from "@/lib/format";
import { COVERAGE, KINDS, type Coverage } from "@/lib/insurance";

function fields(form: FormData) {
  const kind = str(form.get("kind"));
  return {
    kind: KINDS.some((k) => k.key === kind) ? kind : "OTHER",
    carrier: str(form.get("carrier")),
    planName: optStr(form.get("planName")),
    policyNumber: optStr(form.get("policyNumber")),
    memberId: optStr(form.get("memberId")),
    groupNumber: optStr(form.get("groupNumber")),
    phone: optStr(form.get("phone")),
    website: optStr(form.get("website")),
    premiumCents: parseMoney(form.get("premium")),
    premiumRepeat: optStr(form.get("premiumRepeat")),
    deductibleCents: parseMoney(form.get("deductible")),
    oopMaxCents: parseMoney(form.get("oopMax")),
    startDate: parseDate(form.get("startDate")),
    endDate: parseDate(form.get("endDate")),
    notes: optStr(form.get("notes")),
  };
}

export async function addPolicy(form: FormData) {
  const user = await requireUser();
  const data = fields(form);
  if (!data.carrier) return;
  const p = await db.insurancePolicy.create({ data: { ...data, userId: user.id } });
  revalidatePath("/", "layout");
  redirect(`/insurance/${p.id}`);
}

export async function updatePolicy(form: FormData) {
  const user = await requireUser();
  const data = fields(form);
  if (!data.carrier) return;
  await db.insurancePolicy.updateMany({ where: { id: str(form.get("id")), userId: user.id }, data });
  revalidatePath("/", "layout");
}

export async function saveCoverage(form: FormData) {
  const user = await requireUser();
  const p = await db.insurancePolicy.findFirst({ where: { id: str(form.get("id")), userId: user.id } });
  if (!p) return;
  const items = (COVERAGE[p.kind] ?? []).flatMap((g) => g.items);
  const extra = str(form.get("extraItems")).split("\n").map((x) => x.trim()).filter(Boolean);
  const cov: Coverage = {};
  for (const [i, item] of items.entries()) {
    const status = str(form.get(`s_${i}`)) || "UNKNOWN";
    const note = optStr(form.get(`n_${i}`)) ?? undefined;
    if (status !== "UNKNOWN" || note) cov[item] = { status, note };
  }
  // Benefits you add that aren't on the standard list.
  const prev = (p.coverage as Coverage | null) ?? {};
  for (const [k, v] of Object.entries(prev)) if (!items.includes(k) && form.get(`keep_${k}`) !== null) cov[k] = { status: str(form.get(`keep_${k}`)) || v.status, note: v.note };
  for (const e of extra) cov[e] = { status: "YES" };
  await db.insurancePolicy.update({ where: { id: p.id }, data: { coverage: cov } });
  revalidatePath("/", "layout");
}

export async function archivePolicy(form: FormData) {
  const user = await requireUser();
  await db.insurancePolicy.updateMany({ where: { id: str(form.get("id")), userId: user.id }, data: { active: form.get("active") === "1" } });
  revalidatePath("/", "layout");
}

export async function deletePolicy(form: FormData) {
  const user = await requireUser();
  await db.insurancePolicy.deleteMany({ where: { id: str(form.get("id")), userId: user.id } });
  revalidatePath("/", "layout");
  redirect("/insurance");
}
