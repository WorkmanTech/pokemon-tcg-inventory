"use client";

import { Button } from "@heroui/react";
import { upload } from "@vercel/blob/client";
import { useState } from "react";

import { CardPicker } from "./CardPicker";
import { identifyAction, type IdentifyResultEntry } from "./actions";

type PreparedFile = { blob: Blob; filename: string };

type UploadState =
  | { status: "idle" }
  | { status: "resizing" }
  | { status: "uploading"; progress: number; prepared: PreparedFile }
  | { status: "uploadError"; prepared: PreparedFile; message: string }
  | { status: "identifying"; photoUrl: string }
  | { status: "identifyError"; photoUrl: string; message: string }
  | { status: "identifiedEmpty"; photoUrl: string }
  | { status: "identified"; photoUrl: string; results: IdentifyResultEntry[] }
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

export function UploadForm() {
  const [state, setState] = useState<UploadState>({ status: "idle" });

  async function runIdentify(photoUrl: string) {
    setState({ status: "identifying", photoUrl });
    const result = await identifyAction(photoUrl);
    if ("error" in result) {
      setState({ status: "identifyError", photoUrl, message: result.error });
    } else if (result.results.length === 0) {
      setState({ status: "identifiedEmpty", photoUrl });
    } else {
      setState({ status: "identified", photoUrl, results: result.results });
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
      await runIdentify(blob.url);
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
    state.status === "identifying";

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
            onPress={() => void runIdentify(state.photoUrl)}
          >
            Try again
          </Button>
        </div>
      )}

      {state.status === "identifiedEmpty" && (
        <div className="flex flex-col gap-2">
          <p className="text-muted text-sm">No Pokémon cards detected in this photo.</p>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onPress={() => void runIdentify(state.photoUrl)}
          >
            Try again
          </Button>
        </div>
      )}

      {state.status === "identified" && (
        <CardPicker
          photoUrl={state.photoUrl}
          results={state.results}
          onSaved={() => setState({ status: "idle" })}
        />
      )}

      {state.status === "error" && <p className="text-danger text-sm">{state.message}</p>}
    </div>
  );
}
