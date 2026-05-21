import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

export const cardCondition = pgEnum("card_condition", ["NM", "LP", "MP", "HP", "DMG"]);

// Canonical catalog. PK is the pokemontcg.io card id (e.g. "swsh1-1").
// tcgplayer / cardmarket hold the full pricing payload from the API so we
// can surface market / low / high without re-fetching.
export const cards = pgTable("cards", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  setId: text("set_id").notNull(),
  setName: text("set_name").notNull(),
  number: text("number").notNull(),
  rarity: text("rarity"),
  imageSmall: text("image_small").notNull(),
  imageLarge: text("image_large").notNull(),
  tcgplayer: jsonb("tcgplayer"),
  cardmarket: jsonb("cardmarket"),
  pricesUpdatedAt: timestamp("prices_updated_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const inventories = pgTable("inventories", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// One row per physical copy owned. soldAt = null means available for sale.
export const inventoryCards = pgTable(
  "inventory_cards",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    inventoryId: uuid("inventory_id")
      .notNull()
      .references(() => inventories.id, { onDelete: "cascade" }),
    cardId: text("card_id")
      .notNull()
      .references(() => cards.id),
    condition: cardCondition("condition").notNull(),
    isFoil: boolean("is_foil").notNull().default(false),
    isReverseHolo: boolean("is_reverse_holo").notNull().default(false),
    photoUrl: text("photo_url").notNull(),
    acquiredAt: timestamp("acquired_at", { withTimezone: true }).notNull().defaultNow(),
    notes: text("notes"),
    listedPriceCents: integer("listed_price_cents"),
    soldAt: timestamp("sold_at", { withTimezone: true }),
    soldPriceCents: integer("sold_price_cents"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("inventory_cards_card_id_idx").on(t.cardId),
    index("inventory_cards_available_idx").on(t.inventoryId, t.soldAt),
  ],
);

export type Card = typeof cards.$inferSelect;
export type NewCard = typeof cards.$inferInsert;
export type Inventory = typeof inventories.$inferSelect;
export type NewInventory = typeof inventories.$inferInsert;
export type InventoryCard = typeof inventoryCards.$inferSelect;
export type NewInventoryCard = typeof inventoryCards.$inferInsert;
export type CardCondition = (typeof cardCondition.enumValues)[number];
