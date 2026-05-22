import Image from "next/image";
import Link from "next/link";
import { Card, Chip } from "@heroui/react";
import { RefreshCw, Sparkles } from "lucide-react";

import { formatPrice, suggestedPrice } from "@/lib/pricing";
import type { CatalogEntry } from "@/lib/inventory";

export function CardTile({ entry }: { entry: CatalogEntry }) {
  const { card, available, hasFoil, hasReverseHolo } = entry;
  const price = suggestedPrice(card);

  return (
    <Link
      href={`/card/${encodeURIComponent(card.id)}`}
      aria-label={`${card.name} — view details`}
      className="block h-full focus-visible:outline-none"
    >
      <Card
        variant="default"
        className="group flex h-full flex-col overflow-hidden p-0 transition-all duration-300 hover:-translate-y-1 hover:shadow-xl"
      >
        <div className="bg-surface-secondary relative aspect-[5/7] w-full overflow-hidden">
          <Image
            src={card.imageSmall}
            alt={`${card.name} (${card.setName})`}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
            className="object-contain p-2 transition-transform duration-500 group-hover:scale-[1.04]"
          />
          {(hasFoil || hasReverseHolo) && (
            <div className="absolute top-2 right-2 flex flex-col items-end gap-1">
              {hasFoil ? (
                <span
                  className="bg-background/75 text-foreground border-border/60 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium tracking-wide uppercase backdrop-blur-md"
                  aria-label="Includes foil copy"
                >
                  <Sparkles className="text-accent h-3 w-3" aria-hidden />
                  Foil
                </span>
              ) : null}
              {hasReverseHolo ? (
                <span
                  className="bg-background/75 text-foreground border-border/60 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium tracking-wide uppercase backdrop-blur-md"
                  aria-label="Includes reverse holo copy"
                >
                  <RefreshCw className="text-accent h-3 w-3" aria-hidden />
                  Reverse
                </span>
              ) : null}
            </div>
          )}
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
