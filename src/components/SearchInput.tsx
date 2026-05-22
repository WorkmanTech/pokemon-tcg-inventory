"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

const DEBOUNCE_MS = 250;

export function SearchInput({ defaultValue = "" }: { defaultValue?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const searchParamsString = searchParams.toString();
  const [value, setValue] = useState(defaultValue);

  useEffect(() => {
    const handle = setTimeout(() => {
      const next = new URLSearchParams(searchParamsString);
      const trimmed = value.trim();
      if (trimmed) next.set("search", trimmed);
      else next.delete("search");
      const nextStr = next.toString();
      if (nextStr === searchParamsString) return;
      router.replace(nextStr ? `${pathname}?${nextStr}` : pathname);
    }, DEBOUNCE_MS);
    return () => clearTimeout(handle);
  }, [value, router, pathname, searchParamsString]);

  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-muted text-xs font-medium">Search</span>
      <input
        type="search"
        name="search"
        placeholder="Search by name…"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        className="border-border bg-surface text-foreground placeholder:text-muted focus:border-accent focus:ring-accent/40 h-10 w-full rounded-md border px-3 text-sm transition-colors focus:ring-2 focus:outline-none"
      />
    </label>
  );
}
