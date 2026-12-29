"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { MonoLabel } from "@/components/admin/primitives";
import {
  describeImage,
  moveImage,
  removeImage,
} from "@/app/actions/admin-piece-images";
import { cn } from "@/lib/cn";

/**
 * Photographs on a piece: add, describe, reorder, remove.
 *
 * Lives inside the piece form but is not part of it. None of these controls
 * has a `name`, so nothing here is submitted with "Save changes" — every
 * change is saved the moment it is made, which is what the note under the
 * heading tells the studio. A file input inside the form with a name would
 * also push a 20 MB photograph through a server action capped at 1 MB.
 */

export interface PiecePhoto {
  id: string;
  url: string;
  alt: string;
  width: number | null;
  height: number | null;
}

const MAX_PHOTOS = 12;
const ACCEPT = "image/jpeg,image/png,image/webp,image/avif";

const action =
  "border-b border-ink/25 pb-px text-[10px] uppercase tracking-[0.12em] text-ink/64 hover:border-ink hover:text-ink disabled:pointer-events-none disabled:opacity-35";

export function PiecePhotos({
  pieceId,
  photos,
}: {
  /** Absent until the piece has been saved once. */
  pieceId?: string;
  photos: PiecePhoto[];
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement | null>(null);
  const [busy, start] = useTransition();
  const [progress, setProgress] = useState<string | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [dragging, setDragging] = useState(false);

  const uploading = progress !== null;
  const locked = busy || uploading;
  const room = MAX_PHOTOS - photos.length;

  async function upload(list: FileList | File[]) {
    if (!pieceId) return;
    const files = Array.from(list).filter((f) => f.type.startsWith("image/"));
    if (files.length === 0) return;

    const problems: string[] = [];
    const batch = files.slice(0, room);
    if (files.length > room) {
      problems.push(
        `Only ${room} more ${room === 1 ? "photograph fits" : "photographs fit"} — a piece holds up to ${MAX_PHOTOS}.`,
      );
    }

    // One at a time, in the order chosen: the order they are picked in is the
    // order they appear in, and each finishes or fails on its own.
    for (const [i, file] of batch.entries()) {
      setProgress(
        batch.length === 1 ? "Uploading…" : `Uploading ${i + 1} of ${batch.length}…`,
      );
      try {
        const body = new FormData();
        body.append("file", file);
        const response = await fetch(`/api/admin/pieces/${pieceId}/images`, {
          method: "POST",
          body,
        });
        if (!response.ok) {
          const data = (await response.json().catch(() => ({}))) as { error?: string };
          problems.push(`${file.name}: ${data.error ?? "could not be uploaded."}`);
        }
      } catch {
        problems.push(`${file.name}: the connection dropped. Try again.`);
      }
    }

    setProgress(null);
    setErrors(problems);
    if (input.current) input.current.value = "";
    router.refresh();
  }

  const run = (work: () => Promise<{ error?: string }>) =>
    start(async () => {
      const result = await work();
      setErrors(result.error ? [result.error] : []);
      router.refresh();
    });

  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex items-baseline justify-between gap-4">
        <MonoLabel>Photography</MonoLabel>
        <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink/50">
          {photos.length} of {MAX_PHOTOS}
        </span>
      </div>

      {!pieceId ? (
        <p className="border border-dashed border-ink/25 px-4 py-6 text-[12px] leading-[1.6] text-ink/62">
          Save the piece first. Photographs attach to a saved piece, so the
          upload appears here as soon as it has a name, reference and price.
        </p>
      ) : (
        <div
          onDragOver={(e) => {
            if (locked || room <= 0) return;
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            if (!locked && room > 0) void upload(e.dataTransfer.files);
          }}
          className={cn(
            "grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 xl:grid-cols-4",
            dragging && "outline outline-1 outline-offset-4 outline-ink",
          )}
        >
          {photos.map((photo, i) => (
            <figure key={photo.id} className="flex flex-col gap-2">
              <div className="relative aspect-[4/5] overflow-hidden bg-paper-alt">
                {/* A plain img, not next/image: this is a back-office thumbnail
                    of a file that may have been stored a second ago, and the
                    optimiser's cache and remote-host allowlist are for the
                    storefront. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photo.url}
                  alt={photo.alt}
                  loading="lazy"
                  className="absolute inset-0 size-full object-cover"
                />
                <span
                  className={cn(
                    "absolute left-0 top-0 px-2 py-1 font-mono text-[9px] uppercase tracking-[0.14em]",
                    i === 0 ? "bg-ink text-paper" : "bg-paper text-ink/72",
                  )}
                >
                  {i === 0 ? "Primary" : `No. ${i + 1}`}
                </span>
              </div>

              <AltField
                key={`${photo.id}:${photo.alt}`}
                initial={photo.alt}
                disabled={locked}
                onSave={(alt) => run(() => describeImage(photo.id, alt))}
              />

              <figcaption className="flex flex-wrap gap-x-3 gap-y-1.5">
                <button
                  type="button"
                  className={action}
                  disabled={locked || i === 0}
                  onClick={() => run(() => moveImage(photo.id, "first"))}
                >
                  Make primary
                </button>
                <button
                  type="button"
                  className={action}
                  disabled={locked || i === 0}
                  onClick={() => run(() => moveImage(photo.id, "earlier"))}
                >
                  Earlier
                </button>
                <button
                  type="button"
                  className={action}
                  disabled={locked || i === photos.length - 1}
                  onClick={() => run(() => moveImage(photo.id, "later"))}
                >
                  Later
                </button>
                <button
                  type="button"
                  className={cn(action, "text-error/80 hover:border-error hover:text-error")}
                  disabled={locked}
                  onClick={() => {
                    if (confirm("Remove this photograph from the piece?")) {
                      run(() => removeImage(photo.id));
                    }
                  }}
                >
                  Remove
                </button>
              </figcaption>
            </figure>
          ))}

          {room > 0 && (
            <button
              type="button"
              disabled={locked}
              onClick={() => input.current?.click()}
              className="flex aspect-[4/5] flex-col items-center justify-center gap-2 border border-dashed border-ink/30 px-3 text-center font-mono text-[10px] uppercase tracking-[0.14em] text-ink/55 hover:border-ink hover:text-ink disabled:pointer-events-none disabled:opacity-50"
            >
              <span>{progress ?? "+ Add photographs"}</span>
              {!uploading && (
                <span className="normal-case tracking-normal text-ink/45">
                  or drop them here
                </span>
              )}
            </button>
          )}

          <input
            ref={input}
            type="file"
            accept={ACCEPT}
            multiple
            hidden
            aria-label="Add photographs"
            onChange={(e) => e.target.files && void upload(e.target.files)}
          />
        </div>
      )}

      {errors.length > 0 && (
        <ul role="alert" className="flex flex-col gap-1 text-[12px] leading-[1.5] text-error">
          {errors.map((message) => (
            <li key={message}>{message}</li>
          ))}
        </ul>
      )}

      <p className="text-[12px] leading-[1.6] text-ink/60">
        The first photograph is the one on cards, in the bag and in search
        results. Changes here save straight away. JPEG, PNG, WebP or AVIF, at
        least 600px on the short side; location data is removed on upload. Each
        needs a description of what it shows — it is read aloud by screen
        readers and indexed by search engines.
      </p>
    </div>
  );
}

/**
 * The description under a photograph. Saved when the field is left or Enter is
 * pressed; Enter is caught here because the field sits inside the piece form
 * and would otherwise submit the whole thing.
 */
function AltField({
  initial,
  disabled,
  onSave,
}: {
  initial: string;
  disabled: boolean;
  onSave: (alt: string) => void;
}) {
  const [value, setValue] = useState(initial);
  // Reads the field itself, not the state: a blur can arrive in the same tick
  // as the last keystroke, before React has applied it, and saving the state
  // then would silently drop the final edit.
  const commit = (current: string) => {
    const next = current.trim();
    if (!next) {
      setValue(initial); // an empty description is never saved
      return;
    }
    if (next !== initial) onSave(next);
  };

  return (
    <textarea
      aria-label="Description of this photograph"
      rows={2}
      maxLength={200}
      value={value}
      disabled={disabled}
      onChange={(e) => setValue(e.target.value)}
      onBlur={(e) => commit(e.currentTarget.value)}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          e.currentTarget.blur();
        }
      }}
      className="resize-none border border-ink/15 bg-transparent px-2 py-1.5 text-[11px] leading-[1.45] outline-none focus:border-ink disabled:opacity-60"
    />
  );
}
