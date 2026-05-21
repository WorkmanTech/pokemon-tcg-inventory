# pokemontcg.io

The app uses the free [pokemontcg.io](https://pokemontcg.io/) v2 API as the source of truth for card metadata and aggregated prices.

Client lives in [`src/lib/pokemontcg.ts`](../../src/lib/pokemontcg.ts).

## Why this service

- **Free** for personal use (no payment required, rate-limited).
- **Comprehensive catalog** — every set from Base Set through the current Scarlet & Violet block, indexed by stable card ids like `swsh1-1`.
- **Bundled prices** — every card response includes TCGPlayer (USD) and Cardmarket (EUR) price snapshots refreshed daily, so we don't need a second integration for pricing.

If we ever outgrow it, the natural upgrade is the paid PriceCharting API for graded / sealed pricing — but for raw singles the bundled prices are fine.

## Authentication

| Mode          | Rate limit                       | How                |
| ------------- | -------------------------------- | ------------------ |
| Anonymous     | ~30 req/min, lower daily ceiling | No header          |
| Authenticated | 20,000 req/day                   | `X-Api-Key: <key>` |

Set `POKEMONTCG_API_KEY` in `.env.local` (and in Vercel env for prod) to authenticate. The client picks it up automatically. Get a key at [pokemontcg.io](https://dev.pokemontcg.io/).

The seed script + daily price refresh combined stay comfortably under the anon limit during development; the key is mostly insurance for production cron runs.

## Endpoints used

### `GET /v2/cards/{id}`

Single card lookup by id. Used by `getOrFetchCard(id)` when a card is referenced by id and we need the canonical row.

- 200 → `{ data: PokemonTcgApiCard }`
- 404 → card id not in the catalog (treated as "give up, return whatever's cached locally")

### `GET /v2/cards?q=<query>`

Search. Used by `searchCards({ name?, setHint?, number? })` and by `npm run seed`.

The `q` query uses Lucene-ish syntax. Examples:

```
name:"Charizard ex*"
name:"Pikachu*" set.id:swsh1
number:199
```

The client builds the query by AND-ing terms together; quoted strings allow spaces; trailing `*` enables prefix matching.

| Param      | Purpose          | Default                           |
| ---------- | ---------------- | --------------------------------- |
| `q`        | Search query     | required                          |
| `pageSize` | Results per page | `10`                              |
| `orderBy`  | Sort order       | `-set.releaseDate` (newest first) |

## Response shape (the bits we use)

```ts
type PokemonTcgApiCard = {
  id: string; // "sv4pt5-234"
  name: string; // "Charizard ex"
  number: string; // "234/182"
  rarity?: string; // "Special Illustration Rare"
  set: { id: string; name: string }; // { id: "sv4pt5", name: "Paldean Fates" }
  images: { small: string; large: string };
  tcgplayer?: TcgPlayerPayload;
  cardmarket?: CardmarketPayload;
};
```

### TCGPlayer payload

```ts
type TcgPlayerPayload = {
  url: string;            // tcgplayer.com product URL
  updatedAt: string;      // "2026/05/20"
  prices: {
    normal?:               { low: number; mid: number; high: number; market: number; directLow?: number };
    holofoil?:             { ... };
    reverseHolofoil?:      { ... };
    "1stEditionHolofoil"?: { ... };
    unlimitedHolofoil?:    { ... };
    // … other variants depending on the card
  };
};
```

All values are USD decimals (e.g. `0.85`, `334.99`). `market` is the field [`src/lib/pricing.ts`](../../src/lib/pricing.ts) reads for the suggested price; it picks the **highest** market across variants because foil printings are what people are usually buying.

### Cardmarket payload

```ts
type CardmarketPayload = {
  url: string;
  updatedAt: string;
  prices: {
    averageSellPrice?: number;
    trendPrice?: number;
    lowPrice?: number;
    avg30?: number;
    // … several reverse-holo and "germanPro" variants we don't use
  };
};
```

All values are EUR decimals. We use `trendPrice` first, then `averageSellPrice`, then `avg30` as the suggested price when there's no TCGPlayer data.

## Caching

Two layers:

1. **Fetch-level revalidation.** All requests use Next.js's `fetch(url, { next: { revalidate: 86400 } })`, so the same URL within 24 hours is served from the Next data cache. This helps Server Component renders avoid duplicate upstream hits.
2. **Application-level write-through.** `upsertCard()` writes every successful response to the `cards` Postgres table. `getOrFetchCard(id)` checks `cards.prices_updated_at`; if it's <24h old, it returns the row without hitting the upstream API.

The 24-hour staleness threshold matches pokemontcg.io's own daily price refresh — going more frequent buys nothing.

## Cost shape

Anonymous and authenticated tiers are both free. Practical usage:

| Operation                       | Calls                                                                       |
| ------------------------------- | --------------------------------------------------------------------------- |
| Identify one photo              | 0–3 (one per identified card after Claude returns hints; cached cards skip) |
| Daily catalog refresh (planned) | ≈ count of distinct `card_id` in inventory                                  |
| Seed script                     | 6 (one per query)                                                           |

Should stay well under the 20k/day authenticated limit even with heavy use.

## Failure modes

- **404 on `GET /v2/cards/{id}`.** Treated as "not in upstream catalog." `getOrFetchCard` returns the cached row if there is one, otherwise `null`. Callers should handle the null.
- **Rate limit.** Returns 429. The client currently throws — there's no retry/backoff. Add when the daily price cron is wired up (low priority until then).
- **Search miss.** `searchCards` returns `[]`. Top of seed script and the future "identify" flow both check for empty results.
- **Image hot-link.** `images.pokemontcg.io` is whitelisted in `next.config.ts` so `next/image` can optimize them.

## See also

- [`src/lib/pokemontcg.ts`](../../src/lib/pokemontcg.ts) — client + write-through cache
- [`src/lib/pricing.ts`](../../src/lib/pricing.ts) — how the JSONB payloads are projected into a single suggested price
- [`database/schema.md`](../database/schema.md) → `cards.tcgplayer` / `cards.cardmarket` — where the payloads land
- [pokemontcg.io API docs](https://docs.pokemontcg.io/api-reference/cards/search-cards)
