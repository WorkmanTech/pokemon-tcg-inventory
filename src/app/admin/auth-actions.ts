"use server";

import { redirect } from "next/navigation";

import { login, logout, verifyPassword } from "@/lib/auth";

const MAX_PASSWORD_LENGTH = 1024;

export async function loginAction(formData: FormData): Promise<void> {
  const password = formData.get("password");
  if (typeof password !== "string" || password.length > MAX_PASSWORD_LENGTH) {
    redirect("/admin/login?error=1");
  }
  if (!(await verifyPassword(password))) {
    redirect("/admin/login?error=1");
  }
  await login();
  redirect("/admin");
}

export async function logoutAction(): Promise<void> {
  await logout();
  redirect("/");
}
