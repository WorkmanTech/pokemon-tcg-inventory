import { Alert, Button, EmptyState, Pagination, buttonVariants } from "@heroui/react";
import { Plus } from "lucide-react";
import Link from "next/link";

import { listAllForAdmin } from "@/lib/inventory";

import { InventoryRow } from "./InventoryRow";

const PAGE_SIZE = 50;

const ERROR_COPY: Record<string, string> = {
  "sold-delete":
    "Sold copies are historical record — unmark before deleting if you really need to.",
};

function parsePage(value: string | undefined): number {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 1) return 1;
  return Math.floor(n);
}

export default async function InventoryListPage({
  searchParams,
}: {
  searchParams: Promise<{
    page?: string;
    confirmDelete?: string;
    hideSold?: string;
    error?: string;
  }>;
}) {
  const params = await searchParams;
  const page = parsePage(params.page);
  const offset = (page - 1) * PAGE_SIZE;
  const confirmDelete = params.confirmDelete ?? null;
  const hideSold = params.hideSold === "1";
  const errorMessage = params.error ? (ERROR_COPY[params.error] ?? null) : null;

  const { rows, total } = await listAllForAdmin({
    limit: PAGE_SIZE,
    offset,
    hideSold,
  });

  const toggleHref = hideSold ? "/admin/inventory" : "/admin/inventory?hideSold=1";
  const toggleLabel = hideSold ? "Show sold" : "Hide sold";

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const start = total === 0 ? 0 : offset + 1;
  const end = Math.min(offset + rows.length, total);

  const prevPage = page > 1 ? page - 1 : null;
  const nextPage = page < totalPages ? page + 1 : null;
  const pageHref = (n: number): string => {
    const sp = new URLSearchParams();
    if (n !== 1) sp.set("page", String(n));
    if (hideSold) sp.set("hideSold", "1");
    const qs = sp.toString();
    return qs ? `/admin/inventory?${qs}` : "/admin/inventory";
  };

  const subtitle =
    total === 0
      ? hideSold
        ? "No unsold copies right now."
        : "All physical copies you own. Upload one to get started."
      : `${hideSold ? "Unsold copies" : "All physical copies you own"} — ${total} ${total === 1 ? "row" : "rows"}.`;

  return (
    <section className="flex flex-col gap-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="text-foreground text-2xl font-semibold tracking-tight sm:text-3xl">
            Inventory
          </h1>
          <p className="text-muted text-sm">{subtitle}</p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href={toggleHref}
            className={buttonVariants({
              variant: hideSold ? "primary" : "ghost",
              size: "sm",
            })}
          >
            {toggleLabel}
          </Link>
          <Link
            href="/admin/inventory/new"
            className={buttonVariants({ variant: "primary", size: "sm" })}
          >
            <Plus className="h-4 w-4" aria-hidden />
            Add card
          </Link>
        </div>
      </header>

      {errorMessage && (
        <Alert status="warning">
          <Alert.Content>
            <Alert.Title>Can&apos;t delete a sold copy</Alert.Title>
            <Alert.Description>{errorMessage}</Alert.Description>
          </Alert.Content>
        </Alert>
      )}

      {total === 0 ? (
        <EmptyState className="border-separator bg-surface rounded-xl border p-8 text-center">
          <div className="mx-auto flex max-w-sm flex-col items-center gap-3">
            <h2 className="text-foreground text-base font-semibold">
              No inventory yet
            </h2>
            <p className="text-muted text-sm">
              Snap a photo of a card or add it manually to get started.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Link
                href="/admin/upload"
                className={buttonVariants({ variant: "primary", size: "sm" })}
              >
                Upload a card
              </Link>
              <Link
                href="/admin/inventory/new"
                className={buttonVariants({ variant: "secondary", size: "sm" })}
              >
                Add manually
              </Link>
            </div>
          </div>
        </EmptyState>
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map((entry) => (
            <li key={entry.row.id}>
              <InventoryRow
                entry={entry}
                basePage={page}
                armed={confirmDelete === entry.row.id}
              />
            </li>
          ))}
        </ul>
      )}

      {total > 0 && totalPages > 1 && (
        <Pagination className="flex flex-col items-center gap-3 sm:flex-row sm:justify-between">
          <Pagination.Summary className="text-muted text-sm">
            Showing {start}–{end} of {total}
          </Pagination.Summary>
          <Pagination.Content className="flex items-center gap-2">
            <Pagination.Item>
              {prevPage != null ? (
                <Link
                  href={pageHref(prevPage)}
                  className={buttonVariants({ variant: "secondary", size: "sm" })}
                >
                  Previous
                </Link>
              ) : (
                <Button variant="secondary" size="sm" isDisabled>
                  Previous
                </Button>
              )}
            </Pagination.Item>
            <Pagination.Item>
              {nextPage != null ? (
                <Link
                  href={pageHref(nextPage)}
                  className={buttonVariants({ variant: "secondary", size: "sm" })}
                >
                  Next
                </Link>
              ) : (
                <Button variant="secondary" size="sm" isDisabled>
                  Next
                </Button>
              )}
            </Pagination.Item>
          </Pagination.Content>
        </Pagination>
      )}
    </section>
  );
}
