import { run } from "./netlify/functions/api.mjs";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { db } from "./memory.mjs";
let cookie = "";
async function call(path, data, status = 200, method = data ? "POST" : "GET") {
  const res = await run(
    new Request("https://example.org/api/" + path, {
      method,
      headers: { cookie, "content-type": "application/json" },
      body: JSON.stringify(data),
    }),
    db,
  );
  assert.equal(res.status, status, path);
  if (res.headers.has("set-cookie"))
    cookie = res.headers.get("set-cookie").split(";")[0];
  if (path.includes("exports")) return Buffer.from(await res.arrayBuffer());
  return path === "template" ? res.text() : res.json();
}
process.env.SETUP_CODE = randomUUID();
const account = { email: "demo@example.org", password: randomUUID() };
await call("setup", { ...account, code: process.env.SETUP_CODE });
await call("login", account);
const teacher = cookie;
const { questions } = await call("tests/preview", {
  csv: Buffer.from(await call("template")).toString("base64"),
});
const { id } = await call("tests", {
  questions,
  title: "Demo",
  subject: "Economics",
  correct_marks: 5,
  incorrect_marks: -1,
  duration: 10,
});
const path = "tests/" + id;
await call(path + "/publish", {});
const { test } = await call(path);
cookie = "";
await call("tests", undefined, 401);
const { attempt_id } = await call("student/start", {
  student_name: "Sample",
  student_id: "abc",
  code: test.code,
});
const exam = "attempts/" + attempt_id;
assert.ok(!JSON.stringify(await call(exam)).includes("correct_option"));
await call(
  exam,
  { position: 1, operation: "answer", answer: "B", version: 0 },
  200,
  "PATCH",
);
await call(exam, { position: 1, operation: "clear", version: 0 }, 409, "PATCH");
await call(exam + "/submit", {});
cookie = teacher;
await call(exam, undefined, 404);
assert.equal((await call(path + "/results")).highest, 5);
assert.equal(
  (await call(path + "/exports/pdf")).toString("ascii", 0, 4),
  "%PDF",
);
assert.equal(
  (await call(path + "/exports/" + attempt_id + "/png")).toString(
    "ascii",
    1,
    4,
  ),
  "PNG",
);
console.log("Exam flow passed");
