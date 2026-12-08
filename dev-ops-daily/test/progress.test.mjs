import { test } from "node:test";
import assert from "node:assert/strict";
import { daysBetween, addDays, localDay } from "../www/lib/dates.js";
import {
  defaultState, loadState, serializeState, recordActivity, addXp, levelFor, currentStreak, STORAGE_KEY,
} from "../www/lib/progress.js";

test("storage key is stable", () => {
  assert.equal(STORAGE_KEY, "devops-daily-v1");
});

test("daysBetween counts local calendar days across a year end", () => {
  assert.equal(daysBetween("2026-12-31", "2027-01-01"), 1);
  assert.equal(daysBetween("2027-01-01", "2026-12-31"), -1);
});

test("addDays crosses a month end", () => {
  assert.equal(addDays("2026-02-28", 1), "2026-03-01");
});

test("localDay formats the local calendar date, zero-padded", () => {
  assert.equal(localDay(new Date(2026, 0, 5, 23, 59)), "2026-01-05");
});

test("loadState falls back to defaults for null, bad JSON and wrong types", () => {
  assert.deepEqual(loadState(null), defaultState());
  assert.deepEqual(loadState("{bad"), defaultState());
  assert.deepEqual(loadState('{"xp":"x"}'), defaultState());
  assert.deepEqual(loadState("[]"), defaultState());
});

test("loadState keeps xp from an older state and adds empty notes", () => {
  const s = loadState('{"version":1,"xp":120,"streak":2,"lastDay":"2026-12-01"}');
  assert.equal(s.xp, 120);
  assert.equal(s.streak, 2);
  assert.deepEqual(s.notes, {});
});

test("serializeState round-trips through loadState", () => {
  const s = addXp(defaultState(), 40);
  assert.deepEqual(loadState(serializeState(s)), s);
});

test("recordActivity starts a streak at 1", () => {
  const s = recordActivity(defaultState(), "2026-12-07");
  assert.equal(s.streak, 1);
  assert.equal(s.lastDay, "2026-12-07");
});

test("recordActivity adds 1 after yesterday", () => {
  const s = recordActivity({ ...defaultState(), streak: 4, lastDay: "2026-12-06" }, "2026-12-07");
  assert.equal(s.streak, 5);
  assert.equal(s.lastDay, "2026-12-07");
});

test("recordActivity leaves the same day unchanged", () => {
  const before = { ...defaultState(), streak: 4, lastDay: "2026-12-07" };
  assert.deepEqual(recordActivity(before, "2026-12-07"), before);
});

test("recordActivity resets to 1 after a gap", () => {
  const s = recordActivity({ ...defaultState(), streak: 9, lastDay: "2026-12-04" }, "2026-12-07");
  assert.equal(s.streak, 1);
  assert.equal(s.lastDay, "2026-12-07");
});

test("recordActivity holds when the clock moved backwards", () => {
  const before = { ...defaultState(), streak: 6, lastDay: "2026-12-10" };
  assert.deepEqual(recordActivity(before, "2026-12-07"), before);
});

test("recordActivity does not mutate its input", () => {
  const before = defaultState();
  recordActivity(before, "2026-12-07");
  assert.equal(before.streak, 0);
});

test("addXp adds to xp", () => {
  assert.equal(addXp(defaultState(), 30).xp, 30);
});

test("levelFor names levels at their floors", () => {
  assert.equal(levelFor(0).name, "Intern");
  assert.equal(levelFor(149).name, "Intern");
  assert.equal(levelFor(150).name, "Junior");
  assert.equal(levelFor(5500).name, "Principal");
});

test("levelFor reports progress toward the next level", () => {
  assert.deepEqual(levelFor(75), { name: "Intern", pct: 50, next: 150 });
});

test("levelFor is full at the top level", () => {
  const top = levelFor(5600);
  assert.equal(top.pct, 100);
  assert.equal(top.next, null);
});

test("loadState drops a lastDay that is not a date, so the streak can recover", () => {
  const s = loadState('{"xp":10,"streak":3,"lastDay":"garbage"}');
  assert.equal(s.lastDay, null);
  assert.equal(recordActivity(s, "2026-12-07").streak, 1);
});

test("currentStreak shows the streak while it is alive (today or yesterday)", () => {
  const s = { ...defaultState(), streak: 5, lastDay: "2026-12-06" };
  assert.equal(currentStreak(s, "2026-12-06"), 5);
  assert.equal(currentStreak(s, "2026-12-07"), 5);
});

test("currentStreak is 0 once a day was skipped, and for a new user", () => {
  assert.equal(currentStreak({ ...defaultState(), streak: 5, lastDay: "2026-12-04" }, "2026-12-07"), 0);
  assert.equal(currentStreak(defaultState(), "2026-12-07"), 0);
});

test("currentStreak holds when the clock moved backwards", () => {
  assert.equal(currentStreak({ ...defaultState(), streak: 5, lastDay: "2026-12-10" }, "2026-12-07"), 5);
});

test("loadState drops junk entries inside the saved maps and keeps valid ones", () => {
  const raw = JSON.stringify({
    xp: 5,
    notes: { good: { text: "hi", updated: "2026-12-01" }, nul: null, noText: { updated: "2026-12-01" }, num: 4 },
    cards: { good: { box: 2, due: "2026-12-09" }, nul: null, neg: { box: -3, due: "2026-12-09" }, noDue: { box: 1 }, big: { box: 9, due: "2026-12-09" } },
    missed: { good: "2026-12-01", nul: null, obj: {} },
    daily: { "2026-12-01": 1, "2026-12-02": null, "2026-12-03": "x" },
    learned: { good: "2026-12-01", nul: null, obj: {} },
  });
  const s = loadState(raw);
  assert.deepEqual(Object.keys(s.notes), ["good"]);
  assert.deepEqual(Object.keys(s.cards), ["good"]);
  assert.deepEqual(Object.keys(s.missed), ["good"]);
  assert.deepEqual(Object.keys(s.daily), ["2026-12-01"]);
  assert.deepEqual(Object.keys(s.learned), ["good"]);
});
