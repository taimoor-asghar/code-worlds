import { PieceEngine, webglAvailable } from "./engine.js";
import { PIECES, pieceById } from "./pieces.js";

const grid = document.getElementById("grid");
const viewer = document.getElementById("viewer");
const canvas = document.getElementById("stage");
const fallback = document.getElementById("fallback");
const titleEl = document.getElementById("pieceTitle");
const playBtn = document.getElementById("playBtn");
const restartBtn = document.getElementById("restartBtn");
const aspectBtn = document.getElementById("aspectBtn");
const howBtn = document.getElementById("howBtn");
const backBtn = document.getElementById("backBtn");
const drawer = document.getElementById("drawer");
const howBody = document.getElementById("howBody");
const closeHow = document.getElementById("closeHow");

let engine = null;
let current = null;
let reel = false;
let playing = true;

const webglNotice = document.getElementById("webglNotice");
if (!webglAvailable() && webglNotice) webglNotice.hidden = false;

for (const piece of PIECES) {
  const a = document.createElement("a");
  a.className = "card";
  a.href = `#/${piece.id}`;
  a.innerHTML = `
    <div class="thumb" style="background-image:url('${piece.preview}')"></div>
    <div class="card-body">
      <h2>${piece.title}</h2>
      <p>${piece.line}</p>
    </div>
  `;
  grid.appendChild(a);
}

function setFallback(show, message) {
  fallback.classList.toggle("show", show);
  if (message) fallback.textContent = message;
}

async function openPiece(id) {
  const piece = pieceById(id);
  if (!piece) {
    location.hash = "";
    return;
  }
  current = piece;
  viewer.hidden = false;
  viewer.classList.add("open");
  titleEl.textContent = piece.title;
  howBody.innerHTML = piece.how.map((p) => `<p>${p}</p>`).join("");
  drawer.classList.remove("open");
  document.body.style.overflow = "hidden";

  if (!webglAvailable()) {
    setFallback(true);
    return;
  }
  setFallback(false);

  if (engine) {
    engine.destroy();
    engine = null;
  }

  try {
    engine = new PieceEngine(canvas, {
      shaderRoot: ".",
      sceneUrl: `${piece.folder}/scene.glsl`,
      duration: piece.duration,
      bloom: piece.bloom,
      exposure: piece.exposure,
      vignette: piece.vignette,
      threshold: piece.threshold,
    });
    await engine.init();
    playing = true;
    playBtn.textContent = "Pause";
    engine.start();
    window.CodeWorldsPiece = {
      setProgress: (p) => {
        engine.capture = true;
        engine.setProgress(p);
        engine.draw();
      },
      play: () => {
        engine.capture = false;
        engine.setPlaying(true);
      },
      pause: () => engine.setPlaying(false),
      restart: () => engine.restart(),
      getProgress: () => engine.progress,
    };
    window.dispatchEvent(new Event("codeworlds-ready"));
  } catch (err) {
    console.error(err);
    setFallback(true, `This piece could not start: ${err.message}`);
  }
}

function closeViewer() {
  viewer.classList.remove("open");
  viewer.hidden = true;
  drawer.classList.remove("open");
  document.body.style.overflow = "";
  if (engine) {
    engine.destroy();
    engine = null;
  }
  current = null;
}

function route() {
  const id = location.hash.replace(/^#\/?/, "");
  if (!id) {
    closeViewer();
    return;
  }
  openPiece(id);
}

playBtn.addEventListener("click", () => {
  if (!engine) return;
  playing = !playing;
  engine.capture = false;
  engine.setPlaying(playing);
  playBtn.textContent = playing ? "Pause" : "Play";
});

restartBtn.addEventListener("click", () => {
  if (!engine) return;
  engine.capture = false;
  engine.restart();
  if (playing) engine.setPlaying(true);
});

aspectBtn.addEventListener("click", () => {
  reel = !reel;
  viewer.classList.toggle("reel", reel);
  aspectBtn.textContent = reel ? "Full frame" : "9:16 reel";
  if (engine) {
    engine.resize();
    requestAnimationFrame(() => engine.resize());
  }
});

howBtn.addEventListener("click", () => {
  drawer.classList.add("open");
  drawer.setAttribute("aria-hidden", "false");
});

closeHow.addEventListener("click", () => {
  drawer.classList.remove("open");
  drawer.setAttribute("aria-hidden", "true");
});

backBtn.addEventListener("click", () => {
  location.hash = "";
});

window.addEventListener("keydown", (e) => {
  if (!current) return;
  if (e.key === "Escape") {
    if (drawer.classList.contains("open")) {
      drawer.classList.remove("open");
      drawer.setAttribute("aria-hidden", "true");
      return;
    }
    location.hash = "";
  }
  if (e.key === " ") {
    e.preventDefault();
    playBtn.click();
  }
  if (e.key === "r" || e.key === "R") restartBtn.click();
  if (e.key === "f" || e.key === "F") aspectBtn.click();
});

window.addEventListener("resize", () => {
  if (engine) engine.resize();
});

window.addEventListener("hashchange", route);
route();
