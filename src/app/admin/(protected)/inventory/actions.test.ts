import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { authMock, invMock, navMock, cacheMock } = vi.hoisted(() => ({
  authMock: { isAdmin: vi.fn(async () => true) },
  invMock: {
    getById: vi.fn(),
    update: vi.fn(async () => {}),
    remove: vi.fn(async () => {}),
    markSold: vi.fn(async () => {}),
    unmarkSold: vi.fn(async () => {}),
  },
  navMock: {
    redirect: vi.fn((url: string) => {
      throw new Error(`redirect:${url}`);
    }),
  },
  cacheMock: { revalidatePath: vi.fn() },
}));

vi.mock("@/lib/auth", () => authMock);
vi.mock("@/lib/inventory", () => invMock);
vi.mock("next/navigation", () => navMock);
vi.mock("next/cache", () => cacheMock);

import {
  deleteInventoryCardAction,
  markSoldAction,
  unmarkSoldAction,
  updateInventoryCardAction,
} from "./actions";

function fd(entries: Record<string, string | boolean | undefined>): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries(entries)) {
    if (v === undefined) continue;
    if (v === true) f.set(k, "on");
    else if (typeof v === "string") f.set(k, v);
  }
  return f;
}

async function expectRedirect(promise: Promise<void>, urlPattern: RegExp | string) {
  let caught: Error | null = null;
  try {
    await promise;
  } catch (e) {
    caught = e as Error;
  }
  expect(caught).not.toBeNull();
  if (typeof urlPattern === "string") {
    expect(caught!.message).toBe(`redirect:${urlPattern}`);
  } else {
    expect(caught!.message).toMatch(urlPattern);
  }
}

beforeEach(() => {
  authMock.isAdmin.mockResolvedValue(true);
  invMock.getById.mockReset();
  invMock.update.mockClear();
  invMock.remove.mockClear();
  invMock.markSold.mockClear();
  invMock.unmarkSold.mockClear();
  navMock.redirect.mockClear();
  cacheMock.revalidatePath.mockClear();
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("auth gating", () => {
  it("updateInventoryCardAction redirects to login when not admin", async () => {
    authMock.isAdmin.mockResolvedValueOnce(false);
    await expectRedirect(
      updateInventoryCardAction(fd({ id: "1", condition: "NM" })),
      "/admin/login",
    );
    expect(invMock.update).not.toHaveBeenCalled();
  });

  it("deleteInventoryCardAction redirects to login when not admin", async () => {
    authMock.isAdmin.mockResolvedValueOnce(false);
    await expectRedirect(deleteInventoryCardAction(fd({ id: "1" })), "/admin/login");
    expect(invMock.remove).not.toHaveBeenCalled();
  });

  it("markSoldAction redirects to login when not admin", async () => {
    authMock.isAdmin.mockResolvedValueOnce(false);
    await expectRedirect(markSoldAction(fd({ id: "1", soldPrice: "5.00" })), "/admin/login");
    expect(invMock.markSold).not.toHaveBeenCalled();
  });

  it("unmarkSoldAction redirects to login when not admin", async () => {
    authMock.isAdmin.mockResolvedValueOnce(false);
    await expectRedirect(unmarkSoldAction(fd({ id: "1" })), "/admin/login");
    expect(invMock.unmarkSold).not.toHaveBeenCalled();
  });
});

describe("updateInventoryCardAction", () => {
  it("redirects to inventory when id is missing", async () => {
    await expectRedirect(updateInventoryCardAction(fd({})), "/admin/inventory");
  });

  it("redirects with ?error=condition for an invalid condition", async () => {
    await expectRedirect(
      updateInventoryCardAction(fd({ id: "abc", condition: "BAD" })),
      "/admin/inventory/abc/edit?error=condition",
    );
  });

  it("redirects with ?error=price for an unparseable price", async () => {
    await expectRedirect(
      updateInventoryCardAction(fd({ id: "abc", condition: "NM", listedPrice: "twelve dollars" })),
      "/admin/inventory/abc/edit?error=price",
    );
  });

  it("redirects with ?error=price for a negative price", async () => {
    await expectRedirect(
      updateInventoryCardAction(fd({ id: "abc", condition: "NM", listedPrice: "-5" })),
      "/admin/inventory/abc/edit?error=price",
    );
  });

  it("clears the price override when input is empty", async () => {
    await expectRedirect(
      updateInventoryCardAction(fd({ id: "abc", condition: "NM", listedPrice: "" })),
      "/admin/inventory",
    );
    expect(invMock.update).toHaveBeenCalledWith(
      "abc",
      expect.objectContaining({ listedPriceCents: null }),
    );
  });

  it("parses dollars to cents (rounding to nearest cent)", async () => {
    await expectRedirect(
      updateInventoryCardAction(fd({ id: "abc", condition: "LP", listedPrice: "$1,234.567" })),
      "/admin/inventory/abc/edit?error=price", // 3 decimals is invalid
    );

    await expectRedirect(
      updateInventoryCardAction(fd({ id: "abc", condition: "LP", listedPrice: "$1,234.56" })),
      "/admin/inventory",
    );
    expect(invMock.update).toHaveBeenLastCalledWith(
      "abc",
      expect.objectContaining({ listedPriceCents: 123456 }),
    );
  });

  it("persists the patch and revalidates both list and public catalog", async () => {
    await expectRedirect(
      updateInventoryCardAction(
        fd({
          id: "abc",
          condition: "MP",
          notes: "  some notes  ",
          isFoil: true,
          listedPrice: "10",
        }),
      ),
      "/admin/inventory",
    );
    expect(invMock.update).toHaveBeenCalledWith("abc", {
      condition: "MP",
      isFoil: true,
      isReverseHolo: false,
      notes: "  some notes  ",
      listedPriceCents: 1000,
    });
    expect(cacheMock.revalidatePath).toHaveBeenCalledWith("/admin/inventory");
    expect(cacheMock.revalidatePath).toHaveBeenCalledWith("/");
  });

  it("treats whitespace-only notes as null", async () => {
    await expectRedirect(
      updateInventoryCardAction(fd({ id: "abc", condition: "NM", notes: "   ", listedPrice: "" })),
      "/admin/inventory",
    );
    expect(invMock.update).toHaveBeenCalledWith("abc", expect.objectContaining({ notes: null }));
  });
});

describe("deleteInventoryCardAction", () => {
  it("redirects to inventory when id is missing", async () => {
    await expectRedirect(deleteInventoryCardAction(fd({})), "/admin/inventory");
  });

  it("refuses to delete a sold row and preserves the page", async () => {
    invMock.getById.mockResolvedValueOnce({
      row: { id: "abc", soldAt: new Date() },
      card: {},
    });
    await expectRedirect(
      deleteInventoryCardAction(fd({ id: "abc", page: "3" })),
      "/admin/inventory?error=sold-delete&page=3",
    );
    expect(invMock.remove).not.toHaveBeenCalled();
  });

  it("removes an unsold row and redirects to the same page", async () => {
    invMock.getById.mockResolvedValueOnce({
      row: { id: "abc", soldAt: null },
      card: {},
    });
    await expectRedirect(
      deleteInventoryCardAction(fd({ id: "abc", page: "2" })),
      "/admin/inventory?page=2",
    );
    expect(invMock.remove).toHaveBeenCalledWith("abc");
    expect(cacheMock.revalidatePath).toHaveBeenCalledWith("/admin/inventory");
    expect(cacheMock.revalidatePath).toHaveBeenCalledWith("/");
  });

  it("defaults to page=1 when the form's page param is malformed", async () => {
    invMock.getById.mockResolvedValueOnce({
      row: { id: "abc", soldAt: null },
      card: {},
    });
    await expectRedirect(
      deleteInventoryCardAction(fd({ id: "abc", page: "not-a-number" })),
      "/admin/inventory?page=1",
    );
  });
});

describe("markSoldAction", () => {
  it("redirects with ?error=price for empty soldPrice", async () => {
    await expectRedirect(
      markSoldAction(fd({ id: "abc", soldPrice: "" })),
      "/admin/inventory/abc/sell?error=price",
    );
    expect(invMock.markSold).not.toHaveBeenCalled();
  });

  it("redirects with ?error=price for an invalid soldPrice", async () => {
    await expectRedirect(
      markSoldAction(fd({ id: "abc", soldPrice: "abc" })),
      "/admin/inventory/abc/sell?error=price",
    );
  });

  it("calls markSold with cents and redirects to the list", async () => {
    await expectRedirect(markSoldAction(fd({ id: "abc", soldPrice: "12.50" })), "/admin/inventory");
    expect(invMock.markSold).toHaveBeenCalledWith("abc", 1250);
  });
});

describe("unmarkSoldAction", () => {
  it("calls unmarkSold and redirects to the list", async () => {
    await expectRedirect(unmarkSoldAction(fd({ id: "abc" })), "/admin/inventory");
    expect(invMock.unmarkSold).toHaveBeenCalledWith("abc");
  });
});
