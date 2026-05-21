// Idempotent demo seed. Creates a default inventory and a handful of
// inventory_cards by searching pokemontcg.io for popular card names.
// Skips if inventory_cards already has rows.
//
// Usage: npm run seed

import { count } from "drizzle-orm";

import { db } from "../src/lib/db";
import { inventories, inventoryCards } from "../src/lib/schema";
import { searchCards, upsertCard } from "../src/lib/pokemontcg";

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

async function main() {
  const [row] = await db.select({ value: count() }).from(inventoryCards);
  if (row.value > 0) {
    console.log(
      `inventory_cards already has ${row.value} rows — skipping seed (delete rows manually to reseed)`,
    );
    return;
  }

  const inv = await ensureDefaultInventory();
  console.log(`Inventory: ${inv.name} (${inv.id})`);

  let added = 0;
  for (const q of SEED_QUERIES) {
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
      isFoil: false,
      isReverseHolo: false,
      // Placeholder — real rows store your own photo from Vercel Blob.
      photoUrl: card.imageSmall,
      notes: "[seed]",
    });
    added++;
    console.log(`  + ${card.name} (${card.id})`);
  }

  console.log(`Seed complete — added ${added} inventory_cards`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
