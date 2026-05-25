import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { authMock, dbMock, pokemontcgMock, cacheMock } = vi.hoisted(() => {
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
    pokemontcgMock: { getOrFetchCard: vi.fn() },
    cacheMock: { revalidatePath: vi.fn() },
  };
});

vi.mock("@/lib/auth", () => authMock);
vi.mock("@/lib/db", () => ({ db: dbMock.db }));
vi.mock("@/lib/pokemontcg", () => pokemontcgMock);
vi.mock("next/cache", () => cacheMock);

import { addManualAction, type ManualAddInput } from "./actions";

const baseInput: ManualAddInput = {
  cardId: "swsh1-1",
  condition: "NM",
  isFoil: false,
  isReverseHolo: false,
  photoUrl: null,
};

beforeEach(() => {
  authMock.isAdmin.mockResolvedValue(true);
  dbMock.selectLimit.mockReset();
  dbMock.insertValues.mockClear();
  pokemontcgMock.getOrFetchCard.mockReset();
  cacheMock.revalidatePath.mockClear();
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("addManualAction", () => {
  it("returns unauthorized when not admin", async () => {
    authMock.isAdmin.mockResolvedValueOnce(false);
    const result = await addManualAction(baseInput);
    expect(result).toEqual({ error: "unauthorized" });
    expect(dbMock.insertValues).not.toHaveBeenCalled();
  });

  it("returns an error when no inventory row exists", async () => {
    dbMock.selectLimit.mockResolvedValueOnce([]);
    const result = await addManualAction(baseInput);
    expect(result).toMatchObject({ error: expect.stringMatching(/inventory/i) });
    expect(pokemontcgMock.getOrFetchCard).not.toHaveBeenCalled();
  });

  it("returns 'Card not found' when the card cannot be resolved", async () => {
    dbMock.selectLimit.mockResolvedValueOnce([{ id: "inv-1" }]);
    pokemontcgMock.getOrFetchCard.mockResolvedValueOnce(null);
    const result = await addManualAction(baseInput);
    expect(result).toEqual({ error: "Card not found in catalog" });
    expect(dbMock.insertValues).not.toHaveBeenCalled();
  });

  it("inserts the row, revalidates list + catalog, and returns ok on success", async () => {
    dbMock.selectLimit.mockResolvedValueOnce([{ id: "inv-1" }]);
    pokemontcgMock.getOrFetchCard.mockResolvedValueOnce({ id: "swsh1-1" } as never);

    const result = await addManualAction({
      ...baseInput,
      condition: "LP",
      isFoil: true,
      isReverseHolo: false,
      photoUrl: "https://blob/img.jpg",
    });

    expect(result).toEqual({ ok: true });
    expect(dbMock.insertValues).toHaveBeenCalledWith({
      inventoryId: "inv-1",
      cardId: "swsh1-1",
      condition: "LP",
      isFoil: true,
      isReverseHolo: false,
      photoUrl: "https://blob/img.jpg",
    });
    expect(cacheMock.revalidatePath).toHaveBeenCalledWith("/admin/inventory");
    expect(cacheMock.revalidatePath).toHaveBeenCalledWith("/");
  });

  it("surfaces unexpected errors as an error message", async () => {
    dbMock.selectLimit.mockRejectedValueOnce(new Error("db crashed"));
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const result = await addManualAction(baseInput);
    expect(result).toEqual({ error: "db crashed" });
    errSpy.mockRestore();
  });
});
