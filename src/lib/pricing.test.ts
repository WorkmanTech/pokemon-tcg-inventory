import { describe, expect, it } from "vitest";

import { formatPrice, suggestedPrice, type SuggestedPrice } from "./pricing";

function card(payload: { tcgplayer?: unknown; cardmarket?: unknown }): {
  tcgplayer: unknown;
  cardmarket: unknown;
} {
  return { tcgplayer: payload.tcgplayer ?? null, cardmarket: payload.cardmarket ?? null };
}

describe("suggestedPrice", () => {
  it("returns null when both payloads are null", () => {
    expect(suggestedPrice(card({}))).toBeNull();
  });

  it("returns null when tcgplayer.prices is empty and cardmarket is null", () => {
    expect(suggestedPrice(card({ tcgplayer: { prices: {} } }))).toBeNull();
  });

  it("prefers tcgplayer over cardmarket even when cardmarket has data", () => {
    const result = suggestedPrice(
      card({
        tcgplayer: { prices: { normal: { market: 1.0 } } },
        cardmarket: { prices: { trendPrice: 99 } },
      }),
    );
    expect(result).toEqual({ amount: 1.0, currency: "USD", source: "tcgplayer" });
  });

  it("picks the highest market value across tcgplayer variants", () => {
    const result = suggestedPrice(
      card({
        tcgplayer: {
          prices: {
            normal: { market: 1.5 },
            holofoil: { market: 7.25 },
            reverseHolofoil: { market: 3.0 },
          },
        },
      }),
    );
    expect(result).toEqual({ amount: 7.25, currency: "USD", source: "tcgplayer" });
  });

  it("ignores variants without a market price", () => {
    const result = suggestedPrice(
      card({
        tcgplayer: {
          prices: {
            normal: { low: 1, high: 99 },
            holofoil: { market: 4.5 },
          },
        },
      }),
    );
    expect(result).toEqual({ amount: 4.5, currency: "USD", source: "tcgplayer" });
  });

  it("falls back to tcgplayer null when every variant lacks a market", () => {
    const result = suggestedPrice(
      card({
        tcgplayer: { prices: { normal: { low: 1, high: 99 } } },
        cardmarket: { prices: { trendPrice: 5.0 } },
      }),
    );
    expect(result).toEqual({ amount: 5.0, currency: "EUR", source: "cardmarket" });
  });

  it("uses cardmarket.trendPrice when available", () => {
    const result = suggestedPrice(
      card({
        cardmarket: {
          prices: { trendPrice: 5, averageSellPrice: 4, avg30: 3 },
        },
      }),
    );
    expect(result).toEqual({ amount: 5, currency: "EUR", source: "cardmarket" });
  });

  it("falls back to averageSellPrice when trendPrice is missing", () => {
    const result = suggestedPrice(
      card({
        cardmarket: { prices: { averageSellPrice: 4, avg30: 3 } },
      }),
    );
    expect(result).toEqual({ amount: 4, currency: "EUR", source: "cardmarket" });
  });

  it("falls back to avg30 last", () => {
    const result = suggestedPrice(card({ cardmarket: { prices: { avg30: 3 } } }));
    expect(result).toEqual({ amount: 3, currency: "EUR", source: "cardmarket" });
  });

  it("ignores zero or negative cardmarket prices", () => {
    expect(suggestedPrice(card({ cardmarket: { prices: { trendPrice: 0 } } }))).toBeNull();
  });

  it("treats a missing prices object as no data", () => {
    expect(suggestedPrice(card({ tcgplayer: { url: "x" } }))).toBeNull();
  });
});

describe("formatPrice", () => {
  const usd: SuggestedPrice = { amount: 4.5, currency: "USD", source: "tcgplayer" };
  const eur: SuggestedPrice = { amount: 4.5, currency: "EUR", source: "cardmarket" };

  it("formats USD with a dollar sign and two decimals", () => {
    expect(formatPrice(usd)).toBe("$4.50");
  });

  it("formats EUR with a euro sign", () => {
    expect(formatPrice(eur)).toBe("€4.50");
  });

  it("rounds to two decimals", () => {
    expect(formatPrice({ ...usd, amount: 4.555 })).toBe("$4.56");
  });
});
