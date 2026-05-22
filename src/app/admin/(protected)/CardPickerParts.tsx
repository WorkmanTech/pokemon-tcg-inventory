"use client";

import Image from "next/image";

import type { PokemonTcgApiCard } from "@/lib/pokemontcg";
import type { CardCondition } from "@/lib/schema";

export const CONDITIONS: CardCondition[] = ["NM", "LP", "MP", "HP", "DMG"];
export const MAX_CANDIDATES_SHOWN = 5;

export function CandidateGrid({
  candidates,
  selectedId,
  name,
  onChange,
  disabled = false,
}: {
  candidates: PokemonTcgApiCard[];
  selectedId: string | null;
  name: string;
  onChange: (id: string) => void;
  disabled?: boolean;
}) {
  const visible = candidates.slice(0, MAX_CANDIDATES_SHOWN);
  return (
    <fieldset
      className={`flex flex-wrap gap-2 ${disabled ? "pointer-events-none opacity-50" : ""}`}
    >
      <legend className="sr-only">Choose matching card</legend>
      {visible.map((cand) => {
        const selected = selectedId === cand.id;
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
              name={name}
              checked={selected}
              onChange={() => onChange(cand.id)}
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
  );
}

export function VariantControls({
  condition,
  isFoil,
  isReverseHolo,
  disabled = false,
  onChange,
}: {
  condition: CardCondition;
  isFoil: boolean;
  isReverseHolo: boolean;
  disabled?: boolean;
  onChange: (change: {
    condition?: CardCondition;
    isFoil?: boolean;
    isReverseHolo?: boolean;
  }) => void;
}) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <label className="flex flex-col gap-1 text-sm">
        <span className="text-muted text-xs">Condition</span>
        <select
          value={condition}
          onChange={(e) => onChange({ condition: e.target.value as CardCondition })}
          disabled={disabled}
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
          checked={isFoil}
          onChange={(e) => onChange({ isFoil: e.target.checked })}
          disabled={disabled}
          className="border-border h-4 w-4 rounded"
        />
        <span className="text-foreground">Foil</span>
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={isReverseHolo}
          onChange={(e) => onChange({ isReverseHolo: e.target.checked })}
          disabled={disabled}
          className="border-border h-4 w-4 rounded"
        />
        <span className="text-foreground">Reverse holo</span>
      </label>
    </div>
  );
}
