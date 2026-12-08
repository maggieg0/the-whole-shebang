import { getCardJson } from "./infocard";

export type Rate = { id: string; deliverable: string; platform: string; priceCents: number; notes?: string };
export type RateCard = { items: Rate[]; terms?: string };

export const getRates = (userId: string) => getCardJson<RateCard>(userId, "rates", { items: [] });
