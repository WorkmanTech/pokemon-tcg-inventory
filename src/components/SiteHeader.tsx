import { Logo } from "./Logo";
import { ThemeToggle } from "./ThemeToggle";

export function SiteHeader() {
  return (
    <header className="bg-background/70 border-separator/60 sticky top-0 z-40 w-full border-b backdrop-blur-md">
      <div className="mx-auto flex h-14 w-full max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex items-center gap-2">
          <Logo className="h-7 w-7" />
          <span className="text-foreground text-sm font-semibold tracking-tight sm:text-base">
            Pokémon Cards
          </span>
        </div>
        <ThemeToggle />
      </div>
    </header>
  );
}
