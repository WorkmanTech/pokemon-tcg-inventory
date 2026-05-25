import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn() }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}));

import { CatalogFilters } from "@/components/CatalogFilters";

const options = { sets: ["Sword & Shield"], rarities: ["Rare Holo V"] };

describe("CatalogFilters", () => {
  it("pluralizes the count caption for 0", () => {
    render(<CatalogFilters options={options} current={{}} count={0} />);
    expect(screen.getByText("0")).toBeInTheDocument();
    expect(screen.getByText("cards")).toBeInTheDocument();
  });

  it("uses singular for exactly 1", () => {
    render(<CatalogFilters options={options} current={{}} count={1} />);
    expect(screen.getByText("1")).toBeInTheDocument();
    expect(screen.getByText("card")).toBeInTheDocument();
  });

  it("uses plural for 2+", () => {
    render(<CatalogFilters options={options} current={{}} count={42} />);
    expect(screen.getByText("42")).toBeInTheDocument();
    expect(screen.getByText("cards")).toBeInTheDocument();
  });

  it("renders the search input and the advanced-filters summary", () => {
    render(<CatalogFilters options={options} current={{}} count={1} />);
    expect(screen.getByRole("searchbox")).toBeInTheDocument();
    expect(screen.getByText(/advanced filters/i)).toBeInTheDocument();
  });

  it("seeds the search input from current.search", () => {
    render(<CatalogFilters options={options} current={{ search: "char" }} count={1} />);
    expect(screen.getByRole("searchbox")).toHaveValue("char");
  });
});
