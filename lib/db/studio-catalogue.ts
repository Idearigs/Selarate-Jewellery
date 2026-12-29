import { inArray } from "drizzle-orm";
import type { Db } from "./index";
import { piece, pieceImage, pieceSize, pieceSpec } from "./schema";

/**
 * The studio's own pieces, from the renders the client supplied.
 *
 * Seven ring designs made to order (Limited Editions) and seven coloured
 * titanium pieces (One of a Kind). The photographs are in
 * public/photography/pieces, cut from the client's files onto the site's
 * paper colour at 4:5.
 *
 * What is written here is only what the photographs and the client's folder
 * names show. Names, references for the titanium pieces, metal purity, stone
 * types and weights are NOT confirmed — the studio should correct each piece
 * in the admin. No prices were supplied, so every piece is saved with a price
 * of zero, which the storefront shows as "Price on request" with an enquiry
 * button instead of the bag.
 */

const RING_SIZES = ["5", "5½", "6", "6½", "7", "7½", "8"];

interface StudioPiece {
  slug: string;
  reference: string;
  name: string;
  category: "ooak" | "fine";
  availability: "unique" | "order";
  materialLine: string;
  filterTag: string;
  story: string;
  sizes?: string[];
  specs: { key: string; value: string }[];
  images: { file: string; alt: string }[];
}

export const STUDIO_PIECES: StudioPiece[] = [
  {
    slug: "band-ring",
    reference: "BAND 001 FLO",
    name: "Band Ring",
    category: "fine",
    availability: "order",
    materialLine: "Yellow, rose or white gold",
    filterTag: "Rings",
    sizes: RING_SIZES,
    story:
      "A domed band scattered with small clusters of stones, each cluster set like a flower. Shown in yellow, rose and white gold with blue, pink, yellow or white stones.",
    specs: [
      { key: "Metal", value: "Yellow, rose or white gold" },
      { key: "Stones", value: "Blue, pink, yellow or white" },
      { key: "Made to order", value: "Metal, stone colour and size chosen with you" },
      { key: "Price", value: "On request" },
    ],
    images: [
      { file: "band-ring-1.jpg", alt: "Band Ring in yellow gold with blue stones, three-quarter view." },
      { file: "band-ring-2.jpg", alt: "Band Ring in yellow gold with blue stones, front view." },
      { file: "band-ring-3.jpg", alt: "Band Ring in rose gold with pink stones, three-quarter view." },
      { file: "band-ring-4.jpg", alt: "Band Ring in white gold with blue stones, three-quarter view." },
      { file: "band-ring-5.jpg", alt: "Band Ring in yellow gold with white stones, three-quarter view." },
      { file: "band-ring-6.jpg", alt: "Band Ring in rose gold with blue stones, three-quarter view." },
      { file: "band-ring-7.jpg", alt: "Band Ring in white gold with pink stones, three-quarter view." },
      { file: "band-ring-8.jpg", alt: "Band Ring in rose gold with yellow stones, three-quarter view." },
      { file: "band-ring-9.jpg", alt: "Band Ring in white gold with yellow stones, three-quarter view." },
      { file: "band-ring-10.jpg", alt: "Band Ring in rose gold with pink stones, front view." },
      { file: "band-ring-11.jpg", alt: "Band Ring in white gold with blue stones, front view." },
      { file: "band-ring-12.jpg", alt: "Band Ring in yellow gold with white stones, front view." },
    ],
  },
  {
    slug: "sapphire-cushion-ring",
    reference: "ENG 001",
    name: "Sapphire Cushion Ring",
    category: "fine",
    availability: "order",
    materialLine: "Yellow, rose or white gold, sapphire",
    filterTag: "Rings",
    sizes: RING_SIZES,
    story:
      "A cushion-cut centre stone inside a halo of small white stones, on a plain rounded band. Shown in yellow, rose and white gold with a blue, pink, teal or yellow centre stone.",
    specs: [
      { key: "Metal", value: "Yellow, rose or white gold" },
      { key: "Stones", value: "Blue, pink, teal or yellow centre stone" },
      { key: "Made to order", value: "Metal, stone colour and size chosen with you" },
      { key: "Price", value: "On request" },
    ],
    images: [
      { file: "sapphire-cushion-ring-1.jpg", alt: "Sapphire Cushion Ring in white gold with a blue centre stone, three-quarter view." },
      { file: "sapphire-cushion-ring-2.jpg", alt: "Sapphire Cushion Ring in white gold with a blue centre stone, front view." },
      { file: "sapphire-cushion-ring-3.jpg", alt: "Sapphire Cushion Ring in yellow gold with a blue centre stone, three-quarter view." },
      { file: "sapphire-cushion-ring-4.jpg", alt: "Sapphire Cushion Ring in rose gold with a blue centre stone, three-quarter view." },
      { file: "sapphire-cushion-ring-5.jpg", alt: "Sapphire Cushion Ring in rose gold with a pink centre stone, three-quarter view." },
      { file: "sapphire-cushion-ring-6.jpg", alt: "Sapphire Cushion Ring in white gold with a teal centre stone, three-quarter view." },
      { file: "sapphire-cushion-ring-7.jpg", alt: "Sapphire Cushion Ring in white gold with a yellow centre stone, three-quarter view." },
      { file: "sapphire-cushion-ring-8.jpg", alt: "Sapphire Cushion Ring in yellow gold with a blue centre stone, front view." },
      { file: "sapphire-cushion-ring-9.jpg", alt: "Sapphire Cushion Ring in white gold with a pink centre stone, front view." },
      { file: "sapphire-cushion-ring-10.jpg", alt: "Sapphire Cushion Ring in white gold with a teal centre stone, front view." },
      { file: "sapphire-cushion-ring-11.jpg", alt: "Sapphire Cushion Ring in white gold, side view." },
      { file: "sapphire-cushion-ring-12.jpg", alt: "Sapphire Cushion Ring in yellow gold, side view." },
    ],
  },
  {
    slug: "sapphire-round-ring",
    reference: "ENG 002",
    name: "Sapphire Round Ring",
    category: "fine",
    availability: "order",
    materialLine: "Yellow, rose or white gold, sapphire",
    filterTag: "Rings",
    sizes: RING_SIZES,
    story:
      "A round centre stone inside a halo of small white stones, on a plain rounded band. Shown in yellow, rose and white gold with a blue, pink, teal or yellow centre stone.",
    specs: [
      { key: "Metal", value: "Yellow, rose or white gold" },
      { key: "Stones", value: "Blue, pink, teal or yellow centre stone" },
      { key: "Made to order", value: "Metal, stone colour and size chosen with you" },
      { key: "Price", value: "On request" },
    ],
    images: [
      { file: "sapphire-round-ring-1.jpg", alt: "Sapphire Round Ring in white gold with a blue centre stone, three-quarter view." },
      { file: "sapphire-round-ring-2.jpg", alt: "Sapphire Round Ring in white gold with a blue centre stone, front view." },
      { file: "sapphire-round-ring-3.jpg", alt: "Sapphire Round Ring in yellow gold with a blue centre stone, three-quarter view." },
      { file: "sapphire-round-ring-4.jpg", alt: "Sapphire Round Ring in rose gold with a blue centre stone, three-quarter view." },
      { file: "sapphire-round-ring-5.jpg", alt: "Sapphire Round Ring in white gold with a pink centre stone, three-quarter view." },
      { file: "sapphire-round-ring-6.jpg", alt: "Sapphire Round Ring in yellow gold with a pink centre stone, three-quarter view." },
      { file: "sapphire-round-ring-7.jpg", alt: "Sapphire Round Ring in white gold with a teal centre stone, three-quarter view." },
      { file: "sapphire-round-ring-8.jpg", alt: "Sapphire Round Ring in yellow gold with a yellow centre stone, three-quarter view." },
      { file: "sapphire-round-ring-9.jpg", alt: "Sapphire Round Ring in rose gold with a yellow centre stone, three-quarter view." },
      { file: "sapphire-round-ring-10.jpg", alt: "Sapphire Round Ring in yellow gold with a blue centre stone, front view." },
      { file: "sapphire-round-ring-11.jpg", alt: "Sapphire Round Ring in white gold, side view." },
      { file: "sapphire-round-ring-12.jpg", alt: "Sapphire Round Ring in yellow gold, side view." },
    ],
  },
  {
    slug: "twist-band",
    reference: "WEDDER TWIST 001",
    name: "Twist Band",
    category: "fine",
    availability: "order",
    materialLine: "Yellow, rose or white gold",
    filterTag: "Rings",
    sizes: RING_SIZES,
    story:
      "A band that curves across the finger, with a single row of stones following the curve. Shown in yellow, rose and white gold with white, blue, pink or yellow stones.",
    specs: [
      { key: "Metal", value: "Yellow, rose or white gold" },
      { key: "Stones", value: "White, blue, pink or yellow" },
      { key: "Made to order", value: "Metal, stone colour and size chosen with you" },
      { key: "Price", value: "On request" },
    ],
    images: [
      { file: "twist-band-1.jpg", alt: "Twist Band in white gold with white stones, three-quarter view." },
      { file: "twist-band-2.jpg", alt: "Twist Band in white gold with white stones, front view." },
      { file: "twist-band-3.jpg", alt: "Twist Band in yellow gold with white stones, three-quarter view." },
      { file: "twist-band-4.jpg", alt: "Twist Band in rose gold with white stones, three-quarter view." },
      { file: "twist-band-5.jpg", alt: "Twist Band in white gold with blue stones, three-quarter view." },
      { file: "twist-band-6.jpg", alt: "Twist Band in yellow gold with blue stones, three-quarter view." },
      { file: "twist-band-7.jpg", alt: "Twist Band in rose gold with pink stones, three-quarter view." },
      { file: "twist-band-8.jpg", alt: "Twist Band in white gold with pink stones, three-quarter view." },
      { file: "twist-band-9.jpg", alt: "Twist Band in yellow gold with white stones, front view." },
      { file: "twist-band-10.jpg", alt: "Twist Band in white gold with blue stones, front view." },
      { file: "twist-band-11.jpg", alt: "Twist Band in rose gold with pink stones, front view." },
      { file: "twist-band-12.jpg", alt: "Twist Band in white gold, side view." },
    ],
  },
  {
    slug: "v-shape-band",
    reference: "WEDDER 002",
    name: "V Shape Band",
    category: "fine",
    availability: "order",
    materialLine: "Yellow, rose or white gold",
    filterTag: "Rings",
    sizes: RING_SIZES,
    story:
      "A band drawn down to a point, with a row of stones along the V. Shown in yellow, rose and white gold with white, blue, pink or yellow stones.",
    specs: [
      { key: "Metal", value: "Yellow, rose or white gold" },
      { key: "Stones", value: "White, blue, pink or yellow" },
      { key: "Made to order", value: "Metal, stone colour and size chosen with you" },
      { key: "Price", value: "On request" },
    ],
    images: [
      { file: "v-shape-band-1.jpg", alt: "V Shape Band in white gold with white stones, front view." },
      { file: "v-shape-band-2.jpg", alt: "V Shape Band in white gold with white stones, three-quarter view." },
      { file: "v-shape-band-3.jpg", alt: "V Shape Band in yellow gold with white stones, front view." },
      { file: "v-shape-band-4.jpg", alt: "V Shape Band in rose gold with white stones, front view." },
      { file: "v-shape-band-5.jpg", alt: "V Shape Band in white gold with blue stones, front view." },
      { file: "v-shape-band-6.jpg", alt: "V Shape Band in yellow gold with blue stones, front view." },
      { file: "v-shape-band-7.jpg", alt: "V Shape Band in white gold with pink stones, front view." },
      { file: "v-shape-band-8.jpg", alt: "V Shape Band in rose gold with pink stones, front view." },
      { file: "v-shape-band-9.jpg", alt: "V Shape Band in yellow gold with white stones, three-quarter view." },
      { file: "v-shape-band-10.jpg", alt: "V Shape Band in white gold with blue stones, three-quarter view." },
      { file: "v-shape-band-11.jpg", alt: "V Shape Band in rose gold with pink stones, three-quarter view." },
      { file: "v-shape-band-12.jpg", alt: "V Shape Band in white gold, side view." },
    ],
  },
  {
    slug: "vintage-band",
    reference: "BAND VINT 001",
    name: "Vintage Band",
    category: "fine",
    availability: "order",
    materialLine: "Yellow, rose or white gold",
    filterTag: "Rings",
    sizes: RING_SIZES,
    story:
      "A scalloped band set with a row of small stones and three larger ones spaced along it. Shown in yellow, rose and white gold with white, blue, pink or yellow accent stones.",
    specs: [
      { key: "Metal", value: "Yellow, rose or white gold" },
      { key: "Stones", value: "White, blue, pink or yellow accents" },
      { key: "Made to order", value: "Metal, stone colour and size chosen with you" },
      { key: "Price", value: "On request" },
    ],
    images: [
      { file: "vintage-band-1.jpg", alt: "Vintage Band in white gold with white accent stones, three-quarter view." },
      { file: "vintage-band-2.jpg", alt: "Vintage Band in white gold with white accent stones, front view." },
      { file: "vintage-band-3.jpg", alt: "Vintage Band in yellow gold with white accent stones, three-quarter view." },
      { file: "vintage-band-4.jpg", alt: "Vintage Band in rose gold with white accent stones, three-quarter view." },
      { file: "vintage-band-5.jpg", alt: "Vintage Band in white gold with blue accent stones, three-quarter view." },
      { file: "vintage-band-6.jpg", alt: "Vintage Band in yellow gold with blue accent stones, three-quarter view." },
      { file: "vintage-band-7.jpg", alt: "Vintage Band in white gold with pink accent stones, three-quarter view." },
      { file: "vintage-band-8.jpg", alt: "Vintage Band in rose gold with pink accent stones, three-quarter view." },
      { file: "vintage-band-9.jpg", alt: "Vintage Band in yellow gold with white accent stones, front view." },
      { file: "vintage-band-10.jpg", alt: "Vintage Band in white gold with blue accent stones, front view." },
      { file: "vintage-band-11.jpg", alt: "Vintage Band in rose gold with pink accent stones, front view." },
      { file: "vintage-band-12.jpg", alt: "Vintage Band in white gold, side view." },
    ],
  },
  {
    slug: "wedding-band",
    reference: "WEDDER 001",
    name: "Wedding Band",
    category: "fine",
    availability: "order",
    materialLine: "Yellow, rose or white gold",
    filterTag: "Rings",
    sizes: RING_SIZES,
    story:
      "A band with a full row of stones set between two polished rails. Shown in yellow, rose and white gold with white, blue, pink or yellow stones.",
    specs: [
      { key: "Metal", value: "Yellow, rose or white gold" },
      { key: "Stones", value: "White, blue, pink or yellow" },
      { key: "Made to order", value: "Metal, stone colour and size chosen with you" },
      { key: "Price", value: "On request" },
    ],
    images: [
      { file: "wedding-band-1.jpg", alt: "Wedding Band in white gold with white stones, three-quarter view." },
      { file: "wedding-band-2.jpg", alt: "Wedding Band in white gold with white stones, front view." },
      { file: "wedding-band-3.jpg", alt: "Wedding Band in yellow gold with white stones, three-quarter view." },
      { file: "wedding-band-4.jpg", alt: "Wedding Band in rose gold with white stones, three-quarter view." },
      { file: "wedding-band-5.jpg", alt: "Wedding Band in white gold with blue stones, three-quarter view." },
      { file: "wedding-band-6.jpg", alt: "Wedding Band in yellow gold with blue stones, three-quarter view." },
      { file: "wedding-band-7.jpg", alt: "Wedding Band in rose gold with pink stones, three-quarter view." },
      { file: "wedding-band-8.jpg", alt: "Wedding Band in white gold with pink stones, three-quarter view." },
      { file: "wedding-band-9.jpg", alt: "Wedding Band in yellow gold with white stones, front view." },
      { file: "wedding-band-10.jpg", alt: "Wedding Band in white gold with blue stones, front view." },
      { file: "wedding-band-11.jpg", alt: "Wedding Band in rose gold with pink stones, front view." },
      { file: "wedding-band-12.jpg", alt: "Wedding Band in white gold, side view." },
    ],
  },
  {
    slug: "titanium-spiral-earrings",
    reference: "TI 01",
    name: "Titanium Spiral Earrings",
    category: "ooak",
    availability: "unique",
    materialLine: "Green titanium, white stones",
    filterTag: "Earrings",
    story:
      "Drop earrings in green titanium, wound into a spiral and edged with a line of small white stones.",
    specs: [
      { key: "Material", value: "Coloured titanium" },
      { key: "Edition", value: "One of one" },
      { key: "Price", value: "On request" },
    ],
    images: [{ file: "titanium-spiral-earrings-1.jpg", alt: "Pair of green titanium spiral drop earrings edged with small white stones, on white-metal hooks." }],
  },
  {
    slug: "titanium-teardrop-earrings",
    reference: "TI 02",
    name: "Titanium Teardrop Earrings",
    category: "ooak",
    availability: "unique",
    materialLine: "Blue titanium, coloured stones",
    filterTag: "Earrings",
    story:
      "Open teardrop earrings in blue titanium, each holding a cluster of coloured stones.",
    specs: [
      { key: "Material", value: "Coloured titanium" },
      { key: "Edition", value: "One of one" },
      { key: "Price", value: "On request" },
    ],
    images: [{ file: "titanium-teardrop-earrings-1.jpg", alt: "Pair of open teardrop earrings in blue titanium, each holding a cluster of coloured stones, on white-metal hooks." }],
  },
  {
    slug: "titanium-lily-earrings",
    reference: "TI 03",
    name: "Titanium Lily Earrings",
    category: "ooak",
    availability: "unique",
    materialLine: "Green titanium, pink stone",
    filterTag: "Earrings",
    story:
      "Long drop earrings in green titanium, shaped like a closed lily, each holding a pink pear-shaped stone.",
    specs: [
      { key: "Material", value: "Coloured titanium" },
      { key: "Edition", value: "One of one" },
      { key: "Price", value: "On request" },
    ],
    images: [{ file: "titanium-lily-earrings-1.jpg", alt: "Pair of long green titanium drop earrings shaped like a closed lily, each holding a pink pear-shaped stone, on gold-coloured hooks." }],
  },
  {
    slug: "titanium-wave-ring",
    reference: "TI 04",
    name: "Titanium Wave Ring",
    category: "ooak",
    availability: "unique",
    materialLine: "Blue titanium",
    filterTag: "Rings",
    story:
      "A wide band of rippled blue titanium set between two polished white-metal edges.",
    specs: [
      { key: "Material", value: "Coloured titanium" },
      { key: "Edition", value: "One of one" },
      { key: "Price", value: "On request" },
    ],
    images: [{ file: "titanium-wave-ring-1.jpg", alt: "Wide ring with a rippled blue titanium band between two polished white-metal edges." }],
  },
  {
    slug: "titanium-swirl-studs",
    reference: "TI 05",
    name: "Titanium Swirl Studs",
    category: "ooak",
    availability: "unique",
    materialLine: "Blue titanium",
    filterTag: "Earrings",
    story:
      "Round stud earrings in blue titanium, carved with a swirl.",
    specs: [
      { key: "Material", value: "Coloured titanium" },
      { key: "Edition", value: "One of one" },
      { key: "Price", value: "On request" },
    ],
    images: [{ file: "titanium-swirl-studs-1.jpg", alt: "Pair of round blue titanium stud earrings carved with a swirl." }],
  },
  {
    slug: "titanium-halo-studs",
    reference: "TI 06",
    name: "Titanium Halo Studs",
    category: "ooak",
    availability: "unique",
    materialLine: "Purple titanium, small stones",
    filterTag: "Earrings",
    story:
      "Stud earrings in purple titanium, ridged in rings around an open circle of small stones.",
    specs: [
      { key: "Material", value: "Coloured titanium" },
      { key: "Edition", value: "One of one" },
      { key: "Price", value: "On request" },
    ],
    images: [{ file: "titanium-halo-studs-1.jpg", alt: "Pair of purple titanium stud earrings, ridged in rings around an open circle of small stones." }],
  },
  {
    slug: "titanium-oval-earrings",
    reference: "TI 07",
    name: "Titanium Oval Earrings",
    category: "ooak",
    availability: "unique",
    materialLine: "Pink titanium, pink stone",
    filterTag: "Earrings",
    story:
      "Oval drop earrings in fluted pink titanium, with a pink oval stone at the centre and a cross of small stones.",
    specs: [
      { key: "Material", value: "Coloured titanium" },
      { key: "Edition", value: "One of one" },
      { key: "Price", value: "On request" },
    ],
    images: [{ file: "titanium-oval-earrings-1.jpg", alt: "Pair of oval drop earrings in fluted pink titanium with a pink oval centre stone and a cross of small stones, on gold-coloured hooks." }],
  },
];

/**
 * The demonstration catalogue from ./seed: invented pieces shown with stock
 * photographs of other makers' work. Archived when the studio's own pieces go
 * in, so the shop never shows both.
 */
export const DEMO_SLUGS = [
  "sweet-pea-ring",
  "meridian-cuff",
  "tideline-pendant",
  "ember-band",
  "kelp-earrings",
  "salt-flat-ring",
  "spectra-band",
  "cordon-chain",
  "petal-studs",
  "dune-cuff",
  "solitaire-sette",
  "wave-hoops",
];

/**
 * Put the studio's pieces into the catalogue and archive the demonstration
 * ones. Runs once: if any studio piece is already there it does nothing, so a
 * later deploy never overwrites a name, price or photograph edited in the
 * admin, and never re-archives a piece the studio chose to restore.
 *
 * Returns whether it installed anything.
 */
export async function installStudioCatalogue(db: Db): Promise<boolean> {
  const present = await db
    .select({ id: piece.id })
    .from(piece)
    .where(inArray(piece.slug, STUDIO_PIECES.map((p) => p.slug)))
    .limit(1);
  if (present.length > 0) return false;

  await db.transaction(async (tx) => {
    for (const [index, p] of STUDIO_PIECES.entries()) {
      const [row] = await tx
        .insert(piece)
        .values({
          slug: p.slug,
          reference: p.reference,
          name: p.name,
          category: p.category,
          availability: p.availability,
          priceCents: 0,
          materialLine: p.materialLine,
          filterTag: p.filterTag,
          story: p.story,
          sortIndex: index,
          publishedAt: new Date(),
        })
        .returning({ id: piece.id });
      if (!row) continue;

      await tx.insert(pieceImage).values(
        p.images.map((image, i) => ({
          pieceId: row.id,
          url: `/photography/pieces/${image.file}`,
          alt: image.alt,
          role: (i === 0 ? "primary" : "detail") as "primary" | "detail",
          width: 1200,
          height: 1500,
          position: i,
        })),
      );

      await tx.insert(pieceSpec).values(
        p.specs.map((s, i) => ({
          pieceId: row.id,
          key: s.key,
          value: s.value,
          position: i,
        })),
      );

      if (p.sizes?.length) {
        await tx.insert(pieceSize).values(
          p.sizes.map((label, i) => ({ pieceId: row.id, label, position: i })),
        );
      }
    }

    await tx
      .update(piece)
      .set({ availability: "archived", updatedAt: new Date() })
      .where(inArray(piece.slug, DEMO_SLUGS));
  });

  return true;
}
