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
        background: "#fcf7f0",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <svg width="160" height="160" viewBox="0 0 64 64">
        <path
          d="M16 18Q31 8 49 13"
          fill="none"
          stroke="#d9a458"
          strokeWidth="2.4"
        />
        <path d="m46 8 4 3 6-1-5 4-1 6-2-5-5-1 4-1Z" fill="#d9a458" />
        <path
          d="M21 30c3-5 20-6 20 4v17h-6v-3c-8 7-20 2-20-6 0-8 9-10 20-8 0-5-7-6-11-2Zm14 9c-7-1-14 0-14 4 0 5 14 5 14-4Z"
          fill="#232d33"
        />
      </svg>
    </div>,
    size,
  );
}
