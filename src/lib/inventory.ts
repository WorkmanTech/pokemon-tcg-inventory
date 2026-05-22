import { and, asc, count, desc, eq, ilike, isNotNull, isNull, type SQL } from "drizzle-orm";

import { db } from "./db";
import { suggestedPrice } from "./pricing";
import {
  cards,
  inventoryCards,
  type Card,
  type CardCondition,
  type InventoryCard,
} from "./schema";

export type CatalogEntry = {
  card: Card;
  available: number;
};

export type CatalogSort = "name" | "price-desc" | "price-asc" | "newest" | "available-desc";

export type CatalogFilter = {
  search?: string;
  set?: string;
  rarity?: string;
  foil?: boolean;
  sort?: CatalogSort;
};

// Escape ILIKE wildcards so a user searching for "foo_bar" doesn't get the
// SQL meaning of `_` (any single char) or `%` (any run of chars).
function escapeIlike(s: string): string {
  return s.replace(/[\\%_]/g, "\\$&");
}

function buildWhere(filter: CatalogFilter): SQL | undefined {
  const clauses: SQL[] = [isNull(inventoryCards.soldAt)];
  if (filter.search?.trim()) {
    clauses.push(ilike(cards.name, `%${escapeIlike(filter.search.trim())}%`));
  }
  if (filter.set) clauses.push(eq(cards.setName, filter.set));
  if (filter.rarity) clauses.push(eq(cards.rarity, filter.rarity));
  if (filter.foil) clauses.push(eq(inventoryCards.isFoil, true));
  return clauses.length === 1 ? clauses[0] : and(...clauses);
}

// Returns one row per distinct card_id with at least one unsold copy
// matching the filter. Used for the public catalog; no auth required.
export async function getPublicCatalog(filter: CatalogFilter = {}): Promise<CatalogEntry[]> {
  const availableCount = count(inventoryCards.id);

  const baseQuery = db
    .select({
      card: cards,
      available: availableCount,
    })
    .from(inventoryCards)
    .innerJoin(cards, eq(inventoryCards.cardId, cards.id))
    .where(buildWhere(filter))
    .groupBy(cards.id);

  // Price sorts run in JS after the fetch (suggestedPrice unpacks JSONB).
  // TODO: push down to SQL once the catalog is big enough for it to matter.
  const sort: CatalogSort = filter.sort ?? "name";
  const query =
    sort === "newest"
      ? baseQuery.orderBy(desc(cards.createdAt))
      : sort === "available-desc"
        ? baseQuery.orderBy(desc(availableCount), asc(cards.name))
        : baseQuery.orderBy(asc(cards.name));

  const rows = await query;
  const entries = rows.map((r) => ({ card: r.card, available: Number(r.available) }));

  if (sort === "price-desc" || sort === "price-asc") {
    const dir = sort === "price-desc" ? -1 : 1;
    entries.sort((a, b) => {
      const ap = suggestedPrice(a.card)?.amount;
      const bp = suggestedPrice(b.card)?.amount;
      if (ap == null && bp == null) return a.card.name.localeCompare(b.card.name);
      if (ap == null) return 1;
      if (bp == null) return -1;
      return (ap - bp) * dir;
    });
  }

  return entries;
}

// Returns the card plus its unsold-copy count, or null if the card has no
// unsold copies. Used by the public detail page — sold-out cards 404.
export async function getCardDetail(cardId: string): Promise<CatalogEntry | null> {
  const [row] = await db
    .select({
      card: cards,
      available: count(inventoryCards.id),
    })
    .from(inventoryCards)
    .innerJoin(cards, eq(inventoryCards.cardId, cards.id))
    .where(and(eq(cards.id, cardId), isNull(inventoryCards.soldAt)))
    .groupBy(cards.id);

  if (!row) return null;
  return { card: row.card, available: Number(row.available) };
}

export type AdminInventoryRow = { row: InventoryCard; card: Card };

// Lists every inventory_cards row (sold + unsold) joined to its card. Used
// by /admin/inventory; auth is gated at the route layer. Order is
// newest-first by inventory_cards.created_at; pagination is offset-based.
export async function listAllForAdmin({
  limit,
  offset,
}: {
  limit: number;
  offset: number;
}): Promise<{ rows: AdminInventoryRow[]; total: number }> {
  const [pageRows, [totals]] = await Promise.all([
    db
      .select({ row: inventoryCards, card: cards })
      .from(inventoryCards)
      .innerJoin(cards, eq(inventoryCards.cardId, cards.id))
      .orderBy(desc(inventoryCards.createdAt))
      .limit(limit)
      .offset(offset),
    db.select({ total: count() }).from(inventoryCards),
  ]);

  return { rows: pageRows, total: Number(totals?.total ?? 0) };
}

// Single row by primary key, joined to its card. Returns null when no row
// matches — callers should 404 in that case.
export async function getById(id: string): Promise<AdminInventoryRow | null> {
  const [row] = await db
    .select({ row: inventoryCards, card: cards })
    .from(inventoryCards)
    .innerJoin(cards, eq(inventoryCards.cardId, cards.id))
    .where(eq(inventoryCards.id, id))
    .limit(1);

  return row ?? null;
}

export type InventoryCardUpdate = {
  condition?: CardCondition;
  isFoil?: boolean;
  isReverseHolo?: boolean;
  notes?: string | null;
  listedPriceCents?: number | null;
};

// Patches the mutable fields of a single inventory_cards row. Bumps
// updatedAt — the schema has no trigger for that. Callers handle auth.
export async function update(id: string, patch: InventoryCardUpdate): Promise<void> {
  await db
    .update(inventoryCards)
    .set({ ...patch, updatedAt: new Date() })
    .where(eq(inventoryCards.id, id));
}

// Deletes a single inventory_cards row. The cards FK is ON DELETE NO
// ACTION from the other side, so removing a copy never touches the
// canonical catalog. Callers handle auth.
export async function remove(id: string): Promise<void> {
  await db.delete(inventoryCards).where(eq(inventoryCards.id, id));
}

// Distinct set names + rarities for populating the catalog filter
// dropdowns. Sourced from the `cards` table — every card the app knows
// about contributes, even if its copies are currently sold out.
export async function getCatalogFilterOptions(): Promise<{
  sets: string[];
  rarities: string[];
}> {
  const [setRows, rarityRows] = await Promise.all([
    db
      .selectDistinct({ value: cards.setName })
      .from(cards)
      .orderBy(asc(cards.setName)),
    db
      .selectDistinct({ value: cards.rarity })
      .from(cards)
      .where(isNotNull(cards.rarity))
      .orderBy(asc(cards.rarity)),
  ]);

  return {
    sets: setRows.map((r) => r.value),
    rarities: rarityRows.map((r) => r.value).filter((v): v is string => v !== null),
  };
}
