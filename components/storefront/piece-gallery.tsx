"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { PlaceholderImage } from "@/components/ui/placeholder-image";
import { cn } from "@/lib/cn";

interface GalleryImage {
  url: string;
  alt: string;
}

/** A sideways drag shorter than this is treated as a tap, not a swipe. */
const SWIPE_MIN_PX = 40;

/**
 * Product page gallery: one large frame and a rail of thumbnails.
 *
 * Clicking a thumbnail shows that photograph in the frame; on a touch screen
 * the frame can also be swiped. A photograph is only requested once it has
 * been shown, and stays mounted afterwards so going back to it is instant.
 *
 * With a single photograph there is no rail; with none, the shot-list
 * placeholders are shown.
 */
export function PieceGallery({
  images,
  name,
  tag,
}: {
  images: GalleryImage[];
  name: string;
  tag: string;
}) {
  const [active, setActive] = useState(0);
  const [seen, setSeen] = useState<number[]>([0]);
  const rail = useRef<HTMLDivElement | null>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);

  const count = images.length;
  const interactive = count > 1;

  function show(index: number) {
    const next = Math.max(0, Math.min(count - 1, index));
    setActive(next);
    setSeen((s) => (s.includes(next) ? s : [...s, next]));
  }

  /* Keep the selected thumbnail inside the rail. Only the rail is scrolled —
     scrollIntoView would also move the page. */
  useEffect(() => {
    const box = rail.current;
    const thumb = box?.children[active] as HTMLElement | undefined;
    if (!box || !thumb) return;
    const left = thumb.offsetLeft;
    const right = left + thumb.offsetWidth;
    if (left < box.scrollLeft) box.scrollLeft = left;
    else if (right > box.scrollLeft + box.clientWidth)
      box.scrollLeft = right - box.clientWidth;
  }, [active]);

  const frame =
    "relative aspect-[4/5] overflow-hidden xl:aspect-auto xl:h-[calc(100svh-136px)]";

  return (
    <div className="flex w-full flex-col gap-2">
      <div className="relative">
        {count === 0 ? (
          <PlaceholderImage
            alt={name}
            label="PRIMARY — 4:5"
            ratio="product"
            className="xl:aspect-auto xl:h-[calc(100svh-136px)]"
          />
        ) : (
          <div
            className={cn(frame, interactive && "touch-pan-y")}
            onTouchStart={
              interactive
                ? (e) => {
                    const t = e.touches[0];
                    touch.current = t ? { x: t.clientX, y: t.clientY } : null;
                  }
                : undefined
            }
            onTouchEnd={
              interactive
                ? (e) => {
                    const start = touch.current;
                    const t = e.changedTouches[0];
                    touch.current = null;
                    if (!start || !t) return;
                    const dx = t.clientX - start.x;
                    const dy = t.clientY - start.y;
                    if (Math.abs(dx) < SWIPE_MIN_PX) return;
                    if (Math.abs(dx) < Math.abs(dy) * 1.5) return;
                    show(active + (dx < 0 ? 1 : -1));
                  }
                : undefined
            }
          >
            {images.map((image, i) =>
              seen.includes(i) ? (
                <Image
                  key={image.url}
                  src={image.url}
                  alt={i === active ? image.alt || name : ""}
                  aria-hidden={i === active ? undefined : true}
                  fill
                  priority={i === 0}
                  sizes="(min-width: 1280px) 50vw, 100vw"
                  className={cn(
                    "object-cover transition-opacity duration-500 motion-reduce:transition-none",
                    i === active ? "opacity-100" : "opacity-0",
                  )}
                />
              ) : null,
            )}
          </div>
        )}

        <span className="absolute left-5 top-5 border border-ink/35 bg-paper px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.16em]">
          {tag}
        </span>

        {interactive && (
          <span
            aria-hidden="true"
            className="absolute bottom-4 right-4 bg-paper/90 px-2.5 py-1.5 font-mono text-[10px] tracking-[0.16em] text-ink/80"
          >
            {active + 1} / {count}
          </span>
        )}
      </div>

      {interactive ? (
        <div
          ref={rail}
          role="group"
          aria-label="Photographs of this piece"
          className="scrollbar-none relative flex gap-2 overflow-x-auto"
        >
          {images.map((image, i) => (
            <button
              key={image.url}
              type="button"
              onClick={() => show(i)}
              aria-label={`Show photograph ${i + 1} of ${count}`}
              aria-current={i === active ? "true" : undefined}
              className={cn(
                // Square on desktop too: the frame is cut from the middle of a 4:5
                // photograph, and a wide thumbnail lost the top and bottom of a ring.
                "relative aspect-square shrink-0 basis-[calc((100%-1.5rem)/4)] cursor-pointer overflow-hidden transition-opacity duration-300 xl:h-[104px] xl:basis-[104px]",
                i === active ? "opacity-100" : "opacity-60 hover:opacity-100",
              )}
            >
              <Image
                src={image.url}
                alt=""
                fill
                sizes="(min-width: 1280px) 13vw, 25vw"
                className="object-cover"
              />
              {i === active && (
                <span
                  aria-hidden="true"
                  className="absolute inset-0 border border-ink"
                />
              )}
            </button>
          ))}
        </div>
      ) : count === 1 ? null : (
        /* Shot list for the photographs still to come. Only while the piece
           has no photograph at all: beside a real one the hatched frames read
           as something broken. */
        <div className="grid grid-cols-3 gap-2">
          {["DETAIL", "PROFILE", "SCALE"].map((label) => (
            <PlaceholderImage
              key={label}
              label={label}
              ratio="square"
              className="xl:aspect-auto xl:h-[104px]"
            />
          ))}
        </div>
      )}
    </div>
  );
}
