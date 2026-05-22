import { Card } from "@heroui/react";
import {
  ArrowRight,
  Boxes,
  CalendarDays,
  Package,
  Plus,
  Sparkles,
  TrendingUp,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import {
  getInventoryCounts,
  getSalesTotals,
  getSoldHistory,
  listAllForAdmin,
  type AdminInventoryRow,
} from "@/lib/inventory";

const priceFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

const numberFormatter = new Intl.NumberFormat("en-US");

function pluralize(n: number, singular: string, plural: string): string {
  return n === 1 ? singular : plural;
}

// Relative time, server-rendered. Renders the same on the client because
// React reuses the SSR markup during hydration — a few seconds of drift
// per page view is acceptable for a dashboard.
function formatRelativeTime(date: Date): string {
  const diffMs = Date.now() - date.getTime();
  const minutes = Math.max(0, Math.floor(diffMs / 60_000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo ago`;
  return `${Math.floor(months / 12)}y ago`;
}

function StatCard({
  icon: Icon,
  label,
  value,
  sublabel,
  tone,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  sublabel: string;
  tone: "accent" | "success";
}) {
  const iconClasses =
    tone === "success"
      ? "bg-success-soft text-success"
      : "bg-accent-soft text-accent";

  return (
    <Card
      variant="default"
      className="overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
    >
      {/* Mobile: full-width compact row — icon left, label/value/sublabel stacked right. */}
      <div className="flex flex-row items-center gap-4 p-4 sm:hidden">
        <span
          className={`${iconClasses} flex h-11 w-11 shrink-0 items-center justify-center rounded-lg`}
        >
          <Icon className="h-5 w-5" aria-hidden />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-muted text-xs font-medium tracking-wide uppercase">
            {label}
          </span>
          <p className="text-foreground truncate text-2xl leading-tight font-semibold tabular-nums">
            {value}
          </p>
          <p className="text-muted truncate text-xs">{sublabel}</p>
        </div>
      </div>

      {/* sm+: vertical with label/icon header row, then big number, then sublabel. */}
      <div className="hidden flex-col gap-3 p-5 sm:flex">
        <div className="flex items-start justify-between gap-3">
          <span className="text-muted text-xs font-medium tracking-wide uppercase">
            {label}
          </span>
          <span
            className={`${iconClasses} flex h-9 w-9 shrink-0 items-center justify-center rounded-lg`}
          >
            <Icon className="h-4 w-4" aria-hidden />
          </span>
        </div>
        <p className="text-foreground text-2xl font-semibold tabular-nums lg:text-3xl">
          {value}
        </p>
        <p className="text-muted text-xs">{sublabel}</p>
      </div>
    </Card>
  );
}

function ActionCard({
  icon: Icon,
  title,
  description,
  href,
  variant = "secondary",
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  href: string;
  variant?: "primary" | "secondary";
}) {
  const iconClasses =
    variant === "primary"
      ? "bg-accent text-accent-foreground"
      : "bg-accent-soft text-accent";
  const cardClasses =
    variant === "primary"
      ? "border-accent/40 ring-1 ring-accent/10"
      : "";

  return (
    <Link href={href} className="group block focus-visible:outline-none">
      <Card
        variant="default"
        className={`flex flex-row items-center gap-3 overflow-hidden p-3 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md sm:gap-4 sm:p-5 ${cardClasses}`}
      >
        <span
          className={`${iconClasses} flex h-10 w-10 shrink-0 items-center justify-center rounded-lg sm:h-12 sm:w-12`}
        >
          <Icon className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h3 className="text-foreground text-sm font-semibold sm:text-base">
            {title}
          </h3>
          <p className="text-muted line-clamp-1 text-xs sm:line-clamp-none">
            {description}
          </p>
        </div>
        <ArrowRight
          className="text-muted h-4 w-4 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-foreground sm:h-5 sm:w-5"
          aria-hidden
        />
      </Card>
    </Link>
  );
}

function ActivityThumb({ entry }: { entry: AdminInventoryRow }) {
  const { row, card } = entry;
  return (
    <div className="bg-surface-secondary relative aspect-[5/7] w-10 shrink-0 overflow-hidden rounded-md">
      <Image
        src={row.photoUrl ?? card.imageSmall}
        alt={`${card.name} (${card.setName})`}
        fill
        sizes="2.5rem"
        className="object-contain p-0.5"
      />
    </div>
  );
}

function UploadItem({ entry }: { entry: AdminInventoryRow }) {
  const { row, card } = entry;
  const isSold = row.soldAt != null;

  return (
    <li className="flex items-center gap-3">
      <ActivityThumb entry={entry} />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <Link
          href={`/admin/inventory/${row.id}/edit`}
          className="text-foreground hover:text-accent truncate text-sm font-medium transition-colors"
        >
          {card.name}
        </Link>
        <p className="text-muted truncate text-xs">
          {card.setName} · #{card.number}
        </p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-0.5">
        <span className="text-muted text-xs">
          {formatRelativeTime(row.createdAt)}
        </span>
        {isSold && (
          <span className="bg-surface-secondary text-muted rounded px-1.5 py-0.5 text-[10px] font-medium tracking-wide uppercase">
            Sold
          </span>
        )}
      </div>
    </li>
  );
}

function SaleItem({ entry }: { entry: AdminInventoryRow }) {
  const { row, card } = entry;
  if (row.soldAt == null || row.soldPriceCents == null) return null;

  return (
    <li className="flex items-center gap-3">
      <ActivityThumb entry={entry} />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <Link
          href={`/admin/inventory/${row.id}/edit`}
          className="text-foreground hover:text-accent truncate text-sm font-medium transition-colors"
        >
          {card.name}
        </Link>
        <p className="text-muted truncate text-xs">
          {formatRelativeTime(row.soldAt)}
        </p>
      </div>
      <span className="text-foreground shrink-0 text-sm font-semibold tabular-nums">
        {priceFormatter.format(row.soldPriceCents / 100)}
      </span>
    </li>
  );
}

export default async function AdminDashboardPage() {
  const [counts, monthTotals, lifetimeTotals, recentUploads, recentSales] =
    await Promise.all([
      getInventoryCounts(),
      getSalesTotals({ preset: "this-month" }),
      getSalesTotals({ preset: "all" }),
      listAllForAdmin({ limit: 5, offset: 0 }),
      getSoldHistory({ preset: "all", limit: 5 }),
    ]);

  return (
    <div className="flex flex-col gap-6 sm:gap-8">
      <header className="flex flex-col gap-1">
        <h1 className="text-foreground text-2xl font-semibold tracking-tight sm:text-3xl">
          Dashboard
        </h1>
        <p className="text-muted text-sm">
          Snapshot of your collection, recent activity, and revenue at a glance.
        </p>
      </header>

      <section
        aria-label="At a glance"
        className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4"
      >
        <StatCard
          icon={Package}
          label="Available"
          value={numberFormatter.format(counts.available)}
          sublabel={`${pluralize(counts.available, "copy", "copies")} in stock`}
          tone="accent"
        />
        <StatCard
          icon={Sparkles}
          label="Unique cards"
          value={numberFormatter.format(counts.uniqueAvailable)}
          sublabel={`${pluralize(counts.uniqueAvailable, "card", "cards")} listed`}
          tone="accent"
        />
        <StatCard
          icon={CalendarDays}
          label="This month"
          value={priceFormatter.format(monthTotals.revenueCents / 100)}
          sublabel={`${numberFormatter.format(monthTotals.count)} ${pluralize(monthTotals.count, "sale", "sales")}`}
          tone="success"
        />
        <StatCard
          icon={Wallet}
          label="Lifetime"
          value={priceFormatter.format(lifetimeTotals.revenueCents / 100)}
          sublabel={`${numberFormatter.format(lifetimeTotals.count)} ${pluralize(lifetimeTotals.count, "sale", "sales")}`}
          tone="success"
        />
      </section>

      <section
        aria-label="Quick actions"
        className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4"
      >
        <ActionCard
          icon={Plus}
          title="Add a card"
          description="Snap a photo to identify and add to inventory."
          href="/admin/upload"
          variant="primary"
        />
        <ActionCard
          icon={Boxes}
          title="Browse inventory"
          description={`${numberFormatter.format(counts.total)} ${pluralize(counts.total, "copy", "copies")} total — edit, sell, or delete.`}
          href="/admin/inventory"
        />
        <ActionCard
          icon={TrendingUp}
          title="View sales"
          description="History, revenue totals, and period filters."
          href="/admin/sales"
        />
      </section>

      <section
        aria-label="Recent activity"
        className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-2"
      >
        <Card variant="default" className="flex flex-col gap-3 p-3 sm:gap-4 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 flex-col gap-0.5">
              <h2 className="text-foreground text-base font-semibold">
                Recent uploads
              </h2>
              <p className="text-muted text-xs">
                Latest additions to your collection.
              </p>
            </div>
            <Link
              href="/admin/inventory"
              className="text-accent shrink-0 text-xs font-medium hover:underline"
            >
              View all →
            </Link>
          </div>
          {recentUploads.rows.length === 0 ? (
            <p className="text-muted py-6 text-center text-sm">
              No inventory yet. Upload your first card to get started.
            </p>
          ) : (
            <ul className="flex flex-col gap-3">
              {recentUploads.rows.map((entry) => (
                <UploadItem key={entry.row.id} entry={entry} />
              ))}
            </ul>
          )}
        </Card>

        <Card variant="default" className="flex flex-col gap-3 p-3 sm:gap-4 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 flex-col gap-0.5">
              <h2 className="text-foreground text-base font-semibold">
                Recent sales
              </h2>
              <p className="text-muted text-xs">
                Most recent copies marked sold.
              </p>
            </div>
            <Link
              href="/admin/sales?period=all"
              className="text-accent shrink-0 text-xs font-medium hover:underline"
            >
              View all →
            </Link>
          </div>
          {recentSales.length === 0 ? (
            <p className="text-muted py-6 text-center text-sm">
              No sales yet. Mark a copy sold to track revenue.
            </p>
          ) : (
            <ul className="flex flex-col gap-3">
              {recentSales.map((entry) => (
                <SaleItem key={entry.row.id} entry={entry} />
              ))}
            </ul>
          )}
        </Card>
      </section>
    </div>
  );
}
