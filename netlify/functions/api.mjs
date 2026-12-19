import { getStore } from "@netlify/blobs";
import { parse } from "csv-parse/sync";
import {
  randomBytes,
  randomInt,
  scryptSync,
  timingSafeEqual,
  createHash,
} from "node:crypto";
import { gunzipSync } from "node:zlib";
import { report } from "./lib/report.mjs";
export const config = { path: "/api/*" };
const token = () => randomBytes(32).toString("hex");
const hash = (s) => createHash("sha256").update(s).digest("hex");
const fields =
  "subject,topic,question,option_a,option_b,option_c,option_d,correct_option";
const json = (data, status = 200, headers = {}) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store", ...headers },
  });
function check(ok, error = "Invalid request", status = 400) {
  if (!ok) throw json({ error }, status);
}
function clean(s, max = 5000) {
  check(
    typeof s === "string" && s.trim() && s.length <= max,
    "Check required fields and lengths.",
  );
  return s.trim();
}
function questions(rows) {
  check(
    Array.isArray(rows) && rows.length && rows.length <= 500,
    "Supply 1 to 500 questions.",
  );
  return rows.map((r, i) => {
    let q = { position: i + 1 };
    for (let f of fields.split(",")) q[f] = clean(r[f], 5000);
    q.correct_option = q.correct_option.toUpperCase();
    check(/^[A-D]$/.test(q.correct_option), "Invalid answer on row " + (i + 2));
    return q;
  });
}
export default async function handler(req) {
  return run(req, getStore({ name: "exams", consistency: "strong" }));
}
export async function run(req, db) {
  try {
    const url = new URL(req.url),
      [area, id, action, sub, format] = url.pathname.slice(5).split("/");
    const post = req.method === "POST",
      patch = req.method === "PATCH",
      now = Math.floor(Date.now() / 1000);
    const get = (k) => db.get(k, { type: "json" });
    const put = async (k, v, opts) => {
      let r = await db.setJSON(k, v, opts);
      check(r.modified !== false, "Already saved. Refresh and try again.", 409);
    };
    const list = async (prefix) =>
      Promise.all((await db.list({ prefix })).blobs.map((b) => get(b.key)));
    const cookie = (k) =>
      req.headers
        .get("cookie")
        ?.split(/; */)
        .find((c) => c.startsWith(k + "="))
        ?.slice(k.length + 1);
    const issue = (key, value, seconds, data = {}) =>
      json(data, 200, {
        "Set-Cookie":
          key +
          "=" +
          value +
          "; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=" +
          seconds,
      });
    let d = {};
    if (post || patch) {
      check(
        !req.headers.get("origin") || req.headers.get("origin") === url.origin,
        "Invalid origin",
        403,
      );
      check(req.headers.get("content-type")?.startsWith("application/json"));
      d = await req.json();
      if (d.gzip)
        d = JSON.parse(
          gunzipSync(Buffer.from(d.gzip, "base64"), {
            maxOutputLength: 12000000,
          }),
        );
    } else check(req.method === "GET");
    if (area === "template")
      return new Response(
        fields +
          "\nEconomics,Demand,Which curve usually slopes downward?,Supply,Demand,Both,Neither,B\n",
        {
          headers: {
            "Content-Type": "text/csv",
            "Content-Disposition": "attachment; filename=questions.csv",
          },
        },
      );
    if (area === "student" && id === "start" && post) {
      const code = clean(d.code, 5).toUpperCase();
      check(/^\d{4}[A-Z]$/.test(code));
      const tid = await get("codes/" + code);
      const test = tid && (await get("tests/" + tid));
      check(
        test?.status === "active" && test.code === code,
        "Check the code or ask your teacher to open the test.",
      );
      const student_id = clean(d.student_id, 64),
        key = tid + "-" + hash(student_id.toLowerCase()),
        secret = token();
      const a = {
        id: key,
        tid,
        student_id,
        student_name: clean(d.student_name, 100),
        owner: hash(secret),
        deadline: now + test.duration * 60,
        version: 0,
        current_position: 1,
        responses: [{ position: 1, visited: 1 }],
      };
      let result = await db.setJSON("attempts/" + key, a, { onlyIfNew: true });
      if (!result.modified) {
        check(
          (await get("attempts/" + key)).owner ===
            hash(cookie("exam" + key) || ""),
          "This ID already started the exam. Resume in the original browser.",
        );
        return json({ attempt_id: key });
      }
      return issue("exam" + key, secret, 86400, { attempt_id: key });
    }
    if (area === "attempts") {
      check(/^\d+-[a-f0-9]{64}$/.test(id));
      const key = "attempts/" + id,
        record = await db.getWithMetadata(key, { type: "json" }),
        a = record?.data;
      check(
        a && a.owner === hash(cookie("exam" + id) || ""),
        "Exam unavailable",
        404,
      );
      const { paper, ...test } = await get("tests/" + a.tid);
      const view = (x) => ({
        ...x,
        owner: undefined,
        server_time: now,
        test,
        questions: paper.map(({ correct_option, ...q }) => q),
      });
      if (a.submitted) return json(view(a));
      if (now >= a.deadline || (post && action === "submit")) {
        a.submitted = true;
        a.reason = now >= a.deadline ? "timeout" : "manual";
        a.submitted_at = Math.min(now, a.deadline);
      } else if (patch) {
        if (d.version !== a.version) return json(view(a), 409);
        const p = d.position;
        check(Number.isInteger(p) && p > 0 && p <= paper.length);
        a.current_position = p;
        let r = a.responses.find((x) => x.position === p);
        if (!r) {
          r = { position: p, visited: 1 };
          a.responses.push(r);
        }
        if (d.operation === "answer") {
          check(/^[A-D]$/.test(d.answer));
          r.answer = String(d.answer);
        }
        if (d.operation === "clear") r.answer = null;
        if (d.operation === "review") r.review = +!!d.review;
      } else return json(view(a));
      a.version++;
      if (!(await db.setJSON(key, a, { onlyIfMatch: record.etag })).modified)
        return json(view(await get(key)), 409);
      return json(view(a));
    }
    const user = await get("teacher"),
      sid = cookie("teacher"),
      session = sid && (await get("sessions/" + hash(sid)));
    const teacher = session?.expires > now ? { email: user.email } : null;
    if (area === "session") return json({ teacher, setup_required: !user });
    if (post && area === "logout") {
      if (sid) await db.delete("sessions/" + hash(sid));
      return issue("teacher", "", 0);
    }
    if (post && ["setup", "login"].includes(area)) {
      const email = clean(d.email, 254).toLowerCase(),
        password = clean(d.password, 256);
      if (area === "setup") {
        check(
          !user && process.env.SETUP_CODE && process.env.SETUP_CODE === d.code,
          "Setup unavailable or incorrect code.",
          403,
        );
        check(password.length >= 12, "Use at least 12 characters.");
        const salt = token();
        await put(
          "teacher",
          {
            email,
            salt,
            digest: scryptSync(password, salt, 64).toString("hex"),
          },
          { onlyIfNew: true },
        );
      } else
        check(
          user &&
            timingSafeEqual(
              scryptSync(password, user.salt, 64),
              Buffer.from(user.digest, "hex"),
            ) &&
            email === user.email,
          "Incorrect email or password.",
          401,
        );
      const s = token();
      await put("sessions/" + hash(s), { expires: now + 43200 });
      return issue("teacher", s, 43200);
    }
    check(teacher, "Sign in first", 401);
    check(area === "tests");
    if (post && id === "preview") {
      let csv = Buffer.from(d.csv, "base64");
      check(csv.length <= 4194304);
      return json({
        questions: questions(
          parse(csv, {
            columns: (h) => h.map((x) => x.trim().toLowerCase()),
            bom: true,
            trim: true,
            skip_empty_lines: true,
          }),
        ),
        errors: [],
      });
    }
    const summary = ({ paper, ...t }) => t;
    const attempts = async (t) =>
      (await list("attempts/" + t.id + "-")).filter(
        (a) => a.submitted || now >= a.deadline,
      );
    if (!id && !post)
      return json({
        tests: await Promise.all(
          (await list("tests/"))
            .sort((a, b) => b.id - a.id)
            .map(async (t) => ({
              ...summary(t),
              submissions: (await attempts(t)).length,
            })),
        ),
      });
    check(!id || /^\d+$/.test(id));
    const key = "tests/" + (id || Date.now()),
      rec = id && (await db.getWithMetadata(key, { type: "json" })),
      t = rec?.data;
    if (id) check(t, "Test not found", 404);
    if ((!id && post) || (patch && t?.status === "draft")) {
      const paper = questions(d.questions),
        correct_marks = +d.correct_marks,
        incorrect_marks = +d.incorrect_marks;
      check(
        correct_marks > 0 &&
          correct_marks <= 1000 &&
          incorrect_marks <= 0 &&
          incorrect_marks >= -1000 &&
          Number.isInteger(d.duration) &&
          d.duration >= 1 &&
          d.duration <= 600,
      );
      const test = {
        id: Number(key.slice(6)),
        created_at: t?.created_at || now,
        status: "draft",
        title: clean(d.title, 120),
        subject: clean(d.subject, 100),
        duration: d.duration,
        correct_marks,
        incorrect_marks,
        max_marks: (Math.round(correct_marks * 100) * paper.length) / 100,
        questions: paper.length,
        paper,
        submissions: 0,
      };
      await put(
        key,
        test,
        id ? { onlyIfMatch: rec.etag } : { onlyIfNew: true },
      );
      return json(summary(test));
    }
    if (post) {
      if (action === "publish" && t.status === "draft") {
        t.code =
          randomInt(1000, 10000) + String.fromCharCode(randomInt(65, 91));
        await put("codes/" + t.code, t.id, { onlyIfNew: true });
        t.status = "active";
      } else {
        check(action === "close" && t.status === "active");
        t.status = "closed";
      }
      await put(key, t, { onlyIfMatch: rec.etag });
      return json({});
    }
    const done = await attempts(t);
    t.submissions = done.length;
    if (!action) return json({ test: summary(t), questions: t.paper });
    return report(t, done, action, sub, format);
  } catch (e) {
    if (e instanceof Response) return e;
    return json(
      {
        error:
          "Could not process request. Check the file format and try again.",
      },
      400,
    );
  }
}
