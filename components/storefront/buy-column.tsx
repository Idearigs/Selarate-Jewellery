"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button, ButtonLink } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { addToBag } from "@/app/actions/bag";
import { cn } from "@/lib/cn";
import { isPriceOnRequest, minutesRemaining, priceLabel } from "@/lib/format";
import type { LiveAvailability, PieceDetail } from "@/lib/types";

/**
 * The one dynamic island on the product page.
 *
 * Everything else about the piece is statically rendered for SEO; this fetches
 * live availability on mount (and again before checkout) so an inventory-of-one
 * piece can never be added to a bag it has already left.
 */
export function BuyColumn({ piece }: { piece: PieceDetail }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  // Seeded from what the server knew at render time so the static HTML already
  // shows the right state (and crawlers see it); the fetch below refines it.
  const [live, setLive] = useState<LiveAvailability | null>(
    piece.sold
      ? { slug: piece.slug, purchasable: false, state: "sold", holdExpiresAt: null }
      : null,
  );
  const [selectedSize, setSelectedSize] = useState<string | null>(
    piece.defaultSize ?? piece.sizes[0] ?? null,
  );
  const [error, setError] = useState<string | null>(null);

  // Revalidate on mount. The statically served HTML may be minutes or hours old.
  useEffect(() => {
    let cancelled = false;
    fetch(`/api/availability/${piece.slug}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: LiveAvailability | null) => {
        if (!cancelled) setLive(data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [piece.slug]);

  const held = live?.state === "held-by-you" && live.holdExpiresAt;

  /*
   * Phone only: a slim buy bar while the real button is off screen.
   *
   * On a 390px screen the Add to bag button sits about a screen and a half
   * down, under the photograph, the story and the size chips, and it scrolls
   * away again as soon as the specifications begin. The bar keeps the one
   * action that matters within reach without moving anything in the column.
   * It never shows on desktop, where the button is in the first screen.
   */
  const ctaRef = useRef<HTMLDivElement | null>(null);
  const [ctaVisible, setCtaVisible] = useState(true);

  useEffect(() => {
    const el = ctaRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => setCtaVisible(entry?.isIntersecting ?? true),
      { threshold: 0 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  async function onAdd() {
    setError(null);
    // Check again immediately before committing — the window between mount and
    // click is exactly where the sold-out race lives.
    const fresh: LiveAvailability | null = await fetch(
      `/api/availability/${piece.slug}`,
      { cache: "no-store" },
    )
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);

    if (fresh) setLive(fresh);
    if (fresh && !fresh.purchasable) {
      setError(
        fresh.state === "sold"
          ? "This piece has just sold."
          : "Another visitor is holding this piece.",
      );
      return;
    }

    startTransition(async () => {
      const result = await addToBag(piece.slug, selectedSize);
      if (!result.ok) {
        setError(
          result.reason === "held-by-other"
            ? "Another visitor is holding this piece."
            : result.reason === "bag-full"
              ? "Your bag already reserves three pieces. Check out, or remove one, before reserving another."
              : result.reason === "rate-limited"
                ? "Too many reservations in a short time. Please wait a few minutes."
                : "This piece has just sold.",
        );
        const refreshed = await fetch(`/api/availability/${piece.slug}`, {
          cache: "no-store",
        })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null);
        if (refreshed) setLive(refreshed);
        return;
      }

      // Flip to the reserved state immediately from the server's own expiry —
      // the design requires the button to become "Reserved — n min hold".
      setLive({
        slug: piece.slug,
        purchasable: true,
        state: "held-by-you",
        holdExpiresAt: result.expiresAt,
      });
      // The header count is fetched on navigation, and adding to the bag does
      // not navigate — without this it went on saying "Bag (0)".
      window.dispatchEvent(new Event("bag:changed"));
      router.refresh();
    });
  }

  const soldOut = live?.state === "sold";
  // No public price: the piece is enquired about, not added to a bag.
  const onRequest = isPriceOnRequest(piece.priceCents);
  const heldByOther = live?.state === "held-by-other";
  const addLabel = heldByOther
    ? "Currently reserved"
    : selectedSize
      ? `Add to bag — US ${selectedSize}`
      : "Add to bag";

  return (
    <div className="flex flex-col gap-4">
      {piece.sizes.length > 0 && !soldOut && !onRequest && (
        <div className="flex flex-col gap-4">
          <div className="flex items-baseline justify-between gap-6">
            <span className="font-mono text-label uppercase text-ink/64">Size</span>
            <a
              href="/care/sizing"
              className="border-b border-ink/30 pb-[3px] text-[11px] uppercase tracking-[0.16em] text-ink/68 transition-colors hover:border-ink"
            >
              Sizing guide
            </a>
          </div>
          <div className="flex flex-wrap gap-2">
            {piece.sizes.map((size) => (
              <Chip
                key={size}
                variant="boxed"
                active={selectedSize === size}
                onClick={() => setSelectedSize(size)}
                className="w-[62px] px-0"
              >
                {size}
              </Chip>
            ))}
          </div>
          {piece.sizeNote && (
            <p className="text-body-sm text-ink/68">{piece.sizeNote}</p>
          )}
        </div>
      )}

      <div ref={ctaRef} className="flex flex-col gap-2.5 pt-1">
        {soldOut ? (
          // Not an error state: a specific, dignified "just sold" message. The
          // page still returns 200 and keeps its links.
          <div className="border border-ink/25 p-5 text-center">
            <p className="font-mono text-label uppercase text-ink/64">
              This piece has found its owner
            </p>
            <p className="mt-3 text-body-sm text-ink/72">
              One-of-a-kind pieces are not remade. The studio takes commissions
              in a similar spirit.
            </p>
          </div>
        ) : onRequest ? (
          <>
            <ButtonLink href={`/contact?piece=${piece.slug}`}>
              Enquire about this piece
            </ButtonLink>
            <p className="pt-1 text-body-sm text-ink/68">
              {piece.availability === "order"
                ? "Priced on request. Tell the studio the metal, stone and size you have in mind and we will reply with a price."
                : "Priced on request. Ask the studio about this piece and we will reply with a price."}
            </p>
          </>
        ) : held ? (
          /* The way forward, not a disabled button. The reserved state used
             to be a greyed-out label with nowhere to go: the piece was in the
             bag and the only route to it was the small count in the header. */
          <ButtonLink href="/bag">View bag and check out</ButtonLink>
        ) : (
          <Button onClick={onAdd} disabled={pending || heldByOther}>
            {pending ? "Reserving…" : addLabel}
          </Button>
        )}

        {(soldOut || !onRequest) && (
          <ButtonLink variant="secondary" href={`/contact?piece=${piece.slug}`}>
            {soldOut ? "Enquire about a commission" : "Request to view in studio"}
          </ButtonLink>
        )}

        {error && (
          <p role="alert" className="pt-1 text-[13px] text-error">
            {error}
          </p>
        )}

        {held && (
          <p className="pt-1 text-body-sm text-ink/68" aria-live="polite">
            Reserved for you for {minutesRemaining(live!.holdExpiresAt!)}{" "}
            minutes. The hold releases automatically if you do not check out.
          </p>
        )}
      </div>

      {!soldOut && (
        <div
          data-buybar={ctaVisible ? "hidden" : "shown"}
          inert={ctaVisible}
          className={cn(
            "fixed inset-x-0 bottom-0 z-40 xl:hidden",
            "flex items-center justify-between gap-4 border-t border-ink/15 bg-paper",
            "px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]",
            "transition-[opacity,transform] duration-300 ease-[var(--ease-reveal)]",
            ctaVisible
              ? "pointer-events-none translate-y-full opacity-0"
              : "translate-y-0 opacity-100",
          )}
        >
          <div className="flex min-w-0 flex-col">
            <span className="truncate font-display text-[17px] leading-[1.3]">
              {piece.name}
            </span>
            <span className="text-[13px] tracking-[0.06em] text-ink/72">
              {priceLabel(piece.priceCents)}
            </span>
          </div>
          {onRequest ? (
            <ButtonLink
              href={`/contact?piece=${piece.slug}`}
              className="shrink-0 px-6 py-4"
            >
              Enquire
            </ButtonLink>
          ) : held ? (
            <ButtonLink href="/bag" className="shrink-0 px-6 py-4">
              View bag
            </ButtonLink>
          ) : (
            <Button
              onClick={onAdd}
              disabled={pending || heldByOther}
              className="shrink-0 px-6 py-4"
            >
              {pending ? "Reserving…" : heldByOther ? "Reserved" : "Add to bag"}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
