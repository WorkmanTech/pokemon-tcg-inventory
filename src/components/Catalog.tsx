import type { CatalogEntry } from "@/lib/inventory";

import { CardTile } from "./CardTile";

export function Catalog({ entries }: { entries: CatalogEntry[] }) {
  if (entries.length === 0) {
    return (
      <div className="flex min-h-[40vh] flex-col items-center justify-center gap-2 text-center">
        <p className="text-base font-medium text-zinc-700 dark:text-zinc-300">
          No cards available yet.
        </p>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">Check back soon.</p>
      </div>
    );
  }

  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
      {entries.map((entry) => (
        <li key={entry.card.id}>
          <CardTile entry={entry} />
        </li>
      ))}
    </ul>
  );
}
