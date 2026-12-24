import { getUser } from "@/lib/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getUser();
  if (!user) return new Response("Sign in first", { status: 401 });
  const where = { userId: user.id };
  const data = {
    exportedAt: new Date().toISOString(),
    user,
    tasks: await db.task.findMany({ where }),
    content: await db.contentItem.findMany({ where }),
    series: await db.series.findMany({ where }),
    clients: await db.client.findMany({ where }),
    receivables: await db.receivable.findMany({ where }),
    creatorEarnings: await db.creatorEarning.findMany({ where }),
    creatorWeeks: await db.creatorWeek.findMany({ where }),
    shopMyCodes: await db.shopMyCode.findMany({ where }),
    shopMySpotlights: await db.shopMySpotlight.findMany({ where }),
    budgetCategories: await db.budgetCategory.findMany({ where }),
    transactions: await db.transaction.findMany({ where }),
    bills: await db.bill.findMany({ where }),
    inventory: await db.inventoryItem.findMany({ where }),
    vehicles: await db.vehicle.findMany({ where, include: { records: true } }),
    people: await db.contact.findMany({ where }),
    lists: await db.listItem.findMany({ where }),
    trackers: await db.metricLog.findMany({ where }),
    journal: await db.journalEntry.findMany({ where }),
    weeklyReviews: await db.weeklyReview.findMany({ where }),
    notes: await db.note.findMany({ where }),
    inbox: await db.inboxItem.findMany({ where }),
    infoCards: (await db.infoCard.findMany({ where })).map((c) => ({ ...c, data: c.key === "mediakit" ? { ...(c.data as object), token: undefined } : c.key === "analytics-link" ? {} : c.data })),
    insurance: await db.insurancePolicy.findMany({ where }),
    moneyAccounts: await db.moneyAccount.findMany({ where, include: { balances: true } }),
    symptoms: await db.symptomLog.findMany({ where }),
    gifts: await db.gift.findMany({ where }),
    brandGifts: await db.brandGift.findMany({ where }),
    errands: await db.errand.findMany({ where }),
    sales: await db.sale.findMany({ where }),
    outfits: await db.outfit.findMany({ where }),
    photos: await db.photo.findMany({ where, select: { id: true, kind: true, refDate: true, caption: true, createdAt: true } }),
  };
  return new Response(JSON.stringify(data, null, 2), {
    headers: { "Content-Type": "application/json", "Content-Disposition": `attachment; filename="whole-shebang-${new Date().toISOString().slice(0, 10)}.json"` },
  });
}
