import {
  Alert,
  Button,
  Card,
  Chip,
  TextArea,
  buttonVariants,
} from "@heroui/react";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

import { LocalDateTime } from "@/components/LocalDateTime";
import { getById } from "@/lib/inventory";
import { formatPrice, suggestedPrice } from "@/lib/pricing";
import { cardCondition } from "@/lib/schema";

import { unmarkSoldAction, updateInventoryCardAction } from "../../actions";

const ERROR_COPY: Record<string, string> = {
  price: "Enter a valid dollar amount (e.g. 12.34) or leave it blank.",
  condition: "Pick a condition from the list.",
};

const priceFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

function centsToDollarsInput(cents: number | null | undefined): string {
  if (cents == null) return "";
  return (cents / 100).toFixed(2);
}

export default async function EditInventoryCardPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await params;
  const { error } = await searchParams;

  const entry = await getById(id);
  if (!entry) notFound();

  const { row, card } = entry;
  const errorMessage = error ? ERROR_COPY[error] : null;
  const suggested = suggestedPrice(card);
  const suggestedLabel = suggested
    ? `${suggested.source === "tcgplayer" ? "TCGPlayer" : "Cardmarket"} suggests ${formatPrice(suggested)}`
    : "No catalog price available for this card yet.";

  return (
    <section className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-foreground text-2xl font-semibold tracking-tight sm:text-3xl">
          Edit copy
        </h1>
        <p className="text-muted text-sm">
          Adjust condition, foil flags, notes, or the listed price for this physical copy.
        </p>
      </header>

      <Card
        variant="secondary"
        className="flex flex-row items-center gap-3 overflow-hidden p-3 sm:gap-4 sm:p-4"
      >
        <div className="bg-surface-secondary relative aspect-[5/7] w-16 shrink-0 overflow-hidden rounded-md sm:w-20">
          <Image
            src={row.photoUrl ?? card.imageSmall}
            alt={`${card.name} (${card.setName})`}
            fill
            sizes="(max-width: 640px) 4rem, 5rem"
            className="object-contain p-1"
          />
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h2 className="text-foreground truncate text-sm font-semibold sm:text-base">
            {card.name}
          </h2>
          <p className="text-muted truncate text-xs">
            {card.setName} · #{card.number}
          </p>
          {row.soldAt != null && (
            <div>
              <Chip color="default" variant="primary" size="sm">
                Sold
              </Chip>
            </div>
          )}
        </div>
      </Card>

      {errorMessage && (
        <Alert status="danger">
          <Alert.Content>
            <Alert.Title>Couldn&apos;t save</Alert.Title>
            <Alert.Description>{errorMessage}</Alert.Description>
          </Alert.Content>
        </Alert>
      )}

      <form action={updateInventoryCardAction} className="flex flex-col gap-4">
        <input type="hidden" name="id" value={row.id} />

        <Card variant="default" className="flex flex-col gap-5 p-4 sm:p-6">
          <label className="flex flex-col gap-1.5">
            <span className="text-foreground text-sm font-medium">Condition</span>
            <select
              name="condition"
              defaultValue={row.condition}
              className="bg-surface border-border text-foreground focus:ring-accent rounded-md border px-3 py-2 text-sm focus:ring-2 focus:outline-none"
            >
              {cardCondition.enumValues.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <span className="text-muted text-xs">
              Near Mint → Damaged, per TCGPlayer.
            </span>
          </label>

          <fieldset className="flex flex-col gap-3">
            <legend className="text-foreground text-sm font-medium">Foiling</legend>
            <label className="bg-surface border-border hover:border-accent flex cursor-pointer items-start gap-3 rounded-md border p-3 transition-colors">
              <input
                type="checkbox"
                name="isFoil"
                defaultChecked={row.isFoil}
                className="accent-accent border-border mt-0.5 h-4 w-4 shrink-0 rounded"
              />
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="text-foreground text-sm font-medium">Foil</span>
                <span className="text-muted text-xs">The artwork is foil/holo.</span>
              </div>
            </label>
            <label className="bg-surface border-border hover:border-accent flex cursor-pointer items-start gap-3 rounded-md border p-3 transition-colors">
              <input
                type="checkbox"
                name="isReverseHolo"
                defaultChecked={row.isReverseHolo}
                className="accent-accent border-border mt-0.5 h-4 w-4 shrink-0 rounded"
              />
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="text-foreground text-sm font-medium">Reverse holo</span>
                <span className="text-muted text-xs">
                  Only the background is foil (reverse-holo printing).
                </span>
              </div>
            </label>
          </fieldset>

          <label className="flex flex-col gap-1.5">
            <span className="text-foreground text-sm font-medium">Listed price</span>
            <div className="relative">
              <span className="text-muted pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm">
                $
              </span>
              <input
                type="text"
                name="listedPrice"
                inputMode="decimal"
                defaultValue={centsToDollarsInput(row.listedPriceCents)}
                placeholder={suggested ? formatPrice(suggested).replace(/^[^\d]+/, "") : "0.00"}
                className="bg-surface border-border text-foreground focus:ring-accent w-full rounded-md border py-2 pr-3 pl-7 text-sm tabular-nums focus:ring-2 focus:outline-none"
              />
            </div>
            <span className="text-muted text-xs">
              {suggestedLabel}. Leave blank to use it.
            </span>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-foreground text-sm font-medium">Notes</span>
            <TextArea
              name="notes"
              defaultValue={row.notes ?? ""}
              placeholder="Optional — e.g. 'back-of-binder spot', 'from Tom'."
              rows={3}
              fullWidth
            />
          </label>
        </Card>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Link
            href="/admin/inventory"
            className={buttonVariants({ variant: "ghost", size: "md" })}
          >
            Cancel
          </Link>
          <Button type="submit" variant="primary">
            Save changes
          </Button>
        </div>
      </form>

      {row.soldAt != null ? (
        <Card variant="default" className="flex flex-col gap-3 p-4 sm:p-6">
          <div className="flex flex-col gap-1">
            <h2 className="text-foreground text-base font-semibold">Sale</h2>
            <p className="text-muted text-sm">
              Sold for{" "}
              <span className="text-foreground font-medium tabular-nums">
                {row.soldPriceCents != null
                  ? priceFormatter.format(row.soldPriceCents / 100)
                  : "—"}
              </span>{" "}
              on{" "}
              <span className="text-foreground font-medium">
                <LocalDateTime iso={row.soldAt.toISOString()} />
              </span>
              .
            </p>
            <p className="text-muted text-xs">
              Unmarking clears the sale and puts this copy back in the public catalog.
            </p>
          </div>
          <form action={unmarkSoldAction} className="flex justify-end">
            <input type="hidden" name="id" value={row.id} />
            <Button
              type="submit"
              variant="ghost"
              className="text-danger hover:bg-danger-soft"
            >
              Unmark sold
            </Button>
          </form>
        </Card>
      ) : (
        <Card variant="default" className="flex flex-col gap-3 p-4 sm:p-6">
          <div className="flex flex-col gap-1">
            <h2 className="text-foreground text-base font-semibold">Sale</h2>
            <p className="text-muted text-sm">
              This copy is available. Recording a sale will remove it from the
              public catalog.
            </p>
          </div>
          <div className="flex justify-end">
            <Link
              href={`/admin/inventory/${row.id}/sell`}
              className={buttonVariants({ variant: "primary" })}
            >
              Mark sold
            </Link>
          </div>
        </Card>
      )}
    </section>
  );
}
