// One question per day, cycling through all of them before repeating.
import { daysBetween } from "./dates.js";
import { recordActivity, addXp } from "./progress.js";
import { markMissed } from "./notebook.js";

export function dailyIndex(day, count) {
  if (count < 1) return 0;
  return ((daysBetween("2026-01-01", day) % count) + count) % count;
}

// shownDay is the day the question was drawn for; today is when it was answered. They differ if midnight passed with the screen open.
export function answerDaily(state, id, correct, shownDay, today) {
  let s = recordActivity(state, today);
  s = { ...s, daily: { ...s.daily, [shownDay]: correct ? 1 : 0 } };
  if (!correct) s = markMissed(s, id, shownDay);
  return addXp(s, correct ? 30 : 10);
}
