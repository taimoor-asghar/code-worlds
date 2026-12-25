# Code Worlds

Small worlds made with math and GLSL shaders.

A hobby gallery by [Taimoor Asghar](https://github.com/taimoor-asghar): three seamless looping WebGL2 pieces, written as fragment shaders. No image textures, no 3D engine — only equations, light, and time.

## Gallery

| Heartbeat Bloom | Midnight Rain | Aurora Lanterns |
| :---: | :---: | :---: |
| ![Heartbeat Bloom](gallery/heartbeat-bloom.gif) | ![Midnight Rain](gallery/midnight-rain.gif) | ![Aurora Lanterns](gallery/aurora-lanterns.gif) |
| A spark keeps time, opens into a glass flower, and remembers how to be small. | Warm city lights swim behind glass while rain writes slow, bright paths downward. | Northern lights fold over snow, and paper lanterns rise from one warm spark. |

Each piece loops cleanly: animation is driven by `uProgress` in `[0, 1]`, and every motion completes a whole number of cycles.

## Live demo

This repository is a static site. Enable GitHub Pages from the repository root, and the gallery is the `index.html` at that root. A `.nojekyll` file keeps Pages from rewriting the shader and script paths.

To run it locally:

```bash
python3 -m http.server 4173 --bind 127.0.0.1
```

Then open [http://127.0.0.1:4173](http://127.0.0.1:4173).

Click a card to open the fullscreen viewer. Controls:

- **Play / Pause**
- **Restart loop**
- **9:16 reel** aspect toggle
- **How it's made** — a short note on the shader math

Standalone piece pages:

- [`pieces/heartbeat-bloom/`](pieces/heartbeat-bloom/)
- [`pieces/midnight-rain/`](pieces/midnight-rain/)
- [`pieces/aurora-lanterns/`](pieces/aurora-lanterns/)

WebGL2 is required. If it is missing, the page shows a short fallback notice.

## Export reels and previews

```bash
npm install
npx playwright install chromium
npm run previews
node scripts/render-reel.mjs heartbeat-bloom
```

The renderer steps the loop frame by frame and writes a seamless 1080×1920 30 fps MP4 for Instagram or X, plus preview stills and GIFs in `gallery/`. Details are in [`scripts/README.md`](scripts/README.md).

## How the pictures are made

- **Heartbeat Bloom** (16s): polar petal masks, luminous veins, a heartbeat envelope, planar reflection, bloom, and ACES tone mapping.
- **Midnight Rain** (12s): hashed city bokeh, sliding raindrops that wrap on whole trips, refraction from the drop height field, ripples, and drifting fireflies.
- **Aurora Lanterns** (16s): noise-driven aurora ribbons, a mountain silhouette, frozen-lake reflection, and lanterns that rise from one spark and fold back into it.

Shared runtime: `js/engine.js` draws the scene to a framebuffer, extracts brights, blurs them, and composites with filmic tone mapping.

## License

MIT © 2026 Taimoor Asghar. See [LICENSE](LICENSE).
