"use client";

import { useSyncExternalStore } from "react";

const datetimeUtc = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

const dateUtc = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeZone: "UTC",
});

function formatUtc(date: Date, format: "date" | "datetime"): string {
  return format === "datetime" ? datetimeUtc.format(date) : dateUtc.format(date);
}

function formatLocal(date: Date, format: "date" | "datetime"): string {
  const options: Intl.DateTimeFormatOptions =
    format === "datetime"
      ? { dateStyle: "medium", timeStyle: "short" }
      : { dateStyle: "medium" };
  return new Intl.DateTimeFormat(undefined, options).format(date);
}

const subscribe = () => () => {};

export function LocalDateTime({
  iso,
  format = "datetime",
}: {
  iso: string;
  format?: "date" | "datetime";
}) {
  const text = useSyncExternalStore(
    subscribe,
    () => formatLocal(new Date(iso), format),
    () => formatUtc(new Date(iso), format),
  );

  return (
    <time dateTime={iso} suppressHydrationWarning>
      {text}
    </time>
  );
}
