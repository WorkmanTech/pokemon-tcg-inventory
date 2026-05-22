import Link from "next/link";

import { SiteHeader } from "@/components/SiteHeader";

export default function CardNotFound() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col items-center justify-center gap-3 px-4 py-16 text-center sm:px-6 sm:py-24">
        <h1 className="text-foreground text-2xl font-semibold tracking-tight sm:text-3xl">
          Card not available
        </h1>
        <p className="text-muted text-sm">
          This card isn&apos;t in the catalog right now. It may have sold out, or the link may be
          wrong.
        </p>
        <Link
          href="/"
          className="text-muted hover:text-foreground text-sm underline-offset-4 transition-colors hover:underline"
        >
          ← Back to catalog
        </Link>
      </main>
    </>
  );
}
