import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { money, REPEAT_LABEL, shortDate } from "@/lib/format";
import { COVERAGE, KINDS, type Coverage } from "@/lib/insurance";
import { AddPanel, PageHeader } from "@/components/ui";
import { PolicyFields } from "./PolicyFields";
import { addPolicy } from "./actions";

export const metadata = { title: "Insurance Hub" };

export default async function InsurancePage() {
  const user = await requireUser();
  const [policies, task] = await Promise.all([
    db.insurancePolicy.findMany({ where: { userId: user.id }, orderBy: [{ active: "desc" }, { createdAt: "asc" }] }),
    db.task.findFirst({ where: { userId: user.id, done: false, title: { contains: "insurance plans" } } }),
  ]);
  const main = KINDS.filter((k) => ["HEALTH", "DENTAL", "VISION", "GAP", "CAR", "RENTERS"].includes(k.key) || policies.some((p) => p.kind === k.key));

  return (
    <>
      <PageHeader eyebrow="Finance · Protection" title="Insurance Hub" subtitle="Every plan, its numbers, and exactly what it covers and doesn't" />
      {task && (
        <div className="mb-5 rounded-xl bg-champagne/60 px-4 py-3 text-sm text-espresso">
          Your new plans start January 1. A reminder to add them is on your to-do list for <span className="num">{shortDate(task.dueDate)}</span>. Each plan gets a checklist of everything that type of insurance can cover.
        </div>
      )}
      <AddPanel label="Add a plan" open={policies.length === 0}>
        <form action={addPolicy} className="space-y-3"><PolicyFields /><button className="btn">Add plan and check coverage</button></form>
      </AddPanel>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {main.map((k) => {
          const list = policies.filter((p) => p.kind === k.key);
          const total = (COVERAGE[k.key] ?? []).reduce((s, g) => s + g.items.length, 0);
          return (
            <section key={k.key} className="card p-4">
              <h2 className="serif text-xl text-espresso">{k.title}</h2>
              <p className="mb-3 text-xs text-mocha">{k.blurb}</p>
              {list.length === 0 ? <p className="text-sm text-taupe">No plan added yet{["HEALTH", "DENTAL", "VISION", "GAP", "CAR"].includes(k.key) ? " · coming Jan 1" : ""}</p> : (
                <ul className="space-y-2">
                  {list.map((p) => {
                    const cov = (p.coverage as Coverage | null) ?? {};
                    const yes = Object.values(cov).filter((c) => c.status === "YES" || c.status === "PARTIAL").length;
                    return (
                      <li key={p.id}>
                        <Link href={`/insurance/${p.id}`} className={`block rounded-xl bg-linen px-3 py-2 hover:bg-champagne/50 ${p.active ? "" : "opacity-60"}`}>
                          <div className="text-sm text-espresso">{p.carrier}{p.planName ? ` · ${p.planName}` : ""}{!p.active && " (past)"}</div>
                          <div className="num text-xs text-mocha">
                            {p.premiumCents != null ? `${money(p.premiumCents)} ${p.premiumRepeat === "BIWEEKLY" ? "per paycheck" : REPEAT_LABEL[(p.premiumRepeat ?? "MONTHLY") as keyof typeof REPEAT_LABEL]?.toLowerCase() ?? ""}` : "Premium not set"}
                            {` · ${yes} of ${total} benefits checked as covered`}
                          </div>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </>
  );
}
