import "server-only";

import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { verify as verifyArgon2 } from "@node-rs/argon2";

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

function getAdminPasswordHash(): string {
  const h = process.env.ADMIN_PASSWORD_HASH;
  if (!h) throw new Error("ADMIN_PASSWORD_HASH is not set");
  return h;
}

function sign(value: string): string {
  return createHmac("sha256", getSecret()).update(value).digest("base64url");
}

function verifySignature(value: string, signature: string): boolean {
  const a = Buffer.from(signature);
  const b = Buffer.from(sign(value));
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function verifyPassword(input: string): Promise<boolean> {
  try {
    return await verifyArgon2(getAdminPasswordHash(), input);
  } catch {
    return false;
  }
}

export async function login(): Promise<void> {
  // Per-session payload: random id + Unix-epoch expiry. Each login produces
  // a different cookie value so individual sessions can be invalidated by
  // rotating COOKIE_SECRET and so a leaked cookie expires at `exp`.
  const id = randomUUID();
  const exp = Math.floor(Date.now() / 1000) + ONE_WEEK_SECONDS;
  const payload = `${id}.${exp}`;
  const signed = `${payload}.${sign(payload)}`;
  const store = await cookies();
  store.set(COOKIE_NAME, signed, {
    httpOnly: true,
    secure: true,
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
  const parts = cookie.value.split(".");
  if (parts.length !== 3) return false;
  const [id, expStr, signature] = parts;
  if (!id || !expStr || !signature) return false;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp <= Math.floor(Date.now() / 1000)) {
    return false;
  }
  return verifySignature(`${id}.${expStr}`, signature);
}
