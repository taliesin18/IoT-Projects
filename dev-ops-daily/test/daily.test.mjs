import { test } from "node:test";
import assert from "node:assert/strict";
import { addDays } from "../www/lib/dates.js";
import { dailyIndex } from "../www/lib/daily.js";

test("the same day gives the same index", () => {
  assert.equal(dailyIndex("2026-12-07", 30), dailyIndex("2026-12-07", 30));
});

test("30 consecutive days with 30 questions are all distinct", () => {
  const seen = new Set();
  for (let i = 0; i < 30; i++) seen.add(dailyIndex(addDays("2026-12-07", i), 30));
  assert.equal(seen.size, 30);
});

test("the index is always within range, even before the epoch day", () => {
  for (const day of ["2025-06-01", "2026-01-01", "2030-03-09"]) {
    const i = dailyIndex(day, 7);
    assert.ok(Number.isInteger(i) && i >= 0 && i < 7, `${day} -> ${i}`);
  }
});

test("an empty question list gives index 0, not NaN", () => {
  assert.equal(dailyIndex("2026-12-07", 0), 0);
});

import { defaultState } from "../www/lib/progress.js";
import { answerDaily } from "../www/lib/daily.js";

test("a daily answer is recorded against the day the question was shown, even if midnight passed", () => {
  const s = answerDaily(defaultState(), "q1", true, "2026-12-07", "2026-12-08");
  assert.equal(s.daily["2026-12-07"], 1);
  assert.equal(s.daily["2026-12-08"], undefined);
  assert.equal(s.xp, 30);
  assert.equal(s.lastDay, "2026-12-08");
  assert.equal(s.streak, 1);
});

test("a missed daily answer is noted as missed against the shown day and still earns 10 xp", () => {
  const s = answerDaily(defaultState(), "q1", false, "2026-12-07", "2026-12-07");
  assert.equal(s.daily["2026-12-07"], 0);
  assert.equal(s.missed.q1, "2026-12-07");
  assert.equal(s.xp, 10);
});
