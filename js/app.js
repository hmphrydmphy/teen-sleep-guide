/* Teen Sleep Guide — all site behaviour.
   Change the site name here and it updates in the header on every page. */
const SITE_NAME = "Teen Sleep Guide";

document.documentElement.classList.add("js");

/* ---------- Small helpers ---------- */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

// Saved choices stay on this device only. If storage is blocked, the site still works.
const store = {
  get(key, fallback) {
    try { const v = localStorage.getItem("sleep:" + key); return v === null ? fallback : JSON.parse(v); }
    catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem("sleep:" + key, JSON.stringify(value)); } catch { /* ignore */ }
  },
};

const today = () => new Date().toISOString().slice(0, 10);

// "06:30" -> 390, and 390 -> "6:30 AM"
const toMinutes = (hhmm) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; };
const wrapDay = (mins) => ((mins % 1440) + 1440) % 1440;
function formatTime(mins) {
  mins = wrapDay(mins);
  const h = Math.floor(mins / 60), m = mins % 60;
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}
function formatDuration(mins) {
  const h = Math.floor(mins / 60), m = mins % 60;
  if (!m) return `${h} hour${h === 1 ? "" : "s"}`;
  if (!h) return `${m} min`;
  return `${h} h ${m} min`;
}

/* ---------- Header and footer (same on every page) ---------- */
const PAGES = [
  ["index.html", "Home", "home"],
  ["learn.html", "Learn", "learn"],
  ["clock.html", "My body clock", "clock"],
  ["plan.html", "Bedtime planner", "plan"],
];
const MOON = '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z"/></svg>';

function renderChrome() {
  const page = document.body.dataset.page;
  const header = $("#site-header");
  if (header) {
    header.className = "site-header";
    header.innerHTML = `
      <a class="brand" href="index.html">${MOON}<span>${SITE_NAME}</span></a>
      <nav class="nav" aria-label="Main">
        ${PAGES.map(([href, label, id]) =>
          `<a href="${href}"${id === page ? ' aria-current="page"' : ""}>${label}</a>`).join("")}
      </nav>
      <a class="btn btn-primary btn-small" href="tonight.html"${page === "tonight" ? ' aria-current="page"' : ""}>Can't sleep?</a>`;
  }
  const footer = $("#site-footer");
  if (footer) {
    footer.className = "site-footer";
    footer.innerHTML = `
      <span>An educational student project, not medical advice. If sleep problems keep happening, talk to a parent, school nurse or doctor.</span>
      <a href="learn.html#sources">All sources</a>`;
  }
}

/* ---------- Learn: show one topic at a time ---------- */
function initLearn() {
  const topics = $$(".topic");
  if (!topics.length) return;

  // Build the "All sources" list from the links inside each topic, without repeats.
  const all = $("#all-sources");
  if (all) {
    const seen = new Set();
    topics.forEach((topic) => {
      $$(".sources a", topic).forEach((a) => {
        if (seen.has(a.href)) return;
        seen.add(a.href);
        const li = document.createElement("li");
        li.append(a.cloneNode(true));
        all.append(li);
      });
    });
  }

  function show() {
    const id = location.hash.slice(1);
    const active = topics.find((t) => t.id === id) || topics[0];
    topics.forEach((t) => t.classList.toggle("is-active", t === active));
    $$(".side a").forEach((a) => {
      if (a.getAttribute("href") === "#" + active.id) a.setAttribute("aria-current", "true");
      else a.removeAttribute("aria-current");
    });
    document.title = `${$("h1", active).textContent} · ${SITE_NAME}`;
  }
  window.addEventListener("hashchange", () => { show(); window.scrollTo(0, 0); });
  show();
}

/* ---------- Quick checks (true / false) ---------- */
function initChecks() {
  $$(".check").forEach((check) => {
    const answer = $(".check-a", check);
    $$("button", check).forEach((btn) => {
      btn.addEventListener("click", () => {
        const right = btn.dataset.value === check.dataset.answer;
        $$("button", check).forEach((b) => {
          b.classList.toggle("is-right", b.dataset.value === check.dataset.answer);
          b.classList.toggle("is-wrong", b.dataset.value !== check.dataset.answer);
        });
        answer.hidden = false;
        $("strong", answer).textContent = right ? "Correct. " : "Not quite. ";
      });
    });
  });
}

/* ---------- Body clock quiz ---------- */
const QUESTIONS = [
  { short: "When do you naturally start feeling sleepy?",
    q: "When do you naturally start feeling sleepy?",
    hint: "Think about nights when nothing is keeping you up.",
    options: [["Before 10 PM", 0], ["10 to 11 PM", 1], ["11 PM to midnight", 2], ["After midnight", 3]] },
  { short: "When do you wake up without an alarm?",
    q: "On a free day, when do you wake up without an alarm?",
    hint: "Think about weekends or holidays, not school days.",
    options: [["Before 7 AM", 0], ["7 to 9 AM", 1], ["9 to 11 AM", 2], ["After 11 AM", 3]] },
  { short: "More energy in the morning or the evening?",
    q: "When do you feel most energetic?",
    hint: "Go with what is true most days.",
    options: [["In the morning", 0], ["About the same all day", 1], ["In the evening", 3]] },
  { short: "Do you feel tired during school?",
    q: "How often do you feel tired during school?",
    hint: "",
    options: [["Rarely", 0], ["Sometimes", 1], ["Most days", 2]] },
  { short: "Do you sleep much longer on weekends?",
    q: "How much longer do you sleep on weekends than on school nights?",
    hint: "",
    options: [["About the same", 0], ["1 to 2 hours longer", 1], ["More than 2 hours longer", 2]] },
];

function initQuiz() {
  const root = $("#quiz");
  if (!root) return;
  const list = $("#quiz-list");
  let step = 0;
  let answers = store.get("quiz", []);
  if (answers.length === QUESTIONS.length) step = QUESTIONS.length;

  function renderList() {
    list.innerHTML = QUESTIONS.map((q, i) => {
      const cls = i === step ? "is-current" : answers[i] !== undefined ? "is-answered" : "";
      return `<li class="${cls}">${q.short}</li>`;
    }).join("");
  }

  function renderQuestion() {
    const q = QUESTIONS[step];
    root.innerHTML = `
      <div class="stack" style="gap:12px">
        <div class="row small muted" style="justify-content:space-between"><span>Find my body clock</span><span>Question ${step + 1} of ${QUESTIONS.length}</span></div>
        <div class="progress" role="img" aria-label="Question ${step + 1} of ${QUESTIONS.length}">
          ${QUESTIONS.map((_, i) => `<span class="${i <= step ? "is-done" : ""}"></span>`).join("")}
        </div>
      </div>
      <div class="stack" style="gap:10px">
        <h1 id="quiz-q" tabindex="-1">${q.q}</h1>
        ${q.hint ? `<p class="muted">${q.hint}</p>` : ""}
      </div>
      <div class="options" role="radiogroup" aria-labelledby="quiz-q">
        ${q.options.map(([label], i) =>
          `<button type="button" class="option" role="radio" aria-checked="${answers[step] === i}" data-i="${i}">${label}</button>`).join("")}
      </div>
      <div class="row" style="justify-content:space-between">
        <button type="button" class="btn btn-ghost" id="quiz-back" ${step === 0 ? "disabled" : ""}>Back</button>
        <button type="button" class="btn btn-primary" id="quiz-next" ${answers[step] === undefined ? "disabled" : ""}>${step === QUESTIONS.length - 1 ? "See my result" : "Next question"}</button>
      </div>`;
    $$(".option", root).forEach((btn) => btn.addEventListener("click", () => {
      answers[step] = Number(btn.dataset.i);
      store.set("quiz", answers);
      $$(".option", root).forEach((b) => b.setAttribute("aria-checked", String(b === btn)));
      $("#quiz-next").disabled = false;
      renderList();
    }));
    $("#quiz-back").addEventListener("click", () => { step--; render(true); });
    $("#quiz-next").addEventListener("click", () => { step++; render(true); });
  }

  function renderResult() {
    const score = (i) => QUESTIONS[i].options[answers[i]][1];
    // Lower-case only the first letter so "AM" and "PM" stay capitalised.
    const label = (i) => { const t = QUESTIONS[i].options[answers[i]][0]; return t[0].toLowerCase() + t.slice(1); };
    const clock = score(0) + score(1) + score(2);   // 0 to 9: higher = later
    const debt = score(3) + score(4);               // 0 to 4: higher = more signs of lost sleep

    const type = clock >= 6
      ? ["Evening-leaning", "Your answers point to a later natural schedule. That is common in the teen years, because the body clock shifts later during puberty."]
      : clock >= 3
      ? ["Somewhere in between", "Your answers don't lean strongly early or late. Your natural schedule sits in the middle."]
      : ["Morning-leaning", "Your answers point to an earlier natural schedule. You tend to get sleepy and wake up on the early side."];

    const debtText = debt >= 3
      ? "Feeling tired at school most days and sleeping much longer on weekends can be signs that you are not getting enough sleep on school nights."
      : debt >= 1
      ? "There are some signs you may be running a little short on sleep during the school week."
      : "Your answers show few signs of lost sleep during the school week.";

    root.innerHTML = `
      <div class="stack" style="gap:12px">
        <div class="eyebrow">Your estimated pattern</div>
        <h1 class="result-title" id="quiz-q" tabindex="-1">${type[0]}</h1>
        <p class="lead">${type[1]}</p>
      </div>
      <div class="grid">
        <div class="card"><h3>What you told us</h3>
          <p>You start feeling sleepy <strong>${label(0)}</strong> and wake up without an alarm <strong>${label(1)}</strong>.</p></div>
        <div class="card"><h3>School-week sleep</h3><p>${debtText}</p></div>
      </div>
      <div class="callout">This is an estimate based on your own answers. It does not medically measure your circadian rhythm.</div>
      <div class="row">
        <a class="btn btn-primary" href="plan.html">Plan my bedtime</a>
        <a class="btn btn-ghost" href="learn.html#topic-3">Read about the body clock</a>
        <button type="button" class="btn btn-ghost" id="quiz-again">Start again</button>
      </div>`;
    $("#quiz-again").addEventListener("click", () => { answers = []; store.set("quiz", answers); step = 0; render(true); });
  }

  function render(focus) {
    if (step >= QUESTIONS.length) renderResult(); else renderQuestion();
    renderList();
    if (focus) $("#quiz-q").focus();
  }
  render(false);
}

/* ---------- Bedtime planner ---------- */
const MIN_SLEEP = 8 * 60, MAX_SLEEP = 10 * 60;

function initPlanner() {
  const wake = $("#wake");
  if (!wake) return;
  const now = $("#now"), step = $("#step");
  const saved = store.get("plan", null);
  if (saved) { wake.value = saved.wake; now.value = saved.now; step.value = saved.step; }

  function update() {
    if (!wake.value || !now.value) return;
    store.set("plan", { wake: wake.value, now: now.value, step: step.value });
    const wakeM = toMinutes(wake.value), nowM = toMinutes(now.value), stepM = Number(step.value);
    const current = wrapDay(wakeM - nowM);          // sleep you get now, in minutes
    const goal = wakeM - MIN_SLEEP;                 // latest time that still gives 8 hours

    $("#window").textContent = `${formatTime(wakeM - MAX_SLEEP)} and ${formatTime(goal)}`;
    const status = $("#status"), stages = $("#stages"), note = $("#stages-note");

    if (current >= MIN_SLEEP) {
      status.innerHTML = current > MAX_SLEEP
        ? `Right now you get about <strong>${formatDuration(current)}</strong>, which is above the 8 to 10 hour range.`
        : `Right now you get about <strong>${formatDuration(current)}</strong>. You are already in the 8 to 10 hour range.`;
      stages.innerHTML = `<li class="is-goal"><span>Keep it steady</span><span>${formatTime(nowM)}</span></li>`;
      note.textContent = "No shift needed. Keeping the same sleep and wake times every day, weekends too, is what matters now.";
      return;
    }

    const gap = MIN_SLEEP - current;
    status.innerHTML = `Right now you get about <strong>${formatDuration(current)}</strong>. Gap to close: <strong>${formatDuration(gap)}</strong>.`;
    const count = Math.ceil(gap / stepM);
    let html = "";
    for (let i = 1; i <= count; i++) {
      const t = i === count ? goal : nowM - i * stepM;
      const cls = i === count ? "is-goal" : i === 1 ? "is-now" : "";
      const name = i === count ? `Stage ${i} · goal` : i === 1 ? "Stage 1 · start here" : `Stage ${i}`;
      html += `<li class="${cls}"><span>${name}</span><span>${formatTime(t)}</span></li>`;
    }
    stages.innerHTML = html;
    note.textContent = "Move to the next stage only when the current one feels normal. There is no need to rush.";
  }
  [wake, now, step].forEach((el) => el.addEventListener("input", update));
  update();
}

/* ---------- Checklists (reset each day) ---------- */
function initChecklists() {
  $$(".checklist[data-key]").forEach((list) => {
    const key = "check:" + list.dataset.key;
    const saved = store.get(key, {});
    const state = saved.date === today() ? saved.items : {};
    $$("input", list).forEach((box) => {
      box.checked = Boolean(state[box.name]);
      box.addEventListener("change", () => {
        state[box.name] = box.checked;
        store.set(key, { date: today(), items: state });
      });
    });
  });
}

/* ---------- Breathing guide ---------- */
function initBreath() {
  const dot = $("#breath-dot");
  if (!dot) return;
  const btn = $("#breath-btn"), live = $("#breath-live");
  let timer = null;

  function phase(isIn) {
    dot.classList.toggle("is-in", isIn);
    dot.classList.toggle("is-out", !isIn);
    dot.textContent = isIn ? "Breathe in" : "Breathe out";
    live.textContent = dot.textContent;
    timer = setTimeout(() => phase(!isIn), isIn ? 4000 : 6000);
  }
  function stop() {
    clearTimeout(timer); timer = null;
    dot.classList.remove("is-in", "is-out");
    dot.textContent = "Ready";
    live.textContent = "";
    btn.textContent = "Start breathing guide";
  }
  btn.addEventListener("click", () => {
    if (timer) return stop();
    btn.textContent = "Stop";
    phase(true);
  });
}

renderChrome();
initLearn();
initChecks();
initQuiz();
initPlanner();
initChecklists();
initBreath();
