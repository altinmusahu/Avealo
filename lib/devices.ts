import { format } from "@/lib/i18n/format";
import type { Messages } from "@/lib/i18n/types";

/**
 * eSIM-compatible phones shown on /compatible-devices/. The lists are a
 * starting point: confirm them with the eSIM provider. Notes per brand are
 * translated, in deviceLabels.notes of the language files.
 */

export type BrandId = "apple" | "samsung" | "google" | "other";

export type DeviceBrand = {
  id: BrandId;
  label: string;
  /** In English, which is what searches match against; modelName() is what people read. */
  models: string[];
};

export const DEVICE_BRANDS: DeviceBrand[] = [
  {
    id: "apple",
    label: "Apple",
    models: [
      "iPhone 18 series",
      "iPhone 17 series",
      "iPhone Air",
      "iPhone 16 / 16 Plus / 16 Pro / 16 Pro Max",
      "iPhone 16e",
      "iPhone 15 series",
      "iPhone 14 series",
      "iPhone 13 series",
      "iPhone 12 series",
      "iPhone 11 series",
      "iPhone SE (2nd gen and later)",
      "iPhone XS / XS Max / XR",
      "iPad Wi‑Fi + Cellular (recent models)",
    ],
  },
  {
    id: "samsung",
    label: "Samsung",
    models: [
      "Galaxy S25 series",
      "Galaxy S24 series",
      "Galaxy S23 series",
      "Galaxy S22 series",
      "Galaxy S21 series",
      "Galaxy S20 series",
      "Galaxy Z Fold (all models)",
      "Galaxy Z Flip (all models)",
      "Galaxy Note 20 series",
      "Galaxy A55 / A54",
      "Galaxy A35",
    ],
  },
  {
    id: "google",
    label: "Google Pixel",
    models: [
      "Pixel 10 series",
      "Pixel 9 series",
      "Pixel 9a",
      "Pixel 8 series",
      "Pixel 8a",
      "Pixel 7 series",
      "Pixel 7a",
      "Pixel 6 series",
      "Pixel 6a",
      "Pixel 5 / 5a",
      "Pixel 4 series",
      "Pixel 3 / 3a",
    ],
  },
  {
    id: "other",
    label: "Other brands",
    models: [
      "Motorola Razr (2022 and later)",
      "Motorola Edge 40 / 50",
      "OnePlus 11 / 12 / 13",
      "Xiaomi 13 / 14 / 15",
      "Huawei P40 / Mate 40 Pro",
      "Oppo Find X5 / X8",
      "Sony Xperia 1 IV and later",
      "Nokia X30 / XR21",
      "Fairphone 4 / 5",
      "Honor Magic 5 Pro and later",
    ],
  },
];

type DeviceLabels = Messages["deviceLabels"];

export const brandName = (brand: DeviceBrand, t: DeviceLabels) => (brand.id === "other" ? t.otherBrands : brand.label);

const WORDING: [RegExp, keyof Omit<DeviceLabels, "notes" | "otherBrands">][] = [
  [/^(?<model>.+) series$/, "series"],
  [/^(?<model>.+) \(all models\)$/, "allModels"],
  [/^(?<model>.+) \(recent models\)$/, "recentModels"],
  [/^(?<model>.+) \(2nd gen and later\)$/, "secondGen"],
  [/^(?<model>.+) \((?<year>\d{4}) and later\)$/, "fromYear"],
  [/^(?<model>.+) and later$/, "andLater"],
];

/** "Galaxy S25 series" → "Galaxy S25-Serie": the model stays, the words around it are translated. */
export function modelName(model: string, t: DeviceLabels) {
  for (const [pattern, key] of WORDING) {
    const parts = pattern.exec(model)?.groups;
    if (parts) return format(t[key], parts);
  }
  return model;
}
