import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Catalog } from "@/components/Catalog";
import type { CatalogEntry } from "@/lib/inventory";

function fakeEntry(overrides: Partial<CatalogEntry["card"]> = {}): CatalogEntry {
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
    available: 2,
    hasFoil: false,
    hasReverseHolo: false,
  };
}

describe("Catalog", () => {
  it("renders an empty state when there are no entries", () => {
    render(<Catalog entries={[]} />);
    expect(screen.getByText(/no cards available/i)).toBeInTheDocument();
  });

  it("renders a tile per entry with name, set, count, and price", () => {
    render(<Catalog entries={[fakeEntry()]} />);
    expect(screen.getByText("Celebi V")).toBeInTheDocument();
    expect(screen.getByText(/Sword & Shield/)).toBeInTheDocument();
    expect(screen.getByText(/2 copies/)).toBeInTheDocument();
    expect(screen.getByText("$4.50")).toBeInTheDocument();
  });

  it("shows em-dash when no price is available", () => {
    render(<Catalog entries={[fakeEntry({ tcgplayer: null, cardmarket: null })]} />);
    expect(screen.getByText("—")).toBeInTheDocument();
  });
});
