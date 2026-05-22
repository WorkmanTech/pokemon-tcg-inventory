import Image from "next/image";
import Link from "next/link";
import { Card, Chip } from "@heroui/react";

import { formatPrice, suggestedPrice } from "@/lib/pricing";
import type { CatalogEntry } from "@/lib/inventory";

function formatRelativeTime(then: Date, now: Date = new Date()): string {
  const diffMs = Math.max(0, now.getTime() - then.getTime());
  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 1) return "moments";
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"}`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"}`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? "" : "s"}`;
}

export function CardDetail({ entry }: { entry: CatalogEntry }) {
  const { card, available } = entry;
  const price = suggestedPrice(card);

  return (
    <article className="flex flex-col gap-6 md:grid md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:gap-10">
      <Card variant="default" className="overflow-hidden p-0">
        <div className="bg-surface-secondary relative aspect-[5/7] w-full overflow-hidden">
          <Image
            src={card.imageLarge}
            alt={`${card.name} (${card.setName})`}
            fill
            sizes="(max-width: 768px) 100vw, 40vw"
            className="object-contain p-3"
            priority
          />
        </div>
      </Card>

      <div className="flex flex-col gap-5">
        <header className="flex flex-col gap-2">
          <h1 className="text-foreground text-2xl font-semibold tracking-tight sm:text-3xl">
            {card.name}
          </h1>
          <p className="text-muted text-sm">
            {card.setName} · #{card.number}
            {card.rarity ? ` · ${card.rarity}` : ""}
          </p>
        </header>

        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-3">
            <span className="text-foreground text-3xl font-semibold tabular-nums">
              {price ? formatPrice(price) : "—"}
            </span>
            <Chip color="success" variant="soft" size="md">
              {available} {available === 1 ? "copy available" : "copies available"}
            </Chip>
          </div>
          {card.pricesUpdatedAt ? (
            <p className="text-muted text-xs">
              Prices refreshed {formatRelativeTime(card.pricesUpdatedAt)} ago
            </p>
          ) : null}
        </div>

        <Link
          href="/"
          className="text-muted hover:text-foreground text-sm underline-offset-4 transition-colors hover:underline"
        >
          ← Back to catalog
        </Link>
      </div>
    </article>
  );
}
