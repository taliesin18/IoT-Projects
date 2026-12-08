import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { loadContent, allQuestionIds } from "../www/lib/content.js";
import { validateTopic } from "../tools/validate-content.mjs";

const good = JSON.parse(readFileSync(new URL("./fixtures/valid-topic.json", import.meta.url), "utf8"));

const fakeFetch = (files) => async (path) => {
  if (!(path in files)) throw new Error("404");
  return structuredClone(files[path]);
};

const index = (...names) => ({ "content/index.json": { topics: names } });

test("good, draft and unreadable files: only the good topic loads, each skip names its file", async () => {
  const draft = { ...good, id: "draft-topic", status: "draft" };
  const content = await loadContent(fakeFetch({
    ...index("01-good.json", "02-draft.json", "03-missing.json"),
    "content/01-good.json": good,
    "content/02-draft.json": draft,
  }));
  assert.equal(content.topics.length, 1);
  assert.equal(content.errors.length, 2);
  assert.ok(content.errors.some((e) => e.includes("02-draft.json")));
  assert.ok(content.errors.some((e) => e.includes("03-missing.json")));
});

test("drafts are returned separately so the Roadmap can show what is coming", async () => {
  const draft = { ...good, id: "draft-topic", status: "draft" };
  const content = await loadContent(fakeFetch({
    ...index("02-draft.json"),
    "content/02-draft.json": draft,
  }));
  assert.deepEqual(content.drafts.map((t) => t.id), ["draft-topic"]);
  assert.equal(content.topics.length, 0);
});

test("the question map holds the good file's questions with their topic and subtopic", async () => {
  const content = await loadContent(fakeFetch({ ...index("01-good.json"), "content/01-good.json": good }));
  assert.deepEqual([...content.questions.keys()], ["k8s-ts-01", "k8s-ts-02"]);
  const hit = content.questions.get("k8s-ts-01");
  assert.equal(hit.topic.id, "k8s");
  assert.equal(hit.subtopic.id, "k8s-troubleshooting");
  assert.equal(hit.q.id, "k8s-ts-01");
});

test("allQuestionIds lists ids in roadmap order", async () => {
  const other = structuredClone(good);
  other.id = "other";
  other.subtopics[0].id = "other-sub";
  other.subtopics[0].questions.forEach((q, i) => (q.id = `other-${i}`));
  const content = await loadContent(fakeFetch({
    ...index("01-good.json", "02-other.json"),
    "content/01-good.json": good,
    "content/02-other.json": other,
  }));
  assert.deepEqual(allQuestionIds(content), ["k8s-ts-01", "k8s-ts-02", "other-0", "other-1"]);
});

test("a malformed topic is skipped and the rest still load", async () => {
  const content = await loadContent(fakeFetch({
    ...index("01-good.json", "02-bad.json", "03-null.json"),
    "content/01-good.json": good,
    "content/02-bad.json": { id: "bad", title: "Bad", subtopics: "nope" },
    "content/03-null.json": null,
  }));
  assert.equal(content.topics.length, 1);
  assert.ok(content.errors.some((e) => e.includes("02-bad.json")));
  assert.ok(content.errors.some((e) => e.includes("03-null.json")));
});

test("a missing index gives an empty app and an error, not a crash", async () => {
  const content = await loadContent(fakeFetch({}));
  assert.equal(content.topics.length, 0);
  assert.equal(content.errors.length, 1);
  assert.match(content.errors[0], /index\.json/);
});

test("the shipped library file has resources and trends in the documented shape", () => {
  const lib = JSON.parse(readFileSync(new URL("../www/content/library.json", import.meta.url), "utf8"));
  assert.ok(lib.resources.length >= 20);
  for (const r of lib.resources) {
    for (const key of ["id", "kind", "title", "desc", "url"]) assert.equal(typeof r[key], "string", `${r.id}.${key}`);
    assert.match(r.url, /^https:\/\//);
    assert.ok(Array.isArray(r.topics));
  }
  assert.equal(new Set(lib.resources.map((r) => r.id)).size, lib.resources.length);
  assert.ok(lib.trends.length >= 6);
  for (const t of lib.trends) for (const key of ["title", "text", "topicId"]) assert.equal(typeof t[key], "string");
});

test("the shipped content index lists only files the validator accepts", async () => {
  const dir = new URL("../www/content/", import.meta.url);
  const idx = JSON.parse(readFileSync(new URL("index.json", dir), "utf8"));
  for (const file of idx.topics) {
    const topic = JSON.parse(readFileSync(new URL(file, dir), "utf8"));
    if (topic.status !== "draft") assert.deepEqual(validateTopic(topic, file), [], file);
  }
});

test("a topic with a junk question entry is skipped and the rest still load", async () => {
  const withNull = structuredClone(good);
  withNull.id = "bad-null";
  withNull.subtopics[0].questions.push(null);
  const noSource = structuredClone(good);
  noSource.id = "bad-source";
  delete noSource.subtopics[0].questions[0].source;
  const noLesson = structuredClone(good);
  noLesson.id = "bad-lesson";
  delete noLesson.subtopics[0].lesson;
  const noOptions = structuredClone(good);
  noOptions.id = "bad-options";
  const mcq = noOptions.subtopics[0].questions.find((q) => q.type === "mcq");
  delete mcq.options;
  const content = await loadContent(fakeFetch({
    ...index("01-good.json", "02-null.json", "03-source.json", "04-lesson.json", "05-options.json"),
    "content/01-good.json": good,
    "content/02-null.json": withNull,
    "content/03-source.json": noSource,
    "content/04-lesson.json": noLesson,
    "content/05-options.json": noOptions,
  }));
  assert.equal(content.topics.length, 1);
  assert.equal(content.errors.length, 4);
  for (const f of ["02-null", "03-source", "04-lesson", "05-options"]) {
    assert.ok(content.errors.some((e) => e.includes(f)), f);
  }
});
