"use strict";

const SUBJECTS = ["CUET Commerce", "Economics", "Business Studies", "Accountancy", "English", "General Test (GT)", "Regular Tuition"];
const SITE = $("#app");

function workspace(teacher, area, label, markup, parent = "") {
  const isSample = !teacher;
  const accountLabel = teacher ? "Teacher workspace" : "Teacher sign in";
  const accountDetail = teacher ? teacher.email : "Manage your exams";
  const options = [
    ["Overview","dashboard","/teacher","overview"],
    ["All tests","file","/teacher/tests","tests"],
    ["Results","chart","/teacher/results","results"],
  ];
  SITE.innerHTML = `<div class="workspace">
    <aside class="sidebar" id="sidebar">
      <div class="sidebar-brand">${brand(teacher ? "/teacher" : "/")}</div>
      <nav aria-label="Teacher navigation">
        <p class="nav-label">Workspace</p>
        ${options.map(([text,glyph,url,key]) => `<a class="nav-link ${area === key ? "selected" : ""}" href="${isSample && key === "overview" ? "/" : url}" ${area === key ? 'aria-current="page"' : ""}>${icon(glyph)}<span>${text}</span></a>`).join("")}
        <p class="nav-label next-label">Quick links</p>
        <a class="nav-link" href="/student">${icon("cap")}<span>Student portal</span>${icon("arrowUp")}</a>
        <a class="nav-link" href="/api/template" download>${icon("download")}<span>CSV template</span></a>
      </nav>
      <div class="sidebar-bottom">
        ${isSample ? `<div class="sample-note">${icon("info")}<span>Sample workspace</span></div>` : ""}
        ${teacher ? `<button class="account signout" id="signout" title="Sign out"><span class="avatar">${esc(teacher.email.slice(0,2).toUpperCase())}</span><span class="account-text"><b>${accountLabel}</b><small>${esc(accountDetail)}</small></span>${icon("logout")}</button>`
          : `<a class="account" href="/teacher/login"><span class="avatar">${icon("user")}</span><span class="account-text"><b>${accountLabel}</b><small>${accountDetail}</small></span>${icon("right")}</a>`}
      </div>
    </aside>
    <div class="sidebar-scrim" id="sidebar-scrim"></div>
    <div class="workspace-main">
      <header class="topbar">
        <div class="breadcrumbs">${button("", "menu", "icon-btn mobile-menu", 'id="toggle-sidebar" aria-label="Open navigation" aria-expanded="false" aria-controls="sidebar"')}<span>Workspace</span>${icon("right")}${parent ? `<a href="${area === "results" ? "/teacher/results" : "/teacher/tests"}">${parent}</a>${icon("right")}` : ""}<strong>${label}</strong></div>
        <div class="topbar-right">${link("/student", "Student portal", "arrowUp", "secondary", true)}${isSample ? `<a href="/teacher/login" class="top-avatar" title="Teacher sign in" aria-label="Teacher sign in">${icon("user")}</a>` : `<span class="top-avatar" title="${esc(teacher.email)}">${esc(teacher.email.slice(0,2).toUpperCase())}</span>`}</div>
      </header>
      <main class="content" id="main">${markup}</main>
    </div>
  </div>`;
  const toggle = $("#toggle-sidebar");
  function sidebar(open) {
    $(".workspace").classList.toggle("sidebar-open", open);
    toggle.setAttribute("aria-expanded", String(open));
  }
  toggle.addEventListener("click", () => sidebar(!$(".workspace").classList.contains("sidebar-open")));
  $("#sidebar-scrim").addEventListener("click", () => sidebar(false));
  document.addEventListener("keydown", event => { if (event.key === "Escape" && $(".sidebar-open")) sidebar(false); });
  $("#signout")?.addEventListener("click", async () => {
    try {
      await api("/api/logout", {method:"POST", data:{}});
      location.assign("/teacher/login");
    } catch (error) { netFailure(error); }
  });
}

function pageHeading(title, description, action = "", before = "") {
  return `${before}<div class="page-heading"><div><h1>${title}</h1><p>${description}</p></div>${action ? `<div class="heading-actions">${action}</div>` : ""}</div>`;
}
const newTest = () => link("/teacher/tests/new", "New test", "plus", "primary");
const backLink = (href, label) => `<a class="back-link" href="${href}">${icon("back")}${label}</a>`;

function sampleTests() {
  const today = Math.floor(Date.now() / 1000);
  return [
    ["CUET Economics Mock Test","Economics","active",4,2],
    ["Business Studies Unit Test","Business Studies","active",1,3],
    ["Accountancy Practice Test","Accountancy","draft",1,4],
    ["English Language Assessment","English","draft",1,5],
    ["General Test Mock Paper","General Test (GT)","closed",1,6],
  ].map(([title,subject,status,questions,days], index) => ({id:index+1,title,subject,status,questions,submissions:0,created_at:today - days * 86400}));
}

function listPanel(title, description, tests, teacher, mode = "tests") {
  const isResults = mode === "results";
  if (!tests.length && isResults) {
    return `<section class="panel">${empty("chart", "No published tests", "Publish a test to start receiving submissions.", newTest())}</section>`;
  }
  const tabs = [["all","All tests"], ["active","Active"], ["draft","Draft"], ["closed","Closed"]];
  return `<section class="panel list-panel" aria-label="${title}">
    <div class="panel-top"><div><h2>${title}</h2><p>${description}</p></div>${title === "Recent tests" ? link("/teacher/tests", "All tests", "right", "secondary", true) : ""}</div>
    <div class="table-tools">
      <div class="tabs" aria-label="Test status">${isResults ? "" : tabs.map(([key,label]) => `<button type="button" data-tab="${key}" aria-pressed="${key === "all"}" class="${key === "all" ? "chosen" : ""}">${label}${key === "all" ? `<span>${tests.length}</span>` : ""}</button>`).join("")}</div>
      <label class="search">${icon("search")}<input type="search" id="test-search" placeholder="Search tests…" aria-label="Search tests"></label>
    </div>
    <div id="list-body"></div>
  </section>`;
}

function bindList(tests, teacher, mode = "tests") {
  const root = $("#list-body");
  if (!root) return;
  const isResults = mode === "results";
  let filter = "all", page = 1;
  const count = mode === "overview" ? 5 : 10;
  const search = $("#test-search");
  function renderTable() {
    const match = search.value.trim().toLocaleLowerCase();
    const filtered = tests.filter(test => (filter === "all" || filter === test.status) &&
      `${test.title} ${test.subject} ${test.code || ""}`.toLocaleLowerCase().includes(match));
    const pages = Math.max(1, Math.ceil(filtered.length / count));
    page = Math.min(page, pages);
    const start = (page - 1) * count;
    const rows = filtered.slice(start, start + count);
    if (!rows.length) {
      root.innerHTML = empty(isResults ? "chart" : "file", tests.length ? "No matching tests" : "Create your first test",
        tests.length ? "Try a different search or status." : "Upload a CSV to add questions and save a draft.");
      return;
    }
    root.innerHTML = `<div class="table-wrap"><table class="data-table test-table"><thead><tr><th scope="col">Test name</th><th scope="col">Subject</th><th scope="col">Status</th><th scope="col">${isResults ? "Submissions" : "Questions"}</th><th scope="col">Created</th><th scope="col" class="actions-cell"><span class="sr-only">Actions</span></th></tr></thead>
    <tbody>${rows.map(test => {
      const url = teacher ? `/teacher/${isResults ? "results" : "tests"}/${test.id}` : "/teacher/login";
      const [tone,glyph] = subIcon(test.subject);
      return `<tr><td><a class="test-name" href="${url}">${squareIcon(tone,glyph,"subject-icon")}<span>${esc(test.title)}</span></a></td>
        <td>${esc(test.subject)}</td><td>${statusBadge(test.status)}</td><td>${isResults ? test.submissions : test.questions}</td><td>${date(test.created_at)}</td>
        <td class="actions-cell"><a class="btn icon-btn row-action" aria-label="${isResults ? "View results for" : "Open"} ${esc(test.title)}" href="${url}">${icon(isResults ? "right" : "more")}</a></td></tr>`;
    }).join("")}</tbody></table></div><div class="table-footer"><span>Showing ${start + 1}–${start + rows.length} of ${filtered.length} tests</span>
      <div class="pagination">${button("", "left", "icon-btn", `data-page="${page-1}" aria-label="Previous page" ${page === 1 ? "disabled" : ""}`)}<span>${page}</span>${button("", "right", "icon-btn", `data-page="${page+1}" aria-label="Next page" ${page === pages ? "disabled" : ""}`)}</div></div>`;
    $$("[data-page]",root).forEach(control => control.addEventListener("click", () => {
      page = Number(control.dataset.page);
      renderTable();
    }));
  }
  $$("[data-tab]").forEach(tab => tab.addEventListener("click", () => {
    filter = tab.dataset.tab;
    page = 1;
    $$("[data-tab]").forEach(control => {
      control.classList.toggle("chosen", control === tab);
      control.setAttribute("aria-pressed", String(control === tab));
    });
    renderTable();
  }));
  search.addEventListener("input", () => { page = 1; renderTable(); });
  renderTable();
}

function dashboard(teacher, tests) {
  const stats = [
    ["Total tests", tests.length, "sky", "file", "/teacher/tests"],
    ["Active tests", tests.filter(test => test.status === "active").length, "mint", "active", "/teacher/tests?status=active"],
    ["Draft tests", tests.filter(test => test.status === "draft").length, "amber", "pencil", "/teacher/tests?status=draft"],
    ["Submissions", tests.reduce((total,test) => total + test.submissions, 0), "violet", "users", "/teacher/results"],
  ];
  workspace(teacher, "overview", "Overview",
    `${pageHeading("Teacher dashboard", "Manage your exams, track submissions, and review student performance.", newTest())}
    <section class="hero">
      <div class="hero-orbit orbit-one"></div><div class="hero-orbit orbit-two"></div>
      <div class="hero-content"><h2>Create your next exam</h2><p>Upload your questions, set the marking rules, and share a test code with your students.</p>${link("/api/template", "Download CSV template", "download", "hero-btn")}</div>
      <img class="hero-art" src="/assets/clipboard.png" alt="" width="1536" height="1024" fetchpriority="high">
    </section>
    <section class="stats" aria-label="Workspace statistics">${stats.map(([label,value,tone,glyph,url]) => `<a class="stat panel" href="${url}">${squareIcon(tone,glyph)}<span><span class="stat-label">${label}</span><strong>${number(value)}</strong></span></a>`).join("")}</section>
    ${listPanel("Recent tests", "View and manage your latest examinations.", tests, teacher, "overview")}`);
  bindList(tests, teacher, "overview");
}

function testsPage(teacher, tests, mode) {
  const isResults = mode === "results";
  const label = isResults ? "Results" : "All tests";
  workspace(teacher, mode, label,
    `${pageHeading(isResults ? "Exam results" : "All tests", isResults ? "Review scores, rankings, and topic performance for each exam." : "Create, publish, and manage your question papers.", isResults ? "" : newTest())}
    ${listPanel(isResults ? "Published tests" : "Test library", isResults ? "Select an exam to review its submissions and export reports." : "Search or filter tests by their publication status.", tests, teacher, mode)}`);
  bindList(tests, teacher, mode);
  const status = new URLSearchParams(location.search).get("status");
  $$("[data-tab]").find(tab => tab.dataset.tab === status)?.click();
}

function questionPreview(questions, editable = false, openIndex = 0) {
  if (!questions.length) return "";
  return `<div class="preview-list">${questions.map((question, index) => `<details class="preview-question" ${index === openIndex ? "open" : ""}>
    <summary><span class="question-index">${index + 1}</span><span class="preview-question-title">${esc(question.question)}</span>${icon("right")}</summary>
    <div class="preview-content"><div class="question-tags"><span>${esc(question.subject)}</span><span>${esc(question.topic)}</span></div>
    <div class="preview-options">${["a","b","c","d"].map(letter => `<div class="preview-option ${question.correct_option === letter.toUpperCase() ? "correct" : ""}"><b>${letter.toUpperCase()}</b><span>${esc(question["option_" + letter])}</span>${question.correct_option === letter.toUpperCase() ? icon("check") : ""}</div>`).join("")}</div>
    ${editable ? `<div class="mcq-actions">
      ${button("Edit question","pencil","secondary",`data-edit-mcq="${index}" aria-label="Edit question ${index + 1}"`)}
      ${button("Remove","close","secondary",`data-remove-mcq="${index}" aria-label="Remove question ${index + 1}"`)}
    </div>` : ""}</div>
  </details>`).join("")}</div>`;
}

function buildCsvPrompt({subject,topic,count,level,difficulty,notes}) {
  return `Create an original multiple-choice test for ExamDesk using these settings.

Subject: ${subject.trim() || "[enter subject]"}
Topic or topics: ${topic.trim() || "[enter topic]"}
Number of questions: ${count || "[1–500]"}
Class or exam: ${level.trim() || "General"}
Difficulty: ${difficulty}
Additional instructions: ${notes.trim() || "Use English and cover the topics evenly."}

Provide a downloadable UTF-8 file named questions.csv. If you cannot create files, return only the raw CSV text without Markdown fences, commentary, headings or a table.

Use this exact first line:
subject,topic,question,option_a,option_b,option_c,option_d,correct_option

Include exactly the requested number of data rows (1–500), one question per line. Keep the whole file under 4 MB.
Use exactly eight comma-separated fields in this order. Repeat the subject and give one relevant topic on each row. Every field must be nonempty and at most 5,000 characters.
Wrap each of the first seven fields in double quotes. Keep commas inside quotes. Escape each double quote within a field by doubling it. Do not put line breaks inside fields.
Write clear, unique questions with four distinct, plausible choices and exactly one correct answer. Omit numbering, option labels, explanations, marks and extra columns. Vary the correct answer position.
The last field must be a single uppercase letter A, B, C or D corresponding to option_a, option_b, option_c or option_d.

Example of formatting only (exclude this example from the output):
"Mathematics","Addition","What is 1,000 plus 25?","1,015","1,025","1,035","1,250",B

Before returning the CSV, verify every answer, the header, the row count and the eight fields per row. Correct any errors silently.`;
}

function bindCsvTools(form, upload) {
  const settings = {topic:"", count:"10", level:"", difficulty:"Mixed", notes:""};
  $("#ai-prompt").onclick = () => {
    const subject = form.elements.subject.value;
    popup("Create questions with AI", `
      <p>Customize the prompt, copy it into your AI tool, then upload the file or paste the CSV here. Review the answers before publishing.</p>
      <form id="prompt-fields" class="prompt-fields">
        <label class="field">Subject<input name="subject" maxlength="100" placeholder="e.g. Biology"></label>
        <label class="field">Topic or topics<input name="topic" placeholder="e.g. Plant hormones"></label>
        <label class="field">Questions<input type="number" name="count" min="1" max="500" required></label>
        <label class="field">Difficulty<select name="difficulty"><option>Mixed</option><option>Easy</option><option>Moderate</option><option>Hard</option></select></label>
        <label class="field">Class or exam<input name="level" placeholder="e.g. Class 12 or CUET"></label>
        <label class="field">Additional instructions<input name="notes" placeholder="e.g. Write in Hindi"></label>
      </form>
      <label class="field">Master prompt<textarea id="prompt-text" class="csv-text" readonly rows="7"></textarea></label>
      <div role="status" id="copy-status"></div>`,
      button("Close","","secondary","data-dismiss") + button("Copy master prompt","copy","primary",'id="copy-prompt"'), "wide-modal");
    const fields = $("#prompt-fields");
    const preview = $("#prompt-text");
    settings.subject = (subject === "__custom" ? form.elements.custom.value : subject) || settings.subject || "";
    for (const [key,value] of Object.entries(settings)) fields.elements[key].value = value;
    function refresh() {
      Object.assign(settings,Object.fromEntries(new FormData(fields)));
      preview.value = buildCsvPrompt(settings);
      $("#copy-status").textContent = "";
    }
    refresh();
    fields.oninput = refresh;
    fields.onsubmit = event => event.preventDefault();
    $("#copy-prompt").onclick = async () => {
      if (!fields.reportValidity()) return;
      refresh();
      const status = $("#copy-status");
      try {
        await navigator.clipboard.writeText(preview.value);
        status.textContent = "Copied. Paste into your AI tool and fill in any bracketed fields.";
      } catch {
        preview.focus();
        preview.select();
        status.textContent = "Prompt selected. Use your device’s Copy command.";
      }
    };
  };
  let pasted = "";
  $("#paste-csv").onclick = () => {
    const dialog = popup("Paste CSV", `<label class="field">Include the header and all question rows<textarea id="csv-text" class="csv-text" rows="10" placeholder="subject,topic,question,option_a,…"></textarea></label><p>This replaces the current question paper after validation.</p>`,
      button("Cancel","","secondary","data-dismiss") + button("Preview questions","file","primary",'id="import-text"'), "wide-modal");
    const input = $("#csv-text");
    input.value = pasted;
    input.oninput = () => { pasted = input.value; };
    input.focus();
    $("#import-text").onclick = () => {
      const csv = input.value.trim().replace(/^```(?:csv)?\s*\n/i,"").replace(/\n```$/,"");
      if (!csv) return setMessage($("#modal-error"),"Paste your CSV first.");
      dialog.close();
      upload(new File([csv],"questions.csv",{type:"text/csv"}));
    };
  };
}

function openMcqEditor(question, index, defaultSubject, onSave) {
  const options = ["A","B","C","D"];
  const dialog = popup(question ? `Edit question ${index + 1}` : `Add question ${index + 1}`, `
    <form id="mcq-form">
      <label class="field">Question<textarea name="question" class="csv-text" rows="3" maxlength="5000" placeholder="Type your question here" required>${esc(question?.question)}</textarea></label>
      <fieldset class="mcq-options"><legend>Options and correct answer</legend><p>Enter four choices and select the radio button beside the correct answer.</p>
        ${options.map(letter => `<div class="mcq-option">
          <input type="radio" name="correct_option" value="${letter}" aria-label="Mark option ${letter} as correct" ${question?.correct_option === letter ? "checked" : ""} required>
          <label><span>Option ${letter}</span><input name="option_${letter.toLowerCase()}" value="${esc(question?.["option_" + letter.toLowerCase()])}" maxlength="5000" required></label>
        </div>`).join("")}
      </fieldset>
      <label class="field">Topic (optional)<input name="topic" value="${esc(question?.topic)}" maxlength="5000" placeholder="General"></label>
    </form>`,
    button("Cancel","","secondary","data-dismiss") +
    `<button type="submit" form="mcq-form" class="btn primary">${icon(question ? "check" : "plus")}${question ? "Save question" : "Add to paper"}</button>`,
    "wide-modal");
  const form = $("#mcq-form",dialog);
  form.elements.question.focus();
  form.addEventListener("submit",event => {
    event.preventDefault();
    const fields = Object.fromEntries([...new FormData(form)].map(([key,value]) => [key,value.trim()]));
    if (!fields.question || options.some(letter => !fields["option_" + letter.toLowerCase()])) {
      setMessage($("#modal-error",dialog),"Enter a question and all four options.");
      return;
    }
    const choices = options.map(letter => fields["option_" + letter.toLowerCase()].toLowerCase());
    if (new Set(choices).size !== choices.length) {
      setMessage($("#modal-error",dialog),"Each option must be different.");
      return;
    }
    dialog.close();
    onSave({...fields,subject:question?.subject || defaultSubject,topic:fields.topic || "General"});
  });
}

function editor(teacher, current = null) {
  const test = current?.test;
  const draft = Boolean(test);
  const subject = test?.subject || "";
  const custom = Boolean(subject && !SUBJECTS.includes(subject));
  let questions = current?.questions || [], errors = [], uploading = false, saving = false;
  workspace(teacher, "tests", draft ? "Edit draft" : "New test",
    `${pageHeading(draft ? "Edit draft" : "Create a test", "Set up your exam and preview the questions before publishing.", "", backLink(draft ? `/teacher/tests/${test.id}` : "/teacher/tests", draft ? "Back to test" : "All tests"))}
      <form id="editor" class="editor">
        <div class="editor-grid">
          <section class="panel form-panel"><h2>Test details</h2><p>Set the name, subject, and exam duration.</p>
            <label class="field">Test name<input name="title" placeholder="e.g. CUET Economics Mock Test" value="${esc(test?.title)}" maxlength="120" required></label>
            <label class="field"><span id="subject-label">Subject</span><select name="subject" aria-labelledby="subject-label" required><option value="" ${subject ? "" : "selected"} disabled>Select a subject</option>
              ${SUBJECTS.map(value => `<option ${value === subject ? "selected" : ""}>${value}</option>`).join("")}<option value="__custom" ${custom ? "selected" : ""}>Custom subject</option></select></label>
            <label class="field" id="custom-field" ${custom ? "" : "hidden"}>Custom subject<input name="custom" maxlength="100" value="${custom ? esc(subject) : ""}" placeholder="Enter the subject" ${custom ? "required" : ""}></label>
            <label class="field">Duration (minutes)<input name="duration" type="number" min="1" max="600" step="1" value="${test?.duration ?? 45}" required></label>
          </section>
          <section class="panel form-panel"><h2>Marking scheme</h2><p>Unanswered questions receive zero marks.</p>
            <label class="field">Correct answer marks<input name="correct_marks" type="number" min="0.01" max="1000" step="0.01" value="${test?.correct_marks ?? 5}" required></label>
            <label class="field">Incorrect answer marks<input name="incorrect_marks" type="number" min="-1000" max="0" step="0.01" value="${test?.incorrect_marks ?? -1}" required></label>
            <label class="field"><span id="max-label">Maximum marks</span><input name="max_marks" aria-labelledby="max-label" aria-describedby="max-hint" type="number" min="0.01" max="500000" step="0.01" value="${test?.max_marks ?? ""}" placeholder="Calculated after adding questions" required><small id="max-hint">Correct marks × number of questions. Editing either field updates the other.</small></label>
          </section>
        </div>
        <section class="panel form-panel questions-panel"><div class="panel-heading"><div><h2>Question paper</h2><p>Add multiple-choice questions one at a time, or import up to 500 from a CSV.</p></div>${button("Add MCQ","plus","primary",'id="add-mcq"')}</div>
          <details class="mcq-import"><summary>Import CSV or use AI</summary>
          <div class="ai-tools"><div><strong>Create questions with AI</strong><p>Copy a master prompt for any AI model, then import its CSV.</p></div>
            <div>${button("AI master prompt","copy","primary",'id="ai-prompt"')}${button("Paste CSV","file","secondary",'id="paste-csv"')}${link("/api/template","CSV template","download")}</div>
          </div>
          <input type="file" id="csv" accept=".csv,text/csv" class="sr-only" aria-label="Question CSV">
          <div class="drop-zone" id="drop">${squareIcon("sky","upload")}<strong>Drag and drop your CSV here</strong><span>or</span>${button("Browse files", "", "secondary", 'id="browse"')}</div>
          <div id="upload-state" aria-live="polite"></div></details>
          <div id="mcq-status" aria-live="polite"></div><div id="question-preview"></div>
        </section>
        <div id="editor-error" aria-live="polite"></div>
        <div class="editor-actions">${link(draft ? `/teacher/tests/${test.id}` : "/teacher/tests", "Cancel")}<button class="btn primary" type="submit" id="save-draft">${icon("check")}Save draft</button></div>
      </form>`, "All tests");
  const form = $("#editor"), fileInput = $("#csv"), correct = form.elements.correct_marks, maximum = form.elements.max_marks;
  const updateMax = () => {
    maximum.setCustomValidity("");
    maximum.value = questions.length && correct.value ? (Math.round(Number(correct.value) * 100) * questions.length / 100).toString() : "";
  };
  const updatePreview = (openIndex = 0) => {
    $("#add-mcq").disabled = uploading || saving || questions.length >= 500;
    $("#question-preview").innerHTML = questions.length ? `<div class="preview-heading"><h3>Preview</h3><span class="badge neutral">${questions.length} valid ${questions.length === 1 ? "question" : "questions"}</span></div>${questionPreview(questions,!uploading && !saving,openIndex)}` : "";
    $("#save-draft").disabled = uploading || saving || Boolean(errors.length) || !questions.length;
  };
  updatePreview();
  function editQuestion(index) {
    if (saving || uploading || (index === questions.length && questions.length >= 500)) return;
    const selectedSubject = form.elements.subject.value;
    const subjectField = selectedSubject === "__custom" ? form.elements.custom : form.elements.subject;
    if (!questions[index] && (!subjectField.reportValidity() || !subjectField.value.trim())) {
      setMessage($("#mcq-status"),"Choose a test subject before adding a question.");
      return;
    }
    setMessage($("#mcq-status"),"");
    const adding = index === questions.length;
    openMcqEditor(questions[index],index,subjectField.value.trim(),question => {
      questions[index] = question;
      if (errors.length) setMessage($("#upload-state"),"");
      errors = [];
      updateMax();
      updatePreview(index);
      const focusTarget = adding && questions.length < 500 ? $("#add-mcq") : $$(".preview-question summary")[index];
      focusTarget?.focus();
      setMessage($("#mcq-status"),`Question ${index + 1} saved to the paper.`,"success");
    });
  }
  $("#add-mcq").addEventListener("click",() => editQuestion(questions.length));
  $("#question-preview").addEventListener("click",event => {
    const control = event.target.closest("button[data-edit-mcq],button[data-remove-mcq]");
    if (!control || uploading || saving) return;
    if (control.hasAttribute("data-edit-mcq")) return editQuestion(Number(control.dataset.editMcq));
    const index = Number(control.dataset.removeMcq);
    const dialog = popup("Remove question?",`<p>Remove question ${index + 1} from this draft paper?</p>`,
      button("Cancel","","secondary","data-dismiss") + button("Remove question","close","primary",'id="confirm-remove-mcq"'));
    $("#confirm-remove-mcq",dialog).addEventListener("click",() => {
      questions.splice(index,1);
      updateMax();
      updatePreview(Math.min(index,questions.length - 1));
      dialog.close();
      $("#add-mcq").focus();
      setMessage($("#mcq-status"),"Question removed.","info");
    });
  });
  correct.addEventListener("input", updateMax);
  maximum.addEventListener("input", () => {
    maximum.setCustomValidity("");
    if (questions.length && maximum.value) {
      const cents = Math.round(Number(maximum.value) * 100);
      if (cents % questions.length === 0) correct.value = (cents / questions.length / 100).toString();
      else maximum.setCustomValidity("Maximum marks must divide evenly across the questions to two decimal places.");
    }
  });
  form.elements.subject.addEventListener("change", event => {
    const enabled = event.target.value === "__custom";
    $("#custom-field").hidden = !enabled;
    form.elements.custom.required = enabled;
  });
  async function upload(file) {
    if (!file || uploading || saving) return;
    uploading = true;
    updatePreview();
    $("#upload-state").innerHTML = statusTone("Validating your CSV…", "info");
    try {
      const result = await api("/api/tests/preview", {method:"POST", upload:file});
      errors = result.errors;
      if (!errors.length) questions = result.questions;
      $("#upload-state").innerHTML = errors.length
        ? statusTone(`<strong>${esc(file.name)} needs corrections</strong><ul>${errors.map(error => `<li>${esc(error)}</li>`).join("")}</ul><span>Fix the listed rows and upload the CSV again. The current paper was kept.</span>`, "error")
        : statusTone(`${icon("circleCheck")} <strong>${esc(file.name)}</strong> · ${questions.length} validated ${questions.length === 1 ? "question" : "questions"}`, "success");
      if (!errors.length) updateMax();
    } catch (error) {
      if (error.status === 401) return netFailure(error);
      errors = [error.message];
      setMessage($("#upload-state"), error.message);
    } finally {
      uploading = false;
      fileInput.value = "";
      updatePreview();
    }
  }
  bindCsvTools(form, upload);
  $("#browse").addEventListener("click", () => fileInput.click());
  fileInput.addEventListener("change", () => upload(fileInput.files[0]));
  const drop = $("#drop");
  for (const type of ["dragover","dragleave","drop"]) {
    drop.addEventListener(type, event => {
      event.preventDefault();
      drop.classList.toggle("dragover", type === "dragover");
      if (type === "drop") upload(event.dataTransfer.files[0]);
    });
  }
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (saving || uploading || errors.length || !questions.length) return;
    saving = true;
    updatePreview();
    setMessage($("#editor-error"), "");
    const data = Object.fromEntries(new FormData(form));
    data.subject = data.subject === "__custom" ? data.custom : data.subject;
    data.duration = Number(data.duration);
    data.questions = questions;
    delete data.custom;
    try {
      const result = await api(draft ? `/api/tests/${test.id}` : "/api/tests", {method:draft ? "PATCH" : "POST", data});
      location.assign(`/teacher/tests/${result.id}?saved=1`);
    } catch (error) {
      saving = false;
      updatePreview();
      setMessage($("#editor-error"), error.message);
      if (error.status === 401) netFailure(error);
    }
  });
}

function testPage(teacher, detail) {
  const {test, questions} = detail;
  const root = `/api/tests/${test.id}`;
  const draft = test.status === "draft";
  const action = draft ? `${link(`/teacher/tests/${test.id}/edit`,"Edit draft","pencil")}${button("Publish test","send","primary",'id="publish-test"')}`
    : link(`/teacher/results/${test.id}`,"View results","chart","primary");
  const metrics = [["Duration", `${test.duration} min`], ["Questions", questions.length], ["Maximum marks", number(test.max_marks)],
    ["Marking", `+${number(test.correct_marks)} / ${number(test.incorrect_marks)}`]];
  workspace(teacher, "tests", "Test details",
    `${pageHeading(esc(test.title), esc(test.subject), action, backLink("/teacher/tests","All tests"))}
      <section class="panel form-panel test-overview"><div class="panel-heading"><div><h2>Exam settings</h2><p>${draft ? "Review the settings before sharing this exam." : "Published questions and marking rules are locked."}</p></div>${statusBadge(test.status)}</div>
        <div class="detail-grid">${metrics.map(([label,value]) => `<div><span>${label}</span><strong>${value}</strong></div>`).join("")}</div>
      </section>
      ${test.code ? `<section class="panel form-panel share-panel"><div><h2>Test code</h2><p>${test.status === "active" ? "Share this code with students so they can enter the exam." : "New attempts are closed. Students already in the exam retain their full time."}</p></div><div class="share-actions"><span class="test-code">${esc(test.code)}</span>${button("Copy code","copy","secondary",'id="copy-code"')}${test.status === "active" ? button("Close test","","secondary",'id="close-test"') : ""}</div></section>` : ""}
      <section class="panel form-panel"><div class="panel-heading"><div><h2>Question paper</h2><p>Correct answers are highlighted in this teacher view.</p></div></div>${questionPreview(questions)}</section>`, "All tests");
  if (new URLSearchParams(location.search).get("saved")) {
    history.replaceState(null, "", location.pathname);
    toast("Draft saved.");
  }
  $("#copy-code")?.addEventListener("click", () => copyCode(test.code));
  for (const [id, endpoint, title, copy, glyph] of [
    ["publish-test","publish","Publish this test?","A unique code will be generated. Students can start the exam as soon as the test is published.","send"],
    ["close-test","close","Close this test?","New students will be unable to start. Students who already started can finish their attempts.","lock"],
  ]) {
    const control = $("#" + id);
    control?.addEventListener("click", () => {
      const dialog = popup(title, `<p>${copy}</p>`, `${button("Cancel","","secondary","data-dismiss")}${button(control.textContent.trim(),glyph,"primary",'id="confirm-action"')}`);
      const confirmation = $("#confirm-action", dialog);
      confirmation.addEventListener("click", async () => {
        confirmation.disabled = true;
        try {
          await api(`${root}/${endpoint}`, {method:"POST",data:{}});
          location.reload();
        } catch (error) {
          confirmation.disabled = false;
          setMessage($("#modal-error"), error.message);
          if (error.status === 401) netFailure(error);
        }
      });
    });
  }
}

function topicTable(topics, individual = false) {
  if (!topics.length) return empty("chart","No topic data yet","Topic performance will appear after the first submission.");
  return `<div class="table-wrap"><table class="data-table"><thead><tr><th scope="col">Subject / topic</th><th scope="col">Correct</th><th scope="col">Incorrect</th><th scope="col">Blank</th><th scope="col">${individual ? "Marks" : "Accuracy"}</th></tr></thead>
    <tbody>${topics.map(row => `<tr><td><strong>${esc(row.topic)}</strong><small class="cell-subtitle">${esc(row.subject)}</small></td><td>${number(row.correct)}</td><td>${number(row.incorrect)}</td><td>${number(row.blank)}</td>
      <td>${individual ? number(row.score) : `<span class="accuracy"><progress value="${row.accuracy}" max="100"></progress><span>${row.accuracy}%</span></span>`}</td></tr>`).join("")}</tbody></table></div>`;
}

function submissionResponses(responses) {
  return `<div class="table-wrap"><table class="data-table"><thead><tr><th scope="col">Question</th><th scope="col">Response</th><th scope="col">Correct option</th><th scope="col">Marks</th></tr></thead>
    <tbody>${responses.map(row => `<tr><td><strong>${row.position}.</strong> ${esc(row.question)}</td><td>${row.answer || "Blank"}</td><td>${row.correct_option}</td><td>${number(row.score)}</td></tr>`).join("")}</tbody></table></div>`;
}

function exportsFor(root) {
  return ["PDF","PNG"].map(format => link(`${root}/${format.toLowerCase()}`, `Download ${format}`, "download")).join("");
}

function bindReportSharing(dialog, root) {
  if (!navigator.share || !navigator.canShare) return;
  const footer = $(".modal-actions",dialog);
  for (const format of ["PDF","PNG"]) {
    footer.insertAdjacentHTML("beforeend",button(`Share ${format}`,"send","secondary"));
    const control = footer.lastElementChild;
    let file;
    control.addEventListener("click",async () => {
      control.disabled = true;
      try {
        if (!file) {
          const extension = format.toLowerCase();
          const response = await fetch(`${root}/${extension}`);
          if (!response.ok) throw new Error("Could not prepare the report.");
          file = new File([await response.blob()],`examdesk-results.${extension}`,{
            type: format === "PDF" ? "application/pdf" : "image/png",
          });
        }
        if (!navigator.canShare({files:[file]})) {
          setMessage($("#modal-error",dialog),`File sharing is unavailable here. Use Download ${format}.`);
          return;
        }
        if (navigator.userActivation && !navigator.userActivation.isActive) {
          setMessage($("#modal-error",dialog),`${format} is ready. Tap Share ${format} again.`,"info");
          return;
        }
        setMessage($("#modal-error",dialog),"");
        await navigator.share({files:[file]});
      } catch (error) {
        if (error.name !== "AbortError") setMessage($("#modal-error",dialog),`The share sheet could not open. Use Download ${format}.`);
      } finally {
        control.disabled = false;
      }
    });
  }
}

function resultPercent(score, maximum) {
  return maximum > 0 ? 100 * score / maximum : 0;
}

function resultsPage(teacher, result) {
  const {test, students, topics} = result;
  const root = `/api/tests/${test.id}`;
  const maximum = test.max_marks;
  const passed = student => student.score >= result.pass_mark;
  const passCount = students.filter(passed).length;
  const top = students.slice(0, 3);
  const score = value => `${number(value)} / ${number(maximum)}`;
  const percent = value => `${number(resultPercent(value,maximum))}%`;
  const stats = [
    ["Candidates", number(students.length), "users", "Submitted attempts"],
    ["Top score", students.length ? score(result.highest) : "—", "circleCheck", top[0]?.student_name || ""],
    ["Class average", students.length ? score(result.average) : "—", "chart", `Pass mark ${number(result.pass_mark)}`],
    ["Pass rate", students.length ? `${number(100 * passCount / students.length)}%` : "—", "active", `${passCount} of ${students.length} passed`],
  ];
  const filters = [["all","All"],["passed",`Passed (${passCount})`],["failed",`Below pass (${students.length - passCount})`]];
  workspace(teacher, "results", "Exam results",
    `<div class="results-layout">
      ${pageHeading("Exam results", `${esc(test.title)} · ${esc(test.subject)}`, button("Share results","send","primary",'id="share-results"'), backLink("/teacher/results","All results"))}
      <section class="results-metrics" aria-label="Result summary">${stats.map(([label,value,glyph,note]) => `<article class="panel result-metric"><span>${icon(glyph)}${label}</span><strong>${value}</strong><small>${esc(note)}</small></article>`).join("")}</section>
      ${top.length ? `<section class="results-podium" aria-label="Top three candidates">${top.map(student => `<button type="button" class="panel podium-card podium-${student.rank}" data-student="${esc(student.id)}"><span class="result-rank">#${student.rank}</span><strong>${esc(student.student_name)}</strong><small>ID ${esc(student.student_id)}</small><b>${score(student.score)}</b><small>${percent(student.score)}</small></button>`).join("")}</section>` : ""}
      <section class="result-panel results-leaderboard">
        <label class="search result-search">${icon("search")}<input id="result-search" type="search" placeholder="Search by student name or ID" aria-label="Search by student name or ID"></label>
        <div class="tabs result-filters" aria-label="Filter leaderboard">${filters.map(([value,label]) => `<button type="button" data-result-filter="${value}" aria-pressed="${value === "all"}" class="${value === "all" ? "chosen" : ""}">${label}</button>`).join("")}</div>
        <div class="result-list-head"><h2 id="result-count" aria-live="polite">Leaderboard (${students.length})</h2><span>Rank ↑</span></div>
        <div class="result-list">${students.map(student => `
          <button type="button" data-student="${esc(student.id)}" class="panel result-row ${passed(student) ? "result-passed" : "result-below"}">
            <span class="result-rank">#${student.rank}</span>
            <span class="result-person"><strong>${esc(student.student_name)}</strong><small>ID ${esc(student.student_id)}</small></span>
            <span class="result-score"><strong>${score(student.score)}</strong> <small>${percent(student.score)}</small>
            <progress aria-label="Percentage of maximum marks" value="${Math.max(0,Math.min(100,resultPercent(student.score,maximum)))}" max="100"></progress></span>
            <span class="result-status">${passed(student) ? "Pass" : "Below pass"}</span>
          </button>`).join("")}</div>
        <p class="panel result-empty" id="result-empty" ${students.length ? "hidden" : ""}>${students.length ? "No matching candidates." : "No submissions yet."}</p>
      </section>
      <section class="panel result-panel"><div class="panel-top"><div><h2>Class topic performance</h2><p>Accuracy includes unanswered questions.</p></div></div>${topicTable(topics)}</section>
    </div>`, "Results");
  let filter = "all";
  const search = $("#result-search");
  const filterButtons = $$("[data-result-filter]");
  const rows = $$(".result-row");
  function filterResults() {
    const query = search.value.trim().toLowerCase();
    let matches = 0;
    rows.forEach((row,index) => {
      const student = students[index];
      const matchesStatus = filter === "all" || (filter === "passed") === passed(student);
      row.hidden = !matchesStatus || ![student.student_name,student.student_id].some(value => String(value).toLowerCase().includes(query));
      if (!row.hidden) matches += 1;
    });
    $("#result-count").textContent = `Leaderboard (${matches})`;
    $("#result-empty").hidden = matches > 0;
  }
  search.addEventListener("input", filterResults);
  filterButtons.forEach(control => control.addEventListener("click", () => {
    filter = control.dataset.resultFilter;
    filterButtons.forEach(item => {
      item.setAttribute("aria-pressed", String(item === control));
      item.classList.toggle("chosen",item === control);
    });
    filterResults();
  }));
  $("#share-results").addEventListener("click", () => {
    const location = root + "/exports";
    const dialog = popup("Share class results", "<p>Choose a format for the full class report.</p>", exportsFor(location));
    bindReportSharing(dialog,location);
  });
  $$("[data-student]").forEach(control => control.addEventListener("click", async () => {
    control.disabled = true;
    try {
      const student = await api(`${root}/results/${control.dataset.student}`);
      const exportRoot = `${root}/exports/${encodeURIComponent(student.id)}`;
      const dialog = popup(esc(student.student_name),
        `<p>${esc(student.student_id)} · Submitted ${localTime(student.submitted_at)}</p>
        <div class="detail-grid student-report-metrics"><div><span>Score</span><strong>${number(student.score)} / ${number(test.max_marks)}</strong></div>
          <div><span>Rank</span><strong>#${student.rank} of ${students.length}</strong></div></div>
        <h3>Topic performance</h3>${topicTable(student.topics,true)}<details class="submission-responses"><summary>Submitted responses</summary>${submissionResponses(student.responses)}</details>`,
        `${button("Close","","secondary","data-dismiss")}${exportsFor(exportRoot)}`, "wide-modal");
      bindReportSharing(dialog,exportRoot);
    } catch (error) { netFailure(error); } finally { control.disabled = false; }
  }));
}

async function teacherPage(session, route) {
  if (route === "/setup") {
    if (!session.setup_required) { location.replace(session.teacher ? "/teacher" : "/teacher/login"); return; }
    return teacherSetup();
  }
  if (route === "/teacher/login") {
    if (session.setup_required) { location.replace("/setup"); return; }
    if (session.teacher) { location.replace("/teacher"); return; }
    return teacherLogin();
  }
  if (!session.teacher) {
    if (route !== "/") { location.replace("/teacher/login"); return; }
    return roleEntry();
  }
  const teacher = session.teacher;
  if (route === "/teacher/tests/new") return editor(teacher);
  const testRoute = route.match(/^\/teacher\/tests\/(\d+)(\/edit)?$/);
  if (testRoute) {
    const detail = await api(`/api/tests/${testRoute[1]}`);
    if (testRoute[2] && detail.test.status === "draft") return editor(teacher, detail);
    return testPage(teacher, detail);
  }
  const resultsRoute = route.match(/^\/teacher\/results\/(\d+)$/);
  if (resultsRoute) return resultsPage(teacher, await api(`/api/tests/${resultsRoute[1]}/results`));
  const {tests} = await api("/api/tests");
  if (route === "/teacher/tests") return testsPage(teacher, tests, "tests");
  if (route === "/teacher/results") return testsPage(teacher, tests.filter(test => test.status !== "draft"), "results");
  return dashboard(teacher, tests);
}

function teacherLogin() {
  accessPage("teacher-login", "Teacher sign in", "Use the teacher account created for this independent ExamDesk site.",
    `<form id="teacher-login-form" class="access-form">
      <label class="field">Email address<input type="email" name="email" placeholder="teacher@example.com" autocomplete="username" required maxlength="254"></label>
      <label class="field">Password<input type="password" name="password" placeholder="Enter your password" autocomplete="current-password" required maxlength="256"></label>
      <div id="access-error" aria-live="polite"></div>
      <button class="btn primary access-submit" type="submit">Sign in ${icon("arrow")}</button>
    </form>`);
  const form = $("#teacher-login-form");
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const submit = $("[type=submit]",form);
    submit.disabled = true;
    setMessage($("#access-error"), "");
    try {
      await api("/api/login", {method:"POST",data:Object.fromEntries(new FormData(form))});
      location.assign("/teacher");
    } catch (error) {
      submit.disabled = false;
      setMessage($("#access-error"), error.message);
    }
  });
}

function teacherSetup() {
  accessPage("teacher-login", "Set up your teacher account", "Use your Netlify setup code to create the teacher account for this site.",
    `<form id="teacher-setup-form" class="access-form">
      <label class="field">Setup code<input type="password" name="code" placeholder="Enter your setup code" autocomplete="off" maxlength="80" required></label>
      <label class="field">Email address<input type="email" name="email" placeholder="teacher@example.com" autocomplete="username" maxlength="254" required></label>
      <label class="field">Password<input type="password" name="password" placeholder="Create a password" autocomplete="new-password" minlength="12" maxlength="256" required><small>Use at least 12 characters.</small></label>
      <div id="access-error" aria-live="polite"></div>
      <button class="btn primary access-submit" type="submit">Create teacher account ${icon("arrow")}</button>
    </form>`);
  const form = $("#teacher-setup-form");
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const submit = $("[type=submit]",form);
    submit.disabled = true;
    setMessage($("#access-error"), "");
    try {
      await api("/api/setup", {method:"POST",data:Object.fromEntries(new FormData(form))});
      location.assign("/teacher");
    } catch (error) {
      submit.disabled = false;
      setMessage($("#access-error"), error.message);
    }
  });
}
