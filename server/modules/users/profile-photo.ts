import "server-only";
import { DeleteObjectCommand, GetObjectCommand, NoSuchKey, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import sharp from "sharp";
import { PROFILE_PHOTO_MAX_BYTES, PROFILE_PHOTO_TYPES } from "@/lib/profile-photo";
import { AppError, ValidationError } from "@/server/core/errors";

export function profilePhotoStorage(userId: string) {
  const endpoint = process.env.AWS_ENDPOINT_URL ?? process.env.ENDPOINT;
  const bucket = process.env.AWS_S3_BUCKET_NAME ?? process.env.BUCKET;
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID ?? process.env.ACCESS_KEY_ID;
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY ?? process.env.SECRET_ACCESS_KEY;
  if (!endpoint || !bucket || !accessKeyId || !secretAccessKey) {
    throw new AppError(503, "PHOTO_STORAGE_UNAVAILABLE", "Profile photo storage is unavailable.");
  }

  const client = new S3Client({
    endpoint,
    region: process.env.AWS_REGION ?? process.env.AWS_DEFAULT_REGION ?? process.env.REGION ?? "auto",
    credentials: { accessKeyId, secretAccessKey },
    forcePathStyle: process.env.AWS_S3_URL_STYLE === "path",
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
  const object = (version: string) => ({ Bucket: bucket, Key: `profile-photos/${userId}/${version}.webp` });

  return {
    upload(version: string, bytes: Buffer) {
      return client.send(new PutObjectCommand({ ...object(version), Body: bytes, ContentType: "image/webp" }));
    },
    async read(version: string) {
      try {
        const response = await client.send(new GetObjectCommand(object(version)));
        return response.Body?.transformToWebStream();
      } catch (error) {
        if (error instanceof NoSuchKey) return undefined;
        throw error;
      }
    },
    async remove(version: string | null) {
      if (!version) return;
      try {
        await client.send(new DeleteObjectCommand(object(version)));
      } catch (error) {
        console.error("Profile photo cleanup failed", { userId, version, error });
      }
    },
  };
}

export async function processProfilePhoto(request: Request) {
  const contentType = request.headers.get("content-type");
  if (!request.body || !contentType || !PROFILE_PHOTO_TYPES.includes(contentType)) {
    throw new ValidationError("Choose a JPEG, PNG, or WebP image.");
  }

  const tooLarge = () => new AppError(413, "PHOTO_TOO_LARGE", "Choose an image up to 5 MB.");
  if (Number(request.headers.get("content-length")) > PROFILE_PHOTO_MAX_BYTES) throw tooLarge();
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
      size += chunk.value.byteLength;
      if (size > PROFILE_PHOTO_MAX_BYTES) {
        await reader.cancel();
        throw tooLarge();
      }
      chunks.push(chunk.value);
    }
  } finally {
    reader.releaseLock();
  }

  try {
    const photo = sharp(Buffer.concat(chunks), { limitInputPixels: 25_000_000 });
    const { format } = await photo.metadata();
    if (`image/${format}` !== contentType) throw new Error("Image format mismatch");
    return await photo.autoOrient().resize(512, 512, { fit: "inside", withoutEnlargement: true }).webp().toBuffer();
  } catch {
    throw new ValidationError("Choose a valid JPEG, PNG, or WebP image up to 25 megapixels.");
  }
}
