"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronDown } from "lucide-react";

import type { CatalogFilter, CatalogSort, CatalogVariant } from "@/lib/inventory";

const SORT_OPTIONS: { value: CatalogSort; label: string }[] = [
  { value: "name", label: "Name" },
  { value: "price-desc", label: "Price (high → low)" },
  { value: "price-asc", label: "Price (low → high)" },
  { value: "newest", label: "Newest" },
  { value: "available-desc", label: "Most available" },
];

const VARIANT_OPTIONS: { value: CatalogVariant; label: string }[] = [
  { value: "holofoil", label: "Holofoil" },
  { value: "reverse-holo", label: "Reverse Holo" },
  { value: "non-holo", label: "Non-Holo" },
];

const selectClass =
  "border-border bg-surface text-foreground focus:border-accent focus:ring-accent/40 h-10 w-full rounded-md border px-3 text-sm transition-colors focus:ring-2 focus:outline-none";

function isAdvancedActive(f: CatalogFilter): boolean {
  return Boolean(f.set || f.rarity || f.variant) || (f.sort !== undefined && f.sort !== "name");
}

export function AdvancedFilters({
  options,
  current,
}: {
  options: { sets: string[]; rarities: string[] };
  current: CatalogFilter;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [open, setOpen] = useState(isAdvancedActive(current));

  function setParam(key: string, value: string | undefined) {
    const next = new URLSearchParams(searchParams.toString());
    if (!value) next.delete(key);
    else next.set(key, value);
    const str = next.toString();
    router.replace(str ? `${pathname}?${str}` : pathname);
  }

  return (
    <details
      open={open}
      onToggle={(e) => setOpen((e.currentTarget as HTMLDetailsElement).open)}
      className="group"
    >
      <summary
        aria-label="Toggle advanced filters"
        className="text-foreground hover:text-accent flex cursor-pointer list-none items-center gap-1.5 text-sm font-medium transition-colors select-none [&::-webkit-details-marker]:hidden"
      >
        <span>Advanced filters</span>
        <ChevronDown
          aria-hidden
          className={`h-4 w-4 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
        />
      </summary>

      <div className="mt-4 flex flex-col gap-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-4">
          <label className="flex flex-col gap-1.5">
            <span className="text-muted text-xs font-medium">Set</span>
            <select
              name="set"
              value={current.set ?? ""}
              onChange={(e) => setParam("set", e.target.value || undefined)}
              className={selectClass}
            >
              <option value="">All sets</option>
              {options.sets.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-muted text-xs font-medium">Rarity</span>
            <select
              name="rarity"
              value={current.rarity ?? ""}
              onChange={(e) => setParam("rarity", e.target.value || undefined)}
              className={selectClass}
            >
              <option value="">All rarities</option>
              {options.rarities.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-muted text-xs font-medium">Variant</span>
            <select
              name="variant"
              value={current.variant ?? ""}
              onChange={(e) => setParam("variant", e.target.value || undefined)}
              className={selectClass}
            >
              <option value="">All printings</option>
              {VARIANT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-muted text-xs font-medium">Sort by</span>
            <select
              name="sort"
              value={current.sort ?? "name"}
              onChange={(e) =>
                setParam("sort", e.target.value === "name" ? undefined : e.target.value)
              }
              className={selectClass}
            >
              {SORT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex items-center justify-end">
          <Link
            href="/"
            className="text-muted hover:text-foreground text-sm underline-offset-4 transition-colors hover:underline"
          >
            Reset
          </Link>
        </div>
      </div>
    </details>
  );
}
