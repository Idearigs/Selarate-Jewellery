/**
 * The studio's name, in one place.
 *
 * It appears in the wordmark, the page-title template, OG images, JSON-LD and
 * every transactional email — nine surfaces that must never disagree, because a
 * mismatched sender name is what phishing looks like.
 *
 * Spelled with its accents, "Sélarté", as on the studio's own logo. The
 * registered domain is the unaccented selaratejewellery.com — a domain cannot
 * carry accents — so the name and the address differ by design.
 *
 * The wordmark renders this uppercased in CSS — "SÉLARTÉ".
 *
 * `settings.studioName` in the database overrides this for the JewelryStore
 * JSON-LD, so the owner can correct it without a deploy. This is the fallback.
 */
export const BRAND_NAME = "Sélarté";

/**
 * The goldsmith. Named here beside the studio because the two appear together
 * on the homepage maker band, the About page and the Atelier, and a studio
 * that cannot keep its own maker's name consistent across three pages is not
 * a studio anyone trusts with five figures.
 */
export const MAKER_NAME = "Mr. Chamal Jayasingha";

/** Used where the name is combined with a description, e.g. the OG alt text. */
export const BRAND_TAGLINE = "One-of-a-kind fine jewelry";
