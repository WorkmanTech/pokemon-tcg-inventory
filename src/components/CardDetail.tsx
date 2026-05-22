import Image from "next/image";
import Link from "next/link";
import { Card, Chip } from "@heroui/react";
import { ArrowLeft, ArrowUpRight, RefreshCw, Sparkles } from "lucide-react";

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
  const { card, available, hasFoil, hasReverseHolo } = entry;
  const price = suggestedPrice(card);
  const tcgUrl = (card.tcgplayer as { url?: string } | null)?.url;
  const cmUrl = (card.cardmarket as { url?: string } | null)?.url;

  return (
    <div className="flex flex-col gap-6 sm:gap-8">
      <Link
        href="/"
        className="text-muted hover:text-foreground hover:bg-surface-secondary -ml-2 inline-flex w-fit items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-medium transition-colors"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden />
        Back to catalog
      </Link>

      <article className="flex flex-col gap-8 md:grid md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:gap-12">
        <div className="relative mx-auto w-full max-w-sm md:max-w-none">
          <div
            aria-hidden
            className="bg-accent-soft pointer-events-none absolute -inset-6 -z-10 rounded-[3rem] opacity-60 blur-3xl"
          />
          <Card
            variant="default"
            className="group overflow-hidden p-0 shadow-lg transition-shadow duration-300 hover:shadow-2xl"
          >
            <div className="bg-surface-secondary relative aspect-[5/7] w-full overflow-hidden">
              <Image
                src={card.imageLarge}
                alt={`${card.name} (${card.setName})`}
                fill
                sizes="(max-width: 768px) 100vw, 40vw"
                className="object-contain p-3 transition-transform duration-500 group-hover:scale-[1.02]"
                priority
              />
            </div>
          </Card>
        </div>

        <div className="flex flex-col gap-6">
          <header className="flex flex-col gap-3">
            <h1 className="text-foreground text-3xl font-semibold tracking-tight sm:text-4xl">
              {card.name}
            </h1>
            <div className="flex flex-wrap items-center gap-2">
              <Chip variant="soft" size="sm">
                {card.setName}
              </Chip>
              <Chip variant="soft" size="sm">
                #{card.number}
              </Chip>
              {card.rarity ? (
                <Chip variant="soft" size="sm">
                  {card.rarity}
                </Chip>
              ) : null}
              {hasFoil ? (
                <Chip color="accent" variant="soft" size="sm">
                  <span className="inline-flex items-center gap-1">
                    <Sparkles className="h-3 w-3" aria-hidden />
                    Foil
                  </span>
                </Chip>
              ) : null}
              {hasReverseHolo ? (
                <Chip color="accent" variant="soft" size="sm">
                  <span className="inline-flex items-center gap-1">
                    <RefreshCw className="h-3 w-3" aria-hidden />
                    Reverse Holo
                  </span>
                </Chip>
              ) : null}
            </div>
          </header>

          <Card variant="secondary" className="flex flex-col gap-2 p-5">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-2">
              <span className="text-foreground text-4xl font-semibold tabular-nums sm:text-5xl">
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
          </Card>

          {tcgUrl || cmUrl ? (
            <div className="flex flex-col gap-2">
              <p className="text-muted text-xs font-medium tracking-wide uppercase">
                Compare on
              </p>
              <div className="flex flex-wrap gap-2">
                {tcgUrl ? (
                  <a
                    href={tcgUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="border-border bg-surface hover:bg-surface-secondary text-foreground inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors"
                  >
                    TCGplayer
                    <ArrowUpRight className="h-4 w-4" aria-hidden />
                  </a>
                ) : null}
                {cmUrl ? (
                  <a
                    href={cmUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="border-border bg-surface hover:bg-surface-secondary text-foreground inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors"
                  >
                    Cardmarket
                    <ArrowUpRight className="h-4 w-4" aria-hidden />
                  </a>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>
      </article>
    </div>
  );
}
