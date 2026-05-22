import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { CardTile } from "@/components/CardTile";
import type { CatalogEntry } from "@/lib/inventory";

function fakeEntry(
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
    },
    available: 1,
    hasFoil: variant.hasFoil ?? false,
    hasReverseHolo: variant.hasReverseHolo ?? false,
  };
}

describe("CardTile variant chips", () => {
  it("renders no variant chip when both flags are false", () => {
    render(<CardTile entry={fakeEntry()} />);
    expect(screen.queryByText("Foil")).not.toBeInTheDocument();
    expect(screen.queryByText("Reverse")).not.toBeInTheDocument();
  });

  it("renders a Foil chip when hasFoil is true", () => {
    render(<CardTile entry={fakeEntry({ hasFoil: true })} />);
    expect(screen.getByLabelText(/foil copy/i)).toBeInTheDocument();
    expect(screen.getByText("Foil")).toBeInTheDocument();
  });

  it("renders a Reverse chip when hasReverseHolo is true", () => {
    render(<CardTile entry={fakeEntry({ hasReverseHolo: true })} />);
    expect(screen.getByLabelText(/reverse holo copy/i)).toBeInTheDocument();
    expect(screen.getByText("Reverse")).toBeInTheDocument();
  });

  it("renders both chips when the card has both variants", () => {
    render(<CardTile entry={fakeEntry({ hasFoil: true, hasReverseHolo: true })} />);
    expect(screen.getByText("Foil")).toBeInTheDocument();
    expect(screen.getByText("Reverse")).toBeInTheDocument();
  });
});
