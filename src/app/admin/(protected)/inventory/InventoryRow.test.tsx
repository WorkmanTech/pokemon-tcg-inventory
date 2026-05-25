import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("./actions", () => ({
  deleteInventoryCardAction: vi.fn(),
  unmarkSoldAction: vi.fn(),
}));

import type { AdminInventoryRow } from "@/lib/inventory";

import { InventoryRow } from "./InventoryRow";

function fakeRow(
  overrides: Partial<AdminInventoryRow["row"]> = {},
  cardOverrides: Partial<AdminInventoryRow["card"]> = {},
): AdminInventoryRow {
  return {
    row: {
      id: "row-1",
      inventoryId: "inv-1",
      cardId: "swsh1-1",
      condition: "NM",
      isFoil: false,
      isReverseHolo: false,
      photoUrl: null,
      acquiredAt: new Date("2026-05-01"),
      notes: null,
      listedPriceCents: null,
      soldAt: null,
      soldPriceCents: null,
      createdAt: new Date("2026-05-01"),
      updatedAt: new Date("2026-05-01"),
      ...overrides,
    },
    card: {
      id: "swsh1-1",
      name: "Celebi V",
      setId: "swsh1",
      setName: "Sword & Shield",
      number: "1",
      rarity: "Rare Holo V",
      imageSmall: "https://images.pokemontcg.io/swsh1/1.png",
      imageLarge: "https://images.pokemontcg.io/swsh1/1_hires.png",
      tcgplayer: null,
      cardmarket: null,
      pricesUpdatedAt: new Date("2026-05-01"),
      createdAt: new Date("2026-05-01"),
      updatedAt: new Date("2026-05-01"),
      ...cardOverrides,
    },
  };
}

describe("InventoryRow", () => {
  it("renders Edit / Sell / Delete actions for an unsold row", () => {
    render(<InventoryRow entry={fakeRow()} basePage={1} />);
    expect(screen.getByRole("link", { name: /edit/i })).toHaveAttribute(
      "href",
      "/admin/inventory/row-1/edit",
    );
    expect(screen.getByRole("link", { name: /sell/i })).toHaveAttribute(
      "href",
      "/admin/inventory/row-1/sell",
    );
    expect(screen.getByRole("link", { name: /delete/i })).toHaveAttribute(
      "href",
      "/admin/inventory?confirmDelete=row-1&page=1",
    );
    expect(screen.queryByText(/sold/i)).not.toBeInTheDocument();
  });

  it("propagates basePage into the delete link", () => {
    render(<InventoryRow entry={fakeRow()} basePage={5} />);
    expect(screen.getByRole("link", { name: /delete/i })).toHaveAttribute(
      "href",
      "/admin/inventory?confirmDelete=row-1&page=5",
    );
  });

  it("shows the foil chip when isFoil is true", () => {
    render(<InventoryRow entry={fakeRow({ isFoil: true })} basePage={1} />);
    expect(screen.getByText("Foil")).toBeInTheDocument();
  });

  it("shows the reverse-holo chip when isReverseHolo is true", () => {
    render(<InventoryRow entry={fakeRow({ isReverseHolo: true })} basePage={1} />);
    expect(screen.getByText("Reverse holo")).toBeInTheDocument();
  });

  it("renders an em-dash when no price is set", () => {
    render(<InventoryRow entry={fakeRow()} basePage={1} />);
    expect(screen.getByText("—")).toBeInTheDocument();
  });

  it("formats listedPriceCents as USD", () => {
    render(<InventoryRow entry={fakeRow({ listedPriceCents: 1234 })} basePage={1} />);
    expect(screen.getByText("$12.34")).toBeInTheDocument();
  });

  describe("sold row", () => {
    const soldEntry = fakeRow({
      soldAt: new Date("2026-05-10"),
      soldPriceCents: 999,
      listedPriceCents: 500,
    });

    it("shows the Sold chip and the sold price (not listed)", () => {
      render(<InventoryRow entry={soldEntry} basePage={1} />);
      expect(screen.getByText(/sold/i)).toBeInTheDocument();
      expect(screen.getByText("$9.99")).toBeInTheDocument();
      expect(screen.queryByText("$5.00")).not.toBeInTheDocument();
    });

    it("shows Edit + Unmark and hides Delete + Sell", () => {
      render(<InventoryRow entry={soldEntry} basePage={1} />);
      expect(screen.getByRole("link", { name: /edit/i })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /unmark/i })).toBeInTheDocument();
      expect(screen.queryByRole("link", { name: /^delete$/i })).not.toBeInTheDocument();
      expect(screen.queryByRole("link", { name: /^sell$/i })).not.toBeInTheDocument();
    });

    it("ignores the armed flag (cannot delete a sold row)", () => {
      render(<InventoryRow entry={soldEntry} basePage={1} armed />);
      expect(screen.queryByRole("button", { name: /confirm delete/i })).not.toBeInTheDocument();
    });
  });

  describe("armed (delete confirmation)", () => {
    it("shows the danger copy + Confirm delete + Cancel link", () => {
      render(<InventoryRow entry={fakeRow()} basePage={3} armed />);
      expect(screen.getByText(/permanently delete/i)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /confirm delete/i })).toBeInTheDocument();
      expect(screen.getByRole("link", { name: /cancel/i })).toHaveAttribute(
        "href",
        "/admin/inventory?page=3",
      );
    });

    it("hides the normal action buttons while armed", () => {
      render(<InventoryRow entry={fakeRow()} basePage={1} armed />);
      expect(screen.queryByRole("link", { name: /^sell$/i })).not.toBeInTheDocument();
    });

    it("includes the row id and basePage in hidden form fields", () => {
      render(<InventoryRow entry={fakeRow()} basePage={7} armed />);
      const idInput = document.querySelector(
        'input[type="hidden"][name="id"]',
      ) as HTMLInputElement | null;
      const pageInput = document.querySelector(
        'input[type="hidden"][name="page"]',
      ) as HTMLInputElement | null;
      expect(idInput?.value).toBe("row-1");
      expect(pageInput?.value).toBe("7");
    });
  });
});
