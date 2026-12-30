import Link from "next/link";
import { PlaceholderImage } from "@/components/ui/placeholder-image";
import { isPriceOnRequest, priceLabel } from "@/lib/format";
import type { PieceCard } from "@/lib/types";
import { cn } from "@/lib/cn";

/**
 * Product card, 4:5.
 *
 * Hover crossfades to the second photograph over 500ms. No zoom, no lift, no
 * shadow — the handoff is explicit about this. When a piece has only one
 * photograph (or none yet) the card simply doesn't react, which is correct.
 */
export function ProductCard({
  piece,
  showTag = false,
  priority = false,
  sizes = "(min-width: 1280px) 25vw, (min-width: 768px) 50vw, 100vw",
}: {
  piece: PieceCard;
  /** The corner tag appears on the collection listing, not the homepage grid. */
  showTag?: boolean;
  priority?: boolean;
  sizes?: string;
}) {
  const [primary, secondary] = piece.images;

  return (
    <Link href={`/piece/${piece.slug}`} className="group flex flex-col gap-4">
      {/* The tile. Photographs are cut onto the page colour, so without this
          a card had no edge and its text floated loose on the page. The
          overlay multiplies a near-white over the photograph, which takes
          its ground half a step darker than the page — enough for an edge,
          not enough to read as a coloured box — whichever of the two
          photographs is showing. */}
      <div className="relative aspect-[4/5] overflow-hidden after:pointer-events-none after:absolute after:inset-0 after:bg-[#fcfbf8] after:mix-blend-multiply">
        <PlaceholderImage
          src={primary?.url}
          alt={primary?.alt ?? piece.name}
          label="PRODUCT 4:5"
          ratio="product"
          labelPosition="bottom"
          priority={priority}
          sizes={sizes}
          className="absolute inset-0 h-full w-full"
        />

        {secondary && (
          <PlaceholderImage
            src={secondary.url}
            alt=""
            label=""
            ratio="product"
            sizes={sizes}
            className={cn(
              "absolute inset-0 h-full w-full opacity-0",
              "transition-opacity duration-500 ease-out group-hover:opacity-100",
            )}
          />
        )}

        {/* Only a tag that tells this card apart. "Made to order" and "One
            of one" are true of every card in their category and were noise. */}
        {showTag && piece.tag === "Reserved" && (
          <span className="absolute left-3 top-3 z-10 bg-paper px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-ink/80">
            {piece.tag}
          </span>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        {/* A hairline draws in under the name on hover and keyboard focus.
            Most pieces have a single photograph, so the crossfade above never
            fired and the card gave no sign of being a link at all. Still no
            zoom, lift or shadow. */}
        <h3 className="font-display text-[16px] leading-[1.3] md:text-piece">
          <span className="bg-[linear-gradient(currentColor,currentColor)] bg-[length:0%_1px] bg-left-bottom bg-no-repeat pb-0.5 transition-[background-size] duration-300 ease-[var(--ease-reveal)] group-hover:bg-[length:100%_1px] group-focus-visible:bg-[length:100%_1px]">
            {piece.name}
          </span>
        </h3>
        <p className="text-[12px] tracking-[0.04em] text-ink/68 md:text-[13px]">{piece.material}</p>
        {/* Only a real figure. "Price on request" under every card in a row
            was the same line repeated; the product page says it once. */}
        {!isPriceOnRequest(piece.priceCents) && (
          <p className="pt-1 text-[14px] tracking-[0.06em]">
            {priceLabel(piece.priceCents)}
          </p>
        )}
      </div>
    </Link>
  );
}
