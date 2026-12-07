// DevOps Daily UI. Every piece of content or learner text goes through h(), which only ever creates text nodes.
import { localDay } from "./lib/dates.js";
import {
  STORAGE_KEY, loadState, serializeState, recordActivity, addXp, levelFor, currentStreak,
} from "./lib/progress.js";
import { review, dueIds, nextId } from "./lib/srs.js";
import { dailyIndex } from "./lib/daily.js";
import { setNote, markMissed, notebookEntries, toMarkdown, makeBackup, parseBackup } from "./lib/notebook.js";
import { shareText } from "./lib/share.js";
import { loadContent, allQuestionIds, DRAFT_NOTE } from "./lib/content.js";

const TIERS = [["foundations", "Foundations"], ["core", "Core"], ["advanced", "Advanced"], ["professional", "Professional"]];
const TABS = ["today", "roadmap", "practice", "notebook", "library"];
const BOX_DAYS = ["1 day", "3 days", "7 days", "14 days", "30 days"];
const CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>';

// ---------- small helpers ----------
const $ = (id) => document.getElementById(id);
const day = () => localDay();
const cap = (s) => s[0].toUpperCase() + s.slice(1);

function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === false || v == null) continue;
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "class") el.className = v;
    else if (k in el) el[k] = v;
    else el.setAttribute(k, v === true ? "" : v);
  }
  el.append(...kids.flat().filter((k) => k != null && k !== false));
  return el;
}

const svg = (markup) => {
  const t = document.createElement("template");
  t.innerHTML = markup; // constant markup only
  return t.content.firstElementChild;
};

const safeUrl = (u) => (/^https?:\/\//.test(u) ? u : "#");
const ext = (url, text) => h("a", { href: safeUrl(url), target: "_blank", rel: "noopener" }, text);

// ---------- state ----------
let state = loadState(readStorage());
let saveFailed = false;
let content = { topics: [], drafts: [], questions: new Map(), errors: [] };
let library = null;
let subIndex = new Map();
let bannerDismissed = false;
let renderedDay = day();

function readStorage() {
  try { return localStorage.getItem(STORAGE_KEY); } catch { return null; }
}

function commit(next) {
  state = next;
  try {
    localStorage.setItem(STORAGE_KEY, serializeState(state));
    saveFailed = false;
  } catch {
    saveFailed = true;
  }
  renderHeader();
  renderBanner();
}

function resolveDaily(id, correct) {
  const d = day();
  let s = recordActivity(state, d);
  s = { ...s, daily: { ...s.daily, [d]: correct ? 1 : 0 } };
  if (!correct) s = markMissed(s, id, d);
  commit(addXp(s, correct ? 30 : 10));
}

function resolvePractice(id, correct) {
  const d = day();
  let s = recordActivity(state, d);
  s = { ...s, cards: { ...s.cards, [id]: review(s.cards[id], correct, d) } };
  if (!correct) s = markMissed(s, id, d);
  commit(addXp(s, correct ? 10 : 2));
}

function markLearned(id) {
  if (state.learned[id]) return;
  const d = day();
  const s = recordActivity(state, d);
  commit(addXp({ ...s, learned: { ...s.learned, [id]: d } }, 50));
}

// ---------- header and banner ----------
function renderHeader() {
  const lv = levelFor(state.xp);
  $("cStreak").textContent = `Streak ${currentStreak(state, day())}`;
  $("cXp").textContent = `${state.xp} XP`;
  $("cLvl").textContent = lv.name;
  $("lvlBar").style.width = `${lv.pct}%`;
  $("lvl").setAttribute("aria-valuenow", String(lv.pct));
  $("lvl").setAttribute("aria-valuetext", lv.next === null ? "Top level" : `${lv.pct}% of the way to the next level`);
}

function renderBanner() {
  const box = $("banner");
  box.replaceChildren();
  if (saveFailed) {
    box.append(h("div", { class: "banner warn" }, h("p", {}, "Progress could not be saved on this device (storage is full or blocked). Export a backup from the Library before closing the app.")));
  }
  const skipped = content.errors.filter((e) => !e.includes(DRAFT_NOTE));
  if (skipped.length && !bannerDismissed) {
    box.append(h("div", { class: "banner" },
      h("div", { class: "stack" },
        h("p", {}, "Some content could not be loaded and was skipped:"),
        h("ul", { class: "small" }, skipped.map((e) => h("li", {}, e)))),
      h("button", { type: "button", onclick: () => { bannerDismissed = true; renderBanner(); } }, "Dismiss")));
  }
}

// ---------- questions ----------
function questionCard({ q, subtopic }, { answered = null, xp, onResolve = () => null }) {
  const card = h("div", { class: "card" });
  const detail = h("div", { class: "stack", "aria-live": "polite" });
  let optButtons = [];
  let settled = false;

  const explain = () => h("div", { class: "why" },
    q.type === "scenario" ? h("p", { class: "model" }, h("b", {}, "Model answer: "), q.modelAnswer) : null,
    h("p", {}, q.explanation),
    h("p", { class: "small" }, "Source: ", ext(q.source.url, q.source.title)));

  function settle(correct, chosen = null) {
    if (settled) return;
    settled = true;
    optButtons.forEach((b, i) => {
      b.disabled = true;
      const mark = b.querySelector(".mark");
      if (i === q.answer) { b.classList.add("right"); mark.textContent = "Correct answer"; }
      else if (i === chosen) { b.classList.add("wrong"); mark.textContent = "Your answer"; }
    });
    detail.replaceChildren(
      h("p", { class: `result ${correct ? "good" : "miss"}` },
        answered ? (correct ? "You got this right today." : "You missed this one today.")
          : `${correct ? "Correct" : "Not quite"}. +${correct ? xp.right : xp.wrong} XP`),
      explain());
    if (!answered) {
      const extra = onResolve(correct);
      if (extra) detail.append(extra);
    }
  }

  card.append(h("p", { class: "q" }, q.prompt), h("p", { class: "small muted" }, `${cap(q.level)} · ${subtopic.title}`));

  if (q.type === "mcq") {
    optButtons = q.options.map((text, i) => h("button", { type: "button", class: "opt", onclick: () => settle(i === q.answer, i) },
      h("span", {}, text), h("span", { class: "mark" })));
    card.append(h("div", { class: "opts" }, optButtons));
  } else if (!answered) {
    const reveal = h("button", { type: "button", class: "btn", onclick: () => {
      reveal.remove();
      detail.replaceChildren(explain(), h("div", { class: "row" },
        h("button", { type: "button", class: "btn", onclick: () => settle(true) }, "Got it"),
        h("button", { type: "button", class: "btn ghost", onclick: () => settle(false) }, "Missed it")));
    } }, "Reveal answer");
    card.append(reveal);
  }
  card.append(detail);
  if (answered) settle(answered.correct);
  return card;
}

// ---------- export ----------
async function send(fileName, text, status) {
  status.textContent = "";
  try {
    status.textContent = (await shareText(fileName, text)) === "shared" ? "Opened the share sheet." : "Copied to the clipboard.";
  } catch (e) {
    const msg = e?.message ?? String(e);
    status.textContent = /cancel/i.test(msg) ? "" : `Could not export: ${msg}`;
  }
}

// ---------- views ----------
const emptyCard = (title, text, link) => h("div", { class: "card empty" }, h("h2", {}, title), h("p", { class: "muted" }, text), link);

function viewToday() {
  const d = day();
  const ids = allQuestionIds(content);
  const nodes = [h("div", {}, h("h1", { tabindex: -1 }, "Today's run"), h("p", { class: "lede" }, "One question a day. Small and steady beats cramming."))];

  if (!ids.length) {
    nodes.push(emptyCard("No questions loaded", "The content files could not be read, so there is no daily question yet."));
  } else {
    const entry = content.questions.get(ids[dailyIndex(d, ids.length)]);
    const done = state.daily[d];
    nodes.push(questionCard(entry, {
      answered: done === undefined ? null : { correct: done === 1 },
      xp: { right: 30, wrong: 10 },
      onResolve: (correct) => { resolveDaily(entry.q.id, correct); return null; },
    }));
  }

  nodes.push(h("div", { class: "tiers", role: "list", "aria-label": "Progress by tier" }, TIERS.map(([id, label]) => {
    let total = 0, learned = 0;
    for (const t of content.topics) if (t.tier === id) for (const s of t.subtopics) { total++; if (state.learned[s.id]) learned++; }
    return h("div", { class: "tier", role: "listitem" }, h("b", {}, label), total ? `${learned} of ${total}` : "Soon",
      h("div", { class: "bar", "aria-hidden": "true" }, h("i", { style: `width:${total ? (learned / total) * 100 : 0}%` })));
  })));

  let next = null;
  for (const t of content.topics) for (const s of t.subtopics) if (!next && !state.learned[s.id]) next = { t, s };
  const due = dueIds(state.cards, d, ids).length;
  nodes.push(h("div", { class: "grid2" },
    h("div", { class: "card" }, h("h2", {}, "Next lesson"),
      next ? [h("p", {}, `${next.t.title}: ${next.s.title}`), h("a", { class: "btn ghost", href: `#lesson-${next.s.id}` }, "Open lesson")]
        : h("p", { class: "muted" }, content.topics.length ? "Every lesson so far is learned. More topics are on the way." : "No lessons loaded.")),
    h("div", { class: "card" }, h("h2", {}, "Review queue"),
      h("p", { class: "muted" }, due ? `${due} question${due === 1 ? "" : "s"} due for review.` : "Nothing due. New questions are waiting in Practice."),
      h("a", { class: "btn ghost", href: "#practice" }, "Open practice"))));
  return nodes;
}

function viewRoadmap() {
  const nextTopic = content.topics.find((t) => t.subtopics.some((s) => !state.learned[s.id]));
  const nodes = [h("div", {}, h("h1", { tabindex: -1 }, "Roadmap"), h("p", { class: "lede" }, "From foundations to professional. Open a topic, then a lesson."))];
  for (const [tier, label] of TIERS) {
    const topics = content.topics.filter((t) => t.tier === tier);
    const drafts = content.drafts.filter((t) => t.tier === tier && typeof t.title === "string");
    if (!topics.length && !drafts.length) continue;
    const group = h("section", { class: "tier-group", "aria-label": label }, h("h2", {}, label));
    for (const t of topics) {
      const learned = t.subtopics.filter((s) => state.learned[s.id]).length;
      group.append(h("details", { class: "topic", open: t === nextTopic },
        h("summary", {}, h("span", {}, t.title), h("span", { class: "small muted" }, `${learned} of ${t.subtopics.length} learned`)),
        h("ul", {}, t.subtopics.map((s) => h("li", {}, h("a", { class: `sub${state.learned[s.id] ? " done" : ""}`, href: `#lesson-${s.id}` },
          h("span", { class: "tick" }, state.learned[s.id] ? svg(CHECK) : null),
          h("span", {}, s.title),
          state.learned[s.id] ? h("span", { class: "sr" }, "learned") : null))))));
    }
    for (const t of drafts) group.append(h("div", { class: "soon" }, h("span", {}, t.title), h("span", { class: "small" }, "Coming soon")));
    nodes.push(group);
  }
  if (nodes.length === 1) nodes.push(emptyCard("No topics loaded", "The content files could not be read."));
  return nodes;
}

let flushTimer = null;
let pendingNote = null;
function flushNote() {
  if (!pendingNote) return;
  clearTimeout(flushTimer);
  const { id, text, status } = pendingNote;
  pendingNote = null;
  commit(setNote(state, id, text, day()));
  status.textContent = saveFailed ? "Could not save this note: storage is full or blocked." : "Saved";
}

function viewLesson(hash) {
  const id = hash.slice("lesson-".length);
  const hit = subIndex.get(id);
  const back = h("a", { class: "back", href: "#roadmap" }, "Back to roadmap");
  if (!hit) return [back, emptyCard("Lesson not found", "This lesson is not in the content that is loaded.", h("a", { class: "btn ghost", href: "#roadmap" }, "Open roadmap"))];
  const { topic, subtopic: s } = hit;
  const status = h("p", { class: "save-state small muted", "aria-live": "polite" });
  const area = h("textarea", { class: "notes", id: "note", value: state.notes[id]?.text ?? "", autocomplete: "off", spellcheck: true,
    oninput: () => {
      pendingNote = { id, text: area.value, status };
      status.textContent = "";
      clearTimeout(flushTimer);
      flushTimer = setTimeout(flushNote, 500);
    } });
  const learned = Boolean(state.learned[id]);
  const learnBtn = h("button", { type: "button", class: learned ? "btn done" : "btn", disabled: learned,
    onclick: () => { markLearned(id); learnBtn.className = "btn done"; learnBtn.disabled = true; learnBtn.replaceChildren(svg(CHECK), "Learned"); } },
    learned ? [svg(CHECK), "Learned"] : "Mark learned");
  return [
    back,
    h("div", {}, h("h1", { tabindex: -1 }, s.title),
      h("p", { class: "lede small" }, `${topic.title}${s.verified ? ` · checked against its sources on ${s.verified.date}` : ""}`)),
    h("div", { class: "lesson-body" }, s.lesson.body.split(/\n{2,}/).map((p) => h("p", {}, p))),
    h("div", { class: "stack" }, h("h2", {}, "Key points"), h("ul", {}, s.lesson.keyPoints.map((k) => h("li", {}, k)))),
    h("div", { class: "stack" }, h("h2", {}, "Sources"), h("ul", { class: "links" }, s.sources.map((src) => h("li", {}, ext(src.url, src.title))))),
    h("div", { class: "card" }, h("label", { class: "lbl", for: "note" }, "My notes"), area, status),
    h("div", { class: "row" }, h("button", { type: "button", class: "btn ghost", onclick: () => {
      flushNote();
      practiceScope = { kind: "sub", id, title: s.title };
      practiceCurrent = null;
      location.hash = "#practice";
    } }, "Practice this lesson"), learnBtn),
  ];
}

let practiceScope = { kind: "all" };
let practiceCurrent = null;

function scopeIds() {
  const sc = practiceScope;
  if (sc.kind === "topic") return content.topics.find((t) => t.id === sc.id)?.subtopics.flatMap((s) => s.questions.map((q) => q.id)) ?? [];
  if (sc.kind === "sub") return subIndex.get(sc.id)?.subtopic.questions.map((q) => q.id) ?? [];
  return allQuestionIds(content);
}

function viewPractice() {
  const body = h("div", { class: "stack" });
  const chips = h("div", { class: "seg", role: "group", "aria-label": "Topic" });

  function drawChips() {
    const mk = (label, active, onclick) => h("button", { type: "button", "aria-pressed": String(active), onclick }, label);
    const pick = (scope) => { practiceScope = scope; practiceCurrent = null; drawChips(); drawQuestion(); };
    chips.replaceChildren(
      mk("All topics", practiceScope.kind === "all", () => pick({ kind: "all" })),
      ...(practiceScope.kind === "sub" ? [h("span", { class: "scope" }, `Lesson: ${practiceScope.title}`)] : []),
      ...content.topics.map((t) => mk(t.title, practiceScope.kind === "topic" && practiceScope.id === t.id, () => pick({ kind: "topic", id: t.id }))));
  }

  function drawQuestion() {
    const d = day();
    const ids = scopeIds();
    if (!ids.includes(practiceCurrent)) practiceCurrent = nextId(state.cards, d, ids);
    if (practiceCurrent === null) {
      const dues = ids.map((id) => state.cards[id]?.due).filter(Boolean).sort();
      body.replaceChildren(emptyCard("All caught up", dues.length ? `Nothing is due right now. Your next review is on ${dues[0]}.` : "There are no questions in this selection yet."));
      return;
    }
    const entry = content.questions.get(practiceCurrent);
    const id = practiceCurrent;
    body.replaceChildren(questionCard(entry, {
      xp: { right: 10, wrong: 2 },
      onResolve: (correct) => {
        resolvePractice(id, correct);
        practiceCurrent = null;
        drawBoxes();
        return h("button", { type: "button", class: "btn", onclick: drawQuestion }, "Next question");
      },
    }));
  }

  const boxes = h("div", { class: "card" });
  function drawBoxes() {
    const counts = [0, 0, 0, 0, 0];
    for (const [id, c] of Object.entries(state.cards)) if (content.questions.has(id) && c.box >= 1 && c.box <= 5) counts[c.box - 1]++;
    boxes.replaceChildren(h("h2", {}, "Memory boxes"),
      h("p", { class: "small muted" }, "Questions you have seen, by how well you know them. Higher boxes come back less often."),
      h("div", { class: "tiers", style: "grid-template-columns:repeat(5,minmax(0,1fr))", role: "list" },
        counts.map((n, i) => h("div", { class: "tier", role: "listitem" }, h("b", {}, String(n)), `Box ${i + 1}`, h("br"), BOX_DAYS[i]))));
  }

  drawChips(); drawQuestion(); drawBoxes();
  return [h("div", {}, h("h1", { tabindex: -1 }, "Practice"), h("p", { class: "lede" }, "Right answers come back later; misses return tomorrow.")), chips, body, boxes];
}

function viewNotebook() {
  const list = h("div", { class: "card" });
  const search = h("input", { class: "search", type: "search", placeholder: "Search your notes and missed questions", "aria-label": "Search notebook", oninput: draw });

  function draw() {
    const entries = notebookEntries(state, content.topics, search.value);
    if (!entries.length) {
      list.replaceChildren(search.value
        ? h("p", { class: "muted" }, "Nothing matches that search.")
        : h("div", { class: "stack" }, h("h2", {}, "Your notebook is empty"),
          h("p", { class: "muted" }, "Notes you write in a lesson and questions you miss are collected here for review before interviews."),
          h("a", { class: "btn ghost", href: "#roadmap" }, "Open roadmap")));
      return;
    }
    const groups = new Map();
    for (const e of entries) groups.set(e.topicTitle, [...(groups.get(e.topicTitle) ?? []), e]);
    list.replaceChildren(...[...groups].map(([title, items]) => h("section", { class: "stack", "aria-label": title }, h("h2", {}, title),
      items.map((e) => h("div", { class: "entry" },
        h("div", { class: "row" },
          e.topicId !== "other" && e.kind === "note" ? h("a", { href: `#lesson-${e.subtopicId}` }, h("b", {}, e.subtopicTitle)) : h("b", {}, e.subtopicTitle),
          h("span", { class: "tag" }, e.kind === "note" ? "Note" : "Missed"),
          h("span", { class: "small muted" }, e.day)),
        e.kind === "note" ? h("div", { class: "note-text", tabindex: 0, role: "region", "aria-label": "Note text" }, e.text)
          : [h("p", {}, e.text), e.question ? h("p", { class: "small" }, h("b", {}, "Answer: "), e.question.type === "mcq" ? e.question.options[e.question.answer] : e.question.modelAnswer,
            " · ", ext(e.question.source.url, "Source")) : null])))));
  }

  const status = h("p", { class: "small muted", "aria-live": "polite" });
  const exportBtn = h("button", { type: "button", class: "btn ghost", onclick: () => {
    const d = day();
    send(`devops-notebook-${d}.md`, toMarkdown(notebookEntries(state, content.topics), d), status);
  } }, "Export as Markdown");
  exportBtn.disabled = Object.keys(state.notes).length + Object.keys(state.missed).length === 0;

  draw();
  return [h("div", {}, h("h1", { tabindex: -1 }, "Notebook"), h("p", { class: "lede" }, "Your notes and the questions you missed, newest first.")),
    search, h("div", { class: "row" }, exportBtn, status), list];
}

function backupCard() {
  const status = h("p", { class: "small", "aria-live": "polite" });
  const confirmBox = h("div", { class: "stack" });
  const file = h("input", { type: "file", accept: ".json,application/json", hidden: true, "aria-label": "Backup file", onchange: async () => {
    const f = file.files[0];
    file.value = "";
    confirmBox.replaceChildren();
    status.textContent = "";
    if (!f) return;
    if (f.size > 5_000_000) { status.textContent = "That file is too large to be a backup."; return; }
    let text;
    try { text = await f.text(); } catch { status.textContent = "Could not read that file."; return; }
    const r = parseBackup(text);
    if (!r.ok) { status.textContent = r.error; return; }
    const notes = Object.keys(r.state.notes).length;
    confirmBox.append(
      h("p", {}, `This backup has ${r.state.xp} XP, a streak of ${r.state.streak} and ${notes} note${notes === 1 ? "" : "s"}. Replace your current progress (${state.xp} XP)?`),
      h("div", { class: "row" },
        h("button", { type: "button", class: "btn", onclick: () => {
          flushNote();
          commit(r.state);
          practiceCurrent = null;
          confirmBox.replaceChildren();
          status.textContent = "Progress restored.";
        } }, "Replace progress"),
        h("button", { type: "button", class: "btn ghost", onclick: () => confirmBox.replaceChildren() }, "Cancel")));
  } });
  return h("div", { class: "card" },
    h("h2", {}, "Backup and restore"),
    h("p", { class: "muted" }, "Progress and notes live only on this device. Save a backup file before you clear app data or change phones."),
    h("div", { class: "row" },
      h("button", { type: "button", class: "btn ghost", onclick: () => send(`devops-backup-${day()}.json`, makeBackup(state), status) }, "Back up progress"),
      h("button", { type: "button", class: "btn ghost", onclick: () => file.click() }, "Restore from file"),
      file),
    confirmBox, status);
}

function viewLibrary() {
  const nodes = [h("div", {}, h("h1", { tabindex: -1 }, "Library"), h("p", { class: "lede" }, "Free books, whitepapers and labs. Links open outside the app."))];
  if (!library) return [...nodes, emptyCard("Library not loaded", "The library file could not be read."), backupCard()];
  const list = h("div", { class: "res" });
  const search = h("input", { class: "search", type: "search", placeholder: "Search: sre, kubernetes, security", "aria-label": "Search library", oninput: draw });
  function draw() {
    const needle = search.value.toLowerCase();
    const hits = library.resources.filter((r) => `${r.title} ${r.desc} ${r.kind} ${r.topics.join(" ")}`.toLowerCase().includes(needle));
    list.replaceChildren(...(hits.length ? hits.map((r) => h("a", { class: "item", href: safeUrl(r.url), target: "_blank", rel: "noopener" },
      h("span", { class: "k" }, r.kind), h("b", {}, r.title), h("span", { class: "muted" }, r.desc), h("span", { class: "sr" }, "Opens outside the app")))
      : [h("p", { class: "muted" }, "Nothing matches that search.")]));
  }
  draw();
  nodes.push(search, list, h("h2", {}, "What is trending"),
    h("div", { class: "grid2" }, library.trends.map((t) => h("div", { class: "card" }, h("h2", {}, t.title), h("p", { class: "muted" }, t.text)))),
    backupCard());
  return nodes;
}

// ---------- router ----------
const VIEWS = { today: viewToday, roadmap: viewRoadmap, practice: viewPractice, notebook: viewNotebook, library: viewLibrary };
let firstRender = true;

function route() {
  flushNote();
  const hash = location.hash.slice(1) || "today";
  const lesson = hash.startsWith("lesson-");
  const view = lesson ? "lesson" : TABS.includes(hash) ? hash : "today";
  const tab = lesson ? "roadmap" : view;
  document.querySelectorAll("nav.tabs a").forEach((a) => {
    if (a.dataset.tab === tab) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  });
  const root = $("view");
  try {
    root.replaceChildren(...(lesson ? viewLesson(hash) : VIEWS[view]()));
  } catch (e) {
    root.replaceChildren(emptyCard("Something went wrong", "This screen could not be drawn. Your saved progress is untouched."));
    console.error(e);
  }
  renderedDay = day();
  if (!firstRender) { window.scrollTo(0, 0); root.querySelector("h1")?.focus({ preventScroll: true }); }
  firstRender = false;
}

async function fetchJson(path) {
  const r = await fetch(path);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

async function init() {
  renderHeader();
  addEventListener("hashchange", route);
  addEventListener("pagehide", flushNote);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) flushNote();
    else if (renderedDay !== day()) { renderHeader(); route(); }
  });
  const [c, lib] = await Promise.all([loadContent(fetchJson), fetchJson("content/library.json").catch(() => null)]);
  content = c;
  library = lib;
  for (const t of content.topics) for (const s of t.subtopics) subIndex.set(s.id, { topic: t, subtopic: s });
  renderBanner();
  route();
}

init();
