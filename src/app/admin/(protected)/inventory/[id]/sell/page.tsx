import { Alert, Button, Card, buttonVariants } from "@heroui/react";
import Image from "next/image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { getById } from "@/lib/inventory";
import { formatPrice, suggestedPrice } from "@/lib/pricing";

import { markSoldAction } from "../../actions";

const ERROR_COPY: Record<string, string> = {
  price: "Enter a valid dollar amount (e.g. 12.34).",
};

function centsToDollarsInput(cents: number | null | undefined): string {
  if (cents == null) return "";
  return (cents / 100).toFixed(2);
}

function resolvePrefill(
  listedPriceCents: number | null,
  suggested: ReturnType<typeof suggestedPrice>,
): string {
  if (listedPriceCents != null) return centsToDollarsInput(listedPriceCents);
  if (suggested && suggested.source === "tcgplayer") {
    return suggested.amount.toFixed(2);
  }
  return "";
}

export default async function SellInventoryCardPage({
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
  if (row.soldAt != null) {
    redirect(`/admin/inventory/${id}/edit`);
  }

  const errorMessage = error ? ERROR_COPY[error] : null;
  const suggested = suggestedPrice(card);
  const suggestedLabel = suggested
    ? `${suggested.source === "tcgplayer" ? "TCGPlayer" : "Cardmarket"} suggests ${formatPrice(suggested)}`
    : "No catalog price available for this card yet.";
  const listedLabel =
    row.listedPriceCents != null
      ? `Listed at $${centsToDollarsInput(row.listedPriceCents)}`
      : "No listed price set.";
  const prefill = resolvePrefill(row.listedPriceCents, suggested);

  return (
    <section className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-foreground text-2xl font-semibold tracking-tight sm:text-3xl">
          Mark sold
        </h1>
        <p className="text-muted text-sm">
          Record the actual sale price. The copy will leave the public catalog and
          show up under Sales.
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
          <p className="text-muted truncate text-xs">{listedLabel}</p>
          <p className="text-muted truncate text-xs">{suggestedLabel}</p>
        </div>
      </Card>

      {errorMessage && (
        <Alert status="danger">
          <Alert.Content>
            <Alert.Title>Couldn&apos;t mark sold</Alert.Title>
            <Alert.Description>{errorMessage}</Alert.Description>
          </Alert.Content>
        </Alert>
      )}

      <form action={markSoldAction} className="flex flex-col gap-4">
        <input type="hidden" name="id" value={row.id} />

        <Card variant="default" className="flex flex-col gap-5 p-4 sm:p-6">
          <label className="flex flex-col gap-1.5">
            <span className="text-foreground text-sm font-medium">Sale price</span>
            <div className="relative">
              <span className="text-muted pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm">
                $
              </span>
              <input
                type="text"
                name="soldPrice"
                inputMode="decimal"
                defaultValue={prefill}
                placeholder="0.00"
                required
                autoFocus
                className="bg-surface border-border text-foreground focus:ring-accent w-full rounded-md border py-2 pr-3 pl-7 text-sm tabular-nums focus:ring-2 focus:outline-none"
              />
            </div>
            <span className="text-muted text-xs">
              Stored in USD. {suggestedLabel}.
            </span>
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
            Mark sold
          </Button>
        </div>
      </form>
    </section>
  );
}
