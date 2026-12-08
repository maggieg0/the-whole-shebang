import type { Vehicle } from "@prisma/client";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { upcomingService } from "@/lib/car";
import { dateInput, money, shortDate, today } from "@/lib/format";
import { AddPanel, Card, Empty, Field, PageHeader } from "@/components/ui";
import { addRecord, deleteRecord, deleteVehicle, saveVehicle, updateMileage } from "./actions";

export const metadata = { title: "Car" };

const SERVICES = ["Oil change", "Tire rotation", "New tires", "Brakes", "Car wash / detail", "Inspection", "Registration renewal", "Battery", "Air filter", "Cabin air filter", "Wipers", "Alignment", "Transmission fluid", "Coolant flush", "Insurance renewal"];

function VehicleFields({ v }: { v?: Vehicle }) {
  return (
    <div className="grid gap-3 sm:grid-cols-6">
      <Field label="Nickname" className="sm:col-span-2"><input className="input" name="name" required defaultValue={v?.name} placeholder="e.g. My Jeep" /></Field>
      <Field label="Year" className="sm:col-span-1"><input className="input" name="year" inputMode="numeric" defaultValue={v?.year ?? ""} /></Field>
      <Field label="Make" className="sm:col-span-1"><input className="input" name="make" defaultValue={v?.make ?? ""} /></Field>
      <Field label="Model" className="sm:col-span-1"><input className="input" name="model" defaultValue={v?.model ?? ""} /></Field>
      <Field label="Mileage" className="sm:col-span-1"><input className="input" name="mileage" inputMode="numeric" defaultValue={v?.mileage ?? ""} /></Field>
    </div>
  );
}

export default async function CarPage() {
  const user = await requireUser();
  const [vehicles, due] = await Promise.all([
    db.vehicle.findMany({ where: { userId: user.id }, include: { records: { orderBy: { date: "desc" } } }, orderBy: { createdAt: "asc" } }),
    upcomingService(user.id),
  ]);

  return (
    <>
      <PageHeader emoji="🚗" title="Car" subtitle="Service history and what's coming up" />
      <datalist id="services">{SERVICES.map((s) => <option key={s} value={s} />)}</datalist>

      {vehicles.length === 0 ? (
        <AddPanel key="add-car" label="Add your car" open>
          <form action={saveVehicle} className="space-y-3"><VehicleFields /><button className="btn">Add car</button></form>
        </AddPanel>
      ) : (
        <AddPanel key="log-service" label="Log a service">
          <form action={addRecord} className="grid gap-3 sm:grid-cols-6">
            <Field label="Car" className="sm:col-span-2">
              <select className="input" name="vehicleId">{vehicles.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}</select>
            </Field>
            <Field label="What was done" className="sm:col-span-4"><input className="input" name="service" list="services" required placeholder="e.g. Oil change" /></Field>
            <Field label="Date" className="sm:col-span-2"><input className="input" type="date" name="date" defaultValue={dateInput(today())} /></Field>
            <Field label="Mileage" className="sm:col-span-2"><input className="input" name="mileage" inputMode="numeric" /></Field>
            <Field label="Cost" className="sm:col-span-2"><input className="input" name="cost" inputMode="decimal" placeholder="0.00" /></Field>
            <Field label="Shop" className="sm:col-span-3"><input className="input" name="shop" /></Field>
            <Field label="Notes" className="sm:col-span-3"><input className="input" name="notes" /></Field>
            <div className="rounded-xl bg-amber-50 p-3 sm:col-span-6">
              <div className="mb-2 text-xs font-medium text-amber-800">When is it due next? (optional, fills your reminders)</div>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Next due date"><input className="input" type="date" name="nextDueDate" /></Field>
                <Field label="…or at mileage"><input className="input" name="nextDueMileage" inputMode="numeric" /></Field>
              </div>
            </div>
            <div className="sm:col-span-6"><button className="btn">Save service</button></div>
          </form>
        </AddPanel>
      )}

      {due.length > 0 && (
        <div className="mb-6">
          <Card title="Coming up">
            <ul className="space-y-2">
              {due.map((d, i) => (
                <li key={i} className="flex items-center justify-between gap-2 text-sm">
                  <span>
                    <span className={`mr-2 inline-block h-2 w-2 rounded-full ${d.status === "overdue" ? "bg-rose-500" : d.status === "soon" ? "bg-amber-500" : "bg-emerald-500"}`} />
                    {d.service} {vehicles.length > 1 && <span className="text-stone-500">· {d.vehicleName}</span>}
                  </span>
                  <span className="text-xs text-stone-500">
                    {[d.nextDueDate && shortDate(d.nextDueDate), d.nextDueMileage != null && `${d.nextDueMileage.toLocaleString()} mi${d.milesLeft != null ? ` (${d.milesLeft.toLocaleString()} to go)` : ""}`].filter(Boolean).join(" or ")}
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      )}

      {vehicles.length === 0 && <Empty>Add your car to start a service log.</Empty>}

      <div className="space-y-6">
        {vehicles.map((v) => {
          const spent = v.records.reduce((s, r) => s + (r.costCents ?? 0), 0);
          return (
            <section key={v.id} className="card p-4">
              <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold">{v.name}</h2>
                  <p className="text-sm text-stone-500">{[v.year, v.make, v.model].filter(Boolean).join(" ")}{spent ? ` · ${money(spent)} on upkeep` : ""}</p>
                </div>
                <form action={updateMileage} className="flex items-end gap-2">
                  <input type="hidden" name="id" value={v.id} />
                  <Field label="Odometer" className="w-28"><input className="input" name="mileage" inputMode="numeric" defaultValue={v.mileage ?? ""} /></Field>
                  <button className="btn">Update</button>
                </form>
              </div>
              {v.records.length === 0 ? (
                <p className="text-sm text-stone-500">No services logged yet.</p>
              ) : (
                <ul className="-mx-4 divide-y divide-stone-100 border-t border-stone-100">
                  {v.records.map((r) => (
                    <li key={r.id} className="flex items-center gap-3 px-4 py-2 text-sm">
                      <div className="w-20 shrink-0 text-xs text-stone-500">{shortDate(r.date)}</div>
                      <div className="min-w-0 flex-1">
                        <div>{r.service}</div>
                        <div className="truncate text-xs text-stone-500">{[r.mileage != null && `${r.mileage.toLocaleString()} mi`, r.shop, r.notes].filter(Boolean).join(" · ")}</div>
                      </div>
                      {r.costCents != null && <div className="text-xs">{money(r.costCents)}</div>}
                      <form action={deleteRecord}><input type="hidden" name="id" value={r.id} /><button aria-label="Delete" className="btn-danger">✕</button></form>
                    </li>
                  ))}
                </ul>
              )}
              <details className="mt-3">
                <summary className="cursor-pointer text-xs text-stone-500">Edit car details</summary>
                <form action={saveVehicle} className="mt-2 space-y-3 rounded-xl bg-stone-50 p-3">
                  <input type="hidden" name="id" value={v.id} />
                  <VehicleFields v={v} />
                  <div className="flex justify-between"><button className="btn">Save</button><button formAction={deleteVehicle} className="btn-danger">Delete car and its history</button></div>
                </form>
              </details>
            </section>
          );
        })}
      </div>

      {vehicles.length > 0 && (
        <details className="mt-6">
          <summary className="cursor-pointer text-sm text-brand-700">＋ Add another car</summary>
          <form action={saveVehicle} className="card mt-2 space-y-3 p-4"><VehicleFields /><button className="btn">Add car</button></form>
        </details>
      )}
    </>
  );
}
