import Link from "next/link";
import { PlaceholderImage } from "@/components/ui/placeholder-image";
import type { PieceCard } from "@/lib/types";
import { cn } from "@/lib/cn";

/**
 * Product card, square.
 *
 * Hover crossfades to the second photograph over 500ms. No zoom, no lift, no
 * shadow — the handoff is explicit about this. When a piece has only one
 * photograph (or none yet) the card simply doesn't react, which is correct.
 */
export function ProductCard({
  piece,
  showTag = false,
  priority = false,
  index,
  sizes = "(min-width: 1280px) 25vw, (min-width: 768px) 50vw, 100vw",
}: {
  piece: PieceCard;
  /** The corner tag appears on the collection listing, not the homepage grid. */
  showTag?: boolean;
  priority?: boolean;
  sizes?: string;
  /** Place in a grid. When given, the card fades up a beat after the last. */
  index?: number;
}) {
  const [primary, secondary] = piece.images;

  return (
    <Link
      href={`/piece/${piece.slug}`}
      className={cn("group flex flex-col gap-2", index !== undefined && "rise-in")}
      style={
        index !== undefined
          ? ({ "--i": Math.min(index, 7) } as React.CSSProperties)
          : undefined
      }
    >
      {/* No tile and no frame: the photograph is cut onto the page colour, so
          the piece simply sits on the page with its name centred beneath. */}
      {/* Square, cut from the middle of the 4:5 photograph. Three across at
          4:5 made a row taller than the screen; square keeps the piece large
          and still lets a whole row, with its names, fit in view. */}
      <div className="relative aspect-square overflow-hidden">
        {/* The piece comes a little closer on hover — 3%, slowly. */}
        <div className="absolute inset-0 transition-transform duration-700 ease-[var(--ease-reveal)] group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100">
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

        </div>

        {/* Only a tag that tells this card apart. "Made to order" and "One
            of one" are true of every card in their category and were noise. */}
        {showTag && piece.tag === "Reserved" && (
          <span className="absolute left-3 top-3 z-10 bg-paper px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-ink/80">
            {piece.tag}
          </span>
        )}
      </div>

      {/* The name and nothing else. Material and price are on the product page. */}
      <div className="text-center">
        <h3 className="font-display text-[16px] leading-[1.3] transition-opacity duration-300 group-hover:opacity-70 md:text-piece">
          {piece.name}
        </h3>
      </div>
    </Link>
  );
}
