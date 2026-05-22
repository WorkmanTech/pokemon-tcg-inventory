import { Button, EmptyState, Pagination, buttonVariants } from "@heroui/react";
import Link from "next/link";

import { listAllForAdmin } from "@/lib/inventory";

import { InventoryRow } from "./InventoryRow";

const PAGE_SIZE = 50;

function parsePage(value: string | undefined): number {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 1) return 1;
  return Math.floor(n);
}

export default async function InventoryListPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; confirmDelete?: string }>;
}) {
  const params = await searchParams;
  const page = parsePage(params.page);
  const offset = (page - 1) * PAGE_SIZE;
  const confirmDelete = params.confirmDelete ?? null;

  const { rows, total } = await listAllForAdmin({ limit: PAGE_SIZE, offset });

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const start = total === 0 ? 0 : offset + 1;
  const end = Math.min(offset + rows.length, total);

  const prevPage = page > 1 ? page - 1 : null;
  const nextPage = page < totalPages ? page + 1 : null;

  return (
    <section className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-foreground text-2xl font-semibold tracking-tight sm:text-3xl">
          Inventory
        </h1>
        <p className="text-muted text-sm">
          {total === 0
            ? "All physical copies you own. Upload one to get started."
            : `All physical copies you own — ${total} ${total === 1 ? "row" : "rows"}.`}
        </p>
      </header>

      {total === 0 ? (
        <EmptyState className="border-separator bg-surface rounded-xl border p-8 text-center">
          <div className="mx-auto flex max-w-sm flex-col items-center gap-3">
            <h2 className="text-foreground text-base font-semibold">
              No inventory yet
            </h2>
            <p className="text-muted text-sm">
              Snap a photo of a card to add it to your collection.
            </p>
            <Link
              href="/admin/upload"
              className={buttonVariants({ variant: "primary", size: "sm" })}
            >
              Upload a card
            </Link>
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
                  href={`/admin/inventory?page=${prevPage}`}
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
                  href={`/admin/inventory?page=${nextPage}`}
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
