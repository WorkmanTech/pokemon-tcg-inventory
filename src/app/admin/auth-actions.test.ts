import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { authMock, navMock } = vi.hoisted(() => ({
  authMock: {
    verifyPassword: vi.fn(async () => false),
    login: vi.fn(async () => {}),
    logout: vi.fn(async () => {}),
  },
  navMock: {
    redirect: vi.fn((url: string) => {
      throw new Error(`redirect:${url}`);
    }),
  },
}));

vi.mock("@/lib/auth", () => authMock);
vi.mock("next/navigation", () => navMock);

import { loginAction, logoutAction } from "./auth-actions";

function fd(entries: Record<string, string>): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries(entries)) f.set(k, v);
  return f;
}

async function captureRedirect(promise: Promise<void>): Promise<string> {
  try {
    await promise;
    throw new Error("expected redirect");
  } catch (e) {
    const msg = (e as Error).message;
    if (!msg.startsWith("redirect:")) throw e;
    return msg.slice("redirect:".length);
  }
}

beforeEach(() => {
  authMock.verifyPassword.mockReset();
  authMock.verifyPassword.mockResolvedValue(false);
  authMock.login.mockClear();
  authMock.logout.mockClear();
  navMock.redirect.mockClear();
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("loginAction", () => {
  it("redirects with ?error=1 when no password is submitted", async () => {
    expect(await captureRedirect(loginAction(fd({})))).toBe("/admin/login?error=1");
    expect(authMock.login).not.toHaveBeenCalled();
  });

  it("redirects with ?error=1 when the password is wrong", async () => {
    authMock.verifyPassword.mockResolvedValueOnce(false);
    expect(await captureRedirect(loginAction(fd({ password: "wrong" })))).toBe(
      "/admin/login?error=1",
    );
    expect(authMock.login).not.toHaveBeenCalled();
  });

  it("redirects with ?error=1 without hashing when the password is over the length cap", async () => {
    expect(await captureRedirect(loginAction(fd({ password: "x".repeat(1025) })))).toBe(
      "/admin/login?error=1",
    );
    expect(authMock.verifyPassword).not.toHaveBeenCalled();
    expect(authMock.login).not.toHaveBeenCalled();
  });

  it("calls login() then redirects to /admin on the happy path", async () => {
    authMock.verifyPassword.mockResolvedValueOnce(true);
    expect(await captureRedirect(loginAction(fd({ password: "hunter2" })))).toBe("/admin");
    expect(authMock.login).toHaveBeenCalledOnce();
  });
});

describe("logoutAction", () => {
  it("calls logout() and redirects home", async () => {
    expect(await captureRedirect(logoutAction())).toBe("/");
    expect(authMock.logout).toHaveBeenCalledOnce();
  });
});
