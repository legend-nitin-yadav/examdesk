import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { db } from "./memory.mjs";
import { run } from "./netlify/functions/api.mjs";
process.env.SETUP_CODE ||= randomUUID();
console.log("Local only http://localhost:4173/setup", process.env.SETUP_CODE);
createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://" + req.headers.host);
    if (url.pathname.startsWith("/api/")) {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const response = await run(
        new Request(url, {
          method: req.method,
          headers: req.headers,
          body: chunks.length ? Buffer.concat(chunks) : undefined,
        }),
        db,
      );
      res.writeHead(response.status, Object.fromEntries(response.headers));
      return res.end(Buffer.from(await response.arrayBuffer()));
    }
    const path = /^\/assets\/[\w.-]+$/.test(url.pathname)
      ? url.pathname
      : "/index.html";
    res.setHeader(
      "Content-Type",
      {
        html: "text/html",
        js: "text/javascript",
        css: "text/css",
        png: "image/png",
        woff2: "font/woff2",
      }[path.split(".").pop()],
    );
    res.end(await readFile("public" + path));
  } catch {
    res.writeHead(404);
    res.end();
  }
}).listen(4173, "127.0.0.1");
