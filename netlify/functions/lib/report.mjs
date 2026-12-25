import { Resvg } from "@resvg/resvg-js";
import { PDFDocument } from "pdf-lib";
const passPercentage = 40;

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
  const passMark = Math.ceil(Math.round(test.max_marks * 100) * passPercentage / 100) / 100;
  const summary = {
    test,
    pass_percentage: passPercentage,
    pass_mark: passMark,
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
  const colors = { bg:"#f6f8fc", white:"#fff", ink:"#17243c", muted:"#5d6b83",
    border:"#e4eaf3", blue:"#2458d9", soft:"#edf3ff" };
  const percentage = score => 100 * score / test.max_marks;
  const passes = score => score >= passMark;
  const passCount = students.filter(student => passes(student.score)).length;
  const marks = value => Number(value.toFixed(2)).toString();
  const scoreLabel = score => `${marks(score)} / ${marks(test.max_marks)}`;
  const escape = value => String(value).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,"")
    .replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
  const cut = (value,limit) => {
    const chars = Array.from(String(value));
    return chars.length > limit ? `${chars.slice(0,limit-1).join("")}…` : chars.join("");
  };
  const rect = (x,y,w,h,fill,stroke = "none") =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="${fill}" stroke="${stroke}"/>`;
  const text = (x,y,value,size = 18,color = colors.ink,weight = 400) =>
    `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${color}">${escape(value)}</text>`;
  const metrics = individual ? [
    ["Score",scoreLabel(individual.score)],["Rank",`#${individual.rank} of ${students.length}`],
    ["Percentage",`${marks(percentage(individual.score))}%`],["Status",passes(individual.score) ? "Pass" : "Below pass"],
  ] : [
    ["Candidates",students.length],["Top score",students.length ? scoreLabel(summary.highest) : "—"],
    ["Class average",students.length ? scoreLabel(summary.average) : "—"],["Pass rate",students.length ? `${marks(100*passCount/students.length)}%` : "—"],
  ];
  const rows = individual ? individual.responses : students;
  function render(section, offset = 0, page = 0, pageCount = 1) {
    const top = !individual && offset === 0 ? students.slice(0,3) : [];
    const listY = top.length ? 489 : 339;
    const height = listY + Math.max(section.length,1)*67 + 56;
    const metricCards = metrics.map(([label,value],i) => {
      const x = 28 + i%2*462, y = 128 + Math.floor(i/2)*83;
      return rect(x,y,442,73,colors.white,colors.border) + text(x+15,y+24,label,16,colors.muted) + text(x+15,y+55,value,25,colors.ink,700);
    }).join("");
    const podium = top.map((student,i) => {
      const position = top.length === 3 ? [1,0,2][i] : i;
      const x = 28 + position*308, y = i === 0 ? 300 : 309;
      return rect(x,y,288,119,i === 0 ? colors.soft : colors.white,colors.border) +
        text(x+15,y+26,`#${student.rank}`,20,colors.blue,700) +
        text(x+15,y+55,cut(student.student_name,21),17,colors.ink,700) +
        text(x+15,y+77,`ID ${cut(student.student_id,23)}`,14,colors.muted) +
        text(x+15,y+103,`${scoreLabel(student.score)}  ·  ${marks(percentage(student.score))}%`,17,colors.blue,700);
    }).join("");
    const entries = section.map((row,i) => {
      const y = listY + i*67;
      const card = rect(28,y,904,59,colors.white,colors.border);
      if (individual) return card + text(45,y+24,`${row.position}.`,17,colors.blue,700) +
        text(105,y+24,cut(row.question.replace(/\s+/g," "),74),17,colors.ink,700) +
        text(105,y+46,`Response ${row.answer || "Blank"}   ·   Correct ${row.correct_option}`,15,colors.muted) +
        text(850,y+34,marks(row.score),18,colors.blue,700);
      const rate = percentage(row.score);
      const status = passes(row.score) ? "Pass" : "Below pass";
      const barWidth = Math.max(0,Math.min(100,rate))*1.8;
      return card + text(45,y+35,`#${row.rank}`,18,colors.blue,700) +
        text(125,y+25,cut(row.student_name,29),18,colors.ink,700) +
        text(125,y+45,`ID ${cut(row.student_id,30)}`,14,colors.muted) +
        text(543,y+25,scoreLabel(row.score),17,colors.ink,700) +
        rect(543,y+37,180,6,colors.border) + (barWidth ? rect(543,y+37,barWidth,6,passes(row.score) ? colors.blue : colors.muted) : "") +
        text(746,y+35,`${marks(rate)}%`,15,colors.muted) +
        text(825,y+35,status,15,passes(row.score) ? colors.blue : colors.muted,700);
    }).join("");
    const subtitle = individual ? `${cut(individual.student_name,35)} · ID ${cut(individual.student_id,22)} · ${cut(test.title,32)}`
      : `${cut(test.title,64)} · Pass mark ${marks(passMark)} (${passPercentage}%)`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="${height}">
      <rect width="100%" height="100%" fill="${colors.bg}"/>
      <g font-family="DejaVu Sans">${text(28,35,"ExamDesk",20,colors.blue,700)}
      ${text(28,76,individual ? "Student results" : "Exam results",30,colors.ink,700)}${text(28,103,subtitle,17,colors.muted)}
      ${metricCards}${podium}
      ${text(28,listY-17,individual ? "Submitted responses" : `Leaderboard (${students.length})`,22,colors.ink,700)}
      ${entries || text(40,listY+30,individual ? "No responses." : "No submissions.",18,colors.muted)}
      ${text(28,height-18,`Private examination report${pageCount > 1 ? `  ·  Page ${page} of ${pageCount}` : ""}`,14,colors.muted)}</g></svg>`;
    return new Resvg(svg, {
      font: { fontFiles: ["fonts/DejaVuSans.ttf"], loadSystemFonts: false },
    }).render().asPng();
  }
  headers["Content-Disposition"] = `attachment; filename=examdesk-${individual ? "student" : "class"}-results.${ext}`;
  if (ext === "png")
    return new Response(render(rows), {
      headers: { ...headers, "Content-Type": "image/png" },
    });
  const pdf = await PDFDocument.create();
  const perPage = 14;
  const pages = Math.max(1, Math.ceil(rows.length / perPage));
  for (let i = 0; i < pages; i += 1) {
    const offset = i*perPage;
    const img = await pdf.embedPng(render(rows.slice(offset,offset + perPage),offset,i+1,pages));
    const scale = Math.min(595 / img.width, 842 / img.height);
    pdf.addPage([595,842]).drawImage(img, {
      x: (595 - img.width * scale) / 2,
      y: 842 - img.height * scale,
      width: img.width * scale,
      height: img.height * scale,
    });
  }
  return new Response(await pdf.save(), {
    headers: { ...headers, "Content-Type": "application/pdf" },
  });
}
