#!/usr/bin/env node
/*
 * Local-only server for the content editor. Besides static files, it provides
 * revision-checked JSON saves and bounded backups so two editor tabs cannot
 * silently overwrite each other's work.
 */
"use strict";

const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const projectSchema = require("../game/engine-compat/projectContentSchema.js");
const cardValidator = require("../game/engine-compat/cardValidator.js");

const ROOT = path.resolve(__dirname, "..");
const GAME_CONTENT_PATH = process.env.KOZ_GAME_CONTENT_PATH
  ? path.resolve(process.env.KOZ_GAME_CONTENT_PATH)
  : path.join(ROOT, "data", "game-content.json");
const HOST = process.env.HOST || "127.0.0.1";
const PORT = Number(process.env.PORT) || 4173;
const MAX_BODY_BYTES = 10 * 1024 * 1024;
const BACKUP_DIR = path.join(
  path.dirname(GAME_CONTENT_PATH),
  ".editor-backups",
);
const LEVEL_THUMBNAIL_DIR = path.join(
  path.dirname(GAME_CONTENT_PATH),
  "level-thumbnails",
);
const MAX_BACKUPS = 20;
let writeQueue = Promise.resolve();
const MIME_TYPES = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
};

function sendJson(response, status, value) {
  const body = JSON.stringify(value, null, 2);
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store",
  });
  response.end(body);
}

function readRequestJson(request) {
  return new Promise(function read(resolve, reject) {
    const chunks = [];
    let size = 0;
    request.on("data", function onData(chunk) {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(
          Object.assign(new Error("Request body exceeds 10 MB."), {
            statusCode: 413,
          }),
        );
        request.destroy();
        return;
      }
      chunks.push(chunk);
    });
    request.on("end", function onEnd() {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      } catch (_error) {
        reject(
          Object.assign(new Error("Request body is not valid JSON."), {
            statusCode: 400,
          }),
        );
      }
    });
    request.on("error", reject);
  });
}

function readRequestBuffer(request, limitBytes) {
  return new Promise(function read(resolve, reject) {
    const chunks = [];
    let size = 0;
    request.on("data", function onData(chunk) {
      size += chunk.length;
      if (size > limitBytes) {
        reject(
          Object.assign(new Error("Thumbnail exceeds 2 MB."), {
            statusCode: 413,
          }),
        );
        request.destroy();
        return;
      }
      chunks.push(chunk);
    });
    request.on("end", function onEnd() {
      resolve(Buffer.concat(chunks));
    });
    request.on("error", reject);
  });
}

function validateGameContent(data) {
  const errors = projectSchema.validateContentPack(data, {
    kind: "excalibur-game-content",
  });
  const cardReport = cardValidator.validateCardContent(data);
  cardReport.problems
    .filter((problem) => problem && problem.severity === cardValidator.ERROR)
    .forEach((problem) => errors.push(problem.message));
  return errors;
}

async function readGameContent() {
  const content = JSON.parse(
    await fs.promises.readFile(GAME_CONTENT_PATH, "utf8"),
  );
  const errors = validateGameContent(content);
  if (errors.length)
    throw new Error(`Invalid data/game-content.json: ${errors.join(" ")}`);
  return content;
}

async function writeGameContent(content) {
  await fs.promises.mkdir(BACKUP_DIR, { recursive: true });
  try {
    const previous = await fs.promises.readFile(GAME_CONTENT_PATH, "utf8");
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    await fs.promises.writeFile(
      path.join(BACKUP_DIR, `game-content-${stamp}.json`),
      previous,
      "utf8",
    );
    const backups = (await fs.promises.readdir(BACKUP_DIR))
      .filter((name) => name.endsWith(".json"))
      .sort();
    await Promise.all(
      backups
        .slice(0, Math.max(0, backups.length - MAX_BACKUPS))
        .map((name) => fs.promises.unlink(path.join(BACKUP_DIR, name))),
    );
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  const previousTime = Date.parse(content.updatedAt || "") || 0;
  content.updatedAt = new Date(
    Math.max(Date.now(), previousTime + 1),
  ).toISOString();
  const temporary = `${GAME_CONTENT_PATH}.${process.pid}.${Date.now()}.tmp`;
  await fs.promises.writeFile(
    temporary,
    `${JSON.stringify(content, null, 2)}\n`,
    "utf8",
  );
  await fs.promises.rename(temporary, GAME_CONTENT_PATH);
}

async function handleApi(request, response, url) {
  if (request.method === "GET" && url.pathname === "/api/editor/status") {
    sendJson(response, 200, {
      ok: true,
      writable: true,
      gameContentPath: "data/game-content.json",
    });
    return true;
  }
  const thumbnailMatch = url.pathname.match(
    /^\/api\/level-thumbnails\/([a-z0-9_-]+)$/,
  );
  if (thumbnailMatch) {
    if (request.method !== "PUT") {
      response.writeHead(405, { Allow: "PUT" });
      response.end();
      return true;
    }
    try {
      if (
        String(request.headers["content-type"] || "").split(";")[0] !==
        "image/webp"
      ) {
        sendJson(response, 415, {
          error: "Level thumbnails must be WebP images.",
        });
        return true;
      }
      const image = await readRequestBuffer(request, 2 * 1024 * 1024);
      if (!image.length) {
        sendJson(response, 400, { error: "Thumbnail is empty." });
        return true;
      }
      await fs.promises.mkdir(LEVEL_THUMBNAIL_DIR, { recursive: true });
      const filename = `${thumbnailMatch[1]}.webp`;
      const destination = path.join(LEVEL_THUMBNAIL_DIR, filename);
      const temporary = `${destination}.${process.pid}.${Date.now()}.tmp`;
      await fs.promises.writeFile(temporary, image);
      await fs.promises.rename(temporary, destination);
      sendJson(response, 200, {
        ok: true,
        path: `/data/level-thumbnails/${filename}`,
      });
    } catch (error) {
      sendJson(response, error.statusCode || 500, { error: error.message });
    }
    return true;
  }
  if (url.pathname !== "/api/game-content") return false;
  if (request.method === "GET") {
    sendJson(response, 200, await readGameContent());
    return true;
  }
  if (request.method === "PUT") {
    try {
      const content = await readRequestJson(request);
      const errors = validateGameContent(content);
      if (errors.length) {
        sendJson(response, 422, {
          error: "Game content validation failed.",
          errors,
        });
        return true;
      }
      const baseVersion = String(request.headers["x-content-version"] || "");
      if (!baseVersion) {
        sendJson(response, 428, {
          error:
            "A content version is required. Reload the editor before saving.",
        });
        return true;
      }
      const result = await new Promise((resolve, reject) => {
        writeQueue = writeQueue.then(async function guardedWrite() {
          const current = await readGameContent();
          if (String(current.updatedAt || "") !== baseVersion) {
            const conflict = new Error(
              "Game content changed after this editor loaded. Save was blocked to protect newer work.",
            );
            conflict.statusCode = 409;
            conflict.currentUpdatedAt = current.updatedAt || null;
            throw conflict;
          }
          await writeGameContent(content);
          return { updatedAt: content.updatedAt };
        });
        writeQueue.then(resolve, reject);
        writeQueue = writeQueue.catch(function keepQueueAlive() {});
      });
      sendJson(response, 200, {
        ok: true,
        path: "data/game-content.json",
        updatedAt: result.updatedAt,
        levels: content.levels.length,
      });
    } catch (error) {
      sendJson(response, error.statusCode || 500, {
        error: error.message,
        currentUpdatedAt: error.currentUpdatedAt || null,
      });
    }
    return true;
  }
  response.writeHead(405, { Allow: "GET, PUT" });
  response.end();
  return true;
}

async function serveStatic(request, response, url) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, { Allow: "GET, HEAD" });
    response.end();
    return;
  }
  const requestPath = url.pathname === "/" ? "/editor.html" : url.pathname;
  let decoded;
  try {
    decoded = decodeURIComponent(requestPath);
  } catch (_error) {
    response.writeHead(400);
    response.end();
    return;
  }
  const filename = path.resolve(ROOT, `.${decoded}`);
  if (filename !== ROOT && !filename.startsWith(`${ROOT}${path.sep}`)) {
    response.writeHead(403);
    response.end("Forbidden");
    return;
  }
  try {
    const stat = await fs.promises.stat(filename);
    if (!stat.isFile())
      throw Object.assign(new Error("Not found"), { code: "ENOENT" });
    response.writeHead(200, {
      "Content-Type":
        MIME_TYPES[path.extname(filename).toLowerCase()] ||
        "application/octet-stream",
      "Content-Length": stat.size,
      "Cache-Control": "no-store, max-age=0, must-revalidate",
      Pragma: "no-cache",
      Expires: "0",
    });
    if (request.method === "HEAD") response.end();
    else fs.createReadStream(filename).pipe(response);
  } catch (error) {
    response.writeHead(error.code === "ENOENT" ? 404 : 500);
    response.end(error.code === "ENOENT" ? "Not found" : "Server error");
  }
}

const server = http.createServer(async function route(request, response) {
  try {
    const url = new URL(
      request.url,
      `http://${request.headers.host || `${HOST}:${PORT}`}`,
    );
    if (
      url.pathname.startsWith("/api/") &&
      (await handleApi(request, response, url))
    )
      return;
    await serveStatic(request, response, url);
  } catch (error) {
    console.error(error);
    if (!response.headersSent)
      sendJson(response, 500, { error: error.message });
    else response.end();
  }
});

server.on("error", function serverError(error) {
  if (error.code === "EADDRINUSE")
    console.error(
      `Port ${PORT} is already in use. Stop the old server or run PORT=4174 npm run editor.`,
    );
  else console.error(error);
  process.exitCode = 1;
});

if (require.main === module) {
  server.listen(PORT, HOST, function listening() {
    console.log(`Excalibur editor: http://${HOST}:${PORT}/editor.html`);
    console.log(`Reading/writing: ${GAME_CONTENT_PATH}`);
  });
}

module.exports = {
  server,
  validateGameContent,
  readGameContent,
  writeGameContent,
};
