import { Catalog } from "@/components/Catalog";
import { SiteHeader } from "@/components/SiteHeader";
import { getPublicCatalog } from "@/lib/inventory";

// Revalidate the catalog every minute. Card prices update daily upstream
// and inventory changes are rare — minute-level freshness is plenty.
export const revalidate = 60;

export default async function Home() {
  const entries = await getPublicCatalog();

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
        <Catalog entries={entries} />
      </main>
    </>
  );
}
