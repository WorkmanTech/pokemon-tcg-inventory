import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { searchCards } from "./pokemontcg";

type FetchArgs = [string | URL, RequestInit | undefined];

function mockFetch(payload: unknown, status = 200) {
  const fn = vi.fn(async () => ({
    ok: status >= 200 && status < 300,
    status,
    async json() {
      return payload;
    },
  })) as unknown as typeof fetch;
  globalThis.fetch = fn;
  return fn as unknown as ReturnType<typeof vi.fn> & typeof fetch;
}

function lastUrl(fetchMock: unknown): URL {
  const calls = (fetchMock as { mock: { calls: FetchArgs[] } }).mock.calls;
  return new URL(String(calls.at(-1)![0]));
}

beforeEach(() => {
  delete process.env.POKEMONTCG_API_KEY;
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("searchCards", () => {
  it("returns [] without hitting the API when no fields are provided", async () => {
    const fetchMock = mockFetch({ data: [], totalCount: 0 });
    const result = await searchCards({});
    expect(result).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("builds a name-only Lucene query with a wildcard", async () => {
    const fetchMock = mockFetch({ data: [], totalCount: 0 });
    await searchCards({ name: "Charizard" });
    const q = lastUrl(fetchMock).searchParams.get("q");
    expect(q).toBe('name:"Charizard*"');
  });

  it("escapes embedded double-quotes in the name", async () => {
    const fetchMock = mockFetch({ data: [], totalCount: 0 });
    await searchCards({ name: 'evil " name' });
    const q = lastUrl(fetchMock).searchParams.get("q");
    expect(q).toBe('name:"evil \\" name*"');
  });

  it("uses set.id-or-set.name fallback for whitespace-free hints", async () => {
    const fetchMock = mockFetch({ data: [], totalCount: 0 });
    await searchCards({ setHint: "swsh1" });
    const q = lastUrl(fetchMock).searchParams.get("q");
    expect(q).toBe('(set.name:"swsh1*" OR set.id:swsh1)');
  });

  it("uses set.name only when the hint contains whitespace", async () => {
    const fetchMock = mockFetch({ data: [], totalCount: 0 });
    await searchCards({ setHint: "Sword & Shield" });
    const q = lastUrl(fetchMock).searchParams.get("q");
    expect(q).toBe('set.name:"Sword & Shield*"');
  });

  it("strips the right half of a collector number printed as a/b", async () => {
    const fetchMock = mockFetch({ data: [], totalCount: 0 });
    await searchCards({ number: "199/197" });
    const q = lastUrl(fetchMock).searchParams.get("q");
    expect(q).toBe("number:199");
  });

  it("ignores an empty number after stripping", async () => {
    const fetchMock = mockFetch({ data: [], totalCount: 0 });
    await searchCards({ name: "Pikachu", number: "/197" });
    const q = lastUrl(fetchMock).searchParams.get("q");
    expect(q).toBe('name:"Pikachu*"');
  });

  it("combines multiple fields with spaces (AND in Lucene)", async () => {
    const fetchMock = mockFetch({ data: [], totalCount: 0 });
    await searchCards({ name: "Pikachu", setHint: "swsh1", number: "1" });
    const q = lastUrl(fetchMock).searchParams.get("q");
    expect(q).toBe('name:"Pikachu*" (set.name:"swsh1*" OR set.id:swsh1) number:1');
  });

  it("sets pageSize=10 and orderBy newest", async () => {
    const fetchMock = mockFetch({ data: [], totalCount: 0 });
    await searchCards({ name: "Charizard" });
    const url = lastUrl(fetchMock);
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("orderBy")).toBe("-set.releaseDate");
  });

  it("forwards POKEMONTCG_API_KEY as X-Api-Key", async () => {
    process.env.POKEMONTCG_API_KEY = "secret-key";
    const fetchMock = mockFetch({ data: [], totalCount: 0 });
    await searchCards({ name: "X" });
    const [, init] = (fetchMock as unknown as { mock: { calls: FetchArgs[] } }).mock.calls[0];
    expect((init?.headers as Record<string, string>)["X-Api-Key"]).toBe("secret-key");
  });

  it("omits the X-Api-Key header when the env var is unset", async () => {
    const fetchMock = mockFetch({ data: [], totalCount: 0 });
    await searchCards({ name: "X" });
    const [, init] = (fetchMock as unknown as { mock: { calls: FetchArgs[] } }).mock.calls[0];
    expect((init?.headers as Record<string, string>)["X-Api-Key"]).toBeUndefined();
  });

  it("throws on a non-200 response", async () => {
    mockFetch({}, 500);
    await expect(searchCards({ name: "x" })).rejects.toThrow(/pokemontcg search: 500/);
  });

  it("returns the API data array on success", async () => {
    const data = [{ id: "swsh1-1", name: "Celebi V" }];
    mockFetch({ data, totalCount: 1 });
    const result = await searchCards({ name: "Celebi" });
    expect(result).toEqual(data);
  });
});
