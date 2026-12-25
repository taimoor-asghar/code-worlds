import { bootPiece, webglAvailable } from "./engine.js";
import { pieceById } from "./pieces.js";

const id = document.body.dataset.piece;
const piece = pieceById(id);
const canvas = document.getElementById("stage");
const fallback = document.getElementById("fallback");

if (!piece) {
  fallback.hidden = false;
  fallback.textContent = "Unknown piece.";
} else if (!webglAvailable()) {
  fallback.hidden = false;
} else {
  const params = new URLSearchParams(location.search);
  const capture = params.has("progress") || params.get("capture") === "1";
  const width = params.get("w") ? parseInt(params.get("w"), 10) : undefined;
  const height = params.get("h") ? parseInt(params.get("h"), 10) : undefined;
  if (width && height) {
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    document.body.classList.add("capture");
  }
  bootPiece({
    canvas,
    fallback,
    sceneUrl: "./scene.glsl",
    shaderRoot: "../..",
    duration: piece.duration,
    bloom: piece.bloom,
    exposure: piece.exposure,
    vignette: piece.vignette,
    threshold: piece.threshold,
    capture,
    width,
    height,
  });
}
