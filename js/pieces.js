export const PIECES = [
  {
    id: "heartbeat-bloom",
    title: "Heartbeat Bloom",
    line: "A spark keeps time, opens into a glass flower, and remembers how to be small.",
    duration: 16,
    bloom: 0.36,
    exposure: 0.94,
    vignette: 0.44,
    threshold: 0.64,
    peak: 0.46,
    folder: "pieces/heartbeat-bloom",
    preview: "gallery/heartbeat-bloom.png",
    how: [
      "Time is a single looping coordinate, uProgress in [0, 1]. Every motion — heartbeat, petal unfold, grain drift, ripple phase — is an integer number of cycles of that coordinate, so frame 0 and the last frame meet.",
      "The flower is three polar layers of teardrop petals. Each petal is a rotated local mask whose width follows a sine belly; luminous veins are thin Gaussians along the midrib and a few side branches.",
      "A subsurface-style tint brightens petal tips and softens the edges, then a half-resolution bright-pass and separable blur add emissive bloom. The lower half of the frame mirrors the scene across a horizon, with ripple offsets driven by the same heartbeat.",
      "Color is authored in linear HDR and mapped with the ACES filmic curve so the spark stays hot without clipping the petals into flat white.",
    ],
  },
  {
    id: "midnight-rain",
    title: "Midnight Rain",
    line: "Warm city lights swim behind glass while rain writes slow, bright paths downward.",
    duration: 12,
    bloom: 0.38,
    exposure: 0.98,
    vignette: 0.5,
    threshold: 0.68,
    peak: 0.38,
    folder: "pieces/midnight-rain",
    preview: "gallery/midnight-rain.png",
    how: [
      "The city is not a photograph. Dozens of hashed discs with soft falloff become out-of-focus bokeh; a faint window grid sits behind them so the night still has architecture.",
      "Each raindrop is a small height field that slides downward and wraps after an integer number of trips. The trail above it is the wet path it just left. That height is turned into a fake normal, and the city is sampled along the normal so the lights bend inside the glass.",
      "Soft concentric ripples are expanding rings with a lifetime that wraps with uProgress. Warm fireflies follow closed Lissajous paths with integer frequencies, so they return home when the loop does.",
      "The glass is graded cool, the bokeh stays warm, and bloom lifts only the brightest droplets and lamps.",
    ],
  },
  {
    id: "aurora-lanterns",
    title: "Aurora Lanterns",
    line: "Northern lights fold over snow, and paper lanterns rise from one warm spark.",
    duration: 16,
    bloom: 0.34,
    exposure: 0.98,
    vignette: 0.38,
    threshold: 0.62,
    peak: 0.5,
    folder: "pieces/aurora-lanterns",
    preview: "gallery/aurora-lanterns.png",
    how: [
      "The sky is a vertical night gradient plus hashed stars. Aurora ribbons are stacked bands whose centerlines wander with fractal noise; each band is a Gaussian in y, tinted from green through cyan into a little violet.",
      "Mountains are overlapping peaks with a snow cap and a darker rock face. The frozen lake mirrors the sky across a shoreline, then distorts the reflection with looping ice noise so the lights shimmer instead of photocopying.",
      "A single spark waits on the ice. As the envelope opens, hashed lanterns interpolate from that spark to drifting targets, each a small signed-distance paper body with a warm core and a falling ember. The envelope closes and every lantern folds back into the spark.",
      "Snow, aurora drift, and lantern sway all complete whole cycles across the 16-second loop.",
    ],
  },
];

export function pieceById(id) {
  return PIECES.find((p) => p.id === id) || null;
}
