import { notFound } from "next/navigation";

import { CardDetail } from "@/components/CardDetail";
import { SiteHeader } from "@/components/SiteHeader";
import { getCardDetail } from "@/lib/inventory";
import { getOrFetchCard } from "@/lib/pokemontcg";

// revalidate = 0 disables the Next render cache for this route so the lazy
// price refresh inside getOrFetchCard actually runs on every request.
export const revalidate = 0;

export default async function CardPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  // Run the lazy refresh first; it may update the cards row in place.
  const refreshed = await getOrFetchCard(id);
  if (!refreshed) notFound();

  const detail = await getCardDetail(id);
  if (!detail) notFound();

  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6 sm:py-10">
        <CardDetail entry={detail} />
      </main>
    </>
  );
}
