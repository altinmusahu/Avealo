import { ImageResponse } from "next/og";
export const size = { width: 180, height: 180 };
export const contentType = "image/png";
export default function AppleIcon() {
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        width: "100%",
        height: "100%",
        background: "#1e2a6e",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <svg width="160" height="160" viewBox="0 0 64 64">
        <circle cx="45" cy="18" r="4.5" fill="#34c5b2" />
        <path
          d="M21 30c3-5 20-6 20 4v17h-6v-3c-8 7-20 2-20-6 0-8 9-10 20-8 0-5-7-6-11-2Zm14 9c-7-1-14 0-14 4 0 5 14 5 14-4Z"
          fill="#ffffff"
        />
      </svg>
    </div>,
    size,
  );
}
