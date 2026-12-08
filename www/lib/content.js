// Loads topic files listed in content/index.json. A bad file is skipped and reported; the rest still load.
const isObj = (v) => v !== null && typeof v === "object";
const isQuestion = (q) =>
  isObj(q) && typeof q.id === "string" && typeof q.prompt === "string" && typeof q.source?.url === "string" &&
  (q.type === "mcq"
    ? Array.isArray(q.options) && Number.isInteger(q.answer) && q.options[q.answer] !== undefined
    : q.type === "scenario" && typeof q.modelAnswer === "string");
const isSubtopic = (s) =>
  isObj(s) && typeof s.id === "string" && typeof s.title === "string" &&
  isObj(s.lesson) && typeof s.lesson.body === "string" && Array.isArray(s.lesson.keyPoints) &&
  Array.isArray(s.sources) && Array.isArray(s.questions) && s.questions.every(isQuestion);
const isTopic = (t) =>
  isObj(t) && typeof t.id === "string" && typeof t.title === "string" &&
  Array.isArray(t.subtopics) && t.subtopics.every(isSubtopic);

export const DRAFT_NOTE = "draft, not shown yet";

const why =(e) => e?.message ?? String(e);

export async function loadContent(fetchJson) {
  const content = { topics: [], drafts: [], questions: new Map(), errors: [] };

  let files;
  try {
    const index = await fetchJson("content/index.json");
    if (!Array.isArray(index?.topics)) throw new Error("no topics list");
    files = index.topics;
  } catch (e) {
    content.errors.push(`content/index.json: could not load (${why(e)})`);
    return content;
  }

  for (const file of files) {
    let topic;
    try {
      topic = await fetchJson(`content/${file}`);
    } catch (e) {
      content.errors.push(`${file}: could not load (${why(e)})`);
      continue;
    }
    if (topic?.status === "draft") {
      content.drafts.push(topic);
      content.errors.push(`${file}: ${DRAFT_NOTE}`);
    } else if (!isTopic(topic)) {
      content.errors.push(`${file}: malformed topic, skipped`);
    } else {
      content.topics.push(topic);
      for (const subtopic of topic.subtopics) {
        for (const q of subtopic.questions) content.questions.set(q.id, { q, topic, subtopic });
      }
    }
  }
  return content;
}

export const allQuestionIds = (content) => [...content.questions.keys()];
