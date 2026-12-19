"use strict";
async function adminPage({ teacher }) {
  document.title = "Teacher access — ExamDesk";
  const post = (url, data) => api(url, { method: "POST", data });
  const endpoint = "/api/admin/teachers";
  if (!teacher?.admin) {
    accessPage(
      "admin",
      "Administrator sign in",
      "Use the original teacher account to manage teacher access.",
      `<form class="access-form" id="admin-login">
      <label class="field">Email address<input required type="email" name="email" autocomplete="username"></label>
      <label class="field">Password<input required type="password" name="password" autocomplete="current-password"></label>
      <div id="login-error" role="alert"></div><button class="btn primary">Sign in</button></form>`,
    );
    $("#admin-login").onsubmit = async (e) => {
      e.preventDefault();
      const form = e.currentTarget;
      form.querySelector("button").disabled = true;
      try {
        await post("/api/admin-login", Object.fromEntries(new FormData(form)));
        location.reload();
      } catch (err) {
        setMessage($("#login-error"), err.message);
        form.querySelector("button").disabled = false;
      }
    };
    return;
  }
  let { teachers } = await api(endpoint);
  SITE.innerHTML = `<div class="directory">
    <header class="access-header">${brand()}${button("Sign out", "", "secondary", 'id="admin-out"')}</header>
    <main id="main"><a href="/teacher">← Teacher dashboard</a>
    <div class="dir-head"><div><h1>Teacher access</h1><p>Administrator · ${esc(teacher.email)}</p></div>
    ${button("Add teacher", "plus", "primary", 'id="add-teacher"')}</div>
    <section class="panel"><div class="dir-tools"><strong id="dir-count"></strong>
    <input type="search" id="dir-search" placeholder="Search by email" aria-label="Search teachers by email"></div>
    <div id="dir-list"></div></section><div role="status" id="dir-status"></div></main></div>`;
  $("#admin-out").onclick = async () => {
    try {
      await post("/api/logout", {});
      location.reload();
    } catch (e) {
      setMessage($("#dir-status"), e.message);
    }
  };
  function render() {
    const query = $("#dir-search").value.trim().toLowerCase();
    $("#dir-count").textContent =
      teachers.filter((t) => t.active).length +
      " active · " +
      teachers.filter((t) => !t.active).length +
      " paused";
    $("#dir-list").innerHTML =
      teachers
        .filter((t) => t.email.includes(query))
        .map(
          (t) =>
            `<article class="dir-row" data-id="${t.id}"><div><strong>${esc(t.email)}</strong><p>Added ${date(t.created)}</p></div>
      <span class="badge ${t.active ? "active" : "draft"}"><i></i>${t.active ? "Active" : "Paused"}</span>
      <div class="dir-actions">${button(t.active ? "Pause access" : "Resume access", "", "secondary", 'data-action="' + (t.active ? "pause" : "resume") + '"')}${button("Remove", "", "secondary", 'data-action="remove"')}</div></article>`,
        )
        .join("") ||
      empty(
        "users",
        teachers.length ? "No matching teachers" : "No teachers yet",
        teachers.length
          ? "Try another email address."
          : "Add a teacher to give them a private exam dashboard.",
      );
  }
  $("#dir-search").oninput = render;
  render();
  function edit(action, teacher) {
    const labels = {
      add: "Add teacher",
      remove: "Remove teacher",
      pause: "Pause access",
      resume: "Resume access",
    };
    const detail = {
      remove:
        "This signs the teacher out and blocks new exam starts. Their records are retained. Adding this email again creates an empty account.",
      pause:
        "The teacher will be signed out. Students already taking an exam can finish. New attempts will be blocked.",
      resume:
        "The teacher can sign in again and students can start their active tests.",
    };
    const dialog = popup(
      labels[action],
      action === "add"
        ? `<form id="new-teacher" class="access-form"><label class="field">Teacher email<input required type="email" name="email" maxlength="254" autocomplete="off"></label>
      <label class="field">Password<input required type="password" name="password" autocomplete="new-password" minlength="12" maxlength="256" placeholder="At least 12 characters"></label><p>Share the password privately. No email is sent.</p></form>`
        : `<strong style="overflow-wrap:anywhere">${esc(teacher.email)}</strong><p>${detail[action]}</p>`,
      button("Cancel", "", "secondary", "data-dismiss") +
        button(labels[action], "", "primary", 'id="dir-confirm"'),
    );
    const confirm = $("#dir-confirm");
    const form = $("#new-teacher");
    if (form)
      form.onsubmit = (e) => {
        e.preventDefault();
        confirm.click();
      };
    confirm.onclick = async () => {
      if (form && !form.reportValidity()) return;
      confirm.disabled = true;
      try {
        const data = form
          ? Object.fromEntries(new FormData(form))
          : { id: teacher.id };
        const result = await post(endpoint, { action, ...data });
        teachers = result.teachers;
        if (form) {
          form.reset();
          $("#dir-search").value = "";
        }
        dialog.close();
        render();
        $("#dir-status").textContent = data.email || teacher.email;
        $("#dir-status").textContent +=
          " · " +
          {
            add: "Teacher added",
            pause: "Access paused",
            resume: "Access resumed",
            remove: "Teacher removed",
          }[action];
      } catch (err) {
        if (err.status === 401) location.reload();
        else setMessage($("#modal-error"), err.message);
      } finally {
        confirm.disabled = false;
      }
    };
  }
  $("#add-teacher").onclick = () => edit("add");
  $("#dir-list").onclick = (e) => {
    const target = e.target.closest("[data-action]");
    if (target)
      edit(
        target.dataset.action,
        teachers.find((t) => t.id === target.closest("article").dataset.id),
      );
  };
}
