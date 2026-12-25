// Aurora Lanterns — northern lights over snow peaks and a frozen lake.
// Lanterns rise from one spark and fold back into it. All drift is looped.

uniform vec2 uResolution;
uniform float uProgress;

out vec4 fragColor;

float peak(float x, float c, float w, float h) {
  float d = abs(x - c) / w;
  return h * exp(-d * d * 1.6);
}

float mountain(float x, float lift) {
  float h = -0.015 + lift;
  h += peak(x, -0.58, 0.16, 0.16);
  h += peak(x, -0.30, 0.12, 0.26);
  h += peak(x, -0.02, 0.18, 0.12);
  h += peak(x, 0.28, 0.11, 0.30);
  h += peak(x, 0.55, 0.15, 0.18);
  h += 0.035 * pow(abs(sin(x * 7.4 + 0.6 + lift)), 2.4);
  h += 0.016 * fbm(vec2(x * 3.6 + lift * 4.0, 1.8));
  return h;
}

vec3 aurora(vec2 uv, float t) {
  vec3 col = vec3(0.0);
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float phase = t * TAU * (1.0 + fi * 0.0);
    float n = fbm(vec2(uv.x * (1.3 + fi * 0.2) + sin(phase + fi) * 0.4, fi * 1.8 + cos(phase) * 0.2));
    float y0 = 0.18 + fi * 0.05;
    float wander = 0.11 * (n - 0.5) * 2.0;
    float y = uv.y - y0 - wander;
    float ribbon = exp(-y * y * (95.0 + fi * 16.0));
    float rays = pow(0.5 + 0.5 * sin(uv.x * (26.0 + fi * 3.5) + n * 10.0 + t * TAU * (1.0 + fi)), 2.4);
    float curtain = 0.15 + 0.85 * rays;
    float tall = exp(-max(y, 0.0) * (1.8 + fi * 0.15)) * smoothstep(-0.22, 0.03, y);
    float fade = smoothstep(0.04, 0.14, uv.y) * smoothstep(0.82, 0.3, uv.y);
    vec3 tint = mix(vec3(0.1, 1.0, 0.42), vec3(0.22, 0.72, 1.0), fi / 4.0);
    tint = mix(tint, vec3(0.72, 0.28, 0.95), 0.12 + 0.25 * n);
    col += tint * (ribbon * 1.55 + tall * 0.7) * curtain * fade * (0.85 - fi * 0.09);
  }
  return col;
}

vec3 stars(vec2 uv, float t) {
  vec3 acc = vec3(0.0);
  for (int layer = 0; layer < 2; layer++) {
    float sc = layer == 0 ? 36.0 : 64.0;
    vec2 gv = uv * sc;
    vec2 id = floor(gv);
    vec2 f = fract(gv) - 0.5;
    float h = hash21(id + float(layer) * 17.0);
    float thresh = layer == 0 ? 0.935 : 0.965;
    if (h > thresh) {
      float tw = 0.4 + 0.6 * (0.5 + 0.5 * sin(t * TAU * (1.0 + floor(h * 4.0)) + h * 24.0));
      acc += vec3(0.9, 0.94, 1.0) * exp(-dot(f, f) * 110.0) * tw * (layer == 0 ? 0.95 : 0.42);
    }
  }
  return acc;
}

float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

float lanternSdf(vec2 p, float s) {
  p /= max(s, 1e-4);
  float body = sdRoundBox(p, vec2(0.30, 0.42), 0.14);
  float cap = sdRoundBox(p - vec2(0.0, 0.50), vec2(0.15, 0.035), 0.018);
  float base = sdRoundBox(p + vec2(0.0, 0.50), vec2(0.13, 0.03), 0.016);
  float hook = length(p - vec2(0.0, 0.60)) - 0.035;
  return min(body, min(cap, min(base, hook)));
}

vec4 lanterns(vec2 uv, float t, float open) {
  vec3 acc = vec3(0.0);
  float alpha = 0.0;
  vec2 sparkPos = vec2(0.0, -0.03);
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    vec2 h = hash22(vec2(fi, 5.5));
    float delay = h.x * 0.14;
    float local = smoother(0.0, 1.0, saturate((open - delay) / max(1.0 - delay, 1e-3)));
    float rise = local * (0.14 + 0.1 * h.y);
    vec2 target = vec2(mix(-0.4, 0.4, fract(h.x * 2.7 + 0.2)), 0.16 + rise);
    target.x += 0.02 * sin(t * TAU * (1.0 + floor(h.y * 2.0)) + fi);
    target.y += 0.014 * sin(t * TAU * 2.0 + fi * 1.3);
    vec2 pos = mix(sparkPos, target, local);
    float s = mix(0.012, 0.105 + 0.018 * h.y, local);
    vec2 lp = uv - pos;
    float d = lanternSdf(lp, s);
    float body = smoothstep(0.01, -0.004, d);
    float glow = exp(-max(d, 0.0) * 18.0);
    float flicker = 0.9 + 0.1 * sin(t * TAU * 3.0 + fi * 1.7);

    vec2 q = lp / max(s, 1e-4);
    float ribs = 0.7 + 0.3 * pow(abs(cos(q.x * 9.0)), 0.55);
    float bands = 0.82 + 0.18 * pow(abs(sin(q.y * 7.0)), 0.8);
    float edge = smoothstep(0.0, 0.12, -d / max(s, 1e-4));
    float core = exp(-dot(q * vec2(1.35, 0.95), q * vec2(1.35, 0.95)) * 3.4);
    float flame = exp(-dot((q - vec2(0.0, -0.08)) * vec2(2.4, 1.6), (q - vec2(0.0, -0.08)) * vec2(2.4, 1.6)) * 7.0);
    vec3 paper = mix(vec3(0.95, 0.28, 0.04), vec3(1.0, 0.62, 0.16), 0.28 + 0.4 * h.y);
    paper *= ribs * bands;
    paper = mix(paper * 0.42, paper, edge);
    paper += vec3(1.0, 0.72, 0.28) * core * 0.7;
    paper += vec3(1.0, 0.9, 0.55) * flame * 0.85;
    float rim = smoothstep(0.02, 0.002, abs(d));

    float a = body * local;
    acc = mix(acc, paper * flicker, a * (1.0 - alpha * 0.28));
    alpha = max(alpha, max(a, glow * local * 0.42));
    acc += vec3(0.55, 0.18, 0.04) * rim * local;
    acc += vec3(1.0, 0.46, 0.1) * glow * 0.28 * flicker * local;

    float emberLife = fract(t * 2.0 + h.y);
    vec2 ep = pos + vec2(0.012 * sin(t * TAU * 2.0 + fi), -s * 1.35 - 0.05 * emberLife);
    acc += vec3(1.0, 0.42, 0.08) * exp(-length(uv - ep) * 160.0) * 0.7 * local * (1.0 - emberLife);
  }
  return vec4(acc, alpha);
}

vec3 sky(vec2 uv, float t, float open) {
  vec3 col = mix(vec3(0.003, 0.006, 0.02), vec3(0.012, 0.024, 0.06), saturate(uv.y * 0.85 + 0.3));
  col += stars(uv, t);
  col += aurora(uv, t);

  float farH = mountain(uv.x, 0.035);
  float farM = smoothstep(farH + 0.003, farH - 0.002, uv.y);
  vec3 farRock = vec3(0.02, 0.03, 0.05);
  float farSnow = smoothstep(farH - 0.03, farH - 0.004, uv.y);
  farRock = mix(farRock, vec3(0.28, 0.36, 0.46), farSnow * 0.7);
  col = mix(col, farRock, farM);

  float mh = mountain(uv.x, 0.0);
  float m = smoothstep(mh + 0.0025, mh - 0.002, uv.y);
  float face = saturate((mh - uv.y) / 0.16);
  vec3 rock = mix(vec3(0.09, 0.12, 0.17), vec3(0.03, 0.04, 0.065), face);
  float snow = smoothstep(0.042, 0.006, mh - uv.y) * smoothstep(-0.02, 0.05, mh);
  rock = mix(rock, vec3(0.8, 0.88, 0.95), snow);
  rock += aurora(uv, t) * (1.0 - face) * 0.16;
  float shade = 0.75 + 0.25 * sin(uv.x * 9.0);
  rock *= mix(0.82, 1.05, shade * (1.0 - snow));
  col = mix(col, rock, m);

  float pulse = 0.72 + 0.28 * sin(t * TAU * 2.0);
  vec2 sp = uv - vec2(0.0, -0.03);
  float sparkAmt = 1.0 - smoother(0.03, 0.2, t) * (1.0 - smoother(0.82, 0.98, t));
  sparkAmt = mix(sparkAmt, 1.0 - open, 0.55);
  col += vec3(1.0, 0.78, 0.42) * exp(-dot(sp, sp) * 5200.0) * 2.4 * sparkAmt * pulse;
  col += vec3(1.0, 0.5, 0.16) * exp(-length(sp) * 20.0) * 0.7 * sparkAmt;
  vec4 lamps = lanterns(uv, t, open);
  col = mix(col, lamps.rgb, lamps.a);
  col += lamps.rgb * lamps.a * 0.15;

  float ax = uResolution.x / min(uResolution.x, uResolution.y);
  float ay = uResolution.y / min(uResolution.x, uResolution.y);
  for (int i = 0; i < 48; i++) {
    float fi = float(i);
    vec2 h = hash22(vec2(fi, 7.7));
    float turns = 1.0 + floor(h.x * 2.0);
    float y = mix(-ay * 0.7, ay * 0.95, fract(h.y - t * turns));
    float x = mix(-ax * 0.98, ax * 0.98, h.x) + 0.02 * sin(t * TAU * turns + fi);
    float flake = exp(-length(uv - vec2(x, y)) * 240.0);
    col += vec3(0.9, 0.95, 1.0) * flake * 0.62;
  }
  return col;
}

void main() {
  vec2 uv = aspectUv(gl_FragCoord.xy, uResolution);
  float t = fract(uProgress);
  float open = envelope(t, 0.04, 0.26, 0.76, 0.97);

  float lake = -0.09;
  vec3 col;
  if (uv.y > lake) {
    col = sky(uv, t, open);
  } else {
    vec2 ruv = vec2(uv.x, lake - (uv.y - lake));
    float ice = fbm(uv * 8.0 + vec2(sin(t * TAU) * 0.18, cos(t * TAU) * 0.1));
    ruv.x += (ice - 0.5) * 0.016;
    ruv.y += (fbm(uv * 11.0 + vec2(cos(t * TAU), sin(t * TAU)) * 0.12) - 0.5) * 0.008;
    vec3 refl = sky(ruv, t, open);
    float depth = saturate((lake - uv.y) / 0.55);
    vec3 iceCol = vec3(0.012, 0.02, 0.034);
    iceCol += vec3(0.06, 0.1, 0.14) * ice * 0.45;
    float fres = pow(1.0 - depth, 0.75);
    col = mix(iceCol, refl * vec3(0.78, 0.88, 0.98), 0.5 + 0.38 * fres);
    col *= mix(0.9, 1.05, 1.0 - depth * 0.3);
    col += vec3(0.16, 0.42, 0.4) * exp(-abs(uv.y - lake) * 48.0) * 0.2;
    float crack = smoothstep(0.66, 0.82, fbm(uv * 18.0));
    col += vec3(0.28, 0.42, 0.5) * crack * 0.05 * (1.0 - depth);
  }

  fragColor = vec4(col, 1.0);
}
