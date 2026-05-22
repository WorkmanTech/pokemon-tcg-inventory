"use client";

import { Button, Card, Toast } from "@heroui/react";
import { upload } from "@vercel/blob/client";
import { Image as ImageIcon, Search, X } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";

import type { PokemonTcgApiCard } from "@/lib/pokemontcg";
import type { CardCondition } from "@/lib/schema";

import { CandidateGrid, VariantControls } from "../../CardPickerParts";
import { searchCardsAction } from "../../upload/actions";
import { addManualAction } from "./actions";

type SearchState =
  | { status: "idle" }
  | { status: "searching" }
  | { status: "error"; message: string }
  | { status: "candidates"; candidates: PokemonTcgApiCard[] };

type PhotoState =
  | { status: "none" }
  | { status: "processing" }
  | { status: "ready"; url: string }
  | { status: "error"; message: string };

const MAX_LONG_EDGE_PX = 1600;
const JPEG_QUALITY = 0.85;

async function resizeToJpeg(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const longEdge = Math.max(bitmap.width, bitmap.height);
  const scale = longEdge > MAX_LONG_EDGE_PX ? MAX_LONG_EDGE_PX / longEdge : 1;
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Failed to acquire 2D context");
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Canvas toBlob failed"))),
      "image/jpeg",
      JPEG_QUALITY,
    );
  });
}

export function AddCardForm() {
  const router = useRouter();

  const [nameInput, setNameInput] = useState("");
  const [setInput, setSetInput] = useState("");
  const [numberInput, setNumberInput] = useState("");

  const [search, setSearch] = useState<SearchState>({ status: "idle" });

  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [condition, setCondition] = useState<CardCondition>("NM");
  const [isFoil, setIsFoil] = useState(false);
  const [isReverseHolo, setIsReverseHolo] = useState(false);

  const [photo, setPhoto] = useState<PhotoState>({ status: "none" });
  const [saving, setSaving] = useState(false);

  function resetMatch() {
    setSelectedCardId(null);
  }

  async function runSearch() {
    const name = nameInput.trim();
    const setHint = setInput.trim();
    const number = numberInput.trim();
    if (!name && !setHint && !number) {
      setSearch({ status: "error", message: "Enter a name, set, or number." });
      return;
    }
    setSearch({ status: "searching" });
    resetMatch();
    const result = await searchCardsAction({
      name: name || undefined,
      setHint: setHint || undefined,
      number: number || undefined,
    });
    if ("error" in result) {
      setSearch({ status: "error", message: result.error });
      return;
    }
    if (result.candidates.length === 0) {
      setSearch({
        status: "error",
        message: "No matches — try a different name, set, or number.",
      });
      return;
    }
    setSearch({ status: "candidates", candidates: result.candidates });
  }

  async function handlePhotoFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setPhoto({ status: "processing" });
    try {
      const blob = await resizeToJpeg(file);
      const filename = `card-manual-${Date.now()}.jpg`;
      const uploaded = await upload(filename, blob, {
        access: "public",
        handleUploadUrl: "/api/admin/blob-upload-token",
        contentType: "image/jpeg",
      });
      setPhoto({ status: "ready", url: uploaded.url });
    } catch (err) {
      setPhoto({
        status: "error",
        message: err instanceof Error ? err.message : "Photo upload failed",
      });
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedCardId) return;
    setSaving(true);
    try {
      const result = await addManualAction({
        cardId: selectedCardId,
        condition,
        isFoil,
        isReverseHolo,
        photoUrl: photo.status === "ready" ? photo.url : null,
      });
      if ("error" in result) {
        Toast.toast.danger(`Save failed: ${result.error}`);
        return;
      }
      Toast.toast.success("Card added");
      router.push("/admin/inventory");
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  const isSearching = search.status === "searching";
  const candidates =
    search.status === "candidates" ? search.candidates : null;

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <Card variant="default" className="flex flex-col gap-4 p-4 sm:p-6">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Field label="Name">
            <input
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="Charizard"
              className="bg-surface border-border text-foreground focus:ring-accent rounded-md border px-3 py-2 text-sm focus:ring-2 focus:outline-none"
            />
          </Field>
          <Field label="Set">
            <input
              type="text"
              value={setInput}
              onChange={(e) => setSetInput(e.target.value)}
              placeholder="Base Set"
              className="bg-surface border-border text-foreground focus:ring-accent rounded-md border px-3 py-2 text-sm focus:ring-2 focus:outline-none"
            />
          </Field>
          <Field label="Number">
            <input
              type="text"
              value={numberInput}
              onChange={(e) => setNumberInput(e.target.value)}
              placeholder="4"
              className="bg-surface border-border text-foreground focus:ring-accent rounded-md border px-3 py-2 text-sm focus:ring-2 focus:outline-none"
            />
          </Field>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <Button
            type="button"
            variant="primary"
            isDisabled={isSearching}
            onPress={() => void runSearch()}
          >
            <Search className="h-4 w-4" aria-hidden />
            {isSearching ? "Searching…" : "Search catalog"}
          </Button>
          {search.status === "error" && (
            <p className="text-danger text-sm">{search.message}</p>
          )}
        </div>
      </Card>

      {candidates && (
        <Card variant="default" className="flex flex-col gap-4 p-4 sm:p-6">
          <div className="flex flex-col gap-1">
            <h2 className="text-foreground text-base font-semibold">
              Choose the matching card
            </h2>
            <p className="text-muted text-xs">
              Showing {Math.min(candidates.length, 5)} of {candidates.length}{" "}
              {candidates.length === 1 ? "result" : "results"} — most-recent set first.
            </p>
          </div>
          <CandidateGrid
            candidates={candidates}
            selectedId={selectedCardId}
            name="manual-pick"
            onChange={setSelectedCardId}
          />
          <VariantControls
            condition={condition}
            isFoil={isFoil}
            isReverseHolo={isReverseHolo}
            disabled={selectedCardId == null}
            onChange={(change) => {
              if (change.condition !== undefined) setCondition(change.condition);
              if (change.isFoil !== undefined) setIsFoil(change.isFoil);
              if (change.isReverseHolo !== undefined)
                setIsReverseHolo(change.isReverseHolo);
            }}
          />
          <PhotoUpload
            photo={photo}
            disabled={selectedCardId == null}
            onChange={handlePhotoFile}
            onRemove={() => setPhoto({ status: "none" })}
          />
        </Card>
      )}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button
          type="button"
          variant="ghost"
          onPress={() => router.push("/admin/inventory")}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          variant="primary"
          isDisabled={
            saving || !selectedCardId || photo.status === "processing"
          }
        >
          {saving ? "Saving…" : "Add to inventory"}
        </Button>
      </div>
    </form>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-foreground text-sm font-medium">{label}</span>
      {children}
    </label>
  );
}

function PhotoUpload({
  photo,
  disabled,
  onChange,
  onRemove,
}: {
  photo: PhotoState;
  disabled: boolean;
  onChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onRemove: () => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-foreground text-sm font-medium">
          Photo <span className="text-muted font-normal">(optional)</span>
        </span>
        <span className="text-muted text-xs">
          Skip to use the official card art.
        </span>
      </div>

      {photo.status === "ready" ? (
        <div className="border-border bg-surface-secondary flex items-center gap-3 rounded-lg border p-2">
          <div className="bg-surface relative aspect-[5/7] w-12 shrink-0 overflow-hidden rounded">
            <Image
              src={photo.url}
              alt="Uploaded photo"
              fill
              sizes="3rem"
              className="object-contain"
            />
          </div>
          <div className="text-muted min-w-0 flex-1 truncate text-xs">
            Photo uploaded.
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onPress={onRemove}
            aria-label="Remove photo"
          >
            <X className="h-4 w-4" aria-hidden />
          </Button>
        </div>
      ) : (
        <label
          className={`bg-surface border-border text-foreground hover:bg-surface-secondary focus-within:ring-accent inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border px-4 py-3 text-sm font-medium transition-colors focus-within:ring-2 focus-within:ring-offset-2 sm:w-auto ${
            disabled || photo.status === "processing"
              ? "pointer-events-none opacity-60"
              : ""
          }`}
        >
          <ImageIcon className="h-4 w-4" aria-hidden />
          {photo.status === "processing" ? "Uploading…" : "Add a photo"}
          <input
            type="file"
            accept="image/*"
            onChange={onChange}
            disabled={disabled || photo.status === "processing"}
            className="sr-only"
          />
        </label>
      )}

      {photo.status === "error" && (
        <p className="text-danger text-xs">{photo.message}</p>
      )}
    </div>
  );
}
