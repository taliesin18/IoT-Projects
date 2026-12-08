// Saved state: pure functions only. The caller owns localStorage.
import { daysBetween } from "./dates.js";

export const STORAGE_KEY = "devops-daily-v1";

const LEVELS = [
  [0, "Intern"], [150, "Junior"], [500, "Associate"], [1100, "Mid-level"],
  [2000, "Senior"], [3500, "Staff"], [5500, "Principal"],
];

export const defaultState = () => ({
  version: 1, xp: 0, streak: 0, lastDay: null,
  daily: {}, learned: {}, cards: {}, notes: {}, missed: {},
});

const isMap = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const isCount = (v) => Number.isFinite(v) && v >= 0;
const isDay = (v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);

// What a valid entry looks like in each saved map. Entries of any other shape are dropped on load.
const ENTRY_OK = {
  daily: (v) => v === 0 || v === 1,
  learned: isDay,
  missed: isDay,
  cards: (v) => isMap(v) && Number.isInteger(v.box) && v.box >= 1 && v.box <= 5 && isDay(v.due), // 5 = number of Leitner boxes
  notes: (v) => isMap(v) && typeof v.text === "string" && typeof v.updated === "string",
};

// Keeps every field that has the right shape and defaults the rest, so old or damaged data never crashes the app.
export function loadState(raw) {
  const base = defaultState();
  let saved;
  try {
    saved = JSON.parse(raw);
  } catch {
    return base;
  }
  if (!isMap(saved)) return base;
  if (isCount(saved.xp)) base.xp = saved.xp;
  if (isCount(saved.streak)) base.streak = saved.streak;
  if (isDay(saved.lastDay)) base.lastDay = saved.lastDay;
  for (const [key, ok] of Object.entries(ENTRY_OK)) {
    if (isMap(saved[key])) base[key] = Object.fromEntries(Object.entries(saved[key]).filter(([, v]) => ok(v)));
  }
  return base;
}

export const serializeState = (state) => JSON.stringify(state);

export function recordActivity(state, today) {
  if (state.lastDay === null) return { ...state, streak: 1, lastDay: today };
  const gap = daysBetween(state.lastDay, today);
  if (gap === 1) return { ...state, streak: state.streak + 1, lastDay: today };
  if (gap > 1) return { ...state, streak: 1, lastDay: today };
  return state; // same day, or the device clock moved backwards
}

// The streak to show: it lapses after a skipped day even though the saved number only changes on the next activity.
export function currentStreak(state, today) {
  if (state.lastDay === null) return 0;
  return daysBetween(state.lastDay, today) > 1 ? 0 : state.streak;
}

export const addXp =(state, n) => ({ ...state, xp: state.xp + n });

export function levelFor(xp) {
  let i = LEVELS.length - 1;
  while (LEVELS[i][0] > xp) i--;
  const next = LEVELS[i + 1]?.[0] ?? null;
  const pct = next === null ? 100 : Math.floor(((xp - LEVELS[i][0]) / (next - LEVELS[i][0])) * 100);
  return { name: LEVELS[i][1], pct, next };
}
