#!/usr/bin/env node
/**
 * Deterministic reel and preview renderer for Code Worlds.
 *
 * Examples:
 *   node scripts/render-reel.mjs heartbeat-bloom
 *   node scripts/render-reel.mjs midnight-rain --seconds 12
 *   node scripts/render-reel.mjs --previews
 *
 * Requires: npm install, a local Chrome/Chromium, and ffmpeg on PATH.
 * The script serves the repo, opens each piece in headless Chromium,
 * steps uProgress through exact loop frames, and encodes a seamless MP4.
 */

import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { createReadStream, existsSync, mkdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const PIECES = {
  "heartbeat-bloom": { duration: 16, peak: 0.46 },
  "midnight-rain": { duration: 12, peak: 0.38 },
  "aurora-lanterns": { duration: 16, peak: 0.5 },
};

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".glsl": "text/plain; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".json": "application/json",
};

function parseArgs(argv) {
  const args = { previews: false, gifs: false, fps: 30, width: 1080, height: 1920, piece: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--previews") args.previews = true;
    else if (a === "--gifs") args.gifs = true;
    else if (a === "--fps") args.fps = Number(argv[++i]);
    else if (a === "--width") args.width = Number(argv[++i]);
    else if (a === "--height") args.height = Number(argv[++i]);
    else if (!a.startsWith("-")) args.piece = a;
  }
  return args;
}

function serve() {
  const server = createServer((req, res) => {
    const url = new URL(req.url, "http://127.0.0.1");
    let path = decodeURIComponent(url.pathname);
    if (path.endsWith("/")) path += "index.html";
    const file = join(ROOT, path);
    if (!file.startsWith(ROOT) || !existsSync(file) || statSync(file).isDirectory()) {
      res.writeHead(404);
      res.end("not found");
      return;
    }
    res.writeHead(200, { "content-type": MIME[extname(file)] || "application/octet-stream" });
    createReadStream(file).pipe(res);
  });
  return new Promise((resolvePromise) => {
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      resolvePromise({ server, port });
    });
  });
}

function run(cmd, args) {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(cmd, args, { stdio: "inherit" });
    child.on("exit", (code) => (code === 0 ? resolvePromise() : reject(new Error(`${cmd} exited ${code}`))));
  });
}

async function withPage(port, piece, width, height, fn) {
  const browser = await chromium.launch({
    headless: true,
    args: [
      "--use-gl=angle",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
      "--ignore-gpu-blocklist",
    ],
  });
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  const errors = [];
  page.on("pageerror", (err) => errors.push(String(err)));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  const url = `http://127.0.0.1:${port}/pieces/${piece}/?capture=1&paused=1&progress=0&w=${width}&h=${height}`;
  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForFunction(() => window.CodeWorldsPiece, null, { timeout: 60000 });
  await page.evaluate(() => window.CodeWorldsPiece.setProgress(0));
  await page.waitForTimeout(120);
  if (errors.length) {
    await browser.close();
    throw new Error(`Shader/page errors for ${piece}:\n${errors.join("\n")}`);
  }
  try {
    await fn(page);
  } finally {
    await browser.close();
  }
}

async function renderPreviews(port) {
  mkdirSync(join(ROOT, "gallery"), { recursive: true });
  for (const [id, meta] of Object.entries(PIECES)) {
    await withPage(port, id, 1400, 1050, async (page) => {
      await page.evaluate((p) => window.CodeWorldsPiece.setProgress(p), meta.peak);
      await page.waitForTimeout(80);
      const out = join(ROOT, "gallery", `${id}.png`);
      await page.screenshot({ path: out, type: "png", timeout: 120000 });
      console.log("wrote", out);
    });
  }
}

async function renderGif(port, piece) {
  const meta = PIECES[piece];
  const frames = 24;
  const width = 540;
  const height = 960;
  const tmp = join(ROOT, "scripts", ".tmp", `${piece}-gif`);
  rmSync(tmp, { recursive: true, force: true });
  mkdirSync(tmp, { recursive: true });
  await withPage(port, piece, width, height, async (page) => {
    for (let i = 0; i < frames; i++) {
      const progress = i / frames;
      await page.evaluate((p) => window.CodeWorldsPiece.setProgress(p), progress);
      await page.screenshot({
        path: join(tmp, `frame-${String(i).padStart(4, "0")}.png`),
        type: "png",
        timeout: 120000,
      });
    }
  });
  const gif = join(ROOT, "gallery", `${piece}.gif`);
  await run("ffmpeg", [
    "-y",
    "-framerate",
    "12",
    "-i",
    join(tmp, "frame-%04d.png"),
    "-vf",
    "scale=360:-1:flags=lanczos,split[s0][s1];[s0]palettegen=max_colors=128[p];[s1][p]paletteuse",
    gif,
  ]);
  rmSync(tmp, { recursive: true, force: true });
  console.log("wrote", gif);
}

async function renderReel(port, piece, fps, width, height) {
  const meta = PIECES[piece];
  if (!meta) throw new Error(`Unknown piece ${piece}. Choose: ${Object.keys(PIECES).join(", ")}`);
  const frames = Math.round(meta.duration * fps);
  const tmp = join(ROOT, "scripts", ".tmp", piece);
  rmSync(tmp, { recursive: true, force: true });
  mkdirSync(tmp, { recursive: true });
  mkdirSync(join(ROOT, "gallery"), { recursive: true });

  await withPage(port, piece, width, height, async (page) => {
    for (let i = 0; i < frames; i++) {
      const progress = i / frames;
      await page.evaluate((p) => window.CodeWorldsPiece.setProgress(p), progress);
      const frame = join(tmp, `frame-${String(i).padStart(4, "0")}.png`);
      await page.screenshot({ path: frame, type: "png", timeout: 120000 });
      if (i % 30 === 0) console.log(`${piece}: frame ${i}/${frames}`);
    }
  });

  const mp4 = join(ROOT, "gallery", `${piece}-reel.mp4`);
  await run("ffmpeg", [
    "-y",
    "-framerate",
    String(fps),
    "-i",
    join(tmp, "frame-%04d.png"),
    "-c:v",
    "libx264",
    "-pix_fmt",
    "yuv420p",
    "-crf",
    "18",
    "-movflags",
    "+faststart",
    mp4,
  ]);

  const gif = join(ROOT, "gallery", `${piece}.gif`);
  await run("ffmpeg", [
    "-y",
    "-i",
    mp4,
    "-vf",
    "fps=12,scale=360:-1:flags=lanczos,split[s0][s1];[s0]palettegen=max_colors=128[p];[s1][p]paletteuse",
    gif,
  ]);

  rmSync(tmp, { recursive: true, force: true });
  console.log("wrote", mp4);
  console.log("wrote", gif);
}

const args = parseArgs(process.argv.slice(2));
const { server, port } = await serve();
try {
  if (args.previews || (!args.piece && !args.gifs)) {
    await renderPreviews(port);
    if (!args.piece && !args.gifs) {
      console.log("Previews done. Pass a piece id to render a reel, e.g. node scripts/render-reel.mjs heartbeat-bloom");
    }
  }
  if (args.gifs) {
    const ids = args.piece ? [args.piece] : Object.keys(PIECES);
    for (const id of ids) await renderGif(port, id);
  }
  if (args.piece && !args.gifs) {
    await renderReel(port, args.piece, args.fps, args.width, args.height);
  }
} finally {
  server.close();
}
