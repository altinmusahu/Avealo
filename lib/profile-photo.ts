export const PROFILE_PHOTO_PATH = "/api/users/me/photo/";
export const PROFILE_PHOTO_MAX_BYTES = 5 * 1024 * 1024;
export const PROFILE_PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

export function profilePhotoVersion(image: string | null) {
  const prefix = `${PROFILE_PHOTO_PATH}?v=`;
  if (!image?.startsWith(prefix)) return null;
  const version = image.slice(prefix.length);
  return /^[a-f0-9-]{36}$/.test(version) ? version : null;
}
