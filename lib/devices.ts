/**
 * eSIM-compatible phones shown on /devices. The lists are a starting point —
 * confirm them with the eSIM provider before launch ([PROVIDER] below).
 */

export type BrandId = "apple" | "samsung" | "google" | "other";

export type DeviceBrand = {
  id: BrandId;
  label: string;
  models: string[];
  note: string;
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
      "iPad with Wi‑Fi + Cellular (recent models)",
    ],
    note: "iPhone XS and later support eSIM. Some models sold in certain countries (for example, mainland China or Hong Kong) may not include eSIM. List to be confirmed with [PROVIDER] before launch.",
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
    note: "Some Galaxy models sold in the US, South Korea or mainland China may not include eSIM. List to be confirmed with [PROVIDER] before launch.",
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
    note: "Pixel 3 models bought in Australia, Japan or Taiwan may not support eSIM. List to be confirmed with [PROVIDER] before launch.",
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
    note: "eSIM support on these brands varies by model and region. Use the *#06# check above, or ask us before you buy. List to be confirmed with [PROVIDER] before launch.",
  },
];
