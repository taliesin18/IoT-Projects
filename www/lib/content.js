// Loads topic files listed in content/index.json. A bad file is skipped and reported; the rest still load.
const isTopic = (t) =>
  t !== null && typeof t === "object" && typeof t.id === "string" && typeof t.title === "string" &&
  Array.isArray(t.subtopics) &&
  t.subtopics.every((s) => s && typeof s.id === "string" && Array.isArray(s.questions));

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
