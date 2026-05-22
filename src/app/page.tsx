import { Catalog } from "@/components/Catalog";
import { CatalogFilters } from "@/components/CatalogFilters";
import { SiteHeader } from "@/components/SiteHeader";
import { isAdmin } from "@/lib/auth";
import {
  getCatalogFilterOptions,
  getPublicCatalog,
  type CatalogFilter,
  type CatalogSort,
  type CatalogVariant,
} from "@/lib/inventory";

// `isAdmin()` reads cookies, which opts this page out of static rendering.
// That's the right behavior — the Upload CTA in the header depends on the
// requester's auth state, so we can't cache one HTML payload for everyone.
// Filter/sort state still ships per-URL via searchParams; we just can't
// cache the rendered output across requests.
export const dynamic = "force-dynamic";

const ALLOWED_SORTS: readonly CatalogSort[] = [
  "name",
  "price-desc",
  "price-asc",
  "newest",
  "available-desc",
];

const ALLOWED_VARIANTS: readonly CatalogVariant[] = ["holofoil", "reverse-holo", "non-holo"];

type SearchParams = Record<string, string | string[] | undefined>;

function firstString(v: string | string[] | undefined): string | undefined {
  if (Array.isArray(v)) return v[0];
  return v;
}

function parseFilter(sp: SearchParams): CatalogFilter {
  const search = firstString(sp.search)?.trim() || undefined;
  const set = firstString(sp.set)?.trim() || undefined;
  const rarity = firstString(sp.rarity)?.trim() || undefined;
  const variantRaw = firstString(sp.variant);
  const variant = ALLOWED_VARIANTS.find((v) => v === variantRaw);
  const sortRaw = firstString(sp.sort);
  const sort = ALLOWED_SORTS.find((s) => s === sortRaw) ?? "name";
  return { search, set, rarity, variant, sort };
}

function isFiltersActive(f: CatalogFilter): boolean {
  return (
    Boolean(f.search || f.set || f.rarity || f.variant) ||
    (f.sort !== undefined && f.sort !== "name")
  );
}

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const sp = await searchParams;
  const filter = parseFilter(sp);

  const [entries, options, admin] = await Promise.all([
    getPublicCatalog(filter),
    getCatalogFilterOptions(),
    isAdmin(),
  ]);

  return (
    <>
      <SiteHeader isAdmin={admin} />
      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6 sm:py-10">
        <h1 className="sr-only">Catalog</h1>
        <CatalogFilters options={options} current={filter} count={entries.length} />
        <Catalog entries={entries} filtersActive={isFiltersActive(filter)} />
      </main>
    </>
  );
}
