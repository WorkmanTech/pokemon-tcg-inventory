"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { isAdmin } from "@/lib/auth";
import {
  getById,
  markSold,
  remove,
  unmarkSold,
  update,
  type InventoryCardUpdate,
} from "@/lib/inventory";
import { cardCondition, type CardCondition } from "@/lib/schema";

const CONDITIONS = new Set<CardCondition>(cardCondition.enumValues);

// Accepts the raw dollar string from a form (e.g. "12.34") and returns
// integer cents. With required=false an empty trimmed string returns null
// (clears an override). With required=true an empty string throws so the
// caller can redirect back to the form with ?error=price.
function parseDollarsToCents(
  raw: string,
  { required }: { required: boolean },
): number | null {
  const trimmed = raw.trim();
  if (trimmed === "") {
    if (required) throw new Error("invalid price");
    return null;
  }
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
    listedPriceCents = parseDollarsToCents(priceRaw, { required: false });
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

  // Defense-in-depth: the row UI hides Delete on sold rows, but a
  // crafted POST or stale ?confirmDelete=<id> link could still hit the
  // action. Sold rows are historical record — refuse and bounce back to
  // the list with an error param the page renders as an Alert.
  const entry = await getById(id);
  if (entry?.row.soldAt != null) {
    redirect(`/admin/inventory?error=sold-delete&page=${page}`);
  }

  await remove(id);
  revalidatePath("/admin/inventory");
  revalidatePath("/");
  redirect(`/admin/inventory?page=${page}`);
}

export async function markSoldAction(formData: FormData): Promise<void> {
  if (!(await isAdmin())) {
    redirect("/admin/login");
  }

  const id = formData.get("id")?.toString();
  if (!id) {
    redirect("/admin/inventory");
  }

  const priceRaw = formData.get("soldPrice")?.toString() ?? "";
  let soldPriceCents: number;
  try {
    const parsed = parseDollarsToCents(priceRaw, { required: true });
    // required: true never returns null on success.
    soldPriceCents = parsed as number;
  } catch {
    redirect(`/admin/inventory/${id}/sell?error=price`);
  }

  await markSold(id, soldPriceCents);
  redirect("/admin/inventory");
}

export async function unmarkSoldAction(formData: FormData): Promise<void> {
  if (!(await isAdmin())) {
    redirect("/admin/login");
  }

  const id = formData.get("id")?.toString();
  if (!id) {
    redirect("/admin/inventory");
  }

  await unmarkSold(id);
  redirect("/admin/inventory");
}
