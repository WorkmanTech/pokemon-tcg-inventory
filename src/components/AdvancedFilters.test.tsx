import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { replaceMock, paramsRef } = vi.hoisted(() => ({
  replaceMock: vi.fn(),
  paramsRef: { current: "" },
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: replaceMock }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(paramsRef.current),
}));

import { AdvancedFilters } from "@/components/AdvancedFilters";

const options = {
  sets: ["Sword & Shield", "Crown Zenith"],
  rarities: ["Rare Holo V", "Common"],
};

beforeEach(() => {
  replaceMock.mockClear();
  paramsRef.current = "";
});

afterEach(() => {
  vi.useRealTimers();
});

function openDetails() {
  const summary = screen.getByText(/advanced filters/i);
  fireEvent.click(summary);
}

describe("AdvancedFilters", () => {
  it("starts closed when no advanced filters are active", () => {
    render(<AdvancedFilters options={options} current={{}} />);
    const details = screen.getByText(/advanced filters/i).closest("details");
    expect(details?.open).toBe(false);
  });

  it("starts open when an advanced filter is already active", () => {
    render(<AdvancedFilters options={options} current={{ set: "Crown Zenith" }} />);
    const details = screen.getByText(/advanced filters/i).closest("details");
    expect(details?.open).toBe(true);
  });

  it("renders all controls when opened", () => {
    render(<AdvancedFilters options={options} current={{}} />);
    openDetails();
    expect(screen.getByRole("combobox", { name: /set/i })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: /rarity/i })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: /sort by/i })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: /variant/i })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Crown Zenith" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Rare Holo V" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Holofoil" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Reverse Holo" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Non-Holo" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /reset/i })).toHaveAttribute("href", "/");
  });

  it("pre-selects values from the current filter", () => {
    render(
      <AdvancedFilters
        options={options}
        current={{
          set: "Crown Zenith",
          rarity: "Common",
          sort: "price-desc",
          variant: "reverse-holo",
        }}
      />,
    );
    expect(screen.getByRole("combobox", { name: /set/i })).toHaveValue("Crown Zenith");
    expect(screen.getByRole("combobox", { name: /rarity/i })).toHaveValue("Common");
    expect(screen.getByRole("combobox", { name: /sort by/i })).toHaveValue("price-desc");
    expect(screen.getByRole("combobox", { name: /variant/i })).toHaveValue("reverse-holo");
  });

  it("pushes the set param to the URL on change", () => {
    render(<AdvancedFilters options={options} current={{}} />);
    openDetails();
    fireEvent.change(screen.getByRole("combobox", { name: /set/i }), {
      target: { value: "Crown Zenith" },
    });
    expect(replaceMock).toHaveBeenCalledWith("/?set=Crown+Zenith");
  });

  it("pushes the variant param to the URL on change", () => {
    paramsRef.current = "set=Crown+Zenith";
    render(<AdvancedFilters options={options} current={{ set: "Crown Zenith" }} />);
    fireEvent.change(screen.getByRole("combobox", { name: /variant/i }), {
      target: { value: "holofoil" },
    });
    const url = replaceMock.mock.calls.at(-1)?.[0] as string;
    expect(url).toContain("variant=holofoil");
    expect(url).toContain("set=Crown+Zenith");
  });

  it("clears the variant param when reset to All printings", () => {
    paramsRef.current = "variant=holofoil";
    render(<AdvancedFilters options={options} current={{ variant: "holofoil" }} />);
    fireEvent.change(screen.getByRole("combobox", { name: /variant/i }), {
      target: { value: "" },
    });
    expect(replaceMock).toHaveBeenCalledWith("/");
  });

  it("omits sort from the URL when set to the default", () => {
    paramsRef.current = "sort=price-desc";
    render(<AdvancedFilters options={options} current={{ sort: "price-desc" }} />);
    fireEvent.change(screen.getByRole("combobox", { name: /sort by/i }), {
      target: { value: "name" },
    });
    expect(replaceMock).toHaveBeenCalledWith("/");
  });
});
