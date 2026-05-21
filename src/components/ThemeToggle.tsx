"use client";

import { Button } from "@heroui/react";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();

  // aria-label stays static so the SSR string matches client hydration
  // (resolvedTheme is undefined during SSR). The icon swap is CSS-driven via
  // the .dark class set by next-themes — also hydration-safe.
  return (
    <Button
      isIconOnly
      variant="ghost"
      size="sm"
      aria-label="Toggle theme"
      onPress={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
    >
      <Moon aria-hidden className="h-4 w-4 dark:hidden" />
      <Sun aria-hidden className="hidden h-4 w-4 dark:block" />
    </Button>
  );
}
