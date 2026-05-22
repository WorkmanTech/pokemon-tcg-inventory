import { Catalog } from "@/components/Catalog";
import { CatalogFilters } from "@/components/CatalogFilters";
import { SiteHeader } from "@/components/SiteHeader";
import {
  getCatalogFilterOptions,
  getPublicCatalog,
  type CatalogFilter,
  type CatalogSort,
} from "@/lib/inventory";

// Revalidate the catalog every minute. Card prices update daily upstream
// and inventory changes are rare — minute-level freshness is plenty.
// Next caches filtered renders separately per full URL, so shareable
// filter links stay snappy without dropping the cache.
export const revalidate = 60;

const ALLOWED_SORTS: readonly CatalogSort[] = [
  "name",
  "price-desc",
  "price-asc",
  "newest",
  "available-desc",
];

type SearchParams = Record<string, string | string[] | undefined>;

function firstString(v: string | string[] | undefined): string | undefined {
  if (Array.isArray(v)) return v[0];
  return v;
}

function parseFilter(sp: SearchParams): CatalogFilter {
  const search = firstString(sp.search)?.trim() || undefined;
  const set = firstString(sp.set)?.trim() || undefined;
  const rarity = firstString(sp.rarity)?.trim() || undefined;
  const foilRaw = firstString(sp.foil);
  const foil = foilRaw === "1" || foilRaw === "on" || foilRaw === "true";
  const sortRaw = firstString(sp.sort);
  const sort = ALLOWED_SORTS.find((s) => s === sortRaw) ?? "name";
  return { search, set, rarity, foil, sort };
}

function isFiltersActive(f: CatalogFilter): boolean {
  return Boolean(f.search || f.set || f.rarity || f.foil) || (f.sort !== undefined && f.sort !== "name");
}

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const sp = await searchParams;
  const filter = parseFilter(sp);

  const [entries, options] = await Promise.all([
    getPublicCatalog(filter),
    getCatalogFilterOptions(),
  ]);

  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6 sm:py-10">
        <section className="flex flex-col gap-1">
          <h1 className="text-foreground text-2xl font-semibold tracking-tight sm:text-3xl">
            Catalog
          </h1>
          <p className="text-muted text-sm">
            {entries.length} {entries.length === 1 ? "card" : "cards"} available
          </p>
        </section>
        <CatalogFilters options={options} current={filter} />
        <Catalog entries={entries} filtersActive={isFiltersActive(filter)} />
      </main>
    </>
  );
}
