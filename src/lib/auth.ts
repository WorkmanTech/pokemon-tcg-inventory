import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const COOKIE_NAME = "pcl_admin";
const ONE_WEEK_SECONDS = 60 * 60 * 24 * 7;

function getSecret(): string {
  const s = process.env.COOKIE_SECRET;
  if (!s) throw new Error("COOKIE_SECRET is not set");
  if (s.length < 32) {
    throw new Error("COOKIE_SECRET must be at least 32 characters");
  }
  return s;
}

function getAdminPassword(): string {
  const p = process.env.ADMIN_PASSWORD;
  if (!p) throw new Error("ADMIN_PASSWORD is not set");
  return p;
}

function sign(value: string): string {
  return createHmac("sha256", getSecret()).update(value).digest("base64url");
}

function verifySignature(value: string, signature: string): boolean {
  const a = Buffer.from(signature);
  const b = Buffer.from(sign(value));
  return a.length === b.length && timingSafeEqual(a, b);
}

export function checkPassword(input: string): boolean {
  const expected = Buffer.from(getAdminPassword());
  const actual = Buffer.from(input);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export async function login(): Promise<void> {
  // Cookie payload is a fixed token + HMAC. A leaked COOKIE_SECRET would
  // allow forgery, but the password is still required to ever obtain one.
  const token = "admin";
  const signed = `${token}.${sign(token)}`;
  const store = await cookies();
  store.set(COOKIE_NAME, signed, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: ONE_WEEK_SECONDS,
  });
}

export async function logout(): Promise<void> {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}

export async function isAdmin(): Promise<boolean> {
  const store = await cookies();
  const cookie = store.get(COOKIE_NAME);
  if (!cookie?.value) return false;
  const [token, signature] = cookie.value.split(".");
  if (!token || !signature) return false;
  return verifySignature(token, signature);
}
