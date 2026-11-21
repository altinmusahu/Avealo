"use client";

import Image from "next/image";
import { useState } from "react";
import { profilePhotoVersion } from "@/lib/profile-photo";

export function ProfileAvatar({ image, initials, size }: { image: string | null; initials: string; size: number }) {
  const [failedImage, setFailedImage] = useState<string>();
  if (!image || !profilePhotoVersion(image) || image === failedImage) return initials;
  return (
    <Image
      src={image}
      alt=""
      width={size}
      height={size}
      unoptimized
      onError={() => setFailedImage(image)}
      style={{ width: "100%", height: "100%", borderRadius: "inherit", objectFit: "cover" }}
    />
  );
}
