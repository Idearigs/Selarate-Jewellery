import Link from "next/link";
import { PlaceholderImage } from "@/components/ui/placeholder-image";
import { UnderlineLink } from "@/components/ui/button";
import { CATEGORIES, CATEGORY_ORDER } from "@/lib/categories";
import type { Category } from "@/lib/types";

/**
 * The two entrances to the catalogue, side by side.
 *
 * The whole point of this section is air: a tall frame with the piece small and
 * centred inside it, then a lot of space before the words. That emptiness is
 * the luxury signal, so the padding here is not decoration and should not be
 * tightened to fit more above the fold.
 *
 * Centred, unusually for this build — everything else is left-aligned. Two
 * symmetrical columns are the one place a centred axis reads as composed rather
 * than as a default, and the reference the studio supplied is centred too.
 */

/**
 * One of the studio's own pieces for each entrance: a titanium pair for One of
 * a Kind, a ring design for Limited Editions. The renders already have what
 * this section wants — the piece small on an empty ground.
 */
const IMAGES: Record<Category, { src: string; alt: string }> = {
  ooak: {
    src: "/photography/pieces/titanium-oval-earrings-1.jpg",
    alt: "Pair of oval drop earrings in fluted pink titanium with a pink oval centre stone, on gold-coloured hooks.",
  },
  fine: {
    src: "/photography/pieces/sapphire-cushion-ring-1.jpg",
    alt: "Sapphire Cushion Ring in white gold with a blue centre stone, three-quarter view.",
  },
};

export function CategoryEntries() {
  return (
    <section
      aria-label="Browse by category"
      className="border-t border-ink/12"
    >
      <div className="page-x grid gap-16 py-16 md:grid-cols-2 md:gap-10 xl:gap-20 xl:py-26">
        {CATEGORY_ORDER.map((category) => {
          const copy = CATEGORIES[category];
          const image = IMAGES[category];

          return (
            <article key={category} className="flex flex-col items-center gap-8">
              {/* A tall 3:4 frame. The reference gets its air from the
                  photography itself — the piece small on an empty ground — so
                  this is the shot-list instruction, not something the layout
                  can fake. Until those exist, the frame simply fills. */}
              {/* The picture is the obvious thing to click, so it is a link
                  too — it used to be only the small line of text below. Kept
                  out of the tab order: the heading link just under it goes to
                  the same place and reads better aloud. */}
              <Link
                href={copy.href}
                tabIndex={-1}
                aria-hidden="true"
                className="group block w-full max-w-[320px] overflow-hidden md:max-w-[380px] xl:max-w-[440px]"
              >
                <PlaceholderImage
                  src={image.src}
                  alt={image.alt}
                  label={`${copy.title.toUpperCase()} — 3:4`}
                  ratio="editorial"
                  sizes="(min-width: 1280px) 440px, (min-width: 768px) 380px, 90vw"
                  /* Capped, not fluid. Left to fill a half-column this becomes
                     1500px tall on a wide monitor, which reads as a banner rather
                     than a composed plate — the air around the piece is the
                     point, and air only exists if the image stops growing. */
                  className="w-full transition-transform duration-700 ease-[var(--ease-reveal)] group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                />
              </Link>

              <div className="flex max-w-[420px] flex-col items-center gap-4 text-center">
                <h3 className="font-display text-[28px] leading-[1.15] xl:text-[32px]">
                  <Link
                    href={copy.href}
                    className="transition-opacity duration-300 hover:opacity-70"
                  >
                    {copy.title}
                  </Link>
                </h3>
                <p className="text-body-sm leading-[1.7] text-ink/72">
                  {copy.teaser}
                </p>
                <UnderlineLink
                  href={copy.href}
                  className="mt-1 border-ink tracking-[0.18em]"
                >
                  {copy.cta}
                </UnderlineLink>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
