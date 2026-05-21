# Database schema

The Pokemon Cards Inventory app runs on a single Neon Postgres database with three tables: `cards`, `inventories`, and `inventory_cards`. The schema lives in [`src/lib/schema.ts`](../../src/lib/schema.ts) as Drizzle table definitions — that file is the source of truth, and `db/migrations/` is its committed output.

## Relationships at a glance

```mermaid
erDiagram
  inventories ||--o{ inventory_cards : "contains"
  cards       ||--o{ inventory_cards : "instantiates"

  inventories {
    uuid        id              PK
    text        name
    timestamptz created_at
  }

  cards {
    text        id              PK "pokemontcg.io id, e.g. swsh1-1"
    text        name
    text        set_id
    text        set_name
    text        number
    text        rarity
    text        image_small
    text        image_large
    jsonb       tcgplayer
    jsonb       cardmarket
    timestamptz prices_updated_at
    timestamptz created_at
    timestamptz updated_at
  }

  inventory_cards {
    uuid             id                 PK
    uuid             inventory_id       FK
    text             card_id            FK
    card_condition   condition
    boolean          is_foil
    boolean          is_reverse_holo
    text             photo_url
    timestamptz      acquired_at
    text             notes
    integer          listed_price_cents
    timestamptz      sold_at
    integer          sold_price_cents
    timestamptz      created_at
    timestamptz      updated_at
  }
```

- One `inventories` row groups many `inventory_cards`. Today there's a single default inventory ("Personal collection") created by `npm run seed` or by the first admin write. The table exists so future scopes ("Personal collection" vs. "Trade binder" vs. "Sold") can be added without a schema migration.
- One `cards` row is the canonical catalog entry — what pokemontcg.io knows about a printing. Many physical copies in `inventory_cards` can point to the same `card_id`.
- Deleting an inventory cascades to its `inventory_cards`. Deleting a `card` is blocked while inventory references it (`ON DELETE NO ACTION`).

---

## `cards`

The canonical catalog. Rows are written through by [`src/lib/pokemontcg.ts`](../../src/lib/pokemontcg.ts) when a card is encountered for the first time, and refreshed on access if `prices_updated_at` is older than 24 hours.

| Column              | Type          | Null | Default | Notes                                                                                                                         |
| ------------------- | ------------- | ---- | ------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `id`                | `text`        | no   | —       | **PK.** The pokemontcg.io card id (e.g. `swsh1-1`, `sv4pt5-234`). Globally unique across all sets.                            |
| `name`              | `text`        | no   | —       | Card name as printed (e.g. `Charizard ex`).                                                                                   |
| `set_id`            | `text`        | no   | —       | pokemontcg.io set id (e.g. `swsh1`).                                                                                          |
| `set_name`          | `text`        | no   | —       | Human-readable set name (e.g. `Sword & Shield`). Denormalized from pokemontcg.io for read convenience.                        |
| `number`            | `text`        | no   | —       | Collector number as printed (e.g. `1/202` or `TG29`). String, not integer — promos and trainer galleries use non-numeric IDs. |
| `rarity`            | `text`        | yes  | —       | E.g. `Rare Holo V`. Null for cards pokemontcg.io has no rarity data for.                                                      |
| `image_small`       | `text`        | no   | —       | pokemontcg.io thumbnail URL (~245×342). Used in the catalog grid.                                                             |
| `image_large`       | `text`        | no   | —       | pokemontcg.io hi-res URL (~734×1024). Used in detail views.                                                                   |
| `tcgplayer`         | `jsonb`       | yes  | —       | Full TCGPlayer payload from pokemontcg.io. See [`docs/services/pokemontcg.md`](../services/pokemontcg.md) for the shape.      |
| `cardmarket`        | `jsonb`       | yes  | —       | Full Cardmarket payload. EU-focused; used as the fallback when TCGPlayer is missing.                                          |
| `prices_updated_at` | `timestamptz` | yes  | —       | When the JSONB price fields were last refreshed from upstream. Drives the staleness check.                                    |
| `created_at`        | `timestamptz` | no   | `now()` | Row creation.                                                                                                                 |
| `updated_at`        | `timestamptz` | no   | `now()` | Bumped by upserts. **Not** trigger-driven — application code sets it on update.                                               |

### Indexes

- Primary key on `id`.

### Lifecycle

- Inserted by `upsertCard()` in `src/lib/pokemontcg.ts` whenever a card is identified or fetched.
- Re-fetched by `getOrFetchCard()` when `Date.now() - prices_updated_at > 24h`.
- Never deleted in normal operation — the catalog only grows.

---

## `inventories`

Groups `inventory_cards` into logical buckets. Currently always-one in practice.

| Column       | Type          | Null | Default             | Notes                                              |
| ------------ | ------------- | ---- | ------------------- | -------------------------------------------------- |
| `id`         | `uuid`        | no   | `gen_random_uuid()` | **PK.**                                            |
| `name`       | `text`        | no   | —                   | Human-readable label (e.g. `Personal collection`). |
| `created_at` | `timestamptz` | no   | `now()`             |                                                    |

### Indexes

- Primary key on `id`.

### Lifecycle

- Created by `npm run seed` or by the first admin action.
- Deleting an inventory cascades to every row in `inventory_cards` with that `inventory_id`.

---

## `inventory_cards`

**One row per physical copy you own.** This is the core mutable table — every photo upload, sale, and condition edit lands here.

| Column               | Type             | Null | Default             | Notes                                                                                                                                                                      |
| -------------------- | ---------------- | ---- | ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`                 | `uuid`           | no   | `gen_random_uuid()` | **PK.**                                                                                                                                                                    |
| `inventory_id`       | `uuid`           | no   | —                   | **FK** → `inventories.id`. `ON DELETE CASCADE`.                                                                                                                            |
| `card_id`            | `text`           | no   | —                   | **FK** → `cards.id`. `ON DELETE NO ACTION` (catalog rows can't be deleted while referenced).                                                                               |
| `condition`          | `card_condition` | no   | —                   | Enum: `NM`, `LP`, `MP`, `HP`, `DMG`. See _Condition values_ below.                                                                                                         |
| `is_foil`            | `boolean`        | no   | `false`             | The card's artwork is foil/holo.                                                                                                                                           |
| `is_reverse_holo`    | `boolean`        | no   | `false`             | Only the card's background is foil (reverse-holo printing). Mutually meaningful with `is_foil` — most foil rares are foil-without-being-reverse-holo.                      |
| `photo_url`          | `text`           | no   | —                   | URL to **your** photo of this specific copy (Vercel Blob). Distinct from the pokemontcg.io catalog image. For seed data this is set to the catalog image as a placeholder. |
| `acquired_at`        | `timestamptz`    | no   | `now()`             | When you got the copy.                                                                                                                                                     |
| `notes`              | `text`           | yes  | —                   | Free-form (e.g. "back-of-binder spot", "from Tom").                                                                                                                        |
| `listed_price_cents` | `integer`        | yes  | —                   | Optional override of the catalog's suggested price, in cents. Null means "use the suggested price from `cards.tcgplayer`".                                                 |
| `sold_at`            | `timestamptz`    | yes  | —                   | **Null = available**, non-null = sold. The public catalog filters on `WHERE sold_at IS NULL`.                                                                              |
| `sold_price_cents`   | `integer`        | yes  | —                   | Actual sale price in cents. Required to be non-null when `sold_at` is set, by convention (not enforced by a CHECK constraint yet).                                         |
| `created_at`         | `timestamptz`    | no   | `now()`             |                                                                                                                                                                            |
| `updated_at`         | `timestamptz`    | no   | `now()`             | Bumped by application code on update.                                                                                                                                      |

### Indexes

- Primary key on `id`.
- `inventory_cards_card_id_idx` on `card_id` — for the catalog aggregation query.
- `inventory_cards_available_idx` on `(inventory_id, sold_at)` — for "show me everything unsold in this inventory".

### Condition values

| Value | Meaning                                         |
| ----- | ----------------------------------------------- |
| `NM`  | Near Mint — no visible wear.                    |
| `LP`  | Lightly Played — minor edge wear or whitening.  |
| `MP`  | Moderately Played — clear surface or edge wear. |
| `HP`  | Heavily Played — major wear, creases, bends.    |
| `DMG` | Damaged — torn, water-damaged, written on.      |

These are the standard TCGPlayer / industry buckets. The enum is defined in `src/lib/schema.ts` via Drizzle's `pgEnum` and surfaces in Postgres as the `card_condition` type.

### Lifecycle

| State            | `sold_at`     | `sold_price_cents` |
| ---------------- | ------------- | ------------------ |
| Just added       | null          | null               |
| Available        | null          | null               |
| Sold             | timestamp     | cents              |
| Re-listed (rare) | reset to null | reset to null      |

The public catalog at `/` only shows rows with `sold_at IS NULL`. Sold rows stay in the table forever for history / accounting.

---

## TypeScript types

Drizzle infers types from the schema; the lib re-exports them:

```ts
import {
  cards,
  inventories,
  inventoryCards,
  type Card,
  type NewCard,
  type Inventory,
  type NewInventory,
  type InventoryCard,
  type NewInventoryCard,
  type CardCondition,
} from "@/lib/schema";
```

- `Card`, `Inventory`, `InventoryCard` — the `$inferSelect` shape (what comes back from a `SELECT *`).
- `New*` — the `$inferInsert` shape (what you pass to `db.insert(...).values(...)`).
- `CardCondition` — `"NM" | "LP" | "MP" | "HP" | "DMG"`.

---

## Common queries

### Public catalog aggregation

Used by [`getPublicCatalog()`](../../src/lib/inventory.ts):

```ts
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
```

Joins on `card_id` and groups, so the catalog returns one entry per distinct card with at least one unsold copy.

### Marking a card sold

```ts
await db
  .update(inventoryCards)
  .set({
    soldAt: new Date(),
    soldPriceCents: 1234, // $12.34
    updatedAt: new Date(),
  })
  .where(eq(inventoryCards.id, id));
```

### Refreshing a card's prices

```ts
import { getOrFetchCard } from "@/lib/pokemontcg";

const fresh = await getOrFetchCard("sv4pt5-234");
// fresh.tcgplayer is up-to-date if it was stale (>24h since prices_updated_at)
```

---

## Conventions

- **Money is integer cents.** All `*_price_cents` columns store integers. Never use `real` / `float` / `numeric` for money in this schema — rounding errors and currency formatting belong at the application boundary, not the database.
- **Timestamps are `timestamptz`.** Always store in UTC; let Postgres handle the conversion. The app reads/writes `Date` objects.
- **JSONB for upstream payloads.** `cards.tcgplayer` and `cards.cardmarket` store the verbatim pokemontcg.io payload so we don't lose precision on re-fetch and we can extract new fields without a migration.
- **`updated_at` is application-managed.** There are no triggers; the application code sets `updatedAt: new Date()` on every update. If you forget, the column lies — review your updates.

---

## See also

- [`database/migrations.md`](migrations.md) — generate/migrate workflow + dev-branch policy
- [`services/pokemontcg.md`](../services/pokemontcg.md) — shape of the `tcgplayer` / `cardmarket` JSONB
- [`src/lib/schema.ts`](../../src/lib/schema.ts) — source of truth
- [`.agents/gotchas/drizzle-kit-cli.md`](../../.agents/gotchas/drizzle-kit-cli.md) — CLI quirks when generating migrations
