"use client";

import { Button, Card, Chip, Toast } from "@heroui/react";
import Image from "next/image";
import { useState } from "react";

import type { CardCondition } from "@/lib/schema";

import {
  persistAction,
  searchCardsAction,
  type ConfirmedPick,
  type IdentifyResultEntry,
} from "./actions";

const CONDITIONS: CardCondition[] = ["NM", "LP", "MP", "HP", "DMG"];
const MAX_CANDIDATES_SHOWN = 5;

const CONFIDENCE_COLOR: Record<
  "high" | "medium" | "low",
  "success" | "warning" | "danger"
> = {
  high: "success",
  medium: "warning",
  low: "danger",
};

type PickState = {
  candidates: IdentifyResultEntry["candidates"];
  selectedCardId: string | null;
  condition: CardCondition;
  isFoil: boolean;
  isReverseHolo: boolean;
  skip: boolean;
};

// "199/197" → "199"; "Charizard ex" → "charizard ex"
function normalize(value: string): string {
  return value.toLowerCase().trim().split("/")[0].trim();
}

function autoSelectedId(
  entry: IdentifyResultEntry,
  visible: IdentifyResultEntry["candidates"],
): string | null {
  if (entry.guess.confidence !== "high" || !entry.guess.numberGuess) return null;
  const wantedName = normalize(entry.guess.nameGuess);
  const wantedNumber = normalize(entry.guess.numberGuess);
  const matches = visible.filter(
    (c) => normalize(c.name) === wantedName && normalize(c.number) === wantedNumber,
  );
  return matches.length === 1 ? matches[0].id : null;
}

function initialPick(entry: IdentifyResultEntry): PickState {
  if (entry.candidates.length === 0) {
    return {
      candidates: [],
      selectedCardId: null,
      condition: entry.guess.conditionGuess,
      isFoil: entry.guess.isFoilGuess,
      isReverseHolo: entry.guess.isReverseHoloGuess,
      skip: true,
    };
  }
  const visible = entry.candidates.slice(0, MAX_CANDIDATES_SHOWN);
  return {
    candidates: entry.candidates,
    selectedCardId: autoSelectedId(entry, visible),
    condition: entry.guess.conditionGuess,
    isFoil: entry.guess.isFoilGuess,
    isReverseHolo: entry.guess.isReverseHoloGuess,
    skip: false,
  };
}

export type CardPickerEntry = IdentifyResultEntry & { photoUrl: string };

export function CardPicker({
  entries,
  onSaved,
}: {
  entries: CardPickerEntry[];
  onSaved: () => void;
}) {
  const [picks, setPicks] = useState<PickState[]>(() => entries.map(initialPick));
  const [pending, setPending] = useState(false);

  function updatePick(idx: number, change: Partial<PickState>) {
    setPicks((prev) => prev.map((p, i) => (i === idx ? { ...p, ...change } : p)));
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const confirmed: ConfirmedPick[] = picks
      .map((p, i) =>
        !p.skip && p.selectedCardId
          ? {
              cardId: p.selectedCardId,
              condition: p.condition,
              isFoil: p.isFoil,
              isReverseHolo: p.isReverseHolo,
              photoUrl: entries[i].photoUrl,
            }
          : null,
      )
      .filter((c): c is ConfirmedPick => c !== null);
    setPending(true);
    try {
      const result = await persistAction(confirmed);
      if ("error" in result) {
        Toast.toast.danger(`Save failed: ${result.error}`);
        return;
      }
      Toast.toast.success(
        `Saved ${result.saved} ${result.saved === 1 ? "card" : "cards"}`,
      );
      onSaved();
    } finally {
      setPending(false);
    }
  }

  const confirmableCount = picks.filter((p) => !p.skip && p.selectedCardId).length;

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      {entries.map((entry, idx) => (
        <PickRow
          key={idx}
          rowIndex={idx}
          guess={entry.guess}
          state={picks[idx]}
          onChange={(change) => updatePick(idx, change)}
        />
      ))}
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="submit"
          variant="primary"
          isDisabled={pending || confirmableCount === 0}
        >
          {pending
            ? "Saving…"
            : `Save ${confirmableCount} ${confirmableCount === 1 ? "card" : "cards"}`}
        </Button>
      </div>
    </form>
  );
}

function PickRow({
  rowIndex,
  guess,
  state,
  onChange,
}: {
  rowIndex: number;
  guess: IdentifyResultEntry["guess"];
  state: PickState;
  onChange: (change: Partial<PickState>) => void;
}) {
  const candidates = state.candidates.slice(0, MAX_CANDIDATES_SHOWN);
  const noCandidates = state.candidates.length === 0;

  return (
    <Card variant="default" className="flex flex-col gap-3 p-4">
      <header className="flex items-start justify-between gap-2">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-foreground text-base font-semibold">{guess.nameGuess}</h2>
          <p className="text-muted text-xs">
            {guess.setHint ?? "set unknown"} · #{guess.numberGuess ?? "?"}
          </p>
        </div>
        <Chip color={CONFIDENCE_COLOR[guess.confidence]} variant="soft" size="sm">
          {guess.confidence}
        </Chip>
      </header>

      {noCandidates ? (
        <p className="text-danger text-sm">
          Couldn&apos;t match &ldquo;{guess.nameGuess}&rdquo; in the catalog — search
          manually below or skip this card.
        </p>
      ) : (
        <>
          <fieldset
            className={`flex flex-wrap gap-2 ${state.skip ? "pointer-events-none opacity-50" : ""}`}
          >
            <legend className="sr-only">Choose matching card</legend>
            {candidates.map((cand) => {
              const selected = state.selectedCardId === cand.id;
              return (
                <label
                  key={cand.id}
                  className={`bg-surface-secondary relative flex w-24 cursor-pointer flex-col gap-1 overflow-hidden rounded-lg border p-1 text-left transition-colors ${
                    selected
                      ? "border-accent ring-accent ring-2"
                      : "border-border hover:border-accent"
                  }`}
                >
                  <input
                    type="radio"
                    name={`pick-${rowIndex}`}
                    checked={selected}
                    onChange={() => onChange({ selectedCardId: cand.id })}
                    className="sr-only"
                  />
                  <div className="bg-surface relative aspect-[5/7] w-full overflow-hidden rounded">
                    <Image
                      src={cand.images.small}
                      alt={`${cand.name} (${cand.set.name})`}
                      fill
                      sizes="6rem"
                      className="object-contain"
                    />
                  </div>
                  <span className="text-foreground line-clamp-1 px-1 text-[10px] font-medium">
                    {cand.name}
                  </span>
                  <span className="text-muted line-clamp-1 px-1 text-[10px]">
                    {cand.set.name} · #{cand.number}
                  </span>
                </label>
              );
            })}
          </fieldset>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-muted text-xs">Condition</span>
              <select
                value={state.condition}
                onChange={(e) => onChange({ condition: e.target.value as CardCondition })}
                disabled={state.skip}
                className="bg-surface border-border text-foreground focus:ring-accent rounded-md border px-2 py-1.5 text-sm focus:ring-2 focus:outline-none disabled:opacity-50"
              >
                {CONDITIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={state.isFoil}
                onChange={(e) => onChange({ isFoil: e.target.checked })}
                disabled={state.skip}
                className="border-border h-4 w-4 rounded"
              />
              <span className="text-foreground">Foil</span>
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={state.isReverseHolo}
                onChange={(e) => onChange({ isReverseHolo: e.target.checked })}
                disabled={state.skip}
                className="border-border h-4 w-4 rounded"
              />
              <span className="text-foreground">Reverse holo</span>
            </label>
          </div>
        </>
      )}

      <ManualSearch
        defaults={{
          name: guess.nameGuess,
          setHint: guess.setHint ?? "",
          number: guess.numberGuess ?? "",
        }}
        onResults={(candidates) =>
          onChange({
            candidates,
            selectedCardId: null,
            skip: candidates.length === 0 ? true : false,
          })
        }
      />

      <label className="text-muted flex items-center gap-2 text-xs">
        <input
          type="checkbox"
          checked={state.skip}
          onChange={(e) => onChange({ skip: e.target.checked })}
          disabled={noCandidates}
          className="border-border h-4 w-4 rounded disabled:opacity-50"
        />
        <span>Skip this card</span>
      </label>
    </Card>
  );
}

function ManualSearch({
  defaults,
  onResults,
}: {
  defaults: { name: string; setHint: string; number: string };
  onResults: (candidates: IdentifyResultEntry["candidates"]) => void;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(defaults.name);
  const [setHint, setSetHint] = useState(defaults.setHint);
  const [number, setNumber] = useState(defaults.number);
  const [error, setError] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="text-accent self-start text-xs underline-offset-2 hover:underline"
      >
        Wrong set? Search manually
      </button>
    );
  }

  async function run() {
    setError(null);
    setSearching(true);
    try {
      const result = await searchCardsAction({ name, setHint, number });
      if ("error" in result) {
        setError(result.error);
        return;
      }
      if (result.candidates.length === 0) {
        setError("No matches — try a different name or set");
        return;
      }
      onResults(result.candidates);
      setOpen(false);
    } finally {
      setSearching(false);
    }
  }

  return (
    <div className="border-border bg-surface-secondary flex flex-col gap-2 rounded-lg border p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-muted text-xs font-medium">Search pokemontcg.io</span>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="text-muted text-xs hover:underline"
        >
          Cancel
        </button>
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <label className="flex flex-col gap-1 text-xs">
          <span className="text-muted">Name</span>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Charizard"
            className="bg-surface border-border text-foreground focus:ring-accent rounded-md border px-2 py-1.5 text-sm focus:ring-2 focus:outline-none"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs">
          <span className="text-muted">Set</span>
          <input
            type="text"
            value={setHint}
            onChange={(e) => setSetHint(e.target.value)}
            placeholder="Base Set"
            className="bg-surface border-border text-foreground focus:ring-accent rounded-md border px-2 py-1.5 text-sm focus:ring-2 focus:outline-none"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs">
          <span className="text-muted">Number</span>
          <input
            type="text"
            value={number}
            onChange={(e) => setNumber(e.target.value)}
            placeholder="4"
            className="bg-surface border-border text-foreground focus:ring-accent rounded-md border px-2 py-1.5 text-sm focus:ring-2 focus:outline-none"
          />
        </label>
      </div>
      {error && <p className="text-danger text-xs">{error}</p>}
      <Button
        type="button"
        variant="secondary"
        size="sm"
        isDisabled={searching}
        onPress={() => void run()}
        className="self-start"
      >
        {searching ? "Searching…" : "Search"}
      </Button>
    </div>
  );
}
