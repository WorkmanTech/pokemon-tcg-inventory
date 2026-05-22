import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CardDetail } from "@/components/CardDetail";
import type { CatalogEntry } from "@/lib/inventory";

function fakeEntry(
  overrides: Partial<CatalogEntry["card"]> = {},
  available = 2,
  variant: { hasFoil?: boolean; hasReverseHolo?: boolean } = {},
): CatalogEntry {
  return {
    card: {
      id: "swsh1-1",
      name: "Celebi V",
      setId: "swsh1",
      setName: "Sword & Shield",
      number: "1",
      rarity: "Rare Holo V",
      imageSmall: "https://images.pokemontcg.io/swsh1/1.png",
      imageLarge: "https://images.pokemontcg.io/swsh1/1_hires.png",
      tcgplayer: { prices: { holofoil: { market: 4.5 } } },
      cardmarket: null,
      pricesUpdatedAt: new Date("2026-05-01"),
      createdAt: new Date("2026-05-01"),
      updatedAt: new Date("2026-05-01"),
      ...overrides,
    },
    available,
    hasFoil: variant.hasFoil ?? false,
    hasReverseHolo: variant.hasReverseHolo ?? false,
  };
}

describe("CardDetail", () => {
  it("renders name, set, number, rarity, price, and available count", () => {
    render(<CardDetail entry={fakeEntry()} />);
    expect(screen.getByRole("heading", { name: "Celebi V" })).toBeInTheDocument();
    expect(screen.getByText(/Sword & Shield/)).toBeInTheDocument();
    expect(screen.getByText(/#1/)).toBeInTheDocument();
    expect(screen.getByText(/Rare Holo V/)).toBeInTheDocument();
    expect(screen.getByText("$4.50")).toBeInTheDocument();
    expect(screen.getByText(/2 copies available/)).toBeInTheDocument();
  });

  it("uses the singular copy label when only one is available", () => {
    render(<CardDetail entry={fakeEntry({}, 1)} />);
    expect(screen.getByText(/1 copy available/)).toBeInTheDocument();
  });

  it("shows em-dash when no price payload is available", () => {
    render(<CardDetail entry={fakeEntry({ tcgplayer: null, cardmarket: null })} />);
    expect(screen.getByText("—")).toBeInTheDocument();
  });

  it("omits rarity when the card has none", () => {
    render(<CardDetail entry={fakeEntry({ rarity: null })} />);
    const subtitle = screen.getByText(/Sword & Shield/).textContent ?? "";
    expect(subtitle).not.toMatch(/Rare Holo V/);
  });

  describe("prices-refreshed caption", () => {
    beforeEach(() => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date("2026-05-21T12:00:00Z"));
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    it("renders a relative-time caption in hours", () => {
      const refreshed = new Date("2026-05-21T09:00:00Z"); // 3 hours earlier
      render(<CardDetail entry={fakeEntry({ pricesUpdatedAt: refreshed })} />);
      expect(screen.getByText(/Prices refreshed 3 hours ago/)).toBeInTheDocument();
    });

    it("renders a relative-time caption in days when older", () => {
      const refreshed = new Date("2026-05-19T12:00:00Z"); // 2 days earlier
      render(<CardDetail entry={fakeEntry({ pricesUpdatedAt: refreshed })} />);
      expect(screen.getByText(/Prices refreshed 2 days ago/)).toBeInTheDocument();
    });

    it("omits the caption when pricesUpdatedAt is null", () => {
      render(<CardDetail entry={fakeEntry({ pricesUpdatedAt: null })} />);
      expect(screen.queryByText(/Prices refreshed/)).not.toBeInTheDocument();
    });
  });
});
