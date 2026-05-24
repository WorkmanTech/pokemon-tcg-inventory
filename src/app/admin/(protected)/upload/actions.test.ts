import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { authMock, dbMock, pokemontcgMock, claudeMock, cacheMock, headersMock, rateLimitMock } =
  vi.hoisted(() => {
    const selectLimit = vi.fn();
    const insertValues = vi.fn(async () => undefined);
    return {
      authMock: { isAdmin: vi.fn(async () => true) },
      dbMock: {
        db: {
          select: vi.fn(() => ({ from: () => ({ limit: selectLimit }) })),
          insert: vi.fn(() => ({ values: insertValues })),
        },
        selectLimit,
        insertValues,
      },
      pokemontcgMock: {
        getOrFetchCard: vi.fn(),
        searchCards: vi.fn(),
      },
      claudeMock: { identifyCards: vi.fn() },
      cacheMock: { revalidatePath: vi.fn() },
      headersMock: {
        headers: vi.fn(async () => new Map<string, string>()),
      },
      rateLimitMock: {
        checkIdentifyRateLimit: vi.fn(async () => ({
          ok: true,
          remaining: 9,
          resetMs: 0,
        })),
      },
    };
  });

vi.mock("@/lib/auth", () => authMock);
vi.mock("@/lib/db", () => ({ db: dbMock.db }));
vi.mock("@/lib/pokemontcg", () => pokemontcgMock);
vi.mock("@/lib/claude", () => claudeMock);
vi.mock("@/lib/rate-limit", () => rateLimitMock);
vi.mock("next/cache", () => cacheMock);
vi.mock("next/headers", () => headersMock);

import { identifyAction, persistAction, searchCardsAction, type ConfirmedPick } from "./actions";

beforeEach(() => {
  authMock.isAdmin.mockResolvedValue(true);
  dbMock.selectLimit.mockReset();
  dbMock.insertValues.mockClear();
  pokemontcgMock.getOrFetchCard.mockReset();
  pokemontcgMock.searchCards.mockReset();
  claudeMock.identifyCards.mockReset();
  cacheMock.revalidatePath.mockClear();
  headersMock.headers.mockClear();
  rateLimitMock.checkIdentifyRateLimit.mockReset();
  rateLimitMock.checkIdentifyRateLimit.mockResolvedValue({
    ok: true,
    remaining: 9,
    resetMs: 0,
  });
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("identifyAction", () => {
  it("returns unauthorized when not admin", async () => {
    authMock.isAdmin.mockResolvedValueOnce(false);
    const result = await identifyAction("https://blob/img.jpg");
    expect(result).toEqual({ error: "unauthorized" });
    expect(rateLimitMock.checkIdentifyRateLimit).not.toHaveBeenCalled();
    expect(claudeMock.identifyCards).not.toHaveBeenCalled();
  });

  it("returns a wait message and skips identify when rate-limited", async () => {
    rateLimitMock.checkIdentifyRateLimit.mockResolvedValueOnce({
      ok: false,
      remaining: 0,
      resetMs: Date.now() + 30_000,
    });
    const result = await identifyAction("https://blob/img.jpg");
    expect(result).toMatchObject({ error: expect.stringMatching(/rate limit exceeded/i) });
    expect(claudeMock.identifyCards).not.toHaveBeenCalled();
  });

  it("keys the rate limiter on the first x-forwarded-for IP", async () => {
    headersMock.headers.mockResolvedValueOnce(
      new Map([["x-forwarded-for", "203.0.113.7, 10.0.0.1"]]),
    );
    claudeMock.identifyCards.mockResolvedValueOnce({ cards: [] });
    await identifyAction("https://blob/img.jpg");
    expect(rateLimitMock.checkIdentifyRateLimit).toHaveBeenCalledWith("203.0.113.7");
  });

  it("matches each guess with a pokemontcg.io search and returns combined results", async () => {
    claudeMock.identifyCards.mockResolvedValueOnce({
      cards: [
        { nameGuess: "Pikachu", numberGuess: "25", confidence: "high" },
        { nameGuess: "Charizard", numberGuess: null, confidence: "low" },
      ],
    });
    pokemontcgMock.searchCards.mockImplementation(async (q) => [
      { id: `match-${q.name}`, name: q.name } as never,
    ]);

    const result = await identifyAction("https://blob/img.jpg");
    expect("results" in result).toBe(true);
    if ("results" in result) {
      expect(result.results).toHaveLength(2);
      expect(result.results[0].candidates[0]).toMatchObject({ name: "Pikachu" });
      expect(result.results[1].candidates[0]).toMatchObject({ name: "Charizard" });
    }
    expect(pokemontcgMock.searchCards).toHaveBeenNthCalledWith(1, {
      name: "Pikachu",
      number: "25",
    });
    expect(pokemontcgMock.searchCards).toHaveBeenNthCalledWith(2, {
      name: "Charizard",
      number: undefined,
    });
  });

  it("returns an error message when identifyCards throws", async () => {
    claudeMock.identifyCards.mockRejectedValueOnce(new Error("vision blew up"));
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const result = await identifyAction("https://blob/img.jpg");
    expect(result).toEqual({ error: "vision blew up" });
    errSpy.mockRestore();
  });
});

describe("persistAction", () => {
  const pick = (id: string): ConfirmedPick => ({
    cardId: id,
    condition: "NM",
    isFoil: false,
    isReverseHolo: false,
    photoUrl: "https://blob/img.jpg",
  });

  it("returns unauthorized when not admin", async () => {
    authMock.isAdmin.mockResolvedValueOnce(false);
    const result = await persistAction([pick("swsh1-1")]);
    expect(result).toEqual({ error: "unauthorized" });
    expect(dbMock.insertValues).not.toHaveBeenCalled();
  });

  it("returns an error when no inventory exists", async () => {
    dbMock.selectLimit.mockResolvedValueOnce([]);
    const result = await persistAction([pick("swsh1-1")]);
    expect(result).toMatchObject({ error: expect.stringMatching(/inventory/i) });
    expect(dbMock.insertValues).not.toHaveBeenCalled();
  });

  it("skips picks whose card cannot be resolved", async () => {
    dbMock.selectLimit.mockResolvedValueOnce([{ id: "inv-1" }]);
    pokemontcgMock.getOrFetchCard.mockResolvedValueOnce(null);
    pokemontcgMock.getOrFetchCard.mockResolvedValueOnce({ id: "swsh1-2" } as never);

    const result = await persistAction([pick("missing"), pick("swsh1-2")]);
    expect(result).toEqual({ saved: 1 });
    expect(dbMock.insertValues).toHaveBeenCalledTimes(1);
    expect(dbMock.insertValues).toHaveBeenCalledWith(
      expect.objectContaining({ cardId: "swsh1-2", inventoryId: "inv-1" }),
    );
  });

  it("revalidates list + catalog only when something was saved", async () => {
    dbMock.selectLimit.mockResolvedValueOnce([{ id: "inv-1" }]);
    pokemontcgMock.getOrFetchCard.mockResolvedValueOnce(null);
    const result = await persistAction([pick("missing")]);
    expect(result).toEqual({ saved: 0 });
    expect(cacheMock.revalidatePath).not.toHaveBeenCalled();
  });

  it("revalidates both paths when at least one row was inserted", async () => {
    dbMock.selectLimit.mockResolvedValueOnce([{ id: "inv-1" }]);
    pokemontcgMock.getOrFetchCard.mockResolvedValue({ id: "swsh1-1" } as never);
    const result = await persistAction([pick("swsh1-1")]);
    expect(result).toEqual({ saved: 1 });
    expect(cacheMock.revalidatePath).toHaveBeenCalledWith("/admin/inventory");
    expect(cacheMock.revalidatePath).toHaveBeenCalledWith("/");
  });
});

describe("searchCardsAction", () => {
  it("returns unauthorized when not admin", async () => {
    authMock.isAdmin.mockResolvedValueOnce(false);
    const result = await searchCardsAction({ name: "Pikachu" });
    expect(result).toEqual({ error: "unauthorized" });
  });

  it("rejects when every input is blank", async () => {
    const result = await searchCardsAction({ name: "", setHint: "  ", number: "" });
    expect(result).toEqual({ error: "Enter a name, set, or number" });
    expect(pokemontcgMock.searchCards).not.toHaveBeenCalled();
  });

  it("trims inputs and forwards only the populated fields", async () => {
    pokemontcgMock.searchCards.mockResolvedValueOnce([{ id: "x" } as never]);
    const result = await searchCardsAction({ name: "  Pikachu  ", number: "" });
    expect(pokemontcgMock.searchCards).toHaveBeenCalledWith({
      name: "Pikachu",
      setHint: undefined,
      number: undefined,
    });
    expect(result).toEqual({ candidates: [{ id: "x" }] });
  });

  it("returns an error message when the API client throws", async () => {
    pokemontcgMock.searchCards.mockRejectedValueOnce(new Error("network down"));
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const result = await searchCardsAction({ name: "Pikachu" });
    expect(result).toEqual({ error: "network down" });
    errSpy.mockRestore();
  });
});
