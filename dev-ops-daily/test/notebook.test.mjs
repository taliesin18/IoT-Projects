import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { defaultState, addXp } from "../www/lib/progress.js";
import {
  setNote, markMissed, notebookEntries, toMarkdown, makeBackup, parseBackup,
} from "../www/lib/notebook.js";

const topic = JSON.parse(readFileSync(new URL("./fixtures/valid-topic.json", import.meta.url), "utf8"));
const topics = [topic];
const SUB = "k8s-troubleshooting";

test("setNote stores text with its timestamp", () => {
  const s = setNote(defaultState(), SUB, "check events", "2026-12-07");
  assert.deepEqual(s.notes[SUB], { text: "check events", updated: "2026-12-07" });
});

test("setNote with empty text deletes the note", () => {
  const s = setNote(setNote(defaultState(), SUB, "x", "2026-12-07"), SUB, "", "2026-12-08");
  assert.equal(SUB in s.notes, false);
});

test("setNote does not mutate its input", () => {
  const before = defaultState();
  setNote(before, SUB, "x", "2026-12-07");
  assert.deepEqual(before.notes, {});
});

test("a 10 000 character note survives setNote and toMarkdown", () => {
  const big = "a".repeat(10000);
  const s = setNote(defaultState(), SUB, big, "2026-12-07");
  assert.equal(s.notes[SUB].text.length, 10000);
  assert.ok(toMarkdown(notebookEntries(s, topics), "2026-12-07").includes(big));
});

test("markMissed records the day for a question", () => {
  assert.equal(markMissed(defaultState(), "k8s-ts-01", "2026-12-07").missed["k8s-ts-01"], "2026-12-07");
});

test("hostile note text is exported unchanged", () => {
  const text = "<script>alert(1)</script> and **bold**";
  const md = toMarkdown(notebookEntries(setNote(defaultState(), SUB, text, "2026-12-07"), topics), "2026-12-07");
  assert.ok(md.includes("<script>alert(1)</script>"));
  assert.ok(md.includes("**bold**"));
});

test("toMarkdown groups by topic with topic and subtopic headings", () => {
  const s = setNote(defaultState(), SUB, "my note", "2026-12-07");
  const md = toMarkdown(notebookEntries(s, topics), "2026-12-07");
  assert.ok(md.startsWith("# DevOps Daily notebook"));
  assert.ok(md.indexOf("## Kubernetes") > 0);
  assert.ok(md.indexOf("### Troubleshooting pods") > md.indexOf("## Kubernetes"));
  assert.ok(md.includes("my note"));
});

test("a missed mcq exports prompt, correct answer and source url", () => {
  const md = toMarkdown(notebookEntries(markMissed(defaultState(), "k8s-ts-01", "2026-12-07"), topics), "2026-12-07");
  assert.ok(md.includes("Which command shows why a pod is Pending?"));
  assert.ok(md.includes("kubectl describe pod"));
  assert.ok(md.includes("https://kubernetes.io/docs/tasks/debug/debug-application/debug-pods/"));
});

test("a missed scenario exports its model answer", () => {
  const md = toMarkdown(notebookEntries(markMissed(defaultState(), "k8s-ts-02", "2026-12-07"), topics), "2026-12-07");
  assert.ok(md.includes("kubectl describe pod for events, then node capacity"));
});

test("entries are newest first", () => {
  let s = setNote(defaultState(), SUB, "old note", "2026-12-01");
  s = markMissed(s, "k8s-ts-01", "2026-12-05");
  const entries = notebookEntries(s, topics);
  assert.deepEqual(entries.map((e) => e.kind), ["missed", "note"]);
});

test("query filters case-insensitively on title and text", () => {
  let s = setNote(defaultState(), SUB, "The OOM killer picks a victim", "2026-12-07");
  s = markMissed(s, "k8s-ts-02", "2026-12-06");
  assert.equal(notebookEntries(s, topics, "oom").length, 1);
  assert.equal(notebookEntries(s, topics, "TROUBLESHOOTING").length, 2);
  assert.equal(notebookEntries(s, topics, "zzz").length, 0);
});

test("a note for a subtopic no longer in the content is kept, not hidden", () => {
  const s = setNote(defaultState(), "gone-sub", "still mine", "2026-12-07");
  const entries = notebookEntries(s, topics);
  assert.equal(entries.length, 1);
  assert.equal(entries[0].text, "still mine");
});

test("parseBackup rejects text that is not a backup", () => {
  for (const bad of ["not json", '{"app":"other"}', '{"app":"devops-daily"}', '{"app":"devops-daily","version":1}', "", "[]", '{"app":"devops-daily","ver']) {
    const r = parseBackup(bad);
    assert.equal(r.ok, false, bad);
    assert.equal(typeof r.error, "string");
    assert.ok(r.error.length > 0);
  }
});

test("parseBackup rejects a backup from a newer version", () => {
  const r = parseBackup('{"app":"devops-daily","version":2,"state":{"xp":1}}');
  assert.equal(r.ok, false);
});

test("a backup round-trips to an equal state", () => {
  let s = addXp(defaultState(), 90);
  s = setNote(s, SUB, "note", "2026-12-07");
  s = markMissed(s, "k8s-ts-01", "2026-12-07");
  const r = parseBackup(makeBackup(s));
  assert.equal(r.ok, true);
  assert.deepEqual(r.state, s);
});

test("makeBackup labels the app and version", () => {
  const b = JSON.parse(makeBackup(defaultState()));
  assert.equal(b.app, "devops-daily");
  assert.equal(b.version, 1);
});

test("entries carry the subtopic id so the UI can link a note back to its lesson", () => {
  let s = setNote(defaultState(), SUB, "n", "2026-12-07");
  s = markMissed(s, "k8s-ts-01", "2026-12-06");
  s = setNote(s, "gone-sub", "orphan", "2026-12-05");
  assert.deepEqual(notebookEntries(s, topics).map((e) => [e.kind, e.subtopicId]), [
    ["note", SUB], ["missed", SUB], ["note", "gone-sub"],
  ]);
});
