import { Catalog } from "@/components/Catalog";
import { getPublicCatalog } from "@/lib/inventory";

// Revalidate the catalog every minute. Card prices update daily upstream
// and inventory changes are rare — minute-level freshness is plenty.
export const revalidate = 60;

export default async function Home() {
  const entries = await getPublicCatalog();

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6 sm:py-10">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 sm:text-3xl dark:text-zinc-50">
          Pokemon Cards
        </h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          {entries.length} {entries.length === 1 ? "card" : "cards"} available
        </p>
      </header>
      <Catalog entries={entries} />
    </main>
  );
}
