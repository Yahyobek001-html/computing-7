"use strict";
// Computing Tests — Grade 7. Static quiz app. Data: data/index.json + data/<topic>.json

const $app = document.getElementById("app");
const KEY = "computing7-v1";
const SESSION_KEY = "computing7-session";
const LETTERS = ["A", "B", "C", "D"];
const EXAM_SIZES = [10, 20, 30];
const SEC_PER_Q = 60;
const HISTORY_MAX = 500;

let INDEX = null;
const cache = {};
let session = null; // active quiz
let timerId = null;

// ---------- storage ----------
function blank() { return { best: {}, wrong: {}, history: [] }; }
function load() {
  try { return Object.assign(blank(), JSON.parse(localStorage.getItem(KEY)) || {}); }
  catch { return blank(); }
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch {} }
function saveSession() {
  try {
    if (session && !session.done) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    else localStorage.removeItem(SESSION_KEY);
  } catch {}
}
function loadSession() {
  try {
    const s = JSON.parse(localStorage.getItem(SESSION_KEY));
    return s && !s.done && s.items?.length ? s : null;
  } catch { return null; }
}
function prefGet(k) { try { return sessionStorage.getItem("computing7-" + k); } catch { return null; } }
function prefSet(k, v) { try { sessionStorage.setItem("computing7-" + k, v); } catch {} }
let store = load();

// ---------- helpers ----------
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
function shuffle(a) {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.random() * (i + 1) | 0;
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const topic = (id) => INDEX.topics.find((t) => t.id === id);
const topicsOf = (unit) => INDEX.topics.filter((t) => t.unit === unit);
const topicNo = (t) => topicsOf(t.unit).indexOf(t) + 1;
const fmtTime = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const pad = (n) => String(n).padStart(2, "0");
const fmtDate = (ts) => {
  const d = new Date(ts);
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const pctClass = (p) => (p == null ? "" : p >= 80 ? "good" : p >= 50 ? "mid" : "low");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getTopic(id) {
  if (!cache[id]) {
    const r = await fetch(`data/${id}.json`);
    if (!r.ok) throw new Error(`data/${id}.json: ${r.status}`);
    cache[id] = (await r.json()).map((q, i) => ({ ...q, id: `${id}:${i}`, tid: id }));
  }
  return cache[id];
}

function updateHeader() { document.getElementById("mistCount").textContent = Object.keys(store.wrong).length; }

function unitStats(unit) {
  const list = topicsOf(unit);
  const done = list.filter((t) => store.best[t.id] != null);
  const avg = done.length ? Math.round(done.reduce((s, t) => s + store.best[t.id], 0) / done.length) : null;
  const mastered = list.filter((t) => store.best[t.id] >= 80).length;
  return { list, done: done.length, avg, mastered, total: list.reduce((n, t) => n + t.count, 0) };
}

function overall() {
  const list = INDEX.topics;
  const answered = store.history.reduce((s, x) => s + x.n, 0);
  const right = store.history.reduce((s, x) => s + x.right, 0);
  return {
    topics: list.length,
    questions: list.reduce((n, t) => n + t.count, 0),
    mastered: list.filter((t) => store.best[t.id] >= 80).length,
    accuracy: answered ? Math.round((right / answered) * 100) : null,
    tests: store.history.length,
  };
}

// ---------- views ----------
function resumeBanner() {
  const s = loadSession();
  if (!s) return "";
  const answered = s.items.filter((x) => x.pick !== null).length;
  return `<div class="card resume row between">
    <div style="flex:1;min-width:170px"><b>Unfinished test</b>
      <div class="muted small">${esc(s.title)} · ${answered}/${s.items.length} answered</div></div>
    <button class="primary" id="resume">Continue</button>
    <button id="drop">Discard</button></div>`;
}
function bindResume() {
  const r = document.getElementById("resume");
  if (!r) return;
  r.onclick = () => { session = loadSession(); if (!session) return route(); runSession(); };
  document.getElementById("drop").onclick = () => { localStorage.removeItem(SESSION_KEY); route(); };
}

function viewHome(unit) {
  unit = INDEX.books[unit] ? unit : (INDEX.books[prefGet("unit")] ? prefGet("unit") : Object.keys(INDEX.books)[0]);
  prefSet("unit", unit);
  const st = unitStats(unit);
  const all = overall();
  const masteryPct = all.topics ? Math.round((all.mastered / all.topics) * 100) : 0;

  $app.innerHTML = `
    <section class="hero">
      <span class="eyebrow">● Grade 7 · Computing</span>
      <h1>Revise smarter.</h1>
      <p>Practice questions built from the whole term presentation — operating systems, Industry 4.0, storage, logic, networks and spreadsheets.</p>
      <div class="hero-stats">
        <div><b>${all.topics}</b>topics</div>
        <div><b>${all.questions}</b>questions</div>
        <div><b>${all.mastered}/${all.topics}</b>mastered</div>
        <div><b>${all.accuracy == null ? "—" : all.accuracy + "%"}</b>accuracy</div>
      </div>
      <div class="hero-progress" title="Topics mastered (≥80%)"><i style="width:${masteryPct}%"></i></div>
    </section>
    ${resumeBanner()}
    <div class="tabs" role="tablist" aria-label="Units">${Object.entries(INDEX.books).map(([k, b]) =>
      `<button role="tab" aria-selected="${k === unit}" class="${k === unit ? "on" : ""}" data-unit="${k}">${esc(b.title)}</button>`).join("")}</div>
    <div class="card">
      <div class="unit-head">
        <div>
          <div class="unit-title">${esc(INDEX.books[unit].title)}</div>
          <div class="unit-sub">${st.list.length} topics · ${st.total} questions</div>
        </div>
        <a class="btn primary" href="#/unit/${unit}">Mixed test</a>
      </div>
      <div class="meter" title="Topics mastered (≥80%)"><i style="width:${st.list.length ? (st.mastered / st.list.length) * 100 : 0}%"></i></div>
      <div class="muted small">${st.mastered}/${st.list.length} topics mastered (≥80%) · ${st.done} practised${st.avg != null ? ` · average ${st.avg}%` : ""}</div>
    </div>
    <h2>Topics</h2>
    <ul class="topics">${st.list.map((t, i) => {
      const b = store.best[t.id];
      return `<li><a href="#/topic/${t.id}"><span class="num ${pctClass(b)}">${pad(i + 1)}</span>
        <span class="ttl">${esc(t.title)}<small>${t.count} questions · slides ${t.slides[0]}–${t.slides[1]} · ${esc(t.code)}</small></span>
        <span class="best ${pctClass(b)}">${b == null ? "" : b + "%"}</span></a></li>`;
    }).join("")}</ul>`;
  $app.querySelectorAll("[data-unit]").forEach((b) => b.onclick = () => { location.hash = `#/home/${b.dataset.unit}`; });
  bindResume();
}

function modePicker({ title, sub, back, total, start, extra = "", meta = "" }) {
  const sizes = EXAM_SIZES.filter((n) => n < total);
  $app.innerHTML = `
    <a href="${back}">← Back</a>
    <h1 style="margin-top:12px">${esc(title)}</h1>
    <p class="muted">${esc(sub)}</p>
    ${meta}
    ${extra}
    <div class="modes">
      <div class="card">
        <span class="mode-tag">Practice</span>
        <h3>Learn as you go</h3>
        <p>The correct answer and an explanation appear after every question. No time limit.</p>
        <button class="primary" data-mode="practice" data-n="${total}">All ${total} questions</button>
      </div>
      <div class="card">
        <span class="mode-tag">Exam</span>
        <h3>Test yourself</h3>
        <p>Random questions with ${SEC_PER_Q} seconds each. All results shown at the end.</p>
        <div class="row">${[...sizes, total].map((n) =>
          `<button data-mode="exam" data-n="${n}">${n === total ? "All (" + n + ")" : n + " questions"}</button>`).join("")}</div>
      </div>
    </div>`;
  $app.querySelectorAll("[data-mode]").forEach((b) => b.onclick = async () => {
    $app.querySelectorAll("[data-mode]").forEach((x) => x.disabled = true);
    try { await start(b.dataset.mode, +b.dataset.n); }
    catch {
      $app.querySelectorAll("[data-mode]").forEach((x) => x.disabled = false);
      $app.insertAdjacentHTML("beforeend", `<p class="bad-text">Could not load the questions. Check your connection and try again.</p>`);
    }
  });
}

function viewTopic(id) {
  const t = topic(id);
  if (!t) return viewHome();
  const hist = store.history.filter((h) => h.kind === "topic" && h.ref === id).slice(-5).reverse();
  const best = store.best[id];
  modePicker({
    title: t.title,
    back: `#/home/${t.unit}`,
    total: t.count,
    sub: `${INDEX.books[t.unit].title} · topic ${topicNo(t)} · slides ${t.slides[0]}–${t.slides[1]}`,
    meta: `<div class="row" style="margin-bottom:14px"><span class="chip spec">${esc(t.code)}</span>
      ${best != null ? `<span class="chip ${pctClass(best)}">Best ${best}%</span>` : `<span class="chip">Not attempted yet</span>`}</div>`,
    extra: `<div class="card">
      <h3>Key notes</h3>
      <ul class="notes">${t.notes.map((n) => `<li>${esc(n)}</li>`).join("")}</ul>
      ${hist.length ? `<div class="muted small" style="margin-top:10px">Recent attempts: ${hist.map((h) => `<span class="chip ${pctClass(h.pct)}">${h.pct}%</span>`).join(" ")}</div>` : ""}
    </div>`,
    start: async (mode, n) => startQuiz({
      mode, kind: "topic", ref: id, title: t.title, back: `#/topic/${id}`,
      questions: shuffle(await getTopic(id)).slice(0, n),
    }),
  });
}

function viewUnit(unit) {
  const list = topicsOf(unit);
  if (!list.length) return viewHome();
  const total = list.reduce((n, t) => n + t.count, 0);
  modePicker({
    title: `${INDEX.books[unit].title}: mixed test`,
    back: `#/home/${unit}`,
    total,
    sub: `Random questions from all ${list.length} topics in this unit.`,
    start: async (mode, n) => {
      const all = (await Promise.all(list.map((t) => getTopic(t.id)))).flat();
      startQuiz({ mode, kind: "unit", ref: unit, title: `${INDEX.books[unit].title}: mixed`, back: `#/unit/${unit}`, questions: shuffle(all).slice(0, n) });
    },
  });
}

async function viewMistakes() {
  const ids = Object.keys(store.wrong);
  if (!ids.length) {
    $app.innerHTML = `<a href="#/">← Home</a><h1 style="margin-top:12px">Mistakes</h1>
      <div class="card empty"><div class="icon">✓</div>
      <p class="muted" style="margin:0">No wrong answers yet. Questions you miss are collected here, and they disappear once you answer them correctly.</p></div>`;
    return;
  }
  const tids = [...new Set(ids.map((k) => k.split(":")[0]))].filter(topic);
  let all;
  try { all = (await Promise.all(tids.map(getTopic))).flat(); }
  catch { $app.innerHTML = `<p>Could not load the questions. Check your connection and refresh.</p>`; return; }
  const qs = all.filter((q) => store.wrong[q.id]);
  const byTopic = tids.map((id) => [topic(id), qs.filter((q) => q.tid === id).length]).filter(([, n]) => n);
  modePicker({
    title: "Work on your mistakes",
    back: "#/",
    total: qs.length,
    sub: `${qs.length} question${qs.length === 1 ? "" : "s"} you previously answered incorrectly. Answer correctly to clear them from the list.`,
    extra: `<div class="card small">${byTopic.map(([t, n]) =>
      `<div class="row between" style="padding:3px 0"><span>${esc(INDEX.books[t.unit].title)} · ${topicNo(t)}. ${esc(t.title)}</span><b>${n}</b></div>`).join("")}</div>`,
    start: (mode, n) => startQuiz({ mode, kind: "mistakes", ref: "", title: "Mistake review", back: "#/mistakes", questions: shuffle(qs).slice(0, n) }),
  });
}

function viewStats() {
  const h = store.history;
  const answered = h.reduce((s, x) => s + x.n, 0);
  const right = h.reduce((s, x) => s + x.right, 0);
  $app.innerHTML = `
    <a href="#/">← Home</a>
    <h1 style="margin-top:12px">Your results</h1>
    <div class="stats">
      <div class="card"><div class="big">${h.length}</div><div class="muted small">tests taken</div></div>
      <div class="card"><div class="big">${answered}</div><div class="muted small">questions answered</div></div>
      <div class="card"><div class="big">${answered ? Math.round((right / answered) * 100) + "%" : "—"}</div><div class="muted small">overall accuracy</div></div>
      <div class="card"><div class="big">${Object.keys(store.wrong).length}</div><div class="muted small">in mistake queue</div></div>
    </div>
    ${Object.keys(INDEX.books).map((u) => {
      const st = unitStats(u);
      return `<h2>${esc(INDEX.books[u].title)}</h2>
      <div class="card">
        <div class="meter"><i style="width:${st.list.length ? (st.mastered / st.list.length) * 100 : 0}%"></i></div>
        <div class="muted small" style="margin-bottom:10px">${st.mastered}/${st.list.length} mastered · ${st.done} practised${st.avg != null ? ` · average ${st.avg}%` : ""}</div>
        <div class="grid">${st.list.map((t, i) => {
          const p = store.best[t.id];
          return `<a href="#/topic/${t.id}" class="cell ${pctClass(p)}" title="${esc(t.title)}">${pad(i + 1)}<small>${p == null ? "—" : p + "%"}</small></a>`;
        }).join("")}</div>
      </div>`;
    }).join("")}
    <h2>Attempt history</h2>
    ${h.length ? `<ul class="review">${h.slice(-50).reverse().map((x) => `<li class="row between">
      <span><b>${esc(x.title)}</b><br><small class="muted">${fmtDate(x.t)} · ${x.mode === "exam" ? "Exam" : "Practice"} · ${x.right}/${x.n}${x.sec ? " · " + fmtTime(x.sec) : ""}</small></span>
      <span class="best ${pctClass(x.pct)}">${x.pct}%</span></li>`).join("")}</ul>`
      : `<p class="muted">No tests taken yet.</p>`}
    <h2>Save your results</h2>
    <div class="card small">
      <p class="muted" style="margin-top:0">Results are stored in this browser automatically. Download a backup file to move them to another device.</p>
      <div class="row">
        <button id="exp">⬇ Export to file</button>
        <label class="btn">⬆ Restore from file<input type="file" id="imp" accept=".json,application/json" hidden></label>
        <button id="reset" class="danger">Delete everything</button>
      </div>
    </div>`;
  document.getElementById("exp").onclick = exportData;
  document.getElementById("imp").onchange = importData;
  document.getElementById("reset").onclick = () => {
    if (!confirm("All results, mistakes and history will be deleted. Continue?")) return;
    store = blank(); save(); updateHeader(); viewStats();
  };
}

function exportData() {
  const blob = new Blob([JSON.stringify({ app: "computing-tests-7", v: 1, data: store })], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `computing7-results-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

async function importData(e) {
  const f = e.target.files[0];
  e.target.value = "";
  if (!f) return;
  try {
    const j = JSON.parse(await f.text());
    const d = j && j.app === "computing-tests-7" ? j.data : null;
    if (!d || typeof d.best !== "object" || typeof d.wrong !== "object") throw new Error("format");
    if (!confirm("The results in the file will be merged with your current results. Continue?")) return;
    for (const [k, v] of Object.entries(d.best)) if (typeof v === "number") store.best[k] = Math.max(store.best[k] || 0, v);
    for (const k of Object.keys(d.wrong)) store.wrong[k] = 1;
    const seen = new Set(store.history.map((x) => x.t));
    const add = Array.isArray(d.history) ? d.history.filter((x) => x && typeof x.t === "number" && typeof x.pct === "number" && !seen.has(x.t)) : [];
    store.history = [...store.history, ...add].sort((a, b) => a.t - b.t).slice(-HISTORY_MAX);
    save(); updateHeader(); viewStats();
    alert("Results restored.");
  } catch {
    alert("Invalid file. Choose a results file exported from this site.");
  }
}

// ---------- quiz ----------
function startQuiz({ mode, kind, ref, title, back, questions }) {
  session = {
    mode, kind, ref, title, back, i: 0, startAt: Date.now(),
    endAt: mode === "exam" ? Date.now() + questions.length * SEC_PER_Q * 1000 : 0,
    items: questions.map((q) => ({ q, opts: shuffle([q.a, ...q.w]), pick: null })),
  };
  runSession();
}

function runSession() {
  clearInterval(timerId);
  history.replaceState(null, "", "#/quiz");
  if (session.mode === "exam") {
    if (Date.now() >= session.endAt) return finish();
    timerId = setInterval(tick, 1000);
  }
  saveSession();
  renderQ();
}

const secondsLeft = () => Math.max(0, Math.round((session.endAt - Date.now()) / 1000));

function tick() {
  if (!session || session.done) return clearInterval(timerId);
  const left = secondsLeft();
  const el = document.querySelector(".timer");
  if (el) { el.textContent = "⏱ " + fmtTime(left); el.classList.toggle("low", left <= 30); }
  if (left <= 0) finish();
}

function renderQ() {
  const s = session, it = s.items[s.i], n = s.items.length;
  const answered = it.pick !== null, practice = s.mode === "practice";
  const reveal = practice && answered;
  const done = s.items.filter((x) => x.pick !== null).length;
  const nRight = s.items.filter((x) => x.pick === x.q.a).length;
  $app.innerHTML = `
    <div class="bar"><span class="ellipsis">${esc(s.title)}</span>
      ${practice ? `<span><b class="ok-text">${nRight}</b> correct · <b class="bad-text">${done - nRight}</b> wrong</span>`
        : `<span class="timer">⏱ ${fmtTime(secondsLeft())}</span>`}</div>
    <div class="bar"><span>Question ${s.i + 1} / ${n}${practice ? "" : ` · ${done} answered`}</span><button id="quit" class="tiny">Finish</button></div>
    <div class="progress"><i style="width:${(practice ? done : s.i + 1) / n * 100}%"></i></div>
    <p class="q">${esc(it.q.q)}</p>
    <div class="opts" role="group" aria-label="Answer options">${it.opts.map((o, k) => {
      let cls = "";
      if (reveal) cls = o === it.q.a ? "ok" : o === it.pick ? "bad" : "";
      else if (o === it.pick) cls = "sel";
      return `<button class="opt ${cls}" data-k="${k}" ${reveal ? "disabled" : ""}><span class="k">${LETTERS[k]}</span><span>${esc(o)}</span></button>`;
    }).join("")}</div>
    ${reveal ? `<div class="explain" role="status">${it.pick === it.q.a ? '<b class="ok-text verdict">Correct!</b>' : `<b class="bad-text verdict">Not quite.</b> Correct answer: <b>${esc(it.q.a)}</b>`}
      <div>${esc(it.q.e)}</div><small class="muted">Slides, p. ${it.q.p}</small></div>` : ""}
    <div class="nav">
      <button id="prev" ${s.i === 0 ? "disabled" : ""}>← Previous</button>
      ${s.i === n - 1
        ? `<button class="primary" id="fin" ${practice && !answered ? "disabled" : ""}>Finish test</button>`
        : `<button class="primary" id="next" ${practice && !answered ? "disabled" : ""}>Next →</button>`}
    </div>
    ${practice ? "" : `<div class="qnav" aria-label="Questions">${s.items.map((x, k) =>
      `<button data-go="${k}" class="${k === s.i ? "cur" : ""} ${x.pick !== null ? "done" : ""}" aria-label="Question ${k + 1}">${k + 1}</button>`).join("")}</div>`}
    <p class="hint muted small">Keyboard: 1–4 or A–D to answer, Enter / → next, ← previous.</p>`;
  $app.querySelectorAll(".opt").forEach((b) => b.onclick = () => choose(+b.dataset.k));
  $app.querySelectorAll("[data-go]").forEach((b) => b.onclick = () => go(+b.dataset.go - s.i));
  document.getElementById("prev").onclick = () => go(-1);
  const next = document.getElementById("next"); if (next) next.onclick = () => go(1);
  const fin = document.getElementById("fin"); if (fin) fin.onclick = finishAsk;
  document.getElementById("quit").onclick = () => {
    if (confirm("Finish the test now? Unanswered questions will be counted as wrong.")) finish();
  };
}

function choose(k) {
  const s = session, it = s.items[s.i];
  if (s.mode === "practice" && it.pick !== null) return;
  it.pick = it.opts[k];
  if (s.mode === "practice") { record(it); save(); updateHeader(); }
  saveSession();
  renderQ();
}

function go(d) {
  const s = session, j = s.i + d;
  if (j < 0 || j >= s.items.length) return;
  if (s.mode === "practice" && d > 0 && s.items[s.i].pick === null) return;
  s.i = j; saveSession(); renderQ(); window.scrollTo(0, 0);
}

function finishAsk() {
  const left = session.items.filter((x) => x.pick === null).length;
  if (left && !confirm(`${left} question${left === 1 ? "" : "s"} not answered. Finish anyway?`)) return;
  finish();
}

document.addEventListener("keydown", (e) => {
  if (!session || session.done || location.hash !== "#/quiz" || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.target.closest && e.target.closest("button") && e.key === "Enter") return;
  const k = e.key.toLowerCase();
  const idx = k.length === 1 ? Math.max("1234".indexOf(k), "abcd".indexOf(k)) : -1;
  if (idx >= 0) { choose(idx); e.preventDefault(); }
  else if (k === "arrowright" || k === "enter") {
    if (session.i === session.items.length - 1) { if (session.mode === "exam" || session.items[session.i].pick !== null) finishAsk(); }
    else go(1);
    e.preventDefault();
  } else if (k === "arrowleft") { go(-1); e.preventDefault(); }
});

function record(it) {
  if (it.pick === it.q.a) delete store.wrong[it.q.id];
  else store.wrong[it.q.id] = 1;
}

function finish() {
  const s = session;
  if (!s || s.done) return;
  s.done = true;
  clearInterval(timerId);
  if (s.mode === "exam") s.items.forEach((it) => { if (it.pick !== null) record(it); else store.wrong[it.q.id] = 1; });
  const right = s.items.filter((x) => x.pick === x.q.a).length, n = s.items.length;
  const pct = Math.round((right / n) * 100);
  const sec = Math.round((Math.min(Date.now(), s.endAt || Infinity) - s.startAt) / 1000);
  const prevBest = s.kind === "topic" ? store.best[s.ref] : undefined;
  if (s.kind === "topic") store.best[s.ref] = Math.max(prevBest || 0, pct);
  store.history.push({ t: Date.now(), kind: s.kind, ref: s.ref, title: s.title, mode: s.mode, right, n, pct, sec });
  if (store.history.length > HISTORY_MAX) store.history = store.history.slice(-HISTORY_MAX);
  save(); saveSession(); updateHeader();
  const wrong = s.items.filter((x) => x.pick !== x.q.a);
  const isRecord = s.kind === "topic" && prevBest != null && pct > prevBest;
  const verdict = pct >= 90 ? "Excellent! 🎉" : pct >= 70 ? "Good result!" : pct >= 50 ? "Not bad — review your mistakes." : "Re-read the topic and try again.";
  $app.innerHTML = `
    <div class="card" style="text-align:center">
      <div class="muted">${esc(s.title)} · ${s.mode === "exam" ? "Exam" : "Practice"}</div>
      <div class="ring ${pctClass(pct)}" style="--p:${pct}"><span>${pct}%</span></div>
      <div><b>${right} / ${n}</b> correct · ${fmtTime(sec)}</div>
      <div style="margin-top:6px">${verdict}${isRecord ? ` <span class="chip good">New record! (was ${prevBest}%)</span>` : ""}</div>
      <div class="row center" style="margin-top:18px">
        ${wrong.length ? `<button class="primary" id="redo">Redo mistakes (${wrong.length})</button>` : ""}
        <a class="btn ${wrong.length ? "" : "primary"}" href="${s.back}">Try again</a>
        <button id="share">Share</button>
        <a class="btn" href="#/">Home</a>
      </div>
    </div>
    ${wrong.length ? `<h2>Mistake review (${wrong.length})</h2><ul class="review">${wrong.map((x) => `<li>
      <b>${esc(x.q.q)}</b><br>
      ${x.pick === null ? '<span class="bad-text">Not answered</span>' : `<span class="bad-text">Your answer: ${esc(x.pick)}</span>`}<br>
      <span class="ok-text">Correct answer: ${esc(x.q.a)}</span><br>
      <span>${esc(x.q.e)}</span> <small class="muted">(p. ${x.q.p})</small></li>`).join("")}</ul>`
      : `<p style="text-align:center">Every answer was correct! 🎉</p>`}`;
  const redo = document.getElementById("redo");
  if (redo) redo.onclick = () => startQuiz({ mode: "practice", kind: "mistakes", ref: "", title: "Redo mistakes", back: s.back, questions: shuffle(wrong.map((x) => x.q)) });
  document.getElementById("share").onclick = async () => {
    const text = `💻 Computing Tests — ${s.title}\n${s.mode === "exam" ? "Exam" : "Practice"}: ${right}/${n} (${pct}%)\n${location.origin + location.pathname}`;
    try {
      if (navigator.share) await navigator.share({ text });
      else { await navigator.clipboard.writeText(text); alert("Result copied — you can paste it into Telegram."); }
    } catch {}
  };
  window.scrollTo(0, 0);
}

// ---------- router ----------
function route() {
  if (session && !session.done && location.hash !== "#/quiz") {
    // Leaving an unfinished quiz keeps it resumable from the home page.
    clearInterval(timerId); session = null;
  }
  const [, view, arg] = location.hash.split("/");
  if (view === "quiz" && session && !session.done) return;
  if (view === "quiz") { location.replace("#/"); return; }
  ({ topic: viewTopic, unit: viewUnit, mistakes: viewMistakes, stats: viewStats, home: viewHome }[view] || viewHome)(arg);
  window.scrollTo(0, 0);
}

(async function init() {
  for (let attempt = 0; attempt < 3 && !INDEX; attempt++) {
    try { const r = await fetch("data/index.json"); if (r.ok) INDEX = await r.json(); }
    catch {}
    if (!INDEX) await sleep(800);
  }
  if (!INDEX) {
    $app.innerHTML = `<p>Could not load the data. Check your connection and refresh the page.</p>`;
    return;
  }
  updateHeader();
  window.addEventListener("hashchange", route);
  route();
  document.body.classList.add("ready");
  if ("serviceWorker" in navigator && location.protocol === "https:") {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
})();
