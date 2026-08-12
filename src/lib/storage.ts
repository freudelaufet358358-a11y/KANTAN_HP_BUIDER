import 'server-only';

import { DeleteObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import sharp from 'sharp';

import { serverEnv } from './env';

/**
 * Media storage on an S3-compatible backend (MinIO in the default stack).
 *
 * Uploads are always re-encoded rather than stored as received: it strips EXIF
 * (which routinely carries GPS coordinates from phone photos), guarantees the
 * bytes we serve really are an image, and cuts file sizes substantially.
 */

const globalForS3 = globalThis as unknown as { s3?: S3Client };

export const s3 =
  globalForS3.s3 ??
  new S3Client({
    endpoint: serverEnv.s3.endpoint,
    region: serverEnv.s3.region,
    credentials: {
      accessKeyId: serverEnv.s3.accessKeyId,
      secretAccessKey: serverEnv.s3.secretAccessKey,
    },
    // MinIO serves buckets as a path segment rather than a hostname prefix.
    forcePathStyle: true,
  });

if (process.env.NODE_ENV !== 'production') {
  globalForS3.s3 = s3;
}

/** Widest rendition we keep. Larger originals are downscaled to this. */
const MAX_DIMENSION = 2400;

export const ACCEPTED_IMAGE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
] as const;

export interface StoredImage {
  key: string;
  url: string;
  width: number;
  height: number;
  size: number;
  mime: string;
}

export class UploadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UploadError';
  }
}

function publicUrlFor(key: string): string {
  return `${serverEnv.s3.publicUrl.replace(/\/$/, '')}/${key}`;
}

/**
 * Re-encodes an image to WebP and stores it.
 *
 * Animated GIFs are passed through unchanged — converting them frame by frame
 * is expensive and usually makes them larger.
 */
export async function storeImage(
  siteId: string,
  file: { buffer: Buffer; mime: string; name: string },
): Promise<StoredImage> {
  if (!ACCEPTED_IMAGE_TYPES.includes(file.mime as (typeof ACCEPTED_IMAGE_TYPES)[number])) {
    throw new UploadError('対応していない画像形式です (JPEG / PNG / WebP / GIF / AVIF)');
  }

  let pipeline = sharp(file.buffer, { animated: file.mime === 'image/gif' });

  let metadata;
  try {
    metadata = await pipeline.metadata();
  } catch {
    // The declared MIME type is attacker-controlled; sharp reading the actual
    // bytes is what proves this is really an image.
    throw new UploadError('画像として読み込めませんでした');
  }

  const isAnimatedGif = file.mime === 'image/gif' && (metadata.pages ?? 1) > 1;

  let body: Buffer;
  let extension: string;
  let outputMime: string;

  if (isAnimatedGif) {
    body = file.buffer;
    extension = 'gif';
    outputMime = 'image/gif';
  } else {
    if ((metadata.width ?? 0) > MAX_DIMENSION || (metadata.height ?? 0) > MAX_DIMENSION) {
      pipeline = pipeline.resize(MAX_DIMENSION, MAX_DIMENSION, {
        fit: 'inside',
        withoutEnlargement: true,
      });
    }
    body = await pipeline.rotate().webp({ quality: 82 }).toBuffer();
    extension = 'webp';
    outputMime = 'image/webp';
  }

  // Re-read dimensions from the output; a resize or EXIF rotation changes them.
  const finalMeta = await sharp(body, { animated: isAnimatedGif }).metadata();

  const key = `${siteId}/${crypto.randomUUID()}.${extension}`;

  await s3.send(
    new PutObjectCommand({
      Bucket: serverEnv.s3.bucket,
      Key: key,
      Body: body,
      ContentType: outputMime,
      CacheControl: 'public, max-age=31536000, immutable',
    }),
  );

  return {
    key,
    url: publicUrlFor(key),
    width: finalMeta.width ?? 0,
    height: finalMeta.height ?? 0,
    size: body.byteLength,
    mime: outputMime,
  };
}

export async function deleteStoredObject(key: string): Promise<void> {
  await s3.send(new DeleteObjectCommand({ Bucket: serverEnv.s3.bucket, Key: key }));
}
