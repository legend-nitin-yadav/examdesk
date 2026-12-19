"use strict";

const paths = {
  cap: '<path d="M2 10 12 5l10 5-10 5L2 10Z"/><path d="M6 12v5c3 2.5 9 2.5 12 0v-5m4-2v6"/>',
  dashboard: '<rect x="3" y="3" width="7" height="7" rx="1.3"/><rect x="14" y="3" width="7" height="7" rx="1.3"/><rect x="3" y="14" width="7" height="7" rx="1.3"/><rect x="14" y="14" width="7" height="7" rx="1.3"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8m-8 4h6"/>',
  chart: '<path d="M3 3v16a2 2 0 0 0 2 2h16M8 16v-4m5 4V8m5 8V5"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-3.9M16 3a4 4 0 0 1 0 8"/><circle cx="9" cy="7" r="4"/>',
  arrowUp: '<path d="M7 17 17 7M7 7h10v10"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4m4-3 5 5 5-5m-5 5V3"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m16 16 4 4"/>',
  more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  active: '<path d="M2 12h4l3-8 5 16 3-8h5"/>',
  pencil: '<path d="m15 5 4 4M4 20l4.5-1 12-12a2.8 2.8 0 0 0-4-4l-12 12L4 20Z"/>',
  right: '<path d="m9 18 6-6-6-6"/>',
  left: '<path d="m15 18-6-6 6-6"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  back: '<path d="M20 12H5m6-6-6 6 6 6"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 4.1 1.9c-1.2.8-1.6 1.4-1.6 2.6m0 3h.01"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 1 1 8 0v4m-4 4v2"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2"/>',
  logout: '<path d="M10 17l5-5-5-5m5 5H3m9-8h6a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-6"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4m4-6 5-5 5 5m-5-5v12"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  circleCheck: '<circle cx="12" cy="12" r="9"/><path d="m8.5 12 2.3 2.3 4.7-5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/>',
  flag: '<path d="M5 21V4m0 1c5-5 9 4 15 0v10c-6 4-10-5-15 0"/>',
  send: '<path d="m22 2-7 20-4-9-9-4 20-7ZM22 2 11 13"/>',
  grid: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 12h16M12 4v16"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
};

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const esc = value => String(value ?? "").replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
const icon = name => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || ""}</svg>`;
const brand = (href = "/", subtitle = true) => `<a class="brand" href="${href}"><span class="logo">${icon("cap")}</span><span><strong>ExamDesk</strong>${subtitle ? '<small>CUET &amp; Tuition Exams</small>' : ""}</span></a>`;
const link = (href, label, glyph = "", type = "secondary", end = false) => `<a class="btn ${type}" href="${href}">${glyph && !end ? icon(glyph) : ""}${label}${glyph && end ? icon(glyph) : ""}</a>`;
const button = (label, glyph = "", type = "secondary", extras = "") => `<button class="btn ${type}" type="button" ${extras}>${glyph ? icon(glyph) : ""}${label}</button>`;
const date = value => new Intl.DateTimeFormat("en-GB", {day:"numeric", month:"short", year:"numeric"}).format(new Date(value * 1000));
const localTime = value => new Intl.DateTimeFormat("en-GB", {day:"numeric", month:"short", year:"numeric", hour:"2-digit", minute:"2-digit"}).format(new Date(value * 1000));
const number = value => Number(value).toLocaleString("en-IN", {maximumFractionDigits:2});
const markDisplay = value => number(value / 100);
const statusBadge = status => `<span class="badge ${status}"><i></i>${{active:"Active",draft:"Draft",closed:"Closed"}[status]}</span>`;
const statusTone = (content, tone) => `<div class="notice ${tone}" role="${tone === "error" ? "alert" : "status"}">${content}</div>`;
const subIcon = subject => ({
  "Economics":["violet","chart"], "Business Studies":["sky","file"], "Accountancy":["mint","file"],
  "English":["rose","file"], "General Test (GT)":["amber","file"], "Regular Tuition":["mint","cap"],
  "CUET Commerce":["violet","chart"],
}[subject] || ["sky","file"]);
const squareIcon = (tone, glyph, extra = "") => `<span class="square-icon ${tone} ${extra}">${icon(glyph)}</span>`;

class ApiError extends Error {
  constructor(message, status, payload) {
    super(message);
    this.status = status;
    this.payload = payload;
  }
}

function base64File(blob) {
  return new Promise((resolve,reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1]);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

async function api(url, {method = "GET", data, upload, keepalive = false} = {}) {
  let response;
  const serialized = data ? JSON.stringify(data) : undefined;
  let body = serialized;
  let headers = data || upload ? {"Content-Type":"application/json"} : undefined;
  if (upload) {
    if (upload.size > 4 * 1024 * 1024) throw new ApiError("The CSV must be under 4 MB.",413,{});
    body = JSON.stringify({ filename: upload.name, csv: await base64File(upload) });
  } else if (!keepalive && serialized?.length > 100000 && typeof CompressionStream !== "undefined") {
    const compressed = await new Response(new Blob([serialized]).stream().pipeThrough(new CompressionStream("gzip"))).blob();
    body = JSON.stringify({ gzip:await base64File(compressed) });
    headers["X-ExamDesk-Encoding"] = "gzip-base64";
  }
  try {
    response = await fetch(url, {
      method, keepalive, cache: "no-store",
      headers, body,
    });
  } catch (_) {
    throw new ApiError("Connection lost. Check your internet and try again.", 0, {});
  }
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(payload.error || "The request could not be completed. Try again.", response.status, payload);
  return payload;
}

let toastTimer;
function toast(message, error = false) {
  const node = $("#toast");
  node.innerHTML = `${icon(error ? "info" : "circleCheck")}<span>${esc(message)}</span>`;
  node.classList.toggle("toast-error", error);
  node.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => node.classList.remove("visible"), 4300);
}

function setMessage(target, message, tone = "error") {
  target.innerHTML = message ? statusTone(esc(message), tone) : "";
}

function empty(glyph, title, copy, action = "") {
  return `<div class="empty">${squareIcon("sky",glyph)}<h3>${title}</h3><p>${copy}</p>${action}</div>`;
}

function popup(title, copy, footer, extra = "") {
  let dialog = $("#popup");
  if (!dialog) {
    dialog = document.createElement("dialog");
    dialog.id = "popup";
    document.body.append(dialog);
  }
  dialog.innerHTML = `<div class="modal-head"><h2 id="modal-title">${title}</h2>${button("", "close", "icon-btn", 'data-dismiss aria-label="Close dialog"')}</div>
    <div class="modal-body">${copy}<div id="modal-error"></div></div><div class="modal-actions">${footer}</div>`;
  dialog.className = extra;
  dialog.setAttribute("aria-labelledby", "modal-title");
  $$("[data-dismiss]", dialog).forEach(el => el.addEventListener("click", () => dialog.close()));
  if (!dialog.open) dialog.showModal();
  return dialog;
}

function netFailure(error) {
  if (error.status === 401 && location.pathname.startsWith("/teacher")) {
    location.assign("/teacher/login");
    return;
  }
  toast(error.message, true);
}

async function copyCode(code) {
  try {
    await navigator.clipboard.writeText(code);
    toast(`Copied test code ${code}.`);
  } catch (_) {
    toast("Copy the test code from the screen.", true);
  }
}
