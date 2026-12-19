"use strict";

function accessPage(kind, title, description, content, preview = false) {
  const student = kind === "student-entry";
  SITE.innerHTML = `<div class="access-shell">
    <header class="access-header">${brand()}<div>${student ? link("/teacher/login","Teacher sign in","lock") : link("/student","Student portal","arrowUp","secondary",true)}</div></header>
    <main id="main" class="access-main">
      <section class="panel access-card">
        ${squareIcon("sky",student ? "cap" : "lock","access-icon")}
        <h1>${title}</h1><p>${description}</p>
        ${content}
        ${preview ? `<div class="preview-code">${icon("info")} <span>Trying the portal? Use the sample test code <strong>4821C</strong>.</span></div>` : ""}
      </section>
      <a class="access-back" href="/">${icon("back")} Back to ExamDesk</a>
    </main>
  </div>`;
}

function roleEntry() {
  SITE.innerHTML = `<div class="access-shell"><header class="access-header">${brand()}</header>
    <main class="access-main" id="main"><section class="panel access-card receipt">${squareIcon("sky","cap","access-icon")}
    <h1>CUET &amp; Tuition Exams</h1><p>Choose how you want to use ExamDesk.</p>
    <div class="entry-actions">${link("/student","Enter your exam","arrow","primary",true)}${link("/teacher/login","Teacher sign in","lock")}</div></section></main></div>`;
}

function studentEntry(session) {
  accessPage("student-entry", "Enter your exam", "Enter the details provided by your teacher to begin.",
    `<form id="student-entry-form" class="access-form">
      <label class="field">Student name<input name="student_name" placeholder="Enter your full name" autocomplete="name" maxlength="100" required></label>
      <label class="field">Unique student ID<input name="student_id" placeholder="Enter your student ID" autocomplete="off" maxlength="64" required></label>
      <label class="field"><span id="code-label">Test code</span><input name="code" aria-labelledby="code-label" aria-describedby="code-hint" class="code-input" placeholder="e.g. 1234A" autocomplete="off" autocapitalize="characters" maxlength="5" pattern="[0-9]{4}[A-Za-z]" title="Four digits followed by one letter" required><small id="code-hint">Four digits followed by one letter.</small></label>
      <div id="access-error" aria-live="polite"></div>
      <button class="btn primary access-submit" type="submit">Start exam ${icon("arrow")}</button>
    </form>`, session.preview);
  const form = $("#student-entry-form");
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const submit = $("[type=submit]",form);
    submit.disabled = true;
    setMessage($("#access-error"), "");
    try {
      const attempt = await api("/api/student/start", {method:"POST",data:Object.fromEntries(new FormData(form))});
      location.assign(`/exam/${attempt.attempt_id}`);
    } catch (error) {
      submit.disabled = false;
      setMessage($("#access-error"), error.message);
    }
  });
}

function submittedScreen(receipt) {
  $("#popup")?.close();
  document.title = "Exam submitted — ExamDesk";
  SITE.innerHTML = `<div class="access-shell"><header class="access-header">${brand()}</header><main id="main" class="access-main">
    <section class="panel access-card receipt">${squareIcon("mint","circleCheck","access-icon")}<h1>Exam submitted</h1>
    <p>${receipt.reason === "timeout" ? "Time expired and your saved responses were submitted automatically." : "Your responses have been submitted successfully."}</p>
    <div class="receipt-meta">${icon("clock")}<span>${localTime(receipt.submitted_at)}</span></div>
    ${link("/student","Back to student portal","arrow","primary",true)}</section>
  </main></div>`;
}

const paletteStatuses = {
  answered:"Answered",
  unanswered:"Not answered",
  unseen:"Not visited",
  review:"Marked for review",
  both:"Answered & marked for review",
};

function responseStatus(response) {
  if (response?.review) return response.answer ? "both" : "review";
  if (response?.answer) return "answered";
  return response?.visited ? "unanswered" : "unseen";
}

async function examination(id) {
  const root = `/api/attempts/${id}`;
  let state = await api(root);
  const queueKey = `examdesk-progress:${id}`;
  if (state.submitted) {
    try { sessionStorage.removeItem(queueKey); } catch (_) {}
    return submittedScreen(state);
  }
  const {questions, test, student_name:studentName, student_id:studentId} = state;
  document.title = `${test.title} — ExamDesk`;
  let queue = [], running = false, submitting = false, ended = false, networkLost = false;
  let retries, timer, lastQuestion = 0, remaining = Infinity;
  let clockStart = performance.now(), serverStart = state.server_time;
  try {
    const pending = JSON.parse(sessionStorage.getItem(queueKey) || "[]");
    if (Array.isArray(pending)) queue = pending;
  } catch (_) {}

  function persistQueue() {
    try {
      if (queue.length) sessionStorage.setItem(queueKey, JSON.stringify(queue));
      else sessionStorage.removeItem(queueKey);
    } catch (_) {}
  }

  function accept(updated) {
    state = updated;
    clockStart = performance.now();
    serverStart = updated.server_time;
  }

  function finish(receipt) {
    ended = true;
    clearTimeout(retries);
    clearInterval(timer);
    queue = [];
    persistQueue();
    submittedScreen(receipt);
  }

  SITE.innerHTML = `<div class="exam-shell">
    <header class="exam-top"><span class="exam-brand"><span class="logo">${icon("cap")}</span><strong>ExamDesk</strong></span><div class="exam-title"><strong>${esc(test.title)}</strong><span>${esc(test.subject)} · ${test.duration} min · ${number(test.max_marks)} marks</span></div>
      <div class="exam-timer" aria-label="Time remaining">${icon("clock")}<span><small>Time remaining</small><strong id="countdown">--:--</strong></span></div></header>
    <main id="main" class="exam-layout">
      <div class="exam-primary">
        <div id="exam-warning" aria-live="polite"></div>
        <section class="panel question-panel" aria-label="Current question">
          <div class="question-top"><div><span class="question-label" id="question-count"></span><span id="current-review"></span></div><span id="save-state" class="save-state" role="status"></span></div>
          <div id="current-question"></div>
          <div class="question-controls">${button("Mark for review","flag","secondary",'id="mark-review"')}${button("Clear response","","secondary",'id="clear-response"')}</div>
          <div class="exam-nav"><div>${button("Previous","left","secondary",'id="previous"')}${button("Next","right","secondary",'id="next"')}</div>${button("Save & next","check","primary",'id="save-next"')}</div>
        </section>
      </div>
      <aside class="exam-side">
        <section class="panel student-card"><span class="avatar">${icon("user")}</span><div><strong>${esc(studentName)}</strong><small>${esc(studentId)}</small></div></section>
        <section class="panel palette-panel">
          <div class="palette-head"><h2>Question palette</h2><button id="palette-toggle" class="btn icon-btn" type="button" aria-controls="palette-body" aria-expanded="true" aria-label="Toggle question palette">${icon("grid")}</button></div>
          <div id="palette-body"><div id="palette-legend" class="palette-legend"></div><div id="palette" class="palette-grid" aria-label="Select a question"></div></div>
          ${button("Submit exam","send","primary",'id="open-submit"')}
        </section>
      </aside>
    </main>
  </div>`;

  function projected() {
    const responses = new Map(state.responses.map(response => [response.position,{...response}]));
    let position = state.current_position;
    for (const change of queue) {
      position = change.position;
      const response = responses.get(position) || {position, answer:null, visited:1, review:0};
      if (change.operation === "answer" || change.operation === "clear") response.answer = change.answer ?? null;
      if (change.operation === "review") response.review = Number(change.review);
      responses.set(position,response);
    }
    return {responses,position};
  }

  function render() {
    if (ended) return;
    const {responses,position} = projected();
    const current = questions[position-1];
    const response = responses.get(position);
    const locked = submitting || remaining <= 0;
    $("#question-count").textContent = `Question ${position} of ${questions.length}`;
    $("#current-review").innerHTML = response?.review ? `<span class="badge in-review">${icon("flag")}Marked for review</span>` : "";
    $("#save-state").innerHTML = queue.length
      ? `${icon(networkLost ? "info" : "clock")}${networkLost ? "Waiting to save" : "Saving…"}`
      : `${icon("circleCheck")}Progress saved`;
    if (position !== lastQuestion) {
      $("#current-question").innerHTML = `<fieldset class="question-fieldset"><legend id="question-text">${esc(current.question)}</legend><div class="options">
        ${["A","B","C","D"].map(letter => `<label class="option"><input type="radio" name="answer" value="${letter}"><span class="option-letter">${letter}</span><span class="option-text">${esc(current["option_" + letter.toLowerCase()])}</span></label>`).join("")}
        </div></fieldset>`;
      $$("input[name=answer]").forEach(option => option.addEventListener("change", () => enqueue("answer", position, {answer:option.value})));
      lastQuestion = position;
    }
    $$("input[name=answer]").forEach(option => {
      option.checked = option.value === response?.answer;
      option.disabled = locked;
    });
    $("#current-question").classList.toggle("locked", locked);
    $("#mark-review").innerHTML = icon("flag") + (response?.review ? "Remove review mark" : "Mark for review");
    $("#mark-review").classList.toggle("review-pressed", Boolean(response?.review));
    $("#mark-review").setAttribute("aria-pressed", String(Boolean(response?.review)));
    $("#mark-review").disabled = locked;
    $("#clear-response").disabled = locked || !response?.answer;
    $("#previous").disabled = locked || position <= 1;
    $("#next").disabled = locked || position >= questions.length;
    $("#save-next").innerHTML = position === questions.length
      ? icon("send") + "Save &amp; submit"
      : icon("check") + "Save &amp; next";
    $("#save-next").disabled = locked;
    $("#open-submit").disabled = locked;
    const totals = {answered:0,unanswered:0,unseen:0,review:0,both:0};
    const palette = $("#palette");
    const focusedPosition = palette.contains(document.activeElement) ? document.activeElement.dataset.question : null;
    palette.innerHTML = questions.map(question => {
      const status = responseStatus(responses.get(question.position));
      totals[status] += 1;
      return `<button type="button" class="palette-key ${status} ${position === question.position ? "current" : ""}" data-question="${question.position}" aria-label="Question ${question.position}, ${paletteStatuses[status]}" ${position === question.position ? 'aria-current="step"' : ""} ${locked ? "disabled" : ""}>${question.position}</button>`;
    }).join("");
    if (focusedPosition && !locked) $(`[data-question="${focusedPosition}"]`,palette)?.focus();
    $("#palette-legend").innerHTML = Object.entries(paletteStatuses).map(([key,label]) =>
      `<div><span class="legend-dot ${key}">${totals[key]}</span><span>${label}</span></div>`).join("");
  }

  function enqueue(operation, position, details = {}) {
    if (ended || submitting || remaining <= 0) return;
    queue.push({operation,position,...details});
    persistQueue();
    render();
    drain();
  }

  async function drain() {
    if (running || ended || !queue.length) return;
    running = true;
    clearTimeout(retries);
    try {
      while (queue.length && !ended) {
        const change = queue[0];
        try {
          const updated = await api(root, {method:"PATCH", data:{...change, version:state.version},keepalive:true});
          if (updated.submitted) { finish(updated); return; }
          accept(updated);
          queue.shift();
          persistQueue();
        } catch (error) {
          if (error.status === 409 && Array.isArray(error.payload.responses)) {
            accept(error.payload);
            continue;
          }
          networkLost = true;
          setMessage($("#exam-warning"), error.status ? error.message : "Connection lost. Keep this page open while ExamDesk retries.", "error");
          retries = setTimeout(drain, 2500);
          return;
        }
      }
      if (networkLost && !ended) {
        networkLost = false;
        setMessage($("#exam-warning"), "");
      }
    } finally {
      running = false;
      render();
    }
  }

  async function submit(automatic = false) {
    if (submitting || ended) return;
    if (!automatic && (running || queue.length)) {
      setMessage($("#modal-error"), "Progress is still saving. Try again in a moment.");
      drain();
      return;
    }
    submitting = true;
    render();
    const confirm = $("#confirm-submit");
    if (confirm) confirm.disabled = true;
    try {
      finish(await api(root + "/submit", {method:"POST",data:{},keepalive:true}));
    } catch (error) {
      if (automatic) setMessage($("#exam-warning"), "Time has expired. ExamDesk will retry submission when the connection returns.");
      else setMessage($("#modal-error"), error.message);
      if (confirm) confirm.disabled = false;
    } finally {
      submitting = false;
      render();
    }
  }

  function tick() {
    if (ended) return;
    remaining = Math.max(0, Math.ceil(state.deadline - (serverStart + (performance.now() - clockStart)/1000)));
    const hours = Math.floor(remaining / 3600);
    const minutes = Math.floor(remaining / 60) % 60;
    const seconds = remaining % 60;
    $("#countdown").textContent = [hours || state.deadline - serverStart >= 3600 ? hours : null, minutes, seconds]
      .filter(value => value !== null).map(value => String(value).padStart(2,"0")).join(":");
    $(".exam-timer").classList.toggle("timer-low", remaining <= 60);
    if (remaining === 0 && !submitting) submit(true);
  }

  function goTo(position, scroll = false) {
    enqueue("visit", position);
    if (scroll && matchMedia("(max-width: 800px)").matches) $(".question-panel").scrollIntoView({block:"start",behavior:"instant"});
  }
  $("#palette").addEventListener("click", event => {
    const control = event.target.closest("button[data-question]");
    if (control) goTo(Number(control.dataset.question), true);
  });
  $("#palette-toggle").addEventListener("click", () => {
    const body = $("#palette-body");
    body.hidden = !body.hidden;
    $("#palette-toggle").setAttribute("aria-expanded", String(!body.hidden));
  });
  for (const [selector,offset] of [["#previous",-1],["#next",1]]) {
    $(selector).addEventListener("click", () => goTo(Math.min(questions.length, projected().position + offset)));
  }
  $("#mark-review").addEventListener("click", () => {
    const {position,responses} = projected();
    enqueue("review",position,{review:!responses.get(position)?.review});
  });
  $("#clear-response").addEventListener("click", () => enqueue("clear",projected().position));
  $("#save-next").addEventListener("click", () => {
    const {position} = projected();
    if (position === questions.length) return openSubmit();
    goTo(position + 1);
  });
  $("#open-submit").addEventListener("click", openSubmit);
  function openSubmit() {
    const {responses} = projected();
    const answered = [...responses.values()].filter(response => response.answer).length;
    const marked = [...responses.values()].filter(response => response.review).length;
    const dialog = popup("Submit your exam?",
      `<p>Review this summary before submitting. You cannot change your responses after submission.</p>
      <div class="detail-grid submit-summary"><div><span>Answered</span><strong>${answered}</strong></div><div><span>Unanswered</span><strong>${questions.length - answered}</strong></div><div><span>For review</span><strong>${marked}</strong></div></div>`,
      `${button("Keep working","","secondary","data-dismiss")}${button("Submit exam","send","primary",'id="confirm-submit"')}`);
    $("#confirm-submit",dialog).addEventListener("click", () => submit());
  }
  window.addEventListener("online", () => { drain(); tick(); });
  window.addEventListener("pageshow", event => { if (event.persisted) location.reload(); });
  document.addEventListener("visibilitychange", async () => {
    if (document.hidden || running || queue.length || submitting || ended) return;
    try {
      const fresh = await api(root);
      if (ended || running || queue.length || submitting) return;
      if (fresh.submitted) { finish(fresh); return; }
      if (fresh.version < state.version) return;
      accept(fresh);
      tick();
      render();
    } catch (_) { tick(); }
  });
  tick();
  render();
  timer = setInterval(tick, 300);
  drain();
}
