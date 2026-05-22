import type { CatalogFilter } from "@/lib/inventory";

import { AdvancedFilters } from "./AdvancedFilters";
import { SearchInput } from "./SearchInput";

export function CatalogFilters({
  options,
  current,
  count,
}: {
  options: { sets: string[]; rarities: string[] };
  current: CatalogFilter;
  count: number;
}) {
  return (
    <div className="border-separator/60 bg-surface/40 flex flex-col gap-4 rounded-2xl border p-4 sm:p-5">
      <div className="flex flex-col gap-1.5">
        <div className="flex items-baseline justify-between gap-3">
          <label htmlFor="catalog-search" className="text-muted text-xs font-medium">
            Search
          </label>
          <span className="text-muted text-xs tabular-nums">
            <span className="text-foreground font-medium">{count}</span>{" "}
            {count === 1 ? "card" : "cards"}
          </span>
        </div>
        <SearchInput id="catalog-search" defaultValue={current.search ?? ""} />
      </div>
      <AdvancedFilters options={options} current={current} />
    </div>
  );
}
