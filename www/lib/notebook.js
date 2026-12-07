// Notes, missed questions, Markdown export and backup. Pure functions; the UI owns escaping.
import { loadState } from "./progress.js";

export function setNote(state, subtopicId, text, now) {
  const notes = { ...state.notes };
  if (text.trim() === "") delete notes[subtopicId];
  else notes[subtopicId] = { text, updated: now };
  return { ...state, notes };
}

export const markMissed = (state, questionId, day) => ({
  ...state,
  missed: { ...state.missed, [questionId]: day },
});

const correctAnswer = (q) => (q.type === "mcq" ? q.options[q.answer] : q.modelAnswer);

// Content that no longer exists still shows up under "Other", so the learner's own notes are never hidden.
const OTHER = { topicId: "other", topicTitle: "Other" };

export function notebookEntries(state, topics, query = "") {
  const subs = new Map();
  const questions = new Map();
  for (const t of topics) {
    for (const s of t.subtopics) {
      subs.set(s.id, { t, s });
      for (const q of s.questions) questions.set(q.id, { t, s, q });
    }
  }

  const entries = [];
  for (const [id, note] of Object.entries(state.notes)) {
    const hit = subs.get(id);
    entries.push({
      ...(hit ? { topicId: hit.t.id, topicTitle: hit.t.title } : OTHER),
      kind: "note", subtopicId: id, subtopicTitle: hit ? hit.s.title : id, text: note.text, day: note.updated,
    });
  }
  for (const [id, day] of Object.entries(state.missed)) {
    const hit = questions.get(id);
    entries.push({
      ...(hit ? { topicId: hit.t.id, topicTitle: hit.t.title } : OTHER),
      kind: "missed", subtopicId: hit ? hit.s.id : id, subtopicTitle: hit ? hit.s.title : id, text: hit ? hit.q.prompt : id, day,
      ...(hit && { question: hit.q }),
    });
  }

  const needle = query.toLowerCase();
  return entries
    .filter((e) => `${e.subtopicTitle}\n${e.text}`.toLowerCase().includes(needle))
    .sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : 0));
}

export function toMarkdown(entries, generatedDay) {
  const byTopic = new Map();
  for (const e of entries) {
    if (!byTopic.has(e.topicTitle)) byTopic.set(e.topicTitle, []);
    byTopic.get(e.topicTitle).push(e);
  }

  const out = ["# DevOps Daily notebook", "", `Generated ${generatedDay}`, ""];
  for (const [title, list] of byTopic) {
    out.push(`## ${title}`, "");
    for (const e of list) {
      out.push(`### ${e.subtopicTitle}`, "");
      if (e.kind === "note") {
        out.push(e.text);
      } else {
        out.push(`**Missed question:** ${e.text}`);
        if (e.question) {
          out.push("", `**Answer:** ${correctAnswer(e.question)}`, "", `**Source:** ${e.question.source.url}`);
        }
      }
      out.push("", `_${e.day}_`, "");
    }
  }
  return out.join("\n");
}

export const makeBackup = (state) => JSON.stringify({ app: "devops-daily", version: 1, state });

export function parseBackup(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: "That file is not valid JSON, so it cannot be a DevOps Daily backup." };
  }
  if (data === null || typeof data !== "object" || data.app !== "devops-daily") {
    return { ok: false, error: "That file is not a DevOps Daily backup." };
  }
  if (data.version !== 1) {
    return { ok: false, error: "This backup has a missing or unsupported version." };
  }
  if (data.state === null || typeof data.state !== "object" || !Number.isFinite(data.state.xp)) {
    return { ok: false, error: "This backup has no readable progress in it." };
  }
  return { ok: true, state: loadState(JSON.stringify(data.state)) };
}
