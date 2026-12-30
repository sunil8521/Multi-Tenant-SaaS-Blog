import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const S3_BASE_URL =
  (import.meta.env.VITE_S3_BASE_URL as string | undefined) ||
  "https://blogapp0x.s3.us-east-1.amazonaws.com";

export function getImageUrl(keyOrUrl?: string | null): string {
  if (!keyOrUrl) return "";
  if (keyOrUrl.startsWith("http://") || keyOrUrl.startsWith("https://")) {
    return keyOrUrl;
  }
  return `${S3_BASE_URL.replace(/\/$/, "")}/${keyOrUrl.replace(/^\//, "")}`;
}
