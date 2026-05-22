// Idempotent demo seed. Creates a default inventory and a handful of
// inventory_cards by searching pokemontcg.io for popular card names.
// Skips inserts if inventory_cards already has rows, but always rebalances
// foil flags on seed-marked rows so "Foil only" stays demoable.
//
// Usage: npm run seed

import { and, count, eq, inArray } from "drizzle-orm";

import { db } from "../src/lib/db";
import { inventories, inventoryCards } from "../src/lib/schema";
import { searchCards, upsertCard } from "../src/lib/pokemontcg";

const SEED_NOTE = "[seed]";

const SEED_QUERIES = [
  { name: "Charizard ex" },
  { name: "Pikachu V" },
  { name: "Mewtwo V" },
  { name: "Lucario V" },
  { name: "Rayquaza V" },
  { name: "Greninja ex" },
];

async function ensureDefaultInventory() {
  const [existing] = await db.select().from(inventories).limit(1);
  if (existing) return existing;
  const [created] = await db
    .insert(inventories)
    .values({ name: "Personal collection" })
    .returning();
  return created;
}

// Promote half of the seed-marked rows to is_foil=true so the public
// catalog's "Foil only" filter has something to show. No-op once any
// seed row is already foil.
async function rebalanceSeedFoils() {
  const seedRows = await db
    .select()
    .from(inventoryCards)
    .where(eq(inventoryCards.notes, SEED_NOTE));
  if (seedRows.length === 0) return;
  if (seedRows.some((r) => r.isFoil)) return;

  const promoteIds = seedRows
    .slice(0, Math.ceil(seedRows.length / 2))
    .map((r) => r.id);
  await db
    .update(inventoryCards)
    .set({ isFoil: true, updatedAt: new Date() })
    .where(and(eq(inventoryCards.notes, SEED_NOTE), inArray(inventoryCards.id, promoteIds)));
  console.log(`  · marked ${promoteIds.length} seed rows is_foil=true for demo variety`);
}

async function main() {
  const [row] = await db.select({ value: count() }).from(inventoryCards);
  if (row.value > 0) {
    console.log(
      `inventory_cards already has ${row.value} rows — skipping inserts (delete rows manually to reseed)`,
    );
    await rebalanceSeedFoils();
    return;
  }

  const inv = await ensureDefaultInventory();
  console.log(`Inventory: ${inv.name} (${inv.id})`);

  let added = 0;
  for (const [i, q] of SEED_QUERIES.entries()) {
    const results = await searchCards(q);
    const top = results[0];
    if (!top) {
      console.warn(`  ! no pokemontcg.io result for "${q.name}"`);
      continue;
    }
    const card = await upsertCard(top);
    await db.insert(inventoryCards).values({
      inventoryId: inv.id,
      cardId: card.id,
      condition: "NM",
      // Alternate so half the seed catalog is foil; "Foil only" demoable
      // out of the box.
      isFoil: i % 2 === 0,
      isReverseHolo: false,
      // Placeholder — real rows store your own photo from Vercel Blob.
      photoUrl: card.imageSmall,
      notes: SEED_NOTE,
    });
    added++;
    console.log(`  + ${card.name} (${card.id})${i % 2 === 0 ? " [foil]" : ""}`);
  }

  console.log(`Seed complete — added ${added} inventory_cards`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
