"use client";

import { Button } from "@heroui/react";
import { upload } from "@vercel/blob/client";
import { useState } from "react";

import type { CardBbox } from "@/lib/claude";

import { CardPicker, type CardPickerEntry } from "./CardPicker";
import { identifyAction, type IdentifyResultEntry } from "./actions";

type PreparedFile = { blob: Blob; filename: string };

type UploadState =
  | { status: "idle" }
  | { status: "resizing" }
  | { status: "uploading"; progress: number; prepared: PreparedFile }
  | { status: "uploadError"; prepared: PreparedFile; message: string }
  | { status: "identifying"; sourceUrl: string; prepared: PreparedFile }
  | {
      status: "identifyError";
      sourceUrl: string;
      prepared: PreparedFile;
      message: string;
    }
  | { status: "identifiedEmpty"; sourceUrl: string }
  | {
      status: "cropping";
      sourceUrl: string;
      prepared: PreparedFile;
      results: IdentifyResultEntry[];
    }
  | {
      status: "cropError";
      sourceUrl: string;
      prepared: PreparedFile;
      results: IdentifyResultEntry[];
      message: string;
    }
  | { status: "picking"; entries: CardPickerEntry[] }
  | { status: "error"; message: string };

const MAX_LONG_EDGE_PX = 1600;
const JPEG_QUALITY = 0.85;
const CROP_INSET_PAD = 0.02; // expand each bbox by 2% on every side before cropping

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

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

async function cropBitmapToJpeg(bitmap: ImageBitmap, bbox: CardBbox): Promise<Blob> {
  const W = bitmap.width;
  const H = bitmap.height;
  const padW = bbox.width * CROP_INSET_PAD;
  const padH = bbox.height * CROP_INSET_PAD;
  const nx = clamp01(bbox.x - padW);
  const ny = clamp01(bbox.y - padH);
  const nw = clamp01(bbox.width + 2 * padW);
  const nh = clamp01(bbox.height + 2 * padH);
  const sx = Math.round(nx * W);
  const sy = Math.round(ny * H);
  const sw = Math.max(1, Math.min(W - sx, Math.round(nw * W)));
  const sh = Math.max(1, Math.min(H - sy, Math.round(nh * H)));
  const canvas = document.createElement("canvas");
  canvas.width = sw;
  canvas.height = sh;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Failed to acquire 2D context");
  ctx.drawImage(bitmap, sx, sy, sw, sh, 0, 0, sw, sh);
  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Canvas toBlob failed"))),
      "image/jpeg",
      JPEG_QUALITY,
    );
  });
}

async function uploadBlob(filename: string, blob: Blob): Promise<string> {
  const result = await upload(filename, blob, {
    access: "public",
    handleUploadUrl: "/api/admin/blob-upload-token",
    contentType: "image/jpeg",
  });
  return result.url;
}

export function UploadForm() {
  const [state, setState] = useState<UploadState>({ status: "idle" });

  async function runCrop(
    sourceUrl: string,
    prepared: PreparedFile,
    results: IdentifyResultEntry[],
  ) {
    setState({ status: "cropping", sourceUrl, prepared, results });
    let bitmap: ImageBitmap | null = null;
    try {
      bitmap = await createImageBitmap(prepared.blob);
      const baseName = prepared.filename.replace(/\.jpg$/i, "");
      const urls = await Promise.all(
        results.map(async (entry, i) => {
          const cropBlob = await cropBitmapToJpeg(bitmap as ImageBitmap, entry.guess.bbox);
          return await uploadBlob(`${baseName}-${i + 1}.jpg`, cropBlob);
        }),
      );
      const entries: CardPickerEntry[] = results.map((entry, i) => ({
        ...entry,
        photoUrl: urls[i],
      }));
      setState({ status: "picking", entries });
    } catch (err) {
      setState({
        status: "cropError",
        sourceUrl,
        prepared,
        results,
        message: err instanceof Error ? err.message : "Cropping failed",
      });
    } finally {
      bitmap?.close();
    }
  }

  async function runIdentify(sourceUrl: string, prepared: PreparedFile) {
    setState({ status: "identifying", sourceUrl, prepared });
    const result = await identifyAction(sourceUrl);
    if ("error" in result) {
      setState({ status: "identifyError", sourceUrl, prepared, message: result.error });
    } else if (result.results.length === 0) {
      setState({ status: "identifiedEmpty", sourceUrl });
    } else {
      await runCrop(sourceUrl, prepared, result.results);
    }
  }

  async function runUpload(prepared: PreparedFile) {
    try {
      setState({ status: "uploading", progress: 0, prepared });
      const blob = await upload(prepared.filename, prepared.blob, {
        access: "public",
        handleUploadUrl: "/api/admin/blob-upload-token",
        contentType: "image/jpeg",
        onUploadProgress: ({ percentage }) => {
          setState({ status: "uploading", progress: percentage, prepared });
        },
      });
      await runIdentify(blob.url, prepared);
    } catch (err) {
      setState({
        status: "uploadError",
        prepared,
        message: err instanceof Error ? err.message : "Upload failed",
      });
    }
  }

  async function handleFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      setState({ status: "resizing" });
      const blob = await resizeToJpeg(file);
      const filename = `card-${Date.now()}.jpg`;
      await runUpload({ blob, filename });
    } catch (err) {
      setState({
        status: "error",
        message: err instanceof Error ? err.message : "Failed to prepare image",
      });
    }
  }

  const busy =
    state.status === "resizing" ||
    state.status === "uploading" ||
    state.status === "identifying" ||
    state.status === "cropping";

  return (
    <div className="flex flex-col gap-4">
      <label
        className={`bg-surface border-border text-foreground hover:bg-surface-secondary focus-within:ring-accent inline-flex w-full cursor-pointer items-center justify-center rounded-lg border px-4 py-6 text-sm font-medium transition-colors focus-within:ring-2 focus-within:ring-offset-2 sm:w-auto ${
          busy ? "pointer-events-none opacity-60" : ""
        }`}
      >
        {busy ? "Working…" : "Take a photo"}
        <input
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleFile}
          disabled={busy}
          className="sr-only"
        />
      </label>

      {state.status === "resizing" && <p className="text-muted text-sm">Resizing…</p>}

      {state.status === "uploading" && (
        <p className="text-muted text-sm">Uploading… {state.progress}%</p>
      )}

      {state.status === "identifying" && (
        <p className="text-muted text-sm">Identifying…</p>
      )}

      {state.status === "cropping" && (
        <p className="text-muted text-sm">
          Preparing card images ({state.results.length})…
        </p>
      )}

      {state.status === "uploadError" && (
        <div className="flex flex-col gap-2">
          <p className="text-danger text-sm">Upload failed: {state.message}</p>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onPress={() => void runUpload(state.prepared)}
          >
            Retry upload
          </Button>
        </div>
      )}

      {state.status === "identifyError" && (
        <div className="flex flex-col gap-2">
          <p className="text-danger text-sm">Identify failed: {state.message}</p>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onPress={() => void runIdentify(state.sourceUrl, state.prepared)}
          >
            Try again
          </Button>
        </div>
      )}

      {state.status === "identifiedEmpty" && (
        <p className="text-muted text-sm">No Pokémon cards detected in this photo.</p>
      )}

      {state.status === "cropError" && (
        <div className="flex flex-col gap-2">
          <p className="text-danger text-sm">
            Failed to prepare per-card images: {state.message}
          </p>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onPress={() =>
              void runCrop(state.sourceUrl, state.prepared, state.results)
            }
          >
            Try again
          </Button>
        </div>
      )}

      {state.status === "picking" && (
        <CardPicker
          entries={state.entries}
          onSaved={() => setState({ status: "idle" })}
        />
      )}

      {state.status === "error" && <p className="text-danger text-sm">{state.message}</p>}
    </div>
  );
}
