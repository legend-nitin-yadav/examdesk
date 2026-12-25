"use strict";

(async function start() {
  const route = location.pathname.replace(/\/$/, "") || "/";
  try {
    if (route.startsWith("/exam/")) return await examination(route.split("/").at(-1));
    const session = await api("/api/session");
    if (route === "/" && session.teacher) { location.replace("/teacher"); return; }
    if (route === "/admin") return await adminPage(session);
    if (route === "/student") return studentEntry(session);
    if (route === "/" || route === "/setup" || route.startsWith("/teacher")) return await teacherPage(session, route);
    throw new ApiError("This page could not be found.",404,{});
  } catch (error) {
    if (error.status === 401 && route.startsWith("/teacher")) { location.assign("/teacher/login"); return; }
    const exam = route.startsWith("/exam/");
    const description = exam && error.status === 404 ? "Open the exam in the browser where it was started, or return to the student portal." : error.message;
    SITE.innerHTML = `<div class="access-shell"><header class="access-header">${brand()}</header><main class="access-main" id="main">
      <section class="access-card panel receipt">${squareIcon("sky","info","access-icon")}<h1>${exam ? "Exam unavailable" : "Page unavailable"}</h1><p>${esc(description)}</p>
      ${link(exam ? "/student" : "/", exam ? "Student portal" : "Back to overview","arrow","primary",true)}</section></main></div>`;
  }
})();
