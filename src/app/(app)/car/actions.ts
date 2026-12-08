"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { optInt, optStr, parseDate, parseMoney, str, today } from "@/lib/format";

export async function saveVehicle(form: FormData) {
  const user = await requireUser();
  const id = str(form.get("id"));
  const data = {
    name: str(form.get("name")),
    year: optInt(form.get("year")),
    make: optStr(form.get("make")),
    model: optStr(form.get("model")),
    mileage: optInt(form.get("mileage")),
  };
  if (!data.name) return;
  if (id) await db.vehicle.updateMany({ where: { id, userId: user.id }, data });
  else await db.vehicle.create({ data: { ...data, userId: user.id } });
  revalidatePath("/", "layout");
}

export async function deleteVehicle(form: FormData) {
  const user = await requireUser();
  await db.vehicle.deleteMany({ where: { id: str(form.get("id")), userId: user.id } });
  revalidatePath("/", "layout");
}

export async function updateMileage(form: FormData) {
  const user = await requireUser();
  const mileage = optInt(form.get("mileage"));
  if (mileage == null) return;
  await db.vehicle.updateMany({ where: { id: str(form.get("id")), userId: user.id }, data: { mileage } });
  revalidatePath("/", "layout");
}

export async function addRecord(form: FormData) {
  const user = await requireUser();
  const vehicle = await db.vehicle.findFirst({ where: { id: str(form.get("vehicleId")), userId: user.id } });
  const service = str(form.get("service"));
  if (!vehicle || !service) return;
  const mileage = optInt(form.get("mileage"));
  await db.maintenanceRecord.create({
    data: {
      vehicleId: vehicle.id,
      service,
      date: parseDate(form.get("date")) ?? today(),
      mileage,
      costCents: parseMoney(form.get("cost")),
      shop: optStr(form.get("shop")),
      notes: optStr(form.get("notes")),
      nextDueDate: parseDate(form.get("nextDueDate")),
      nextDueMileage: optInt(form.get("nextDueMileage")),
    },
  });
  // Keep the car's odometer current.
  if (mileage != null && (vehicle.mileage == null || mileage > vehicle.mileage)) {
    await db.vehicle.update({ where: { id: vehicle.id }, data: { mileage } });
  }
  revalidatePath("/", "layout");
}

export async function deleteRecord(form: FormData) {
  const user = await requireUser();
  await db.maintenanceRecord.deleteMany({ where: { id: str(form.get("id")), vehicle: { userId: user.id } } });
  revalidatePath("/", "layout");
}
