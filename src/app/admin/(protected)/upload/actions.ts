"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";

import { isAdmin } from "@/lib/auth";
import { identifyCards, type IdentifiedCard } from "@/lib/claude";
import { db } from "@/lib/db";
import { getOrFetchCard, searchCards, type PokemonTcgApiCard } from "@/lib/pokemontcg";
import { checkIdentifyRateLimit } from "@/lib/rate-limit";
import { inventories, inventoryCards, type CardCondition } from "@/lib/schema";

export type IdentifyResultEntry = {
  guess: IdentifiedCard;
  candidates: PokemonTcgApiCard[];
};

export type IdentifyActionResult = { results: IdentifyResultEntry[] } | { error: string };

export async function identifyAction(blobUrl: string): Promise<IdentifyActionResult> {
  if (!(await isAdmin())) {
    return { error: "unauthorized" };
  }

  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const rl = await checkIdentifyRateLimit(ip);
  if (!rl.ok) {
    const waitSec = Math.max(1, Math.ceil((rl.resetMs - Date.now()) / 1000));
    return { error: `Rate limit exceeded. Try again in ${waitSec}s.` };
  }

  try {
    const { cards } = await identifyCards(blobUrl);
    const results = await Promise.all(
      cards.map(async (guess): Promise<IdentifyResultEntry> => {
        const candidates = await searchCards({
          name: guess.nameGuess,
          number: guess.numberGuess ?? undefined,
        });
        return { guess, candidates };
      }),
    );
    return { results };
  } catch (err) {
    console.error("identifyAction failed", err);
    const message = err instanceof Error ? err.message : "Identify failed";
    return { error: message };
  }
}

export type ConfirmedPick = {
  cardId: string;
  condition: CardCondition;
  isFoil: boolean;
  isReverseHolo: boolean;
  photoUrl: string;
};

export type PersistActionResult = { saved: number } | { error: string };

export async function persistAction(picks: ConfirmedPick[]): Promise<PersistActionResult> {
  if (!(await isAdmin())) {
    return { error: "unauthorized" };
  }

  try {
    const [inv] = await db.select().from(inventories).limit(1);
    if (!inv) {
      return { error: "No inventory exists; run `npm run seed` first" };
    }

    let saved = 0;
    for (const pick of picks) {
      const card = await getOrFetchCard(pick.cardId);
      if (!card) continue;
      await db.insert(inventoryCards).values({
        inventoryId: inv.id,
        cardId: pick.cardId,
        condition: pick.condition,
        isFoil: pick.isFoil,
        isReverseHolo: pick.isReverseHolo,
        photoUrl: pick.photoUrl,
      });
      saved++;
    }

    if (saved > 0) {
      revalidatePath("/admin/inventory");
      revalidatePath("/");
    }

    return { saved };
  } catch (err) {
    console.error("persistAction failed", err);
    return { error: err instanceof Error ? err.message : "Save failed" };
  }
}

export type SearchActionResult = { candidates: PokemonTcgApiCard[] } | { error: string };

export async function searchCardsAction(input: {
  name?: string;
  setHint?: string;
  number?: string;
}): Promise<SearchActionResult> {
  if (!(await isAdmin())) {
    return { error: "unauthorized" };
  }

  const name = input.name?.trim() || undefined;
  const setHint = input.setHint?.trim() || undefined;
  const number = input.number?.trim() || undefined;

  if (!name && !setHint && !number) {
    return { error: "Enter a name, set, or number" };
  }

  try {
    const candidates = await searchCards({ name, setHint, number });
    return { candidates };
  } catch (err) {
    console.error("searchCardsAction failed", err);
    return { error: err instanceof Error ? err.message : "Search failed" };
  }
}
