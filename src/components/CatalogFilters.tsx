import type { CatalogFilter } from "@/lib/inventory";

import { AdvancedFilters } from "./AdvancedFilters";
import { SearchInput } from "./SearchInput";

export function CatalogFilters({
  options,
  current,
}: {
  options: { sets: string[]; rarities: string[] };
  current: CatalogFilter;
}) {
  return (
    <div className="border-separator/60 bg-surface/40 flex flex-col gap-4 rounded-2xl border p-4 sm:p-5">
      <SearchInput defaultValue={current.search ?? ""} />
      <AdvancedFilters options={options} current={current} />
    </div>
  );
}
