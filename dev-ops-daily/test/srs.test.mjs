import { test } from "node:test";
import assert from "node:assert/strict";
import { addDays } from "../www/lib/dates.js";
import { review, dueIds, nextId } from "../www/lib/srs.js";

const d = "2026-12-07";

test("a first correct answer goes to box 1, due tomorrow", () => {
  assert.deepEqual(review(undefined, true, d), { box: 1, due: addDays(d, 1) });
});

test("box 1 correct goes to box 2, due in 3 days", () => {
  assert.deepEqual(review({ box: 1, due: d }, true, d), { box: 2, due: addDays(d, 3) });
});

test("each correct answer climbs 1, 3, 7, 14, 30 days", () => {
  const days = [];
  let card;
  for (let i = 0; i < 5; i++) {
    card = review(card, true, d);
    days.push(card.box);
  }
  assert.deepEqual(days, [1, 2, 3, 4, 5]);
  assert.equal(card.due, addDays(d, 30));
});

test("box 5 correct stays in box 5, due in 30 days", () => {
  assert.deepEqual(review({ box: 5, due: d }, true, d), { box: 5, due: addDays(d, 30) });
});

test("any wrong answer returns to box 1, due tomorrow", () => {
  assert.deepEqual(review({ box: 4, due: d }, false, d), { box: 1, due: addDays(d, 1) });
  assert.deepEqual(review(undefined, false, d), { box: 1, due: addDays(d, 1) });
});

test("dueIds lists only cards due today or earlier, within the given ids", () => {
  const cards = {
    a: { box: 1, due: "2026-12-06" },
    b: { box: 2, due: d },
    c: { box: 2, due: "2026-12-08" },
    z: { box: 1, due: "2026-12-01" },
  };
  assert.deepEqual(dueIds(cards, d, ["a", "b", "c", "x"]).sort(), ["a", "b"]);
});

test("nextId returns a due id before any unseen id", () => {
  const cards = { a: { box: 1, due: d }, b: { box: 3, due: "2026-12-20" } };
  for (let i = 0; i < 20; i++) {
    assert.equal(nextId(cards, d, ["a", "b", "new"], Math.random), "a");
  }
});

test("nextId returns an unseen id when nothing is due", () => {
  const cards = { a: { box: 3, due: "2026-12-20" } };
  assert.equal(nextId(cards, d, ["a", "new"]), "new");
});

test("nextId returns null when everything is seen and nothing is due", () => {
  const cards = { a: { box: 3, due: "2026-12-20" } };
  assert.equal(nextId(cards, d, ["a"]), null);
  assert.equal(nextId({}, d, []), null);
});

test("nextId uses rand to choose among candidates", () => {
  assert.equal(nextId({}, d, ["x", "y", "z"], () => 0), "x");
  assert.equal(nextId({}, d, ["x", "y", "z"], () => 0.99), "z");
});
