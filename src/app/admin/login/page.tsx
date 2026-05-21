import { Button, Input } from "@heroui/react";
import { redirect } from "next/navigation";

import { isAdmin } from "@/lib/auth";

import { loginAction } from "../auth-actions";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  if (await isAdmin()) {
    redirect("/admin");
  }

  const { error } = await searchParams;

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 px-4 py-10 sm:px-6 sm:py-16">
      <header className="flex flex-col gap-1">
        <h1 className="text-foreground text-2xl font-semibold tracking-tight sm:text-3xl">
          Admin sign in
        </h1>
        <p className="text-muted text-sm">Enter the admin password to continue.</p>
      </header>
      <form action={loginAction} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="password" className="text-foreground text-sm font-medium">
            Password
          </label>
          <Input
            id="password"
            type="password"
            name="password"
            autoComplete="current-password"
            required
            autoFocus
          />
        </div>
        {error === "1" ? (
          <p role="alert" className="text-danger text-sm">
            Incorrect password. Try again.
          </p>
        ) : null}
        <Button type="submit" variant="primary">
          Sign in
        </Button>
      </form>
    </main>
  );
}
