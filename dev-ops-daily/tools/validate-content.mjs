// Content validator: `node tools/validate-content.mjs`, also imported by tests.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const TIERS = ["foundations", "core", "advanced", "professional"];
const TYPES = ["mcq", "scenario"];
const LEVELS = ["junior", "mid", "senior"];

const isText = (v) => typeof v === "string" && v.trim() !== "";
const isUrl = (v) => isText(v) && /^https?:\/\/\S+$/.test(v);

export function validateTopic(topic, fileName) {
  const errors = [];
  const err = (where, msg) => errors.push(`${fileName}: ${where}: ${msg}`);

  if (!isText(topic?.id)) err("topic", "missing id");
  if (!isText(topic?.title)) err("topic", "missing title");
  if (!TIERS.includes(topic?.tier)) err("topic", `unknown tier "${topic?.tier}" (use ${TIERS.join(" | ")})`);
  if (!Array.isArray(topic?.subtopics) || topic.subtopics.length === 0) {
    err("topic", "subtopics must be a non-empty array");
    return errors;
  }

  const seen = new Set();
  for (const sub of topic.subtopics) {
    const at = `subtopic ${sub?.id ?? "?"}`;
    if (!isText(sub?.id)) err(at, "missing id");
    if (!isText(sub?.title)) err(at, "missing title");
    if (!isText(sub?.lesson?.body)) err(at, "missing lesson.body");
    if (!Array.isArray(sub?.lesson?.keyPoints) || sub.lesson.keyPoints.length === 0) {
      err(at, "lesson.keyPoints must be a non-empty array");
    }
    if (!Array.isArray(sub?.sources) || !sub.sources.some((s) => isUrl(s?.url))) {
      err(at, "needs at least one source with a url");
    }
    if (!isText(sub?.verified?.by) || !isText(sub?.verified?.date)) {
      err(at, "missing verified {by, date}");
    }
    if (!Array.isArray(sub?.questions) || sub.questions.length === 0) {
      err(at, "questions must be a non-empty array");
      continue;
    }

    for (const q of sub.questions) {
      const qat = `${at}, question ${q?.id ?? "?"}`;
      if (!isText(q?.id)) err(qat, "missing id");
      else if (seen.has(q.id)) err(qat, `duplicate question id "${q.id}"`);
      else seen.add(q.id);
      if (!TYPES.includes(q?.type)) err(qat, `unknown type "${q?.type}"`);
      if (!LEVELS.includes(q?.level)) err(qat, `unknown level "${q?.level}"`);
      if (!isText(q?.prompt)) err(qat, "missing prompt");
      if (!isText(q?.explanation)) err(qat, "missing explanation");
      if (!isUrl(q?.source?.url)) err(qat, "missing source.url");
      if (q?.type === "mcq") {
        const n = Array.isArray(q.options) ? q.options.length : 0;
        if (n < 2) err(qat, "mcq needs at least 2 options");
        if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= n) {
          err(qat, `answer ${q.answer} is outside options (0..${n - 1})`);
        }
      } else if (q?.type === "scenario" && !isText(q.modelAnswer)) {
        err(qat, "scenario needs modelAnswer");
      }
    }
  }
  return errors;
}

function main() {
  const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "www", "content");
  const index = JSON.parse(readFileSync(path.join(dir, "index.json"), "utf8"));
  let failed = false;

  for (const file of index.topics) {
    let topic;
    try {
      topic = JSON.parse(readFileSync(path.join(dir, file), "utf8"));
    } catch (e) {
      console.error(`ERROR ${file}: cannot read or parse (${e.message})`);
      failed = true;
      continue;
    }
    const errors = validateTopic(topic, file);
    const draft = topic.status === "draft";
    for (const e of errors) console.error(`${draft ? "WARN " : "ERROR"} ${e}`);
    if (errors.length && !draft) failed = true;
  }

  console.log(failed ? "Content invalid." : `Content OK (${index.topics.length} topic files).`);
  process.exit(failed ? 1 : 0);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
