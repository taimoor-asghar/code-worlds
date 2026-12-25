# Reel and preview renderer

This folder renders Code Worlds pieces from the live shaders. Frames are stepped with `uProgress`, so a loop is deterministic and seamless.

## Setup

```bash
npm install
npx playwright install chromium
```

You also need `ffmpeg` on your PATH.

## Preview stills

Writes peak-moment PNGs into `gallery/`:

```bash
npm run previews
npm run gifs
```

## Seamless reel

Renders a 1080×1920, 30 fps MP4 for Instagram or X, plus a small GIF:

```bash
node scripts/render-reel.mjs heartbeat-bloom
node scripts/render-reel.mjs midnight-rain
node scripts/render-reel.mjs aurora-lanterns
```

Optional flags: `--fps 30`, `--width 1080`, `--height 1920`.

The script starts a local static server, opens the piece in headless Chromium with WebGL, captures every loop frame, and encodes with ffmpeg. MP4 files land in `gallery/` and are gitignored because they are large; commit the PNG previews instead.
