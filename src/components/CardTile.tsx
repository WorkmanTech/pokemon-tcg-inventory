import Image from "next/image";
import Link from "next/link";
import { Card, Chip } from "@heroui/react";

import { formatPrice, suggestedPrice } from "@/lib/pricing";
import type { CatalogEntry } from "@/lib/inventory";

export function CardTile({ entry }: { entry: CatalogEntry }) {
  const { card, available } = entry;
  const price = suggestedPrice(card);

  return (
    <Link
      href={`/card/${encodeURIComponent(card.id)}`}
      aria-label={`${card.name} — view details`}
      className="block h-full focus-visible:outline-none"
    >
      <Card
        variant="default"
        className="group flex h-full flex-col overflow-hidden p-0 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg"
      >
        <div className="bg-surface-secondary relative aspect-[5/7] w-full overflow-hidden">
          <Image
            src={card.imageSmall}
            alt={`${card.name} (${card.setName})`}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
            className="object-contain p-2 transition-transform duration-300 group-hover:scale-105"
          />
        </div>
        <Card.Content className="flex flex-1 flex-col gap-1 p-3">
          <Card.Title className="text-foreground truncate text-sm font-semibold">
            {card.name}
          </Card.Title>
          <Card.Description className="text-muted truncate text-xs">
            {card.setName} · #{card.number}
          </Card.Description>
        </Card.Content>
        <Card.Footer className="flex items-center justify-between gap-2 px-3 pt-0 pb-3">
          <span className="text-foreground text-base font-semibold tabular-nums">
            {price ? formatPrice(price) : "—"}
          </span>
          <Chip color="success" variant="soft" size="sm">
            {available} {available === 1 ? "copy" : "copies"}
          </Chip>
        </Card.Footer>
      </Card>
    </Link>
  );
}
