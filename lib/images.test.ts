import { existsSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { ImageError, prepareImage } from "./images";
import { deleteImage, putImage } from "./storage";

/**
 * Upload handling. The cases are the ways an upload can be wrong or unsafe,
 * not the happy path: files that are not images, files that leak where they
 * were taken, and files too small to show.
 */

const photo = (width: number, height: number) =>
  sharp({
    create: { width, height, channels: 3, background: { r: 180, g: 140, b: 60 } },
  });

describe("prepareImage", () => {
  it("refuses a file that is not an image, whatever it claims to be", async () => {
    const fake = Buffer.from("<?php system($_GET['c']); ?>".repeat(50));
    await expect(prepareImage(fake)).rejects.toBeInstanceOf(ImageError);
  });

  it("refuses a photograph too small to fill the product frame", async () => {
    const small = await photo(500, 400).jpeg().toBuffer();
    await expect(prepareImage(small)).rejects.toThrow(/at least 600px/);
  });

  it("strips location and camera metadata", async () => {
    const tagged = await photo(1200, 1500)
      .withExif({
        IFD0: { Make: "TestCam", Copyright: "studio" },
        IFD3: { GPSLatitudeRef: "N", GPSLatitude: "6/1 55/1 0/1" },
      })
      .jpeg()
      .toBuffer();
    expect((await sharp(tagged).metadata()).exif).toBeDefined();

    const { data } = await prepareImage(tagged);
    expect((await sharp(data).metadata()).exif).toBeUndefined();
  });

  it("bakes in the orientation so a portrait shot is stored upright", async () => {
    // 1500×1200 pixels, tagged "rotate a quarter turn": really a portrait.
    const sideways = await photo(1500, 1200).withMetadata({ orientation: 6 }).jpeg().toBuffer();

    const out = await prepareImage(sideways);
    expect([out.width, out.height]).toEqual([1200, 1500]);
    expect((await sharp(out.data).metadata()).orientation).toBeUndefined();
  });

  it("caps the long edge and never enlarges", async () => {
    const huge = await prepareImage(await photo(6000, 4000).jpeg().toBuffer());
    expect([huge.width, huge.height]).toEqual([2400, 1600]);

    const modest = await prepareImage(await photo(900, 1100).jpeg().toBuffer());
    expect([modest.width, modest.height]).toEqual([900, 1100]);
  });

  it("stores a JPEG and puts a cut-out on paper, not on black", async () => {
    const cutout = await sharp({
      create: { width: 800, height: 800, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
    })
      .png()
      .toBuffer();

    const out = await prepareImage(cutout);
    const meta = await sharp(out.data).metadata();
    expect(meta.format).toBe("jpeg");

    const { data } = await sharp(out.data).raw().toBuffer({ resolveWithObject: true });
    // Paper is #fbfaf8; allow for JPEG rounding.
    expect(data[0]).toBeGreaterThan(235);
    expect(data[2]).toBeGreaterThan(225);
  });

  it("names the file after its contents, so the same upload is one file", async () => {
    const source = await photo(1000, 1250).jpeg().toBuffer();
    const a = await prepareImage(source);
    const b = await prepareImage(source);
    const other = await prepareImage(await photo(1000, 1251).jpeg().toBuffer());

    expect(a.fileName).toMatch(/^[a-f0-9]{32}\.jpg$/);
    expect(a.fileName).toBe(b.fileName);
    expect(a.fileName).not.toBe(other.fileName);
  });
});

describe("local storage", () => {
  const dir = path.join(process.cwd(), "public", "photography", "uploads");

  it("writes a file, serves it from the upload area, and deletes it again", async () => {
    const { data, fileName, contentType } = await prepareImage(
      await photo(700, 900).jpeg().toBuffer(),
    );

    const url = await putImage(fileName, data, contentType);
    expect(url).toBe(`/photography/uploads/${fileName}`);
    expect(existsSync(path.join(dir, fileName))).toBe(true);

    await deleteImage(url);
    expect(existsSync(path.join(dir, fileName))).toBe(false);
  });

  it("never deletes anything outside its own upload area", async () => {
    const seeded = path.join(process.cwd(), "public", "photography", "hero-hand.jpg");
    expect(existsSync(seeded)).toBe(true);

    await deleteImage("/photography/hero-hand.jpg");
    await deleteImage("/photography/uploads/../hero-hand.jpg");
    await deleteImage("https://elsewhere.example/photography/uploads/x.jpg");

    expect(existsSync(seeded)).toBe(true);
  });
});
