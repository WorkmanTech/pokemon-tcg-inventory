import { hash as hashArgon2 } from "@node-rs/argon2";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

type CookieValue = { name: string; value: string; options?: Record<string, unknown> };

const { storeRef } = vi.hoisted(() => ({
  storeRef: {
    current: new Map<string, CookieValue>(),
  },
}));

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({
    get: (name: string) => storeRef.current.get(name),
    set: (name: string, value: string, options?: Record<string, unknown>) => {
      storeRef.current.set(name, { name, value, options });
    },
    delete: (name: string) => {
      storeRef.current.delete(name);
    },
  })),
}));

const VALID_SECRET = "a".repeat(32);
const PASSWORD = "hunter2";
let PASSWORD_HASH: string;

beforeAll(async () => {
  // Real argon2id hash so verifyPassword exercises the actual KDF path.
  PASSWORD_HASH = await hashArgon2(PASSWORD);
});

beforeEach(() => {
  storeRef.current = new Map();
  vi.resetModules();
  process.env.COOKIE_SECRET = VALID_SECRET;
  process.env.ADMIN_PASSWORD_HASH = PASSWORD_HASH;
});

afterEach(() => {
  delete process.env.COOKIE_SECRET;
  delete process.env.ADMIN_PASSWORD_HASH;
});

async function loadAuth() {
  return import("./auth");
}

describe("verifyPassword", () => {
  it("returns true for the exact password", async () => {
    const auth = await loadAuth();
    expect(await auth.verifyPassword(PASSWORD)).toBe(true);
  });

  it("returns false for a wrong password", async () => {
    const auth = await loadAuth();
    expect(await auth.verifyPassword("wrong")).toBe(false);
  });

  it("returns false (not throws) when ADMIN_PASSWORD_HASH is unset", async () => {
    delete process.env.ADMIN_PASSWORD_HASH;
    const auth = await loadAuth();
    expect(await auth.verifyPassword(PASSWORD)).toBe(false);
  });

  it("returns false (not throws) when the hash is malformed", async () => {
    process.env.ADMIN_PASSWORD_HASH = "not-a-valid-argon2-hash";
    const auth = await loadAuth();
    expect(await auth.verifyPassword(PASSWORD)).toBe(false);
  });
});

describe("login / isAdmin / logout", () => {
  it("login stores a signed cookie that isAdmin accepts", async () => {
    const auth = await loadAuth();
    await auth.login();
    expect(storeRef.current.has("pcl_admin")).toBe(true);
    expect(await auth.isAdmin()).toBe(true);
  });

  it("login produces a distinct value each call (random id)", async () => {
    const auth = await loadAuth();
    await auth.login();
    const first = storeRef.current.get("pcl_admin")!.value;
    await auth.login();
    const second = storeRef.current.get("pcl_admin")!.value;
    expect(first).not.toBe(second);
  });

  it("logout clears the cookie", async () => {
    const auth = await loadAuth();
    await auth.login();
    await auth.logout();
    expect(storeRef.current.has("pcl_admin")).toBe(false);
    expect(await auth.isAdmin()).toBe(false);
  });

  it("isAdmin returns false when no cookie is set", async () => {
    const auth = await loadAuth();
    expect(await auth.isAdmin()).toBe(false);
  });

  it("isAdmin returns false when the cookie has the wrong number of parts", async () => {
    const auth = await loadAuth();
    storeRef.current.set("pcl_admin", { name: "pcl_admin", value: "id.exp" });
    expect(await auth.isAdmin()).toBe(false);
  });

  it("isAdmin returns false when the signature is wrong", async () => {
    const auth = await loadAuth();
    const exp = Math.floor(Date.now() / 1000) + 3600;
    storeRef.current.set("pcl_admin", {
      name: "pcl_admin",
      value: `some-id.${exp}.deadbeef`,
    });
    expect(await auth.isAdmin()).toBe(false);
  });

  it("isAdmin returns false when the payload is tampered with", async () => {
    const auth = await loadAuth();
    await auth.login();
    const cookie = storeRef.current.get("pcl_admin")!;
    const [, exp, signature] = cookie.value.split(".");
    storeRef.current.set("pcl_admin", {
      name: "pcl_admin",
      value: `attacker-id.${exp}.${signature}`,
    });
    expect(await auth.isAdmin()).toBe(false);
  });

  it("isAdmin returns false for an expired cookie even with a valid signature", async () => {
    const auth = await loadAuth();
    // Sign a payload whose exp is in the past using the real secret, so only
    // the expiry check can reject it.
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
    await auth.login();
    // Jump two weeks forward — past the one-week maxAge baked into `exp`.
    vi.setSystemTime(new Date("2026-01-15T00:00:00Z"));
    expect(await auth.isAdmin()).toBe(false);
    vi.useRealTimers();
  });

  it("isAdmin returns false when the cookie was signed with a different secret", async () => {
    const first = await loadAuth();
    await first.login();
    const stolen = storeRef.current.get("pcl_admin")!;

    vi.resetModules();
    process.env.COOKIE_SECRET = "b".repeat(32);
    const second = await loadAuth();
    storeRef.current.set("pcl_admin", stolen);
    expect(await second.isAdmin()).toBe(false);
  });

  it("login marks the cookie httpOnly, secure, and sameSite=lax", async () => {
    const auth = await loadAuth();
    await auth.login();
    const cookie = storeRef.current.get("pcl_admin")!;
    expect(cookie.options).toMatchObject({
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/",
    });
  });
});

describe("env validation", () => {
  it("throws when COOKIE_SECRET is unset", async () => {
    delete process.env.COOKIE_SECRET;
    const auth = await loadAuth();
    await expect(auth.login()).rejects.toThrow(/COOKIE_SECRET/);
  });

  it("throws when COOKIE_SECRET is too short", async () => {
    process.env.COOKIE_SECRET = "short";
    const auth = await loadAuth();
    await expect(auth.login()).rejects.toThrow(/at least 32 characters/);
  });
});
