"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search } from "lucide-react";

const DEBOUNCE_MS = 250;

export function SearchInput({
  defaultValue = "",
  id,
}: {
  defaultValue?: string;
  id?: string;
}) {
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
    <div className="relative">
      <Search
        aria-hidden
        className="text-muted pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
      />
      <input
        id={id}
        type="search"
        name="search"
        placeholder="Search by name…"
        aria-label={id ? undefined : "Search by name"}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        className="border-border bg-surface text-foreground placeholder:text-muted focus:border-accent focus:ring-accent/40 h-10 w-full rounded-md border pr-3 pl-9 text-sm transition-colors focus:ring-2 focus:outline-none"
      />
    </div>
  );
}
