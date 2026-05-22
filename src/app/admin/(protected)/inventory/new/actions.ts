"use server";

import { revalidatePath } from "next/cache";

import { isAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { getOrFetchCard } from "@/lib/pokemontcg";
import { inventories, inventoryCards, type CardCondition } from "@/lib/schema";

export type ManualAddInput = {
  cardId: string;
  condition: CardCondition;
  isFoil: boolean;
  isReverseHolo: boolean;
  photoUrl: string | null;
};

export type ManualAddResult = { ok: true } | { error: string };

export async function addManualAction(input: ManualAddInput): Promise<ManualAddResult> {
  if (!(await isAdmin())) {
    return { error: "unauthorized" };
  }

  try {
    const [inv] = await db.select().from(inventories).limit(1);
    if (!inv) {
      return { error: "No inventory exists; run `npm run seed` first" };
    }

    const card = await getOrFetchCard(input.cardId);
    if (!card) {
      return { error: "Card not found in catalog" };
    }

    await db.insert(inventoryCards).values({
      inventoryId: inv.id,
      cardId: input.cardId,
      condition: input.condition,
      isFoil: input.isFoil,
      isReverseHolo: input.isReverseHolo,
      photoUrl: input.photoUrl,
    });

    revalidatePath("/admin/inventory");
    revalidatePath("/");
    return { ok: true };
  } catch (err) {
    console.error("addManualAction failed", err);
    return { error: err instanceof Error ? err.message : "Save failed" };
  }
}
