import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Format a raw count for display.
 * 1234 → "1.2K", 15000 → "15K", 2_400_000 → "2.4M", < 1000 → plain number.
 */
export function formatCount(n: number): string {
  if (n >= 1_000_000) {
    const v = (n / 1_000_000).toFixed(1);
    return (v.endsWith(".0") ? v.slice(0, -2) : v) + "M";
  }
  if (n >= 1_000) {
    const v = (n / 1_000).toFixed(1);
    return (v.endsWith(".0") ? v.slice(0, -2) : v) + "K";
  }
  return String(n);
}

const ROOM_COUNT_WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];

/** Spelled-out "N rooms of this type left" label for guest-facing room cards. */
export function roomsLeftLabel(n?: number): string {
  if (!n || n < 1) return "Sold out";
  const word = n <= 10 ? ROOM_COUNT_WORDS[n] : String(n);
  return `${word} room${n === 1 ? "" : "s"} of this type left`;
}

/** Haversine distance in km between two lat/lng points. */
export function haversineKm(
  lat1: number, lng1: number,
  lat2: number, lng2: number,
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
