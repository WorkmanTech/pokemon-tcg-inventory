"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { isAdmin } from "@/lib/auth";
import { remove, update, type InventoryCardUpdate } from "@/lib/inventory";
import { cardCondition, type CardCondition } from "@/lib/schema";

const CONDITIONS = new Set<CardCondition>(cardCondition.enumValues);

// Accepts the raw dollar string from the form (e.g. "12.34") and returns
// integer cents, or null when the input is blank. Throws on garbage so
// the action can redirect back to the edit page with ?error=price.
function parseListedPrice(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === "") return null;
  // Strip a leading $ and any commas; tolerate the localized formatted
  // output if a user pasted "$1,234.56" from somewhere.
  const cleaned = trimmed.replace(/^\$/, "").replace(/,/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) {
    throw new Error("invalid price");
  }
  const dollars = Number(cleaned);
  if (!Number.isFinite(dollars) || dollars < 0) {
    throw new Error("invalid price");
  }
  return Math.round(dollars * 100);
}

export async function updateInventoryCardAction(formData: FormData): Promise<void> {
  if (!(await isAdmin())) {
    redirect("/admin/login");
  }

  const id = formData.get("id")?.toString();
  if (!id) {
    redirect("/admin/inventory");
  }

  const conditionRaw = formData.get("condition")?.toString() ?? "";
  if (!CONDITIONS.has(conditionRaw as CardCondition)) {
    redirect(`/admin/inventory/${id}/edit?error=condition`);
  }
  const condition = conditionRaw as CardCondition;

  const notesRaw = formData.get("notes")?.toString() ?? "";
  const notes = notesRaw.trim() === "" ? null : notesRaw;

  const priceRaw = formData.get("listedPrice")?.toString() ?? "";
  let listedPriceCents: number | null;
  try {
    listedPriceCents = parseListedPrice(priceRaw);
  } catch {
    redirect(`/admin/inventory/${id}/edit?error=price`);
  }

  const patch: InventoryCardUpdate = {
    condition,
    isFoil: formData.has("isFoil"),
    isReverseHolo: formData.has("isReverseHolo"),
    notes,
    listedPriceCents,
  };

  await update(id, patch);
  revalidatePath("/admin/inventory");
  revalidatePath("/");
  redirect("/admin/inventory");
}

export async function deleteInventoryCardAction(formData: FormData): Promise<void> {
  if (!(await isAdmin())) {
    redirect("/admin/login");
  }

  const id = formData.get("id")?.toString();
  if (!id) {
    redirect("/admin/inventory");
  }

  const pageRaw = formData.get("page")?.toString() ?? "1";
  const page = /^\d+$/.test(pageRaw) ? pageRaw : "1";

  await remove(id);
  revalidatePath("/admin/inventory");
  revalidatePath("/");
  redirect(`/admin/inventory?page=${page}`);
}
