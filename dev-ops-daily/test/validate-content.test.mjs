import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validateTopic } from "../tools/validate-content.mjs";

const fixture = () =>
  JSON.parse(readFileSync(new URL("./fixtures/valid-topic.json", import.meta.url), "utf8"));

const questions = (t) => t.subtopics[0].questions;
const joined = (errors) => errors.join("\n");

test("valid topic has no errors", () => {
  assert.deepEqual(validateTopic(fixture(), "01-k8s.json"), []);
});

test("question without source.url names the question and source", () => {
  const t = fixture();
  delete questions(t)[0].source.url;
  const out = joined(validateTopic(t, "01-k8s.json"));
  assert.match(out, /k8s-ts-01/);
  assert.match(out, /source/);
});

test("mcq answer outside options is an error naming answer", () => {
  const t = fixture();
  questions(t)[0].answer = 3;
  assert.match(joined(validateTopic(t, "01-k8s.json")), /answer/);
});

test("scenario without modelAnswer is an error", () => {
  const t = fixture();
  delete questions(t)[1].modelAnswer;
  assert.match(joined(validateTopic(t, "01-k8s.json")), /modelAnswer/);
});

test("subtopic without verified is an error naming verified", () => {
  const t = fixture();
  delete t.subtopics[0].verified;
  assert.match(joined(validateTopic(t, "01-k8s.json")), /verified/);
});

test("duplicate question id is an error naming duplicate", () => {
  const t = fixture();
  questions(t)[1].id = "k8s-ts-01";
  assert.match(joined(validateTopic(t, "01-k8s.json")), /duplicate/);
});

test("unknown tier is an error naming tier", () => {
  const t = fixture();
  t.tier = "expert";
  assert.match(joined(validateTopic(t, "01-k8s.json")), /tier/);
});

test("unknown level is an error naming level", () => {
  const t = fixture();
  questions(t)[0].level = "guru";
  assert.match(joined(validateTopic(t, "01-k8s.json")), /level/);
});

test("errors name the file", () => {
  const t = fixture();
  t.tier = "expert";
  assert.match(joined(validateTopic(t, "01-k8s.json")), /01-k8s\.json/);
});
