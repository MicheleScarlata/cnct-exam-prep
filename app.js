"use strict";

/* ---------- Constants & state ---------- */

const STATS_KEY = "cnct-exam-prep:stats:v1";
const SHOW_ANSWERS_KEY = "cnct-exam-prep:show-answers";
const LETTERS = "ABCDEFGHI";
const NEW_ISSUE_URL = "https://github.com/MicheleScarlata/cnct-exam-prep/issues/new";
const WEAKEST_MIN_ANSWERS = 5; // fewer answers say too little about a topic
const LOW_TIME = 300; // the timer turns red for the last 5 minutes
const DEFAULT_EXAM = {
  numQuestions: 30, minutes: 60,
  pointsCorrect: 1, pointsWrong: 0, pointsBlank: 0,
  scaleTo: null, passMark: null,
};

let config = { title: "Exam Prep", files: [], exam: { ...DEFAULT_EXAM } };
let allQuestions = [];
let stats = loadStats();
let session = null; // { mode, items, idx, endTime, timerId, finished }

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") node.className = v;
    else if (k === "text") node.textContent = v;
    else if (k.startsWith("on")) node.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) node.setAttribute(k, v === true ? "" : v);
  }
  for (const c of children.flat()) {
    if (c == null) continue;
    node.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return node;
}

// Icons are the <symbol>s at the top of index.html.
function icon(name) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("class", "icon");
  svg.setAttribute("aria-hidden", "true");
  const use = document.createElementNS(ns, "use");
  use.setAttribute("href", `#i-${name}`);
  svg.append(use);
  return svg;
}

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function showScreen(name) {
  for (const s of $$(".screen")) s.hidden = s.id !== `screen-${name}`;
  // No distractions during a test: only its own controls stay
  const quiz = name === "quiz";
  $("#site-footer").hidden = quiz;
  for (const n of $$(".only-quiz")) n.hidden = !quiz;
  for (const n of $$(".not-quiz")) n.hidden = quiz;
  $(`#screen-${name}`).focus({ preventScroll: true }); // screen readers start from the new screen
  window.scrollTo(0, 0);
}

// Replaces window.confirm/alert. Resolves to true when the user picks `ok`.
function ask(message, { ok = "OK", cancel = "Cancel" } = {}) {
  const d = $("#dialog");
  if (d.open) d.close("cancel");
  $("#dialog-msg").textContent = message;
  $("#dialog-ok").textContent = ok;
  $("#dialog-cancel").textContent = cancel || "";
  $("#dialog-cancel").hidden = !cancel;
  d.returnValue = "cancel";
  d.showModal();
  $("#dialog-ok").focus();
  return new Promise((resolve) =>
    d.addEventListener("close", () => resolve(d.returnValue === "ok"), { once: true }));
}

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
const round2 = (x) => Math.round(x * 100) / 100;

/* ---------- Loading ---------- */

async function load() {
  try {
    const idx = await fetchJSON("questions/index.json");
    config = {
      ...config, ...idx,
      exam: { ...DEFAULT_EXAM, ...(idx.exam || {}) },
    };
    const lists = await Promise.all(
      config.files.map((f) => fetchJSON(`questions/${f}`).then((qs) => qs.map((q) => ({ ...q, _file: f }))))
    );
    const seen = new Set();
    for (const q of lists.flat()) {
      if (seen.has(q.id)) { console.warn("Duplicate question id skipped:", q.id); continue; }
      seen.add(q.id);
      allQuestions.push(q);
    }
  } catch (err) {
    $("#loading-msg").textContent =
      `Could not load questions: ${err.message}. ` +
      (location.protocol === "file:"
        ? "Open the site through a local server (python3 -m http.server), not by double-clicking index.html."
        : "");
    $("#btn-reload").hidden = false;
    return;
  }
  document.title = config.title;
  $("#app-title").textContent = config.title;
  initSetup();
  showScreen("setup");
}

async function fetchJSON(path) {
  const res = await fetch(path, { cache: "no-cache" });
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  try { return await res.json(); }
  catch (e) { throw new Error(`${path}: invalid JSON (${e.message})`); }
}

/* ---------- Stats (localStorage) ---------- */

function loadStats() {
  try { return JSON.parse(localStorage.getItem(STATS_KEY)) || {}; }
  catch { return {}; }
}
function saveStats() { localStorage.setItem(STATS_KEY, JSON.stringify(stats)); }

// A question becomes a "mistake" when answered wrong (or left blank in an exam),
// and leaves the list after 2 correct answers in a row.
function recordAnswer(id, correct) {
  const s = stats[id] || (stats[id] = { seen: 0, wrong: 0, streak: 0, mistake: false });
  s.seen++;
  if (correct) {
    s.streak++;
    if (s.mistake && s.streak >= 2) s.mistake = false;
  } else {
    s.wrong++;
    s.streak = 0;
    s.mistake = true;
  }
  saveStats();
}

/* ---------- Setup screen ---------- */

function initSetup() {
  const topics = {};
  for (const q of allQuestions) topics[q.topic] = (topics[q.topic] || 0) + 1;
  const list = $("#topic-list");
  list.replaceChildren(
    ...Object.keys(topics).sort().map((t) =>
      el("label", { class: "pill" },
        el("input", { type: "checkbox", name: "topic", value: t, checked: true }),
        el("span", {}, t, " ", el("small", { text: `(${topics[t]})` })))
    )
  );

  // With no past exam questions there is nothing to choose between.
  $("#source-field").hidden = !allQuestions.some((q) => q.source === "past");

  $("#opt-count").value = config.exam.numQuestions;
  $("#opt-minutes").value = config.exam.minutes;

  $("#exam-desc").textContent =
    `${config.exam.numQuestions} questions, ${config.exam.minutes} minutes, score at the end`;
  try { $("#show-answers").checked = localStorage.getItem(SHOW_ANSWERS_KEY) === "1"; } catch { /* storage blocked */ }

  $("#screen-setup").addEventListener("change", refreshSetup);
  $("#opt-count").addEventListener("input", refreshSetup);
  $("#topics-all").onclick = () => { $$("input[name=topic]").forEach((c) => (c.checked = true)); refreshSetup(); };
  $("#topics-none").onclick = () => { $$("input[name=topic]").forEach((c) => (c.checked = false)); refreshSetup(); };
  $("#btn-start").onclick = startFromSetup;
  $("#btn-reset").onclick = async () => {
    if (await ask("Delete all saved progress and the mistakes list?", { ok: "Delete" })) {
      stats = {}; saveStats(); refreshSetup();
    }
  };
  refreshSetup();
}

const fmtPts = (p) => (p > 0 ? `+${p}` : `${p}`);
const getMode = () => $("input[name=mode]:checked").value;

function filteredPool(mode = getMode()) {
  const source = $("input[name=source]:checked").value;
  const topics = new Set($$("input[name=topic]:checked").map((c) => c.value));
  return allQuestions.filter((q) =>
    (source === "all" || q.source === source) &&
    topics.has(q.topic) &&
    (mode !== "mistakes" || stats[q.id]?.mistake)
  );
}

function refreshSetup() {
  const mode = getMode();
  const pool = filteredPool();
  const mistakes = allQuestions.filter((q) => stats[q.id]?.mistake).length;
  $("#mistakes-count").textContent = `${plural(mistakes, "question")} in your mistakes list`;

  $("#scoring-info").textContent = scoringInfo(mode);
  $("#settings").hidden = mode === "browse";
  $("#filters-summary").textContent = filtersSummary(mode);
  $("#opt-minutes-wrap").hidden = mode !== "exam";
  const n = parseInt($("#opt-count").value, 10);
  $("#available").textContent = sessionSummary(mode, pool.length, n, mistakes);
  $("#btn-start").disabled = pool.length === 0 || (!$("#settings").hidden && !(n > 0));

  const ids = Object.keys(stats).filter((id) => allQuestions.some((q) => q.id === id));
  const answered = ids.reduce((a, id) => a + stats[id].seen, 0);
  const wrong = ids.reduce((a, id) => a + stats[id].wrong, 0);
  $("#stats-summary").textContent = answered
    ? `${ids.length}/${allQuestions.length} questions seen · ${answered} answers · ${Math.round((100 * (answered - wrong)) / answered)}% correct`
    : "";
  $("#btn-reset").hidden = !answered;
  renderTopicProgress(answered > 0);
}

// All answers ever given, by topic: weakest first, topics never practised last.
function renderTopicProgress(hasAnswers) {
  $("#topic-progress").hidden = !hasAnswers;
  if (!hasAnswers) return;
  const topics = {};
  for (const q of allQuestions) {
    const t = (topics[q.topic] ||= { name: q.topic, questions: 0, seen: 0, answers: 0, correct: 0 });
    const s = stats[q.id];
    t.questions++;
    if (!s?.seen) continue;
    t.seen++;
    t.answers += s.seen;
    t.correct += s.seen - s.wrong;
  }
  const rate = (t) => (t.answers ? t.correct / t.answers : Infinity);
  const rows = Object.values(topics).sort((a, b) =>
    rate(a) === rate(b) ? a.name.localeCompare(b.name) : rate(a) - rate(b));
  const pct = (t) => Math.round(100 * rate(t));

  const weakest = rows.find((t) => t.answers >= WEAKEST_MIN_ANSWERS);
  $("#topic-progress-summary").textContent =
    weakest && weakest.correct < weakest.answers ? `Weakest: ${weakest.name}, ${pct(weakest)}% correct` : "";
  $("#topic-progress-table").replaceChildren(
    el("tr", {}, ["Topic", "Seen", "Correct", ""].map((text) => el("th", { text }))),
    ...rows.map((t) => el("tr", {},
      el("td", { text: t.name }),
      el("td", { class: "num", text: `${t.seen}/${t.questions}` }),
      el("td", { class: "num", text: t.answers ? `${pct(t)}%` : "–" }),
      el("td", {}, topicBar(t.answers ? pct(t) : 0)))));
}

const topicBar = (pct) => el("div", { class: "bar" }, el("div", { style: `width:${pct}%` }));

function filtersSummary(mode) {
  const source = { all: "All questions", past: "Past exams", ai: "AI-generated" }[$("input[name=source]:checked").value];
  const on = $$("input[name=topic]:checked").length, total = $$("input[name=topic]").length;
  const parts = [source, on === total ? "all topics" : `${on} of ${total} topics`];
  if (mode !== "browse") parts.push(`${$("#opt-count").value || 0} questions`);
  if (mode === "exam") parts.push(`${$("#opt-minutes").value || config.exam.minutes} min`);
  return parts.join(", ");
}

// Says what Start will do, or what to change when it can't start.
function sessionSummary(mode, available, wanted, mistakes) {
  if (!$("input[name=topic]:checked")) return "Select at least one topic.";
  if (mode === "mistakes" && !mistakes) return "No mistakes to review yet. Questions you get wrong will appear here.";
  if (!available) return mode === "mistakes" ? "None of your mistakes match these filters." : "No questions match these filters.";
  if (mode === "browse") return plural(available, "question");
  if (!(wanted > 0)) return "Enter how many questions you want.";
  if (wanted > available) return `Only ${plural(available, "question")} available, so you'll get ${available} instead of ${wanted}.`;
  return wanted === available ? `All ${plural(available, "question")}` : `${wanted} of ${available} questions, ${mode === "practice" ? "new and missed ones first" : "picked at random"}`;
}

function scoringInfo(mode) {
  if (mode === "browse") return "All matching questions, in order.";
  if (mode !== "exam") return "";
  const e = config.exam;
  return `Correct ${fmtPts(e.pointsCorrect)}, wrong ${fmtPts(e.pointsWrong)}, blank ${fmtPts(e.pointsBlank)}` +
    (e.scaleTo ? `, scaled to ${e.scaleTo}` : "") + (e.passMark != null ? `, pass ≥\u00a0${e.passMark}` : "") + ".";
}

function startFromSetup() {
  const mode = getMode();
  const pool = filteredPool();
  if (mode === "browse") return startSession(mode, pool.map(makeItem), null);
  const n = Math.min(parseInt($("#opt-count").value, 10) || 1, pool.length);
  const minutes = parseFloat($("#opt-minutes").value) || config.exam.minutes;
  const picked = mode === "practice" ? pickForPractice(pool, n) : shuffle(pool).slice(0, n);
  startSession(mode, picked.map(makeShuffledItem), mode === "exam" ? minutes : null);
}

// Questions never seen or in the mistakes list come first; known ones only fill the gaps.
function pickForPractice(pool, n) {
  const due = (q) => !stats[q.id]?.seen || stats[q.id].mistake;
  const random = shuffle(pool);
  const picked = [...random.filter(due), ...random.filter((q) => !due(q))].slice(0, n);
  return shuffle(picked); // so the known ones aren't all at the end
}

/* ---------- Session items ---------- */

// `order` maps display position -> original option index.
// `chosen` is an original option index.
const makeItem = (q) => ({ q, order: q.options.map((_, i) => i), chosen: null, locked: false });
const makeShuffledItem = (q) => ({ ...makeItem(q), order: shuffle(q.options.map((_, i) => i)) });

const isCorrect = (it) => it.chosen === it.q.answer;

/* ---------- Quiz session ---------- */

function startSession(mode, items, minutes) {
  session = {
    mode, // "exam" | "practice" | "browse" | "mistakes"
    idx: 0,
    items,
    endTime: minutes ? Date.now() + minutes * 60000 : null,
    timerId: null,
    finished: false,
  };
  $("#btn-submit").hidden = mode !== "exam";
  $("#answers-wrap").hidden = mode !== "browse";
  $("#quit-label").textContent = mode === "browse" ? "Close" : "Quit";
  $("#timer").hidden = !session.endTime;
  const keys = [
    mode === "browse" ? [["S"], "answers"] : [["A", "B", "C", "…"], "answer"],
    [["←", "→"], "move"], [["Q"], "all questions"],
  ];
  $("#key-hint").replaceChildren(...keys.map(([names, what]) =>
    el("span", {}, names.map((n) => (n === "…" ? n : el("kbd", { text: n }))), ` ${what}`)));
  if (session.endTime) {
    tickTimer();
    session.timerId = setInterval(tickTimer, 500);
  }
  showScreen("quiz");
  renderQuestion();
}

function tickTimer() {
  const left = Math.max(0, session.endTime - Date.now());
  const s = Math.ceil(left / 1000);
  const t = $("#timer");
  t.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  t.classList.toggle("low", s <= LOW_TIME);
  if (left <= 0) {
    finishSession();
    ask("Time's up! Your test has been submitted.", { cancel: null });
  }
}

function tagsFor(q) {
  return [
    el("span", { class: "tag", text: q.topic }),
    el("span", { class: "tag", text: q.source === "ai" ? "AI-generated" : `Past exam${q.exam ? " " + q.exam : ""}` }),
    q.verified === false ? el("span", { class: "tag unverified", text: "Unverified answer" }) : null,
  ].filter(Boolean);
}

// Opens a GitHub issue with the question already filled in. It contains the answer,
// so show it only once the answer is revealed.
function reportLink(q) {
  const body = [
    `**Question:** ${q.question}`,
    `**Answer marked as correct:** ${q.options[q.answer]}`,
    `**Where:** \`${q.id}\` in \`questions/${q._file}\``,
    "**What is wrong, and how do you know?**\n\n",
  ].join("\n\n");
  const params = new URLSearchParams({ title: `Mistake in ${q.id}`, body });
  return el("a", {
    class: "report", href: `${NEW_ISSUE_URL}?${params}`, target: "_blank", rel: "noopener",
    title: "Opens GitHub in a new tab. You need a GitHub account.",
  }, "Report a mistake");
}

// Answer area, shared by the quiz screen and the review list.
// reveal: colour right/wrong. onpick(position): makes the options clickable.
function answerArea(item, { reveal, onpick }) {
  const { q } = item;
  const buttons = item.order.map((orig, pos) => {
    let cls = "option", mark = null;
    const mine = orig === item.chosen;
    if (reveal && orig === q.answer) { cls += " correct"; mark = [icon("check"), mine ? "Your answer" : "Correct answer"]; }
    else if (reveal && mine) { cls += " wrong"; mark = [icon("cross"), "Your answer"]; }
    else if (mine) cls += " selected";
    return el(onpick ? "button" : "div",
      onpick ? { type: "button", class: cls, "aria-pressed": String(mine), onclick: () => onpick(pos) } : { class: cls },
      el("span", { class: "letter", text: LETTERS[pos] }),
      el("span", { text: q.options[orig] }),
      mark ? el("span", { class: "mark" }, mark) : null);
  });
  return el("div", { class: "options" }, buttons);
}

function renderQuestion() {
  const { items, idx, mode } = session;
  const item = items[idx];
  const { q } = item;
  const browse = mode === "browse";
  const reveal = browse ? $("#show-answers").checked : item.locked;

  const position = `Question ${idx + 1} of ${items.length}`;
  $("#q-progress").textContent = `${idx + 1} / ${items.length}`;
  $("#btn-overview").setAttribute("aria-label", `${position}. Show all questions`);
  if ($("#q-live").textContent !== position) $("#q-live").textContent = position;
  $("#q-tags").replaceChildren(...tagsFor(q), ...(reveal ? [reportLink(q)] : []));
  $("#q-text").textContent = q.question;

  // Re-rendering replaces the buttons, so put keyboard focus back on the same one.
  const box = $("#q-options");
  const focused = $$("#q-options button").indexOf(document.activeElement);
  box.replaceChildren(answerArea(item, { reveal, onpick: browse || item.locked ? null : choose }));
  if (focused >= 0) $$("#q-options button")[focused]?.focus({ preventScroll: true });

  const fb = $("#q-feedback");
  if (browse) {
    fb.hidden = !reveal || !q.explanation;
    fb.className = "feedback";
    fb.textContent = q.explanation || "";
  } else {
    fb.hidden = !reveal;
    if (reveal) {
      const ok = isCorrect(item);
      fb.className = `feedback ${ok ? "good" : "bad"}`;
      fb.replaceChildren(
        el("strong", { text: ok ? "Correct. " : `Wrong. The correct answer is ${LETTERS[item.order.indexOf(q.answer)]}. ` }),
        q.explanation || "");
    }
  }

  const last = idx === items.length - 1;
  const answered = items.filter((it) => it.chosen !== null).length;
  $("#btn-prev").disabled = idx === 0;
  $("#next-label").textContent = !last || browse ? "Next" : mode === "exam" ? "Finish" : "See results";
  $("#btn-next").disabled = last && browse;
  $("#progress-fill").style.width = `${(100 * (browse ? idx + 1 : answered)) / items.length}%`;
  $("#q-answered").textContent = browse ? "" : `${answered} answered, ${items.length - answered} left`;
}

/* ---------- All questions (numbered boxes) ---------- */

function openOverview() {
  const { items, idx, mode } = session;
  $("#q-grid").replaceChildren(...items.map((it, i) => {
    const state = it.locked ? (isCorrect(it) ? "right" : "wrong") : it.chosen !== null ? "answered" : "";
    return el("button", {
      type: "button",
      class: `${state}${i === idx ? " current" : ""}`,
      "aria-current": i === idx ? "true" : null,
      "aria-label": `Question ${i + 1}${mode === "browse" ? "" : `, ${state || "not answered"}`}`,
      onclick: () => { $("#overview").close(); goTo(i); },
    }, String(i + 1));
  }));
  $("#overview").showModal();
  $("#q-grid .current").focus();
}

// Arrow keys move between the boxes, following however many columns fit.
function moveInGrid(e) {
  const boxes = $$("#q-grid button");
  const at = boxes.indexOf(document.activeElement);
  const columns = getComputedStyle($("#q-grid")).gridTemplateColumns.split(" ").length;
  const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns }[e.key];
  if (at < 0 || !step) return;
  e.preventDefault();
  boxes[at + step]?.focus();
}

function choose(pos) {
  const item = session.items[session.idx];
  if (item.locked || session.mode === "browse") return;
  const value = item.order[pos];
  if (value === undefined) return;
  if (session.mode === "exam") {
    item.chosen = item.chosen === value ? null : value; // click again to clear
  } else {
    item.chosen = value;
    item.locked = true;
    recordAnswer(item.q.id, isCorrect(item));
  }
  renderQuestion();
  if (item.locked) $("#q-feedback").scrollIntoView({ block: "nearest" });
}

function goTo(i) {
  if (i < 0 || i >= session.items.length) return;
  session.idx = i;
  // Don't carry focus over to the new question's answers: Enter would pick one unread.
  if (document.activeElement.closest("#q-options")) $("#screen-quiz").focus({ preventScroll: true });
  renderQuestion();
  window.scrollTo(0, 0);
}

function next() {
  if ($("#btn-next").disabled) return;
  if (session.idx < session.items.length - 1) goTo(session.idx + 1);
  else if (session.mode === "exam") submitExam();
  else finishSession();
}

// Up and Down move between the answers; Enter or Space picks the focused one.
function moveInOptions(step) {
  const options = $$("#q-options button");
  if (!options.length) return;
  const at = options.indexOf(document.activeElement);
  const from = at >= 0 ? at : options.findIndex((o) => o.classList.contains("selected"));
  const to = from < 0 ? (step > 0 ? 0 : options.length - 1) : (from + step + options.length) % options.length;
  options[to].focus();
}

// The timer can submit the test while a dialog is open, hence the checks after `await`.
async function submitExam() {
  const current = session;
  const blanks = current.items.filter((it) => it.chosen === null).length;
  const ok = await ask(
    blanks ? `You left ${plural(blanks, "question")} blank. Submit anyway?` : "You answered every question. Submit?",
    { ok: "Submit", cancel: "Keep going" });
  if (ok && session === current) finishSession();
}

async function quit() {
  const current = session;
  if (current.mode === "exam" && current.items.some((it) => it.chosen !== null)) {
    const ok = await ask("Quit this test? Your answers will be lost.", { ok: "Quit", cancel: "Keep going" });
    if (!ok || session !== current || current.finished) return;
  }
  goHome();
}

function goHome() {
  stopTimer();
  session = null;
  refreshSetup();
  showScreen("setup");
}

function stopTimer() {
  if (session?.timerId) clearInterval(session.timerId);
  $("#timer").hidden = true;
}

/* ---------- Results ---------- */

function finishSession() {
  if (!session || session.finished) return;
  session.finished = true;
  stopTimer();
  if ($("#overview").open) $("#overview").close();
  const { mode } = session;

  if (mode === "exam") {
    // Blank answers count as mistakes too: you didn't know them.
    for (const it of session.items) recordAnswer(it.q.id, isCorrect(it));
  }

  const items = mode === "exam" ? session.items : session.items.filter((it) => it.locked);
  const correct = items.filter(isCorrect).length;
  const blank = items.filter((it) => it.chosen === null).length;
  const wrong = items.length - correct - blank;

  let passed = null;
  if (mode === "exam") {
    const e = config.exam;
    const raw = correct * e.pointsCorrect + wrong * e.pointsWrong + blank * e.pointsBlank;
    const max = items.length * e.pointsCorrect;
    let shown = raw, outOf = max;
    if (e.scaleTo) { shown = (raw / max) * e.scaleTo; outOf = e.scaleTo; }
    shown = round2(shown);
    if (e.passMark != null) passed = shown >= e.passMark;
    $("#res-score").textContent = `${shown} / ${outOf}`;
    $("#res-detail").textContent =
      `${correct} correct, ${wrong} wrong, ${blank} blank.` +
      (outOf !== max ? ` Raw score ${round2(raw)} / ${max}.` : "");
    const pct = (x) => `${Math.min(100, Math.max(0, (100 * x) / outOf))}%`;
    $("#res-scale-fill").style.width = pct(shown);
    $("#res-scale-pass").style.left = pct(e.passMark);
    $("#res-scale-pass").textContent = `${e.passMark} to pass`;
  } else {
    const pct = items.length ? Math.round((100 * correct) / items.length) : 0;
    $("#res-score").textContent = `${correct} / ${items.length}`;
    $("#res-detail").textContent = `${pct}% correct, ${session.items.length - items.length} skipped`;
  }
  $("#score-card").className = `card score-card${passed === null ? "" : passed ? " pass" : " fail"}`;
  $("#res-verdict").hidden = passed === null;
  $("#res-scale").hidden = passed === null;
  $("#res-verdict").textContent = passed ? "Passed" : "Failed";

  // By topic
  const byTopic = {};
  for (const it of items) {
    const t = (byTopic[it.q.topic] ||= { total: 0, correct: 0 });
    t.total++;
    if (isCorrect(it)) t.correct++;
  }
  $("#res-topics").replaceChildren(
    el("tr", {}, el("th", { text: "Topic" }), el("th", { text: "Correct" }), el("th", { text: "" })),
    ...Object.entries(byTopic)
      .sort((a, b) => a[1].correct / a[1].total - b[1].correct / b[1].total)
      .map(([name, t]) => {
        const pct = Math.round((100 * t.correct) / t.total);
        return el("tr", {},
          el("td", { text: name }),
          el("td", { class: "num", text: `${t.correct}/${t.total} (${pct}%)` }),
          el("td", {}, topicBar(pct)));
      })
  );

  // Review list
  $("#res-review").replaceChildren(...items.map((it, i) => reviewCard(it, i)));
  $("#res-grid").hidden = items.length === 0;
  $("#res-grid").replaceChildren(...items.map((it, i) => {
    const state = it.chosen === null ? "blank" : isCorrect(it) ? "right" : "wrong";
    return el("button", {
      type: "button", class: state, "aria-label": `Question ${i + 1}, ${state}`,
      onclick: () => showReview(i),
    }, String(i + 1));
  }));

  const wrongQs = items.filter((it) => !isCorrect(it)).map((it) => it.q);
  const retry = $("#btn-retry-wrong");
  retry.hidden = wrongQs.length === 0;
  retry.textContent = `Practice ${wrongQs.length === 1 ? "the question" : `the ${wrongQs.length} questions`} you missed`;
  $("#btn-home").classList.toggle("primary", wrongQs.length === 0);
  retry.onclick = () => startSession("practice", shuffle(wrongQs).map(makeShuffledItem), null);

  showScreen("results");
}

function showReview(i) {
  const card = $$("#res-review .review-item")[i];
  if ($("#only-errors").checked && card.classList.contains("is-correct")) $("#only-errors").click();
  card.scrollIntoView({ block: "start" });
  card.focus({ preventScroll: true });
}

function reviewCard(it, i) {
  const { q } = it;
  const status = it.chosen === null ? "blank" : isCorrect(it) ? "correct" : "wrong";
  const label = { blank: "Not answered", correct: "Correct", wrong: "Wrong" }[status];
  return el("div", { class: `review-item is-${status}`, tabindex: "-1" },
    el("div", { class: "quiz-head" },
      el("strong", { text: `${i + 1}. ${label}` }), el("span", {}, tagsFor(q))),
    el("p", { class: "q-text", text: q.question }),
    answerArea(it, { reveal: true, onpick: null }),
    q.explanation ? el("p", { class: "explanation", text: q.explanation }) : null,
    reportLink(q)
  );
}

/* ---------- Wiring ---------- */

function showThemeChoice() {
  for (const b of $$("[data-theme-choice]")) b.setAttribute("aria-pressed", String(b.dataset.themeChoice === themeChoice));
}
let themeChoice = savedTheme();
for (const b of $$("[data-theme-choice]")) {
  b.onclick = () => {
    themeChoice = b.dataset.themeChoice;
    applyTheme(themeChoice);
    showThemeChoice();
    try { localStorage.setItem("cnct-exam-prep:theme", themeChoice); } catch { /* storage blocked */ }
  };
}
showThemeChoice();
systemDark.addEventListener("change", () => applyTheme(themeChoice));

$("#btn-prev").onclick = () => goTo(session.idx - 1);
$("#btn-next").onclick = next;
$("#btn-submit").onclick = () => { $("#overview").close(); submitExam(); };
$("#btn-overview").onclick = openOverview;
$("#btn-overview-close").onclick = () => $("#overview").close();
$("#overview").onclick = (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }; // click outside
$("#q-grid").onkeydown = moveInGrid;
$("#btn-quit").onclick = quit;
$("#btn-home").onclick = goHome;
$("#btn-reload").onclick = () => location.reload();
$("#show-answers").onchange = (e) => {
  try { localStorage.setItem(SHOW_ANSWERS_KEY, e.target.checked ? "1" : "0"); } catch { /* storage blocked */ }
  renderQuestion();
};
$("#only-errors").onchange = (e) => $("#res-review").classList.toggle("only-errors", e.target.checked);

document.addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || $("dialog[open]")) return;
  if (!$("#screen-setup").hidden) {
    const idle = !e.target.closest("button, a, summary, input[type=checkbox]");
    if (e.key === "Enter" && idle && !$("#btn-start").disabled) { e.preventDefault(); startFromSetup(); }
    return;
  }
  if (!session || session.finished) return;
  const k = e.key.toLowerCase();
  if (k === "arrowleft") goTo(session.idx - 1);
  else if (k === "arrowright") goTo(session.idx + 1); // never finishes by accident
  else if (k === "arrowdown" || k === "arrowup") {
    if (!$("#q-options button")) return; // nothing to pick: let the page scroll
    e.preventDefault();
    moveInOptions(k === "arrowdown" ? 1 : -1);
  } else if (k === "enter") {
    // Let Enter press the focused button or link, but a second Enter on your answer goes on instead of clearing it.
    if (e.target.matches("a, button:not(.option.selected)")) return;
    e.preventDefault();
    if (!e.repeat) next();
  } else if (k === "q") { e.preventDefault(); openOverview(); }
  else if (session.mode === "browse") {
    if (k === "s") $("#show-answers").click();
  } else if (/^[1-9]$/.test(k)) choose(Number(k) - 1);
  else if (/^[a-i]$/.test(k)) choose(LETTERS.indexOf(k.toUpperCase()));
});

window.addEventListener("beforeunload", (e) => {
  if (session && !session.finished && session.mode === "exam") e.preventDefault();
});

load();
