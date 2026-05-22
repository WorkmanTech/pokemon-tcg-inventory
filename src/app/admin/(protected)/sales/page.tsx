import { Card, Chip, EmptyState, buttonVariants } from "@heroui/react";
import Image from "next/image";
import Link from "next/link";

import { LocalDateTime } from "@/components/LocalDateTime";
import {
  SALES_PERIODS,
  getSalesTotals,
  getSoldHistory,
  type AdminInventoryRow,
  type SalesPeriod,
} from "@/lib/inventory";
import type { CardCondition } from "@/lib/schema";

const PRESET_LABELS: Record<SalesPeriod, string> = {
  "this-month": "This month",
  "last-30d": "Last 30 days",
  "this-year": "This year",
  all: "All time",
};

const TOTALS_SUFFIX: Record<SalesPeriod, string> = {
  "this-month": "this month",
  "last-30d": "in the last 30 days",
  "this-year": "this year",
  all: "all time",
};

const EMPTY_COPY: Record<SalesPeriod, string> = {
  "this-month": "No sales this month yet.",
  "last-30d": "No sales in the last 30 days yet.",
  "this-year": "No sales this year yet.",
  all: "No sales recorded yet.",
};

const ROW_CAP = 200;

const priceFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

const diffFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  signDisplay: "exceptZero",
});

const conditionColor: Record<CardCondition, "success" | "warning" | "danger"> = {
  NM: "success",
  LP: "success",
  MP: "warning",
  HP: "danger",
  DMG: "danger",
};

function formatCents(cents: number | null | undefined): string {
  if (cents == null) return "—";
  return priceFormatter.format(cents / 100);
}

function parsePreset(value: string | undefined): SalesPeriod {
  return SALES_PERIODS.find((p) => p === value) ?? "this-month";
}

function pluralizeSales(count: number): string {
  return count === 1 ? "1 sale" : `${count} sales`;
}

function diffChip(soldCents: number, listedCents: number | null) {
  if (listedCents == null) return null;
  const diff = soldCents - listedCents;
  const color: "success" | "danger" | "default" =
    diff > 0 ? "success" : diff < 0 ? "danger" : "default";
  return (
    <Chip color={color} variant="soft" size="sm">
      {diffFormatter.format(diff / 100)} vs listed
    </Chip>
  );
}

function SalesRow({ entry }: { entry: AdminInventoryRow }) {
  const { row, card } = entry;
  if (row.soldAt == null || row.soldPriceCents == null) return null;

  return (
    <Card
      variant="default"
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
          {diffChip(row.soldPriceCents, row.listedPriceCents)}
        </div>
        <p className="text-muted text-xs">
          <LocalDateTime iso={row.soldAt.toISOString()} />
        </p>
      </div>

      <div className="flex shrink-0 flex-col items-end gap-1">
        <span className="text-foreground text-sm font-semibold tabular-nums sm:text-base">
          {formatCents(row.soldPriceCents)}
        </span>
        {row.listedPriceCents != null && (
          <span className="text-muted text-xs tabular-nums">
            listed {formatCents(row.listedPriceCents)}
          </span>
        )}
      </div>
    </Card>
  );
}

export default async function SalesPage({
  searchParams,
}: {
  searchParams: Promise<{ period?: string }>;
}) {
  const params = await searchParams;
  const preset = parsePreset(params.period);

  const [rows, totals] = await Promise.all([
    getSoldHistory({ preset, limit: ROW_CAP }),
    getSalesTotals({ preset }),
  ]);

  const revenue = priceFormatter.format(totals.revenueCents / 100);
  const totalsLine = `${revenue} across ${pluralizeSales(totals.count)} ${TOTALS_SUFFIX[preset]}`;
  const capped = totals.count > rows.length;

  return (
    <section className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-foreground text-2xl font-semibold tracking-tight sm:text-3xl">
          Sales
        </h1>
        <p className="text-muted text-sm">{totalsLine}.</p>
      </header>

      <nav aria-label="Period filter" className="flex flex-wrap gap-2">
        {SALES_PERIODS.map((p) => {
          const active = p === preset;
          const href = p === "this-month" ? "/admin/sales" : `/admin/sales?period=${p}`;
          return (
            <Link
              key={p}
              href={href}
              aria-current={active ? "page" : undefined}
              className={buttonVariants({
                variant: active ? "primary" : "ghost",
                size: "sm",
              })}
            >
              {PRESET_LABELS[p]}
            </Link>
          );
        })}
      </nav>

      {totals.count === 0 ? (
        <EmptyState className="border-separator bg-surface rounded-xl border p-8 text-center">
          <div className="mx-auto flex max-w-sm flex-col items-center gap-3">
            <h2 className="text-foreground text-base font-semibold">
              {EMPTY_COPY[preset]}
            </h2>
            <p className="text-muted text-sm">
              Mark a copy sold from the inventory list to start tracking revenue.
            </p>
            <Link
              href="/admin/inventory"
              className={buttonVariants({ variant: "primary", size: "sm" })}
            >
              Go to inventory
            </Link>
          </div>
        </EmptyState>
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map((entry) => (
            <li key={entry.row.id}>
              <SalesRow entry={entry} />
            </li>
          ))}
        </ul>
      )}

      {capped && (
        <p className="text-muted text-center text-xs">
          Showing the most recent {rows.length} of {totals.count} sales.
        </p>
      )}
    </section>
  );
}
