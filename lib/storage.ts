import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { env } from "@/lib/env";

/**
 * Where uploaded photographs live.
 *
 *  s3     Production. MinIO (or any S3-compatible store), reached at
 *         S3_ENDPOINT and served to browsers from S3_PUBLIC_URL — in the
 *         shipped Docker setup that is Caddy's /media route.
 *  local  Development only, when no S3 settings are present: files are written
 *         under public/photography/uploads and served by Next itself. Nothing
 *         to install, same as the dev database.
 *  none   Production with storage not configured. Uploads are refused with a
 *         clear message rather than written to a container's disk, where they
 *         would vanish on the next deploy.
 *
 * Nothing outside this module knows which one is in use; callers get a URL.
 */

const LOCAL_DIR = path.join(process.cwd(), "public", "photography", "uploads");
const LOCAL_URL_PREFIX = "/photography/uploads/";

export type StorageMode = "s3" | "local" | "none";

export function storageMode(): StorageMode {
  if (
    env.S3_ENDPOINT &&
    env.S3_ACCESS_KEY_ID &&
    env.S3_SECRET_ACCESS_KEY &&
    env.S3_PUBLIC_URL
  ) {
    return "s3";
  }
  return env.isProd ? "none" : "local";
}

export class StorageNotConfigured extends Error {
  constructor() {
    super(
      "Photo storage is not set up on this server. Set S3_ENDPOINT, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY and S3_PUBLIC_URL.",
    );
  }
}

/* ------------------------------------------------------------------ S3 ---- */

type S3Module = typeof import("@aws-sdk/client-s3");
let s3: Promise<{ sdk: S3Module; client: import("@aws-sdk/client-s3").S3Client }> | null =
  null;

function getS3() {
  // Imported on first use: the SDK is large, and the storefront — which never
  // uploads anything — should not pay for loading it.
  s3 ??= (async () => {
    const sdk = await import("@aws-sdk/client-s3");
    const client = new sdk.S3Client({
      endpoint: env.S3_ENDPOINT,
      region: "us-east-1", // MinIO ignores it; the SDK requires one
      forcePathStyle: true, // MinIO serves buckets as paths, not subdomains
      credentials: {
        accessKeyId: env.S3_ACCESS_KEY_ID!,
        secretAccessKey: env.S3_SECRET_ACCESS_KEY!,
      },
    });
    await ensureBucket(sdk, client);
    return { sdk, client };
  })();
  // A failed first connection must not poison every later upload.
  s3.catch(() => {
    s3 = null;
  });
  return s3;
}

/**
 * First upload on a fresh server: create the bucket and let anyone read from
 * it. Photographs are public by nature — they are on the storefront — and
 * without this policy every image URL answers 403. An existing bucket is left
 * exactly as it is; its policy is the operator's to manage.
 */
async function ensureBucket(sdk: S3Module, client: import("@aws-sdk/client-s3").S3Client) {
  const Bucket = env.S3_BUCKET;
  try {
    await client.send(new sdk.HeadBucketCommand({ Bucket }));
    return;
  } catch (error) {
    const status = (error as { $metadata?: { httpStatusCode?: number } }).$metadata
      ?.httpStatusCode;
    if (status !== 404) throw error;
  }

  await client.send(new sdk.CreateBucketCommand({ Bucket }));
  await client.send(
    new sdk.PutBucketPolicyCommand({
      Bucket,
      Policy: JSON.stringify({
        Version: "2012-10-17",
        Statement: [
          {
            Effect: "Allow",
            Principal: { AWS: ["*"] },
            Action: ["s3:GetObject"],
            Resource: [`arn:aws:s3:::${Bucket}/*`],
          },
        ],
      }),
    }),
  );
}

/* --------------------------------------------------------------- public ---- */

/** Store a prepared image and return the URL it is served from. */
export async function putImage(
  fileName: string,
  data: Buffer,
  contentType: string,
): Promise<string> {
  const mode = storageMode();

  if (mode === "s3") {
    const { sdk, client } = await getS3();
    await client.send(
      new sdk.PutObjectCommand({
        Bucket: env.S3_BUCKET,
        Key: fileName,
        Body: data,
        ContentType: contentType,
        // The name is a hash of the contents, so it can be cached forever.
        CacheControl: "public, max-age=31536000, immutable",
      }),
    );
    return `${env.S3_PUBLIC_URL!.replace(/\/$/, "")}/${fileName}`;
  }

  if (mode === "local") {
    await mkdir(LOCAL_DIR, { recursive: true });
    await writeFile(path.join(LOCAL_DIR, fileName), data);
    return `${LOCAL_URL_PREFIX}${fileName}`;
  }

  throw new StorageNotConfigured();
}

/**
 * Remove a stored image by its URL.
 *
 * Only ever touches files this module wrote: a URL outside the upload area —
 * the seeded photographs in public/photography, an image on another host — is
 * ignored. Failures are logged, not thrown; a file left behind costs a few
 * hundred kilobytes, while an error here would block removing the photograph
 * from the piece.
 */
export async function deleteImage(url: string): Promise<void> {
  try {
    const publicBase = env.S3_PUBLIC_URL?.replace(/\/$/, "");

    if (publicBase && url.startsWith(`${publicBase}/`) && storageMode() === "s3") {
      const key = url.slice(publicBase.length + 1);
      if (!/^[a-f0-9]{32}\.jpg$/.test(key)) return;
      const { sdk, client } = await getS3();
      await client.send(new sdk.DeleteObjectCommand({ Bucket: env.S3_BUCKET, Key: key }));
      return;
    }

    if (url.startsWith(LOCAL_URL_PREFIX)) {
      const name = url.slice(LOCAL_URL_PREFIX.length);
      // The pattern is the whole defence against a crafted path: nothing but
      // a name this module could have produced is ever unlinked.
      if (!/^[a-f0-9]{32}\.jpg$/.test(name)) return;
      await unlink(path.join(LOCAL_DIR, name));
    }
  } catch (error) {
    console.error("[storage] could not delete", url, error);
  }
}
