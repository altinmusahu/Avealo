import { randomUUID } from "node:crypto";
import { PROFILE_PHOTO_PATH, profilePhotoVersion } from "@/lib/profile-photo";
import { userService } from "@/server/container";
import { ConflictError, ForbiddenError, NotFoundError } from "@/server/core/errors";
import { noContent, ok, route } from "@/server/core/http";
import { requireUser } from "@/server/modules/auth/auth.guard";
import { processProfilePhoto, profilePhotoStorage } from "@/server/modules/users/profile-photo";

export const GET = route(async (request) => {
  const user = await requireUser();
  const version = profilePhotoVersion(user.image);
  if (!version || request.nextUrl.searchParams.get("v") !== version) throw new NotFoundError("Profile photo");
  const body = await profilePhotoStorage(user.id).read(version);
  if (!body) throw new NotFoundError("Profile photo");
  return new Response(body, {
    headers: {
      "Content-Type": "image/webp",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
});

export const POST = route(async (request) => {
  const user = await requireUser();
  if (!user.emailVerified) throw new ForbiddenError();
  const storage = profilePhotoStorage(user.id);
  const bytes = await processProfilePhoto(request);
  const version = randomUUID();
  const image = `${PROFILE_PHOTO_PATH}?v=${version}`;
  await storage.upload(version, bytes);
  try {
    await userService.replaceProfilePhoto(user.id, user.image, image);
  } catch (error) {
    if (error instanceof ConflictError) await storage.remove(version);
    throw error;
  }
  await storage.remove(profilePhotoVersion(user.image));
  return ok({ image });
});

export const DELETE = route(async () => {
  const user = await requireUser();
  if (!user.emailVerified) throw new ForbiddenError();
  const version = profilePhotoVersion(user.image);
  if (!version) return noContent();
  const storage = profilePhotoStorage(user.id);
  await userService.replaceProfilePhoto(user.id, user.image, null);
  await storage.remove(version);
  return noContent();
});
