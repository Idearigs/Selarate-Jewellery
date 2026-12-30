import { createHash } from "node:crypto";
import sharp from "sharp";

/**
 * Turns whatever the studio uploads into the one file the site stores.
 *
 * Every upload is decoded and re-encoded rather than stored as sent. That is
 * what makes it safe and consistent:
 *
 *  - A file that is not really an image fails to decode and is refused, however
 *    it is named. The type the browser claims is never trusted.
 *  - Metadata is dropped. Phone and camera files carry the GPS position of
 *    where they were taken — for these, the studio or the maker's home.
 *  - Orientation is baked in, so a portrait shot is never served sideways.
 *  - The long edge is capped. A 40-megapixel original is far more than any
 *    screen shows and next/image resizes from this master anyway.
 *
 * The name is the hash of the stored bytes, so the same photograph uploaded
 * twice is one file, and a file's address never needs to change — which is
 * what lets it be cached for a year.
 */

/** Long edge of the stored master, in pixels. */
const MAX_EDGE = 2400;
/** Below this the photograph cannot fill the product frame without blurring. */
const MIN_EDGE = 600;

const ACCEPTED = new Set(["jpeg", "png", "webp", "heif", "tiff"]);

/** A refusal with a sentence the studio can act on. */
export class ImageError extends Error {}

export interface PreparedImage {
  data: Buffer;
  width: number;
  height: number;
  /** Content-addressed file name, extension included. */
  fileName: string;
  contentType: "image/jpeg";
}

export async function prepareImage(input: Buffer): Promise<PreparedImage> {
  let format: string | undefined;
  let width = 0;
  let height = 0;

  try {
    const meta = await sharp(input, { failOn: "error" }).metadata();
    format = meta.format;
    // EXIF orientations 5–8 are rotated a quarter turn: the stored size is the
    // other way round from the size it will be shown at.
    const turned = (meta.orientation ?? 1) >= 5;
    width = (turned ? meta.height : meta.width) ?? 0;
    height = (turned ? meta.width : meta.height) ?? 0;
  } catch {
    throw new ImageError("That file could not be read as an image.");
  }

  if (!format || !ACCEPTED.has(format)) {
    throw new ImageError("Use a JPEG, PNG, WebP or AVIF photograph.");
  }
  if (Math.min(width, height) < MIN_EDGE) {
    throw new ImageError(
      `That photograph is ${width}×${height}px. It needs to be at least ${MIN_EDGE}px on its short side to look sharp.`,
    );
  }

  try {
    const { data, info } = await sharp(input, { failOn: "error" })
      .rotate() // applies the EXIF orientation, then the tag is dropped
      .resize({
        width: MAX_EDGE,
        height: MAX_EDGE,
        fit: "inside",
        withoutEnlargement: true,
      })
      // A cut-out PNG has no ground of its own; give it the page's paper
      // rather than the black a JPEG would otherwise fill it with.
      .flatten({ background: "#fbfaf8" })
      .toColourspace("srgb")
      .jpeg({ quality: 90, mozjpeg: true })
      .toBuffer({ resolveWithObject: true });

    const hash = createHash("sha256").update(data).digest("hex").slice(0, 32);

    return {
      data,
      width: info.width,
      height: info.height,
      fileName: `${hash}.jpg`,
      contentType: "image/jpeg",
    };
  } catch {
    throw new ImageError("That file could not be read as an image.");
  }
}
