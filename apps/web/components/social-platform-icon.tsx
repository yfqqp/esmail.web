import type { CSSProperties } from "react";

export type SocialPlatform = "github" | "instagram" | "linkedin" | "telegram" | "youtube" | "x" | "tiktok" | "website" | "vk" | "tellonym" | "other";

const paths: Record<Exclude<SocialPlatform, "instagram" | "linkedin" | "website" | "other">, string> = {
  github: "M12 .9a11.1 11.1 0 0 0-3.5 21.6c.6.1.8-.2.8-.6v-2.1c-3.3.7-4-1.4-4-1.4-.5-1.3-1.3-1.6-1.3-1.6-1.1-.8.1-.8.1-.8 1.2.1 1.8 1.2 1.8 1.2 1.1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.8-1.6-2.7-.3-5.5-1.4-5.5-6.1 0-1.4.5-2.5 1.2-3.4-.1-.3-.5-1.6.1-3.3 0 0 1-.3 3.5 1.3a12 12 0 0 1 6.4 0c2.4-1.6 3.5-1.3 3.5-1.3.7 1.7.3 3 .1 3.3.8.9 1.2 2 1.2 3.4 0 4.7-2.8 5.8-5.5 6.1.4.4.8 1.1.8 2.2v3.2c0 .4.2.7.8.6A11.1 11.1 0 0 0 12 .9Z",
  telegram: "M21.7 3.4 18.5 20c-.2 1.2-.9 1.5-1.8.9l-5-3.7-2.4 2.3c-.3.3-.6.6-1.2.6l.4-5.1 9.3-8.4c.4-.4-.1-.6-.6-.2L5.7 13.7.8 12.2c-1.1-.3-1.1-1 .2-1.5L20 3.3c.9-.3 1.9.2 1.7.1Z",
  youtube: "M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.8ZM9.6 15.6V8.4l6.2 3.6-6.2 3.6Z",
  x: "M18.9 2h3.3l-7.2 8.2L23.5 22h-6.6l-5.2-6.8L5.7 22H2.4l7.7-8.8L1.9 2h6.8l4.7 6.2L18.9 2Zm-1.2 18h1.8L7.8 3.9H5.9L17.7 20Z",
  tiktok: "M18.2 2h-3.6v13.1a3.1 3.1 0 1 1-2.7-3.1V8.3a6.8 6.8 0 1 0 6.3 6.8V8.5a8.4 8.4 0 0 0 4.8 1.5V6.4A4.8 4.8 0 0 1 18.2 2Z",
  vk: "M3 7.2c.1 7 3.7 11.2 10 11.2h.4v-4c2.3.2 4 1.5 4.9 4h3.8c-1-3.4-3-5.2-4.9-6.1 1.9-1.1 3.5-3.2 4.1-6.1h-3.5c-.7 2.4-2.2 4.2-4.4 4.4V6.2h-3.6v8.1C7.5 13.7 6.1 10.8 6 7.2H3Z",
  tellonym: "M12 2.2a9.8 9.8 0 1 0 0 19.6 9.8 9.8 0 0 0 0-19.6Zm0 3.1a2.1 2.1 0 1 1 0 4.2 2.1 2.1 0 0 1 0-4.2Zm0 13.3a6.6 6.6 0 0 1-5.5-3c.1-2.4 3.7-3.7 5.5-3.7s5.4 1.3 5.5 3.7a6.6 6.6 0 0 1-5.5 3Z"
};

export function SocialPlatformIcon({ platform, size = 24, style }: { platform: string; size?: number; style?: CSSProperties }) {
  const common = { width: size, height: size, viewBox: "0 0 24 24", fill: "currentColor", "aria-hidden": true as const, style };
  if (platform === "instagram") return <svg {...common}><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" strokeWidth="2"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="2"/><circle cx="17.5" cy="6.8" r="1.2"/></svg>;
  if (platform === "linkedin") return <svg {...common}><path d="M5 8.5H2V22h3V8.5ZM3.5 2A1.8 1.8 0 1 0 3.5 5.6 1.8 1.8 0 0 0 3.5 2ZM22 13.7c0-4-2.1-5.8-4.9-5.8a4.2 4.2 0 0 0-3.8 2.1V8.5h-3V22h3v-7.1c0-1.9.4-3.7 2.7-3.7s2.3 2.1 2.3 3.8V22h3.1l.6-8.3Z"/></svg>;
  if (platform === "website") return <svg {...common}><path d="M14 3h7v7h-2V6.4l-9.3 9.3-1.4-1.4L17.6 5H14V3ZM5 5h6v2H5v12h12v-6h2v8H3V5h2Z"/></svg>;
  if (platform === "other") return <svg {...common}><path d="M12 2 14 8l6-3-3 6 6 2-6 2 3 6-6-3-2 6-2-6-6 3 3-6-6-2 6-2-3-6 6 3 2-6Z"/></svg>;
  const d = paths[platform as keyof typeof paths];
  if (!d) return <svg {...common}><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm1 15h-2v-2h2v2Zm0-4h-2V7h2v6Z"/></svg>;
  return <svg {...common}><path d={d}/></svg>;
}
