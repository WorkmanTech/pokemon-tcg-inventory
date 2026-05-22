import { Button, Card, Chip, buttonVariants } from "@heroui/react";
import Image from "next/image";
import Link from "next/link";

import type { AdminInventoryRow } from "@/lib/inventory";
import type { CardCondition } from "@/lib/schema";

import { deleteInventoryCardAction, unmarkSoldAction } from "./actions";

const conditionColor: Record<
  CardCondition,
  "success" | "warning" | "danger"
> = {
  NM: "success",
  LP: "success",
  MP: "warning",
  HP: "danger",
  DMG: "danger",
};

const priceFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

function formatCents(cents: number | null | undefined): string {
  if (cents == null) return "—";
  return priceFormatter.format(cents / 100);
}

export function InventoryRow({
  entry,
  basePage,
  armed = false,
}: {
  entry: AdminInventoryRow;
  basePage: number;
  armed?: boolean;
}) {
  const { row, card } = entry;
  const isSold = row.soldAt != null;
  const showArmed = armed && !isSold;
  const deleteHref = `/admin/inventory?confirmDelete=${row.id}&page=${basePage}`;
  const editHref = `/admin/inventory/${row.id}/edit`;
  const sellHref = `/admin/inventory/${row.id}/sell`;
  const cancelHref = `/admin/inventory?page=${basePage}`;

  const cardClasses = showArmed
    ? "flex flex-row items-center gap-3 overflow-hidden border-danger p-3 ring-1 ring-danger-soft transition-colors sm:gap-4 sm:p-4"
    : "flex flex-row items-center gap-3 overflow-hidden p-3 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md sm:gap-4 sm:p-4";

  return (
    <Card variant="default" className={cardClasses}>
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
        <div className="flex min-w-0 flex-col gap-0.5">
          <h2 className="text-foreground truncate text-sm font-semibold sm:text-base">
            {card.name}
          </h2>
          <p className="text-muted truncate text-xs">
            {card.setName} · #{card.number}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Chip color={conditionColor[row.condition]} variant="soft" size="sm">
            {row.condition}
          </Chip>
          {row.isFoil && (
            <Chip color="accent" variant="soft" size="sm">
              Foil
            </Chip>
          )}
          {row.isReverseHolo && (
            <Chip color="default" variant="soft" size="sm">
              Reverse holo
            </Chip>
          )}
          {isSold && (
            <Chip color="default" variant="primary" size="sm">
              Sold
            </Chip>
          )}
        </div>
        {showArmed && (
          <p className="text-danger mt-1 text-xs font-medium">
            Permanently delete this copy? This can&apos;t be undone.
          </p>
        )}
      </div>

      <div className="flex shrink-0 flex-col items-end gap-2">
        <span className="text-foreground text-sm font-semibold tabular-nums sm:text-base">
          {formatCents(isSold ? row.soldPriceCents : row.listedPriceCents)}
        </span>
        {showArmed ? (
          <form
            action={deleteInventoryCardAction}
            className="flex flex-col items-end gap-1.5 sm:flex-row sm:items-center"
          >
            <input type="hidden" name="id" value={row.id} />
            <input type="hidden" name="page" value={basePage} />
            <Link
              href={cancelHref}
              className={buttonVariants({ variant: "ghost", size: "sm" })}
            >
              Cancel
            </Link>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              className="bg-danger text-danger-foreground hover:bg-danger/90"
            >
              Confirm delete
            </Button>
          </form>
        ) : isSold ? (
          <div className="flex flex-wrap items-center justify-end gap-1.5">
            <Link
              href={editHref}
              className={buttonVariants({ variant: "secondary", size: "sm" })}
            >
              Edit
            </Link>
            <form action={unmarkSoldAction}>
              <input type="hidden" name="id" value={row.id} />
              <Button
                type="submit"
                variant="ghost"
                size="sm"
                className="text-danger hover:bg-danger-soft"
              >
                Unmark
              </Button>
            </form>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-end gap-1.5">
            <Link
              href={editHref}
              className={buttonVariants({ variant: "secondary", size: "sm" })}
            >
              Edit
            </Link>
            <Link
              href={sellHref}
              className={buttonVariants({ variant: "primary", size: "sm" })}
            >
              Sell
            </Link>
            <Link
              href={deleteHref}
              className={`${buttonVariants({ variant: "ghost", size: "sm" })} text-danger hover:bg-danger-soft`}
            >
              Delete
            </Link>
          </div>
        )}
      </div>
    </Card>
  );
}
