import { eq } from "drizzle-orm";

import { db } from "./db";
import { cards as cardsTable, type Card, type NewCard } from "./schema";

const API_BASE = "https://api.pokemontcg.io/v2";
const PRICE_STALE_AFTER_MS = 24 * 60 * 60 * 1000;

export type PokemonTcgApiCard = {
  id: string;
  name: string;
  number: string;
  rarity?: string;
  set: { id: string; name: string };
  images: { small: string; large: string };
  tcgplayer?: unknown;
  cardmarket?: unknown;
};

type ListResponse = { data: PokemonTcgApiCard[]; totalCount: number };
type ItemResponse = { data: PokemonTcgApiCard };

function authHeaders(): HeadersInit {
  const key = process.env.POKEMONTCG_API_KEY;
  return key ? { "X-Api-Key": key } : {};
}

async function fetchById(id: string): Promise<PokemonTcgApiCard | null> {
  const res = await fetch(`${API_BASE}/cards/${encodeURIComponent(id)}`, {
    headers: authHeaders(),
    next: { revalidate: 60 * 60 * 24 },
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`pokemontcg fetch ${id}: ${res.status}`);
  const body = (await res.json()) as ItemResponse;
  return body.data;
}

export type CardSearch = {
  name?: string;
  setHint?: string;
  number?: string;
};

export async function searchCards(search: CardSearch): Promise<PokemonTcgApiCard[]> {
  const parts: string[] = [];
  if (search.name) {
    parts.push(`name:"${search.name.replace(/"/g, '\\"')}*"`);
  }
  if (search.setHint) {
    const hint = search.setHint.replace(/"/g, '\\"');
    // set.id values are short single tokens (e.g. `swsh1`); falling back to it
    // is only valid when the hint has no whitespace, otherwise the unquoted
    // value breaks the Lucene parser.
    if (/\s/.test(hint)) {
      parts.push(`set.name:"${hint}*"`);
    } else {
      parts.push(`(set.name:"${hint}*" OR set.id:${hint})`);
    }
  }
  if (search.number) {
    // Cards are often printed as "199/197"; the API only stores the left half.
    const num = search.number.split("/")[0].trim();
    if (num) parts.push(`number:${num}`);
  }
  if (!parts.length) return [];

  const params = new URLSearchParams({
    q: parts.join(" "),
    pageSize: "10",
    orderBy: "-set.releaseDate",
  });
  const res = await fetch(`${API_BASE}/cards?${params}`, {
    headers: authHeaders(),
    next: { revalidate: 60 * 60 * 24 },
  });
  if (!res.ok) throw new Error(`pokemontcg search: ${res.status}`);
  const body = (await res.json()) as ListResponse;
  return body.data;
}

function toRow(card: PokemonTcgApiCard): NewCard {
  return {
    id: card.id,
    name: card.name,
    setId: card.set.id,
    setName: card.set.name,
    number: card.number,
    rarity: card.rarity ?? null,
    imageSmall: card.images.small,
    imageLarge: card.images.large,
    tcgplayer: card.tcgplayer ?? null,
    cardmarket: card.cardmarket ?? null,
    pricesUpdatedAt: new Date(),
  };
}

export async function upsertCard(card: PokemonTcgApiCard): Promise<Card> {
  const row = toRow(card);
  const [returned] = await db
    .insert(cardsTable)
    .values(row)
    .onConflictDoUpdate({
      target: cardsTable.id,
      set: {
        name: row.name,
        setId: row.setId,
        setName: row.setName,
        number: row.number,
        rarity: row.rarity,
        imageSmall: row.imageSmall,
        imageLarge: row.imageLarge,
        tcgplayer: row.tcgplayer,
        cardmarket: row.cardmarket,
        pricesUpdatedAt: row.pricesUpdatedAt,
        updatedAt: new Date(),
      },
    })
    .returning();
  return returned;
}

// Returns the cached row if its prices were refreshed within the staleness
// window; otherwise re-fetches and upserts.
export async function getOrFetchCard(id: string): Promise<Card | null> {
  const [existing] = await db.select().from(cardsTable).where(eq(cardsTable.id, id)).limit(1);

  if (existing?.pricesUpdatedAt) {
    const ageMs = Date.now() - existing.pricesUpdatedAt.getTime();
    if (ageMs < PRICE_STALE_AFTER_MS) return existing;
  }

  const fresh = await fetchById(id);
  if (!fresh) return existing ?? null;
  return upsertCard(fresh);
}
