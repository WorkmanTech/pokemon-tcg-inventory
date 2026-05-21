import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth", () => ({
  isAdmin: vi.fn(async () => false),
}));

vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`redirect:${url}`);
  }),
}));

vi.mock("../auth-actions", () => ({
  loginAction: vi.fn(),
}));

import LoginPage from "./page";

describe("LoginPage", () => {
  it("renders the password field and submit button", async () => {
    const ui = await LoginPage({ searchParams: Promise.resolve({}) });
    render(ui);
    expect(screen.getByLabelText(/password/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /sign in/i })).toBeInTheDocument();
  });

  it("does not show an error message without ?error=1", async () => {
    const ui = await LoginPage({ searchParams: Promise.resolve({}) });
    render(ui);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("shows the error message when searchParams.error === '1'", async () => {
    const ui = await LoginPage({
      searchParams: Promise.resolve({ error: "1" }),
    });
    render(ui);
    expect(screen.getByRole("alert")).toHaveTextContent(/incorrect password/i);
  });
});
