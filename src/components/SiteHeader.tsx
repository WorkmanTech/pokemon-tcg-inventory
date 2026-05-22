import { Button } from "@heroui/react";
import Link from "next/link";

import { logoutAction } from "@/app/admin/auth-actions";

import { AdminNav } from "./AdminNav";
import { Logo } from "./Logo";
import { MobileNav } from "./MobileNav";
import { ThemeToggle } from "./ThemeToggle";

export function SiteHeader({
  isAdmin = false,
  adminArea = false,
}: {
  isAdmin?: boolean;
  adminArea?: boolean;
}) {
  return (
    <header className="bg-background/70 border-separator/60 sticky top-0 z-40 w-full border-b backdrop-blur-md">
      <div className="mx-auto flex h-14 w-full max-w-7xl items-center gap-3 px-4 sm:px-6">
        <Link href="/" className="flex min-w-0 items-center gap-2">
          <Logo className="h-7 w-7 shrink-0" />
          <span className="text-foreground truncate text-sm font-semibold tracking-tight whitespace-nowrap sm:text-base">
            Pokémon Cards{adminArea ? " · Admin" : ""}
          </span>
        </Link>
        <div className="ml-auto flex items-center gap-2">
          {isAdmin && (
            <div className="hidden sm:flex">
              <AdminNav />
            </div>
          )}
          {isAdmin && (
            <form action={logoutAction} className="hidden sm:block">
              <Button type="submit" variant="ghost" size="sm">
                Logout
              </Button>
            </form>
          )}
          <ThemeToggle />
          {isAdmin && (
            <div className="sm:hidden">
              <MobileNav />
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
