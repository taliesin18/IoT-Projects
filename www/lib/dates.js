// Local calendar days as "YYYY-MM-DD" strings. Day math runs in UTC so DST never shifts a day.
const pad = (n) => String(n).padStart(2, "0");
const toUtc = (day) => Date.UTC(...day.split("-").map((p, i) => Number(p) - (i === 1 ? 1 : 0)));

export function localDay(date = new Date()) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function daysBetween(a, b) {
  return Math.round((toUtc(b) - toUtc(a)) / 86400000);
}

export function addDays(day, n) {
  const d = new Date(toUtc(day) + n * 86400000);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}
