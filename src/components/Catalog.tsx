import type { CatalogEntry } from "@/lib/inventory";

import { CardTile } from "./CardTile";

export function Catalog({ entries }: { entries: CatalogEntry[] }) {
  if (entries.length === 0) {
    return (
      <div className="border-separator/60 bg-surface/40 flex min-h-[40vh] flex-col items-center justify-center gap-2 rounded-2xl border border-dashed p-8 text-center">
        <p className="text-foreground text-base font-medium">No cards available yet.</p>
        <p className="text-muted text-sm">Check back soon.</p>
      </div>
    );
  }

  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5">
      {entries.map((entry) => (
        <li key={entry.card.id} className="flex flex-col">
          <CardTile entry={entry} />
        </li>
      ))}
    </ul>
  );
}
