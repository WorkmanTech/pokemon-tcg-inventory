import Image from "next/image";

import { formatPrice, suggestedPrice } from "@/lib/pricing";
import type { CatalogEntry } from "@/lib/inventory";

export function CardTile({ entry }: { entry: CatalogEntry }) {
  const { card, available } = entry;
  const price = suggestedPrice(card);

  return (
    <article className="group flex flex-col gap-2 rounded-lg border border-zinc-200 bg-white p-2 shadow-sm transition-shadow hover:shadow-md dark:border-zinc-800 dark:bg-zinc-900">
      <div className="relative aspect-[5/7] overflow-hidden rounded-md bg-zinc-100 dark:bg-zinc-800">
        <Image
          src={card.imageSmall}
          alt={`${card.name} (${card.setName})`}
          fill
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 25vw, 20vw"
          className="object-contain"
        />
      </div>
      <div className="flex flex-col gap-0.5">
        <h3 className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-50">
          {card.name}
        </h3>
        <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
          {card.setName} · #{card.number}
        </p>
        <div className="mt-1 flex items-baseline justify-between">
          <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
            {price ? formatPrice(price) : "—"}
          </span>
          <span className="text-xs text-zinc-500 dark:text-zinc-400">
            {available} {available === 1 ? "copy" : "copies"}
          </span>
        </div>
      </div>
    </article>
  );
}
