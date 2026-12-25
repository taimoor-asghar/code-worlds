// Midnight Rain — night window, warm bokeh, sliding drops, ripples, fireflies.
// Each drop travels an integer number of screen wraps, so uProgress 0 and 1 match.

uniform vec2 uResolution;
uniform float uProgress;

out vec4 fragColor;

vec3 fireflies(vec2 uv, float t) {
  vec3 acc = vec3(0.0);
  float ax = uResolution.x / min(uResolution.x, uResolution.y);
  float ay = uResolution.y / min(uResolution.x, uResolution.y);
  for (int i = 0; i < 11; i++) {
    float fi = float(i);
    vec2 h = hash22(vec2(fi, 19.0));
    float turns = 1.0 + floor(h.x * 2.0);
    float a = t * TAU * turns + h.y * TAU;
    vec2 home = vec2(mix(-ax * 0.4, ax * 0.4, h.x), mix(-ay * 0.34, ay * 0.3, h.y));
    vec2 pos = home + vec2(0.05 * cos(a), 0.032 * sin(a));
    float d = length(uv - pos);
    float blink = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(t * TAU * (2.0 + floor(h.y * 2.0)) + fi), 2.0);
    acc += vec3(1.0, 0.94, 0.5) * exp(-d * d * 5200.0) * blink * 3.1;
    acc += vec3(1.0, 0.64, 0.14) * exp(-d * d * 780.0) * blink * 1.35;
    acc += vec3(1.0, 0.4, 0.06) * exp(-d * d * 140.0) * blink * 0.32;
  }
  return acc;
}

vec3 bokehField(vec2 uv, float t) {
  vec3 col = vec3(0.006, 0.009, 0.024);
  col += vec3(0.03, 0.018, 0.05) * (uv.y * 0.28 + 0.5);
  col += vec3(0.014, 0.016, 0.028) * fbm(uv * 1.5 + vec2(sin(t * TAU), cos(t * TAU)) * 0.06);

  vec2 grid = abs(fract(uv * vec2(4.2, 6.4) + vec2(0.08, 0.02)) - 0.5);
  float pane = smoothstep(0.47, 0.42, max(grid.x, grid.y));
  col += vec3(0.04, 0.032, 0.024) * pane * 0.18;

  for (int i = 0; i < 36; i++) {
    float fi = float(i);
    vec3 h = hash32(vec2(fi, 8.2));
    float ax = uResolution.x / min(uResolution.x, uResolution.y);
    float ay = uResolution.y / min(uResolution.x, uResolution.y);
    vec2 pos = vec2((h.x - 0.5) * ax * 1.05, (h.y - 0.5) * ay * 1.05);
    float turns = 1.0 + floor(h.z * 2.0);
    pos.x += 0.014 * sin(t * TAU * turns + fi);
    pos.y += 0.009 * cos(t * TAU + fi * 0.7);
    float size = mix(0.04, 0.17, pow(h.z, 0.9));
    float d = length(uv - pos);
    float disc = smoothstep(size, size * 0.22, d);
    float halo = exp(-d * d / (size * size * 1.7));
    vec3 tint;
    if (h.z < 0.38) tint = vec3(1.0, 0.48, 0.12);
    else if (h.z < 0.66) tint = vec3(1.0, 0.74, 0.3);
    else if (h.z < 0.84) tint = vec3(0.38, 0.62, 1.0);
    else tint = vec3(1.0, 0.3, 0.44);
    float flicker = 0.9 + 0.1 * sin(t * TAU * (2.0 + floor(h.x * 2.0)) + fi);
    col += tint * (disc * 0.2 + halo * 0.72) * flicker * mix(0.42, 1.0, h.y);
  }
  return col;
}

// Local drop space: +y is up. Slightly taller than wide, with a fuller lower bulb.
float dropHeight(vec2 d, vec2 rad) {
  vec2 p = d;
  p.y -= rad.y * 0.08;
  float belly = mix(1.08, 0.92, saturate(p.y / max(rad.y, 1e-4) * 0.5 + 0.5));
  p.x /= belly;
  float r = length(p / rad);
  float dome = sqrt(max(1.0 - r * r, 0.0));
  return dome * smoothstep(1.02, 0.92, r);
}

void addDrop(inout float h, inout vec2 n, vec2 d, vec2 rad, float weight) {
  float drop = dropHeight(d, rad);
  if (drop > 0.002) {
    float hx = dropHeight(d + vec2(0.002, 0.0), rad) - dropHeight(d - vec2(0.002, 0.0), rad);
    float hy = dropHeight(d + vec2(0.0, 0.002), rad) - dropHeight(d - vec2(0.0, 0.002), rad);
    if (drop >= h) {
      h = drop;
      n = vec2(-hx, -hy) * 18.0 * weight;
    }
  }
  // short wet trail above the drop
  float trail = smoothstep(rad.x * 0.42, 0.0, abs(d.x)) *
                smoothstep(0.0, rad.y * 0.15, d.y) *
                smoothstep(rad.y * 2.8, rad.y * 0.85, d.y);
  if (trail > 0.02 && drop < 0.15) {
    h = max(h, trail * 0.34);
    n += vec2(sign(d.x + 1e-4) * trail * 0.16, trail * 0.04);
  }
}

float dropField(vec2 uv, float t, out vec2 n) {
  float h = 0.0;
  n = vec2(0.0);
  float ax = uResolution.x / min(uResolution.x, uResolution.y);
  float ay = uResolution.y / min(uResolution.x, uResolution.y);

  // Columns keep the glass evenly wet in both landscape and portrait.
  for (int i = 0; i < 16; i++) {
    float fi = float(i);
    for (int k = 0; k < 3; k++) {
      float fk = float(k);
      vec3 rnd = hash32(vec2(fi, 3.7 + fk * 4.1));
      float speed = 1.0 + floor(rnd.z * 2.0);
      float x = mix(-ax * 0.46, ax * 0.46, (fi + 0.5) / 16.0);
      x += (rnd.x - 0.5) * 0.04;
      x += 0.004 * sin(t * TAU * speed + fi + fk);
      float u = fract(rnd.y + fk / 3.0 - t * speed);
      float y = mix(-ay * 0.58, ay * 0.58, u);
      float fade = smoothstep(0.0, 0.035, u) * smoothstep(1.0, 0.965, u);
      float scale = mix(0.72, 1.35, rnd.z);
      vec2 rad = vec2(0.024, 0.03) * scale;
      float before = h;
      vec2 nBefore = n;
      addDrop(h, n, uv - vec2(x, y), rad, 1.05 + 0.2 * rnd.z);
      h = mix(before, h, fade);
      n = mix(nBefore, n, fade);
    }
  }

  for (int i = 0; i < 40; i++) {
    float fi = float(i);
    vec3 rnd = hash32(vec2(fi, 9.4));
    float speed = 1.0 + floor(rnd.x * 2.0);
    float x = mix(-ax * 0.48, ax * 0.48, rnd.y);
    float u = fract(rnd.z - t * speed);
    float y = mix(-ay * 0.56, ay * 0.56, u);
    float fade = smoothstep(0.0, 0.03, u) * smoothstep(1.0, 0.97, u);
    vec2 rad = vec2(0.011, 0.015) * mix(0.8, 1.35, rnd.x);
    float before = h;
    vec2 nBefore = n;
    addDrop(h, n, uv - vec2(x, y), rad, 0.85);
    h = mix(before, h, fade);
    n = mix(nBefore, n, fade);
  }

  for (int i = 0; i < 36; i++) {
    float fi = float(i);
    vec2 pos = hash22(vec2(fi, 2.4)) * vec2(ax * 0.96, ay * 0.96) - vec2(ax * 0.48, ay * 0.48);
    float r = mix(0.005, 0.013, hash11(fi + 4.0));
    vec2 d = uv - pos;
    float drop = smoothstep(r, r * 0.15, length(d));
    if (drop > h * 0.65) {
      h = max(h, drop * 0.8);
      n += normalize(d + 1e-4) * drop * 0.7;
    }
  }
  return h;
}

float ripples(vec2 uv, float t) {
  float acc = 0.0;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    vec2 h = hash22(vec2(fi, 11.0));
    float ax = uResolution.x / min(uResolution.x, uResolution.y);
    float ay = uResolution.y / min(uResolution.x, uResolution.y);
    vec2 c = vec2((h.x - 0.5) * ax * 0.7, (h.y - 0.5) * ay * 0.7);
    float life = fract(t * (1.0 + floor(h.x * 2.0)) + h.y);
    float rad = life * 0.16;
    float d = length(uv - c);
    acc += exp(-pow((d - rad) * 90.0, 2.0)) * (1.0 - life);
    acc += exp(-pow((d - rad * 0.52) * 100.0, 2.0)) * (1.0 - life) * 0.35;
  }
  return acc;
}

void main() {
  vec2 uv = aspectUv(gl_FragCoord.xy, uResolution);
  float t = fract(uProgress);

  vec2 n;
  float h = dropField(uv, t, n);
  float rip = ripples(uv, t);
  h += rip * 0.12;
  n += vec2(rip * 0.14, rip * 0.06);

  vec3 soft = bokehField(uv, t);
  float inside = smoothstep(0.04, 0.42, h);
  vec2 warp = n * 0.12;
  vec3 warped = bokehField(uv - warp, t);
  vec3 col = mix(soft, warped * 1.28, inside);

  float rim = smoothstep(0.02, 0.18, h) * (1.0 - smoothstep(0.55, 0.95, h));
  vec3 n3 = normalize(vec3(n, 0.55));
  vec3 light = normalize(vec3(-0.4, 0.75, 0.7));
  float spec = pow(saturate(dot(n3, light)), 36.0);
  float fres = pow(1.0 - saturate(n3.z), 2.4);
  col += vec3(0.78, 0.9, 1.0) * rim * 0.22;
  col += vec3(1.0, 0.98, 0.94) * spec * inside * 1.15;
  col += vec3(0.65, 0.82, 1.0) * fres * inside * 0.12;
  col *= mix(1.0, 0.9, inside * (1.0 - h));

  float vign = smoothstep(1.3, 0.38, length(uv * vec2(0.84, 1.0)));
  col *= mix(0.32, 1.0, vign);
  col = mix(col, col * vec3(0.78, 0.9, 1.06), 0.18);

  float ax = uResolution.x / min(uResolution.x, uResolution.y);
  float ay = uResolution.y / min(uResolution.x, uResolution.y);
  vec2 border = abs(uv);
  float frame = smoothstep(ax * 0.995, ax * 0.9, border.x) * smoothstep(ay * 0.995, ay * 0.9, border.y);
  col *= mix(0.28, 1.0, frame);
  float mullion = smoothstep(0.01, 0.0, abs(uv.x)) + smoothstep(0.01, 0.0, abs(uv.y));
  col *= 1.0 - 0.42 * saturate(mullion) * frame;
  col += vec3(0.04, 0.035, 0.03) * (1.0 - frame) * 0.4;
  col += fireflies(uv, t) * frame;

  fragColor = vec4(col, 1.0);
}
