import { Resvg } from "@resvg/resvg-js";
import { PDFDocument } from "pdf-lib";
function topics(rows) {
  const map = new Map();
  for (const r of rows) {
    const k = JSON.stringify([r.subject, r.topic]);
    if (!map.has(k))
      map.set(k, {
        topic: r.topic,
        subject: r.subject,
        correct: 0,
        incorrect: 0,
        blank: 0,
        score: 0,
      });
    const g = map.get(k);
    g[
      !r.answer
        ? "blank"
        : r.answer === r.correct_option
          ? "correct"
          : "incorrect"
    ]++;
    g.score += r.score;
    g.accuracy = Math.round(
      (100 * g.correct) / (g.correct + g.incorrect + g.blank),
    );
  }
  return [...map.values()];
}
export async function report({ paper, ...test }, done, action, sub, format) {
  const students = done
    .map((a) => {
      const responses = paper.map((q) => {
        const answer = a.responses.find(
          (r) => r.position === q.position,
        )?.answer;
        return {
          position: q.position,
          question: q.question,
          subject: q.subject,
          topic: q.topic,
          correct_option: q.correct_option,
          answer,
          score: !answer
            ? 0
            : answer === q.correct_option
              ? test.correct_marks
              : test.incorrect_marks,
        };
      });
      return {
        student_name: a.student_name,
        student_id: a.student_id,
        id: a.id,
        submitted_at: a.submitted_at || a.deadline,
        submission_reason: a.reason || "timeout",
        responses,
        topics: topics(responses),
        score:
          Math.round(100 * responses.reduce((n, r) => n + r.score, 0)) / 100,
      };
    })
    .sort((a, b) => b.score - a.score || a.submitted_at - b.submitted_at);
  students.forEach((s, i) => (s.rank = i + 1));
  const individual = students.find((s) => s.id === sub);
  const summary = {
    test,
    students: students.map(({ responses, topics, ...s }) => s),
    topics: topics(students.flatMap((s) => s.responses)),
    average: students.reduce((n, s) => n + s.score, 0) / (students.length || 1),
    highest: students[0]?.score ?? 0,
  };
  const headers = { "Cache-Control": "private, no-store" };
  if (action === "results")
    return Response.json(
      sub ? individual || { error: "Unknown student" } : summary,
      { headers, status: sub && !individual ? 404 : 200 },
    );
  const ext = format || sub;
  if (
    action !== "exports" ||
    !["pdf", "png"].includes(ext) ||
    (format && !individual)
  )
    return new Response(null, { status: 404 });
  const lines = individual
    ? [
        individual.student_name +
          "   |   " +
          individual.student_id +
          "   |   Score " +
          individual.score +
          " / " +
          test.max_marks,
        ...individual.responses.map(
          (r) =>
            r.position +
            ".   " +
            r.question.slice(0, 43) +
            "   |   " +
            (r.answer || "-") +
            " / " +
            r.correct_option +
            "   |   " +
            r.score,
        ),
      ]
    : students.map(
        (s) =>
          "#" +
          s.rank +
          "    " +
          s.student_name +
          "   |   " +
          s.student_id +
          "   |   " +
          s.score +
          " / " +
          test.max_marks,
      );
  const escape = (s) =>
    s
      .slice(0, 72)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;");
  function render(rows) {
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="1100" height="' +
      (150 + rows.length * 36) +
      '"><rect width="100%" height="100%" fill="white"/><g font-family="DejaVu Sans" font-size="20"><text x="40" y="56" fill="#245acb">ExamDesk   /   ' +
      escape(test.title) +
      "</text>" +
      rows
        .map(
          (r, i) =>
            '<text x="40" y="' +
            (120 + i * 36) +
            '" fill="#172544">' +
            escape(r) +
            "</text>",
        )
        .join("") +
      "</g></svg>";
    return new Resvg(svg, {
      font: { fontFiles: ["fonts/DejaVuSans.ttf"], loadSystemFonts: false },
    })
      .render()
      .asPng();
  }
  headers["Content-Disposition"] = "attachment; filename=report." + ext;
  if (ext === "png")
    return new Response(render(lines), {
      headers: { ...headers, "Content-Type": "image/png" },
    });
  const pdf = await PDFDocument.create();
  for (let i = 0; i < Math.max(1, lines.length); i += 36) {
    const img = await pdf.embedPng(render(lines.slice(i, i + 36)));
    pdf
      .addPage([550, 750])
      .drawImage(img, {
        x: 0,
        y: 750 - img.height / 2,
        width: 550,
        height: img.height / 2,
      });
  }
  return new Response(await pdf.save(), {
    headers: { ...headers, "Content-Type": "application/pdf" },
  });
}
