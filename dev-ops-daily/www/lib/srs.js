// Leitner boxes: a correct answer climbs a box, a miss drops to box 1 and returns tomorrow.
import { addDays } from "./dates.js";

const INTERVALS = [1, 3, 7, 14, 30];

export function review(card, correct, today) {
  const box = correct ? Math.min((card?.box ?? 0) + 1, INTERVALS.length) : 1;
  return { box, due: addDays(today, INTERVALS[box - 1]) };
}

export const dueIds = (cards, today, ids) => ids.filter((id) => cards[id] && cards[id].due <= today);

const pick = (list, rand) => list[Math.floor(rand() * list.length)];

// Due cards first, then unseen ones, else null.
export function nextId(cards, today, ids, rand = Math.random) {
  const due = dueIds(cards, today, ids);
  if (due.length) return pick(due, rand);
  const unseen = ids.filter((id) => !cards[id]);
  return unseen.length ? pick(unseen, rand) : null;
}
