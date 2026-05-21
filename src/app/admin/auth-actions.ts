"use server";

import { redirect } from "next/navigation";

import { checkPassword, login, logout } from "@/lib/auth";

export async function loginAction(formData: FormData): Promise<void> {
  const password = formData.get("password");
  if (typeof password !== "string" || !checkPassword(password)) {
    redirect("/admin/login?error=1");
  }
  await login();
  redirect("/admin");
}

export async function logoutAction(): Promise<void> {
  await logout();
  redirect("/");
}
