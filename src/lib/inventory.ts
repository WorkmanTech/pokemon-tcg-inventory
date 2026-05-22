import {
  and,
  asc,
  count,
  countDistinct,
  desc,
  eq,
  gte,
  ilike,
  isNotNull,
  isNull,
  lt,
  sql,
  sum,
  type SQL,
} from "drizzle-orm";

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
  hasFoil: boolean;
  hasReverseHolo: boolean;
};

export type CatalogSort = "name" | "price-desc" | "price-asc" | "newest" | "available-desc";

// Pokémon TCG storefronts (TCGplayer, Cardmarket) classify printings as
// holofoil, reverse-holo, or non-holo. "holofoil" matches inventoryCards.isFoil;
// "reverse-holo" matches isReverseHolo; "non-holo" is neither.
export type CatalogVariant = "holofoil" | "reverse-holo" | "non-holo";

export type CatalogFilter = {
  search?: string;
  set?: string;
  rarity?: string;
  variant?: CatalogVariant;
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
  if (filter.variant === "holofoil") clauses.push(eq(inventoryCards.isFoil, true));
  else if (filter.variant === "reverse-holo") clauses.push(eq(inventoryCards.isReverseHolo, true));
  else if (filter.variant === "non-holo")
    clauses.push(and(eq(inventoryCards.isFoil, false), eq(inventoryCards.isReverseHolo, false))!);
  return clauses.length === 1 ? clauses[0] : and(...clauses);
}

// Returns one row per distinct card_id with at least one unsold copy
// matching the filter. Used for the public catalog; no auth required.
export async function getPublicCatalog(filter: CatalogFilter = {}): Promise<CatalogEntry[]> {
  const availableCount = count(inventoryCards.id);
  // bool_or coalesces nullable booleans to false — safe even if a future
  // schema change makes either column nullable.
  const hasFoilAgg = sql<boolean>`coalesce(bool_or(${inventoryCards.isFoil}), false)`;
  const hasReverseAgg = sql<boolean>`coalesce(bool_or(${inventoryCards.isReverseHolo}), false)`;

  const baseQuery = db
    .select({
      card: cards,
      available: availableCount,
      hasFoil: hasFoilAgg,
      hasReverseHolo: hasReverseAgg,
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
  const entries = rows.map((r) => ({
    card: r.card,
    available: Number(r.available),
    hasFoil: Boolean(r.hasFoil),
    hasReverseHolo: Boolean(r.hasReverseHolo),
  }));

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
      hasFoil: sql<boolean>`coalesce(bool_or(${inventoryCards.isFoil}), false)`,
      hasReverseHolo: sql<boolean>`coalesce(bool_or(${inventoryCards.isReverseHolo}), false)`,
    })
    .from(inventoryCards)
    .innerJoin(cards, eq(inventoryCards.cardId, cards.id))
    .where(and(eq(cards.id, cardId), isNull(inventoryCards.soldAt)))
    .groupBy(cards.id);

  if (!row) return null;
  return {
    card: row.card,
    available: Number(row.available),
    hasFoil: Boolean(row.hasFoil),
    hasReverseHolo: Boolean(row.hasReverseHolo),
  };
}

export type AdminInventoryRow = { row: InventoryCard; card: Card };

// Lists every inventory_cards row (sold + unsold by default) joined to
// its card. Used by /admin/inventory; auth is gated at the route layer.
// Order is newest-first by inventory_cards.created_at; pagination is
// offset-based. When hideSold=true, sold rows are excluded from both the
// page slice and the total — the two stay consistent for pagination math.
export async function listAllForAdmin({
  limit,
  offset,
  hideSold = false,
}: {
  limit: number;
  offset: number;
  hideSold?: boolean;
}): Promise<{ rows: AdminInventoryRow[]; total: number }> {
  const where = hideSold ? isNull(inventoryCards.soldAt) : undefined;

  const pageQuery = db
    .select({ row: inventoryCards, card: cards })
    .from(inventoryCards)
    .innerJoin(cards, eq(inventoryCards.cardId, cards.id))
    .orderBy(desc(inventoryCards.createdAt))
    .limit(limit)
    .offset(offset);
  const totalQuery = db.select({ total: count() }).from(inventoryCards);

  const [pageRows, [totals]] = await Promise.all([
    where ? pageQuery.where(where) : pageQuery,
    where ? totalQuery.where(where) : totalQuery,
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

// Records a sale. soldAt and soldPriceCents are tied — both move together
// so the schema-level invariant ("sold_price_cents non-null when sold_at
// is set") is never violated transiently. Callers handle auth.
export async function markSold(id: string, soldPriceCents: number): Promise<void> {
  const now = new Date();
  await db
    .update(inventoryCards)
    .set({ soldAt: now, soldPriceCents, updatedAt: now })
    .where(eq(inventoryCards.id, id));
}

// Reverses a sale. Clears both columns in a single statement so the row
// goes from "sold" back to "available" atomically. Callers handle auth.
export async function unmarkSold(id: string): Promise<void> {
  await db
    .update(inventoryCards)
    .set({ soldAt: null, soldPriceCents: null, updatedAt: new Date() })
    .where(eq(inventoryCards.id, id));
}

export type SalesPeriod = "this-month" | "last-30d" | "this-year" | "all";

export const SALES_PERIODS: readonly SalesPeriod[] = [
  "this-month",
  "last-30d",
  "this-year",
  "all",
];

// Resolves a preset to a half-open UTC range. `from` is inclusive, `to`
// is exclusive. Either may be null when the preset is unbounded on that
// side. Use new Date(Date.UTC(...)) so the bucket is the same regardless
// of the server's local timezone.
function resolveSalesRange(preset: SalesPeriod): {
  from: Date | null;
  to: Date | null;
} {
  const now = new Date();
  switch (preset) {
    case "this-month": {
      const y = now.getUTCFullYear();
      const m = now.getUTCMonth();
      return {
        from: new Date(Date.UTC(y, m, 1)),
        to: new Date(Date.UTC(y, m + 1, 1)),
      };
    }
    case "last-30d": {
      const thirtyDays = 30 * 24 * 60 * 60 * 1000;
      return { from: new Date(now.getTime() - thirtyDays), to: null };
    }
    case "this-year": {
      const y = now.getUTCFullYear();
      return {
        from: new Date(Date.UTC(y, 0, 1)),
        to: new Date(Date.UTC(y + 1, 0, 1)),
      };
    }
    case "all":
      return { from: null, to: null };
  }
}

function buildSalesWhere(preset: SalesPeriod): SQL {
  const { from, to } = resolveSalesRange(preset);
  const clauses: SQL[] = [isNotNull(inventoryCards.soldAt)];
  if (from) clauses.push(gte(inventoryCards.soldAt, from));
  if (to) clauses.push(lt(inventoryCards.soldAt, to));
  return clauses.length === 1 ? clauses[0] : (and(...clauses) as SQL);
}

// Lists sold inventory_cards rows joined to their cards, newest sale
// first, within the period. Caps at `limit` rows (default 200) so the
// page never renders thousands of Cards. Auth gated at the route layer.
export async function getSoldHistory({
  preset,
  limit = 200,
}: {
  preset: SalesPeriod;
  limit?: number;
}): Promise<AdminInventoryRow[]> {
  return db
    .select({ row: inventoryCards, card: cards })
    .from(inventoryCards)
    .innerJoin(cards, eq(inventoryCards.cardId, cards.id))
    .where(buildSalesWhere(preset))
    .orderBy(desc(inventoryCards.soldAt))
    .limit(limit);
}

// Rollup counts for the admin dashboard. `total` is every row;
// `available` filters out sold; `uniqueAvailable` counts distinct cards
// that have at least one unsold copy (the public catalog's card count).
export async function getInventoryCounts(): Promise<{
  total: number;
  available: number;
  uniqueAvailable: number;
}> {
  const [[totalRow], [availRow], [uniqueRow]] = await Promise.all([
    db.select({ n: count() }).from(inventoryCards),
    db
      .select({ n: count() })
      .from(inventoryCards)
      .where(isNull(inventoryCards.soldAt)),
    db
      .select({ n: countDistinct(inventoryCards.cardId) })
      .from(inventoryCards)
      .where(isNull(inventoryCards.soldAt)),
  ]);

  return {
    total: Number(totalRow?.n ?? 0),
    available: Number(availRow?.n ?? 0),
    uniqueAvailable: Number(uniqueRow?.n ?? 0),
  };
}

// Aggregated revenue + count over the period, computed in SQL. Drizzle's
// sum() returns a numeric string; coerce to Number for math/format.
export async function getSalesTotals({
  preset,
}: {
  preset: SalesPeriod;
}): Promise<{ revenueCents: number; count: number }> {
  const [row] = await db
    .select({
      revenue: sum(inventoryCards.soldPriceCents),
      count: count(),
    })
    .from(inventoryCards)
    .where(buildSalesWhere(preset));

  return {
    revenueCents: Number(row?.revenue ?? 0),
    count: Number(row?.count ?? 0),
  };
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
