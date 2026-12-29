/**
 * Shared between middleware.ts (which reads the cookie) and app/preview/route.ts
 * (which sets it). A route file may only export HTTP handlers, so the name
 * cannot live there, and a literal repeated in two files is a rename away from
 * a gate that silently stops gating.
 */
export const PREVIEW_COOKIE = "preview_access";

/**
 * The value the preview cookie must carry.
 *
 * It used to be the literal "1", and the middleware only checked that the
 * cookie existed — so anyone could set it by hand and walk past the holding
 * page, PREVIEW_TOKEN or not. It is now an HMAC keyed on AUTH_SECRET, which
 * cannot be produced without the secret.
 *
 * Web Crypto rather than node:crypto: this runs in the middleware, on the edge
 * runtime, as well as in the /preview route. With no AUTH_SECRET (local dev)
 * it falls back to "1"; production refuses to boot without the secret.
 */
export async function previewCookieValue(): Promise<string> {
  const secret = process.env.AUTH_SECRET;
  if (!secret) return "1";

  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode("preview-access-v1"),
  );
  return Array.from(new Uint8Array(signature), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}
