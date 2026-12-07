// One question per day, cycling through all of them before repeating.
import { daysBetween } from "./dates.js";

export function dailyIndex(day, count) {
  if (count < 1) return 0;
  return ((daysBetween("2026-01-01", day) % count) + count) % count;
}
