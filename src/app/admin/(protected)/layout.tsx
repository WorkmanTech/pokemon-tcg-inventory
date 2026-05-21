import { Button } from "@heroui/react";
import { redirect } from "next/navigation";

import { isAdmin } from "@/lib/auth";

import { logoutAction } from "../auth-actions";

export default async function ProtectedAdminLayout({ children }: { children: React.ReactNode }) {
  if (!(await isAdmin())) {
    redirect("/admin/login");
  }

  return (
    <>
      <header className="bg-background/70 border-separator/60 sticky top-0 z-40 w-full border-b backdrop-blur-md">
        <div className="mx-auto flex h-14 w-full max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <span className="text-foreground text-sm font-semibold tracking-tight sm:text-base">
            Pokémon Cards · Admin
          </span>
          <form action={logoutAction}>
            <Button type="submit" variant="ghost" size="sm">
              Logout
            </Button>
          </form>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6 sm:py-10">
        {children}
      </main>
    </>
  );
}
