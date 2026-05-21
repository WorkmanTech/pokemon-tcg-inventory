import { asc, count, eq, isNull } from "drizzle-orm";

import { db } from "./db";
import { cards, inventoryCards, type Card } from "./schema";

export type CatalogEntry = {
  card: Card;
  available: number;
};

// Returns one row per distinct card_id with at least one unsold copy. Used
// for the public catalog; no auth required.
export async function getPublicCatalog(): Promise<CatalogEntry[]> {
  const rows = await db
    .select({
      card: cards,
      available: count(inventoryCards.id),
    })
    .from(inventoryCards)
    .innerJoin(cards, eq(inventoryCards.cardId, cards.id))
    .where(isNull(inventoryCards.soldAt))
    .groupBy(cards.id)
    .orderBy(asc(cards.name));

  return rows.map((r) => ({ card: r.card, available: Number(r.available) }));
}
