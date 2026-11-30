import "./build.mjs";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve, sep, extname } from "node:path";
import { onRequest } from "./functions/api/alert.js";
import { onRequest as configureTelegram } from "./functions/api/telegram.js";
import { onRequest as telegramHook } from "./functions/api/telegram-hook.js";
import { parseEnv } from "node:util";

const root = resolve("dist");
const port = Number(process.env.PORT || 4173);
const types = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
};
const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    const routes = {
      "/api/alert": onRequest,
      "/api/telegram": configureTelegram,
      "/api/telegram-hook": telegramHook,
    };
    if (routes[url.pathname]) {
      let body = "";
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 4096) {
          res.writeHead(413).end();
          return;
        }
      }
      const reqData = { method: req.method, headers: req.headers };
      if (body) reqData.body = body;
      let pairing = {};
      try {
        pairing = parseEnv(
          await readFile(
            new URL("./.dev.vars.telegram", import.meta.url),
            "utf8",
          ),
        );
      } catch (error) {
        if (error.code !== "ENOENT") throw error;
      }
      const result = await routes[url.pathname]({
        request: new Request(url, reqData),
        env: { ...process.env, ...pairing },
      });
      res
        .writeHead(result.status, Object.fromEntries(result.headers))
        .end(await result.text());
      return;
    }
    const file = resolve(
      root,
      "." +
        decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname),
    );
    if (!file.startsWith(root + sep)) {
      res.writeHead(403).end();
      return;
    }
    const data = await readFile(file);
    res
      .writeHead(200, {
        "Content-Type":
          (types[extname(file)] || "application/octet-stream") +
          "; charset=utf-8",
      })
      .end(data);
  } catch {
    if (!res.headersSent) res.writeHead(404);
    res.end();
  }
});
server.listen(port, "127.0.0.1", () =>
  console.log("Alcance SOS · http://127.0.0.1:" + port),
);
