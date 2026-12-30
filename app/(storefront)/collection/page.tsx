import type { Metadata } from "next";
import Link from "next/link";
import { CategoryTab, ChipLink } from "@/components/ui/chip";
import { ProductCard } from "@/components/storefront/product-card";
import { Reveal } from "@/components/ui/reveal";
import { UnderlineLink } from "@/components/ui/button";
import { CATEGORIES } from "@/lib/categories";
import { listPieces } from "@/lib/db/queries/pieces";
import { FILTERS, type Category, type Filter } from "@/lib/types";
import { JsonLd, breadcrumbJsonLd } from "@/lib/seo/jsonld";

/**
 * Serves both product categories from one page via tabs.
 *
 * State lives in the URL (?category=&filter=&sort=) rather than in React, which
 * makes every category/filter combination independently linkable, shareable and
 * crawlable. That is an SEO requirement on a ten-piece catalogue, not a
 * stylistic preference.
 */
export const revalidate = 3600;

/* Shared with the homepage entry section — the blurb is also this page's meta
   description, so two copies drifting would be an SEO defect. */
const COPY = CATEGORIES;

type Search = { category?: string; filter?: string; sort?: string };

function parse(search: Search) {
  const category: Category = search.category === "fine" ? "fine" : "ooak";
  const filter: Filter = (FILTERS as readonly string[]).includes(
    search.filter ?? "",
  )
    ? (search.filter as Filter)
    : "All";
  const ascending = search.sort === "asc";
  return { category, filter, ascending };
}

/** Preserves the other params when building a link — tabs must not lose sort. */
function href(base: ReturnType<typeof parse>, patch: Partial<ReturnType<typeof parse>>) {
  const next = { ...base, ...patch };
  const params = new URLSearchParams({ category: next.category });
  if (next.filter !== "All") params.set("filter", next.filter);
  if (next.ascending) params.set("sort", "asc");
  return `/collection?${params.toString()}`;
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<Search>;
}): Promise<Metadata> {
  const { category } = parse(await searchParams);
  const copy = COPY[category];
  return {
    title: copy.title,
    description: copy.blurb,
    alternates: { canonical: `/collection?category=${category}` },
  };
}

export default async function CollectionPage({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  const state = parse(await searchParams);
  const copy = COPY[state.category];
  // The whole category in one read; the filter is applied here so the toolbar
  // can offer only the kinds of piece this category actually holds.
  const all = await listPieces({ ...state, filter: "All" });
  const pieces =
    state.filter === "All" ? all : all.filter((p) => p.filter === state.filter);

  const kinds = FILTERS.filter((f) => f !== "All" && all.some((p) => p.filter === f));
  // With a single kind there is nothing to choose between.
  const filters: Filter[] = kinds.length > 1 ? ["All", ...kinds] : [];
  // Sorting by price means nothing when no piece shows one.
  const sortable = all.filter((p) => p.priceCents > 0).length > 1;

  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Collection", path: "/collection" },
          { name: copy.title, path: `/collection?category=${state.category}` },
        ])}
      />

      {/* Title block. One column: the name, then one short paragraph. The
          breadcrumb and the piece count that used to sit here said nothing the
          tabs below do not already say. */}
      <section className="page-x flex flex-col gap-4 pb-9 pt-10 xl:gap-5 xl:pb-12 xl:pt-16">
        <h1 className="text-title-m xl:text-[44px] xl:leading-[1.08]">
          {copy.title}
        </h1>
        <p className="max-w-[560px] text-body text-ink/72">{copy.blurb}</p>
      </section>

      {/* One toolbar on one rule: the two categories on the left, and on the
          right only the filters that would actually show something. */}
      <div className="page-x border-b border-ink/12">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between md:gap-10">
          <div
            role="tablist"
            aria-label="Categories"
            className="scrollbar-none -mx-5 flex justify-center overflow-x-auto px-5 md:mx-0 md:justify-start md:overflow-visible md:px-0"
          >
            <CategoryTab
              active={state.category === "ooak"}
              href={href(state, { category: "ooak", filter: "All" })}
            >
              One of a Kind
            </CategoryTab>
            <CategoryTab
              active={state.category === "fine"}
              href={href(state, { category: "fine", filter: "All" })}
            >
              Limited Editions
            </CategoryTab>
          </div>

          {(filters.length > 0 || sortable) && (
            <div className="scrollbar-none -mx-5 flex items-center gap-6 overflow-x-auto px-5 py-4 md:mx-0 md:gap-7 md:overflow-visible md:px-0 md:py-0 md:pb-[18px]">
              {filters.map((f) => (
                <ChipLink
                  key={f}
                  href={href(state, { filter: f })}
                  active={state.filter === f}
                  variant="underline"
                  className="shrink-0"
                >
                  {f}
                </ChipLink>
              ))}
              {sortable && (
                <ChipLink
                  href={href(state, { ascending: !state.ascending })}
                  active
                  variant="underline"
                  className="shrink-0 md:ml-4"
                >
                  Price {state.ascending ? "↑" : "↓"}
                </ChipLink>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Grid. The heading is visually hidden — the design has no title over
          the grid, but product names are h3, and jumping h1 → h3 breaks the
          document outline for screen-reader users navigating by heading. */}
      <section
        aria-labelledby="pieces-heading"
        className="page-x grid grid-cols-2 gap-x-4 gap-y-10 pb-16 pt-8 md:grid-cols-3 md:gap-x-6 md:gap-y-12 xl:grid-cols-4 xl:pb-26 xl:pt-10"
      >
        <h2 id="pieces-heading" className="sr-only">
          {copy.title} &mdash; {pieces.length}{" "}
          {pieces.length === 1 ? "piece" : "pieces"}
        </h2>
        {pieces.map((p, i) => (
          <ProductCard
            key={p.slug}
            piece={p}
            showTag
            index={i}
            priority={i < 4}
            sizes="(min-width: 1280px) 25vw, (min-width: 768px) 33vw, 50vw"
          />
        ))}
        {pieces.length === 0 && (
          <p className="col-span-full py-16 text-body text-ink/72">
            Nothing in this category at the moment.{" "}
            <Link href="/collection" className="border-b border-ink/30">
              See the whole collection
            </Link>
            .
          </p>
        )}
      </section>

      {/* Commissions band. Text only: the photograph for it has not been
          taken, and a hatched placeholder is not something to show a visitor. */}
      <Reveal as="section" className="bg-paper-alt">
        <div className="page-x mx-auto flex max-w-[760px] flex-col items-center gap-5 py-16 text-center xl:py-22">
          <p className="font-mono text-label uppercase tracking-[0.22em] text-ink/64">
            Commissions
          </p>
          <h2 className="text-section-m leading-[1.18] xl:text-[34px]">
            A piece drawn around your own stone.
          </h2>
          <p className="max-w-[440px] text-body text-ink/72">
            The studio takes a small number of commissions each year. It begins
            with a conversation about the stone and how the piece will be worn.
          </p>
          <UnderlineLink href="/contact" className="border-ink tracking-[0.18em]">
            Begin a commission
          </UnderlineLink>
        </div>
      </Reveal>
    </>
  );
}
