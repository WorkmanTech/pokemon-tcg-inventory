import type { Card } from "./schema";

// Shapes returned by pokemontcg.io for tcgplayer / cardmarket. Both fields
// are stored verbatim as jsonb so we don't lose precision on re-fetch.
type TcgPlayerVariant = {
  low?: number;
  mid?: number;
  high?: number;
  market?: number;
  directLow?: number;
};

type TcgPlayerPayload = {
  url?: string;
  updatedAt?: string;
  prices?: Record<string, TcgPlayerVariant | undefined>;
};

type CardmarketPayload = {
  url?: string;
  updatedAt?: string;
  prices?: {
    averageSellPrice?: number;
    trendPrice?: number;
    lowPrice?: number;
    avg30?: number;
  };
};

export type SuggestedPrice = {
  amount: number;
  currency: "USD" | "EUR";
  source: "tcgplayer" | "cardmarket";
};

// Prefer TCGPlayer market (USD, US-relevant). Pick the highest variant since
// foil and reverse-holo printings command higher prices than normal — the
// "best" copy in inventory is more interesting than the cheapest.
// Cardmarket (EUR) is the fallback for cards with no TCGPlayer data.
export function suggestedPrice(
  card: Pick<Card, "tcgplayer" | "cardmarket">,
): SuggestedPrice | null {
  const tcg = card.tcgplayer as TcgPlayerPayload | null;
  if (tcg?.prices) {
    let best = 0;
    for (const variant of Object.values(tcg.prices)) {
      const m = variant?.market;
      if (m != null && m > best) best = m;
    }
    if (best > 0) return { amount: best, currency: "USD", source: "tcgplayer" };
  }

  const cm = card.cardmarket as CardmarketPayload | null;
  if (cm?.prices) {
    const v = cm.prices.trendPrice ?? cm.prices.averageSellPrice ?? cm.prices.avg30;
    if (v != null && v > 0) {
      return { amount: v, currency: "EUR", source: "cardmarket" };
    }
  }

  return null;
}

const formatters: Record<SuggestedPrice["currency"], Intl.NumberFormat> = {
  USD: new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }),
  EUR: new Intl.NumberFormat("en-US", { style: "currency", currency: "EUR" }),
};

export function formatPrice(p: SuggestedPrice): string {
  return formatters[p.currency].format(p.amount);
}
