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

import { SearchInput } from "@/components/SearchInput";

describe("SearchInput", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    replaceMock.mockClear();
    paramsRef.current = "";
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("debounces keystrokes and calls router.replace with the search param", () => {
    render(<SearchInput />);
    const input = screen.getByRole("searchbox");
    fireEvent.change(input, { target: { value: "char" } });
    vi.advanceTimersByTime(249);
    expect(replaceMock).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(replaceMock).toHaveBeenCalledWith("/?search=char");
  });

  it("preserves other params when updating the search value", () => {
    paramsRef.current = "set=Crown+Zenith&sort=newest";
    render(<SearchInput />);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "char" } });
    vi.advanceTimersByTime(250);
    expect(replaceMock).toHaveBeenCalledTimes(1);
    const url = replaceMock.mock.calls[0][0] as string;
    expect(url).toContain("set=Crown+Zenith");
    expect(url).toContain("sort=newest");
    expect(url).toContain("search=char");
  });

  it("drops the search param when the input is cleared", () => {
    paramsRef.current = "search=char";
    render(<SearchInput defaultValue="char" />);
    // Initial mount produces no replace because current state already matches.
    vi.advanceTimersByTime(300);
    expect(replaceMock).not.toHaveBeenCalled();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "" } });
    vi.advanceTimersByTime(300);
    expect(replaceMock).toHaveBeenCalledWith("/");
  });
});
