// Heartbeat Bloom — one spark keeps time, opens into a glass flower, and returns.
// Every motion is an integer cycle of uProgress in [0, 1].

uniform vec2 uResolution;
uniform float uProgress;

out vec4 fragColor;

float heartbeat(float p) {
  float t = fract(p * 8.0);
  float lub = exp(-pow((t - 0.08) * 28.0, 2.0));
  float dub = 0.62 * exp(-pow((t - 0.26) * 32.0, 2.0));
  return lub + dub;
}

vec2 loopDrift(float p, float turns, float radius) {
  float a = p * TAU * turns;
  return vec2(cos(a), sin(a)) * radius;
}

float petalMask(vec2 p, float ang, float len, float wid, out float along, out float across, out vec2 q) {
  q = rot(-ang) * p;
  along = q.y / max(len, 1e-4);
  float t = saturate(along);
  float belly = pow(max(sin(pow(t, 0.78) * PI), 0.0), 0.58);
  float halfW = wid * belly * mix(0.28, 1.0, smoothstep(0.0, 0.18, t));
  across = abs(q.x) / max(halfW, 1e-4);
  float body = smoothstep(1.04, 0.78, across);
  float rooted = smoothstep(-0.02, 0.05, along) * smoothstep(1.02, 0.90, along);
  return body * rooted;
}

vec3 paintPetal(vec2 p, float ang, float len, float wid, vec3 tint, float pulse, float open) {
  float along, across;
  vec2 q;
  float mask = petalMask(p, ang, len, wid, along, across, q);
  if (mask < 0.002) return vec3(0.0);

  float t = saturate(along);
  float rim = smoothstep(0.55, 1.0, across);
  float tip = smoothstep(0.62, 1.0, t);
  float base = 1.0 - smoothstep(0.0, 0.28, t);

  float midrib = exp(-q.x * q.x * 1400.0) * smoothstep(0.06, 0.18, t) * smoothstep(0.98, 0.72, t);
  float branches = 0.0;
  for (int i = 0; i < 5; i++) {
    float y0 = 0.22 + float(i) * 0.13;
    float side = (i % 2 == 0) ? 1.0 : -1.0;
    vec2 b = q - vec2(0.0, y0 * len);
    b = rot(side * 0.85) * b;
    float reach = wid * 0.72;
    branches += exp(-b.x * b.x * 4200.0) * smoothstep(0.0, 0.01, b.y) * smoothstep(reach, reach * 0.2, b.y);
  }
  float veins = saturate(midrib * 1.25 + branches);

  vec3 deep = tint * vec3(0.18, 0.28, 0.34);
  vec3 glass = mix(deep, tint * 0.85 + vec3(0.05, 0.08, 0.10), 0.35 + 0.4 * t);
  glass = mix(glass, tint * 1.15 + vec3(0.18, 0.22, 0.16), tip * 0.55);
  glass += tint * (1.0 - rim) * 0.08;
  glass += vec3(0.78, 1.0, 1.05) * veins * (1.15 + 0.7 * pulse);
  glass += mix(tint, vec3(0.85, 1.0, 1.0), 0.45) * rim * 0.55;
  glass *= 0.55 + 0.35 * open;
  glass *= 1.0 - base * 0.25;

  float alpha = mask * mix(0.38, 0.82, rim * 0.65 + tip * 0.25);
  return glass * alpha;
}

vec3 flower(vec2 p, float open, float pulse, float t) {
  vec3 col = vec3(0.0);
  float unfold = mix(0.08, 1.0, open);
  float breath = 1.0 + 0.035 * pulse;

  float sway = 0.04 * sin(t * TAU);
  for (int i = 0; i < 7; i++) {
    float ang = float(i) * TAU / 7.0 + 0.08 + sway;
    col += paintPetal(p / breath, ang, 0.40 * unfold, 0.092 * mix(0.42, 1.0, open), vec3(0.18, 0.78, 0.86), pulse, open);
  }
  for (int i = 0; i < 5; i++) {
    float ang = 0.42 + float(i) * TAU / 5.0 - sway * 0.7;
    col += paintPetal(p / breath, ang, 0.27 * unfold, 0.078 * mix(0.45, 1.0, open), vec3(0.62, 0.32, 0.92), pulse, open) * 0.92;
  }
  for (int i = 0; i < 5; i++) {
    float ang = 0.18 + float(i) * TAU / 5.0 + sway * 0.5;
    col += paintPetal(p / breath, ang, 0.16 * unfold, 0.062 * mix(0.5, 1.0, open), vec3(0.98, 0.48, 0.38), pulse, open) * 0.88;
  }

  float r2 = dot(p, p);
  col += vec3(1.0, 0.68, 0.34) * exp(-r2 * 2200.0) * open * (0.28 + 0.32 * pulse);
  col += vec3(1.0, 0.4, 0.52) * exp(-r2 * 280.0) * open * 0.08;
  col += vec3(0.22, 0.62, 0.78) * exp(-r2 * 56.0) * open * 0.03;
  return col;
}

vec3 spark(vec2 p, float pulse, float amount) {
  float r = length(p);
  float core = exp(-r * r * 14000.0);
  float halo = exp(-r * 36.0);
  float ring = exp(-pow((r - 0.018 - 0.007 * pulse) * 90.0, 2.0));
  vec3 col = vec3(1.0, 0.97, 0.9) * core * 2.4;
  col += vec3(0.45, 0.9, 1.0) * halo * (0.55 + 0.55 * pulse);
  col += vec3(1.0, 0.62, 0.82) * ring * 0.28;
  return col * amount;
}

vec3 grains(vec2 p, float t, float open) {
  vec3 acc = vec3(0.0);
  for (int i = 0; i < 36; i++) {
    float fi = float(i);
    vec2 h = hash22(vec2(fi, 4.2));
    float turns = 1.0 + floor(h.y * 2.0);
    float ang = h.x * TAU + t * TAU * turns;
    float rad = mix(0.08, 0.46, h.y) * mix(0.22, 1.0, open);
    vec2 gp = vec2(cos(ang), sin(ang) * 0.9) * rad;
    gp += 0.012 * vec2(sin(t * TAU * 2.0 + fi), cos(t * TAU * 3.0 + fi));
    float d = length(p - gp);
    float tw = 0.45 + 0.55 * (0.5 + 0.5 * sin(t * TAU * 4.0 + fi * 1.7));
    acc += vec3(0.78, 0.98, 1.0) * exp(-d * d * 9000.0) * tw;
    acc += vec3(0.3, 0.7, 0.95) * exp(-d * d * 1400.0) * tw * 0.18;
  }
  return acc * open;
}

vec3 sceneAt(vec2 uv, float p) {
  float pulse = heartbeat(p);
  float open = envelope(p, 0.04, 0.30, 0.70, 0.96);
  float sparkAmt = mix(1.0, 0.0, smoother(0.08, 0.24, p)) + smoother(0.80, 0.97, p);
  sparkAmt = saturate(sparkAmt);

  vec2 drift = loopDrift(p, 1.0, 0.18);
  vec3 col = vec3(0.004, 0.007, 0.014);
  col += vec3(0.01, 0.028, 0.04) * fbm(uv * 2.4 + drift);
  col += vec3(0.012, 0.008, 0.022) * (0.35 + 0.65 * uv.y);

  vec2 fp = uv - vec2(0.0, 0.10);
  col += flower(fp, open, pulse, p);
  col += grains(fp, p, open);
  col += spark(fp, pulse, sparkAmt);

  float mist = fbm(uv * 3.4 + loopDrift(p, 1.0, 0.22));
  col += vec3(0.03, 0.09, 0.11) * mist * 0.06 * open;
  return col;
}

void main() {
  vec2 uv = aspectUv(gl_FragCoord.xy, uResolution);
  float p = fract(uProgress);
  float pulse = heartbeat(p);
  float open = envelope(p, 0.04, 0.30, 0.70, 0.96);

  float horizon = -0.16;
  vec3 col;

  if (uv.y > horizon) {
    col = sceneAt(uv, p);
  } else {
    float depth = saturate((horizon - uv.y) / 0.72);
    vec2 ruv = vec2(uv.x, horizon - (uv.y - horizon));
    float rad = length(uv - vec2(0.0, horizon));
    float ripple = sin(rad * 42.0 - p * TAU * 4.0) * exp(-rad * 3.2) * (0.008 + 0.01 * pulse);
    ripple += sin(rad * 68.0 - p * TAU * 6.0) * exp(-rad * 4.6) * 0.004;
    ruv.x += ripple;
    ruv.y += ripple * 0.4;
    vec3 refl = sceneAt(ruv, p);
    vec3 water = vec3(0.003, 0.007, 0.014);
    water += vec3(0.01, 0.03, 0.04) * fbm(uv * 8.0 + loopDrift(p, 1.0, 0.35)) * 0.55;
    float fres = pow(1.0 - depth, 1.15);
    col = mix(water, refl * vec3(0.62, 0.8, 0.9), 0.38 + 0.52 * fres);
    col *= mix(0.62, 1.0, fres);

    float ringR = length(vec2(uv.x, (uv.y - horizon) * 1.65));
    float rings = 0.0;
    for (int k = 0; k < 3; k++) {
      float phase = fract(p * 8.0 + float(k) * 0.11);
      float rr = phase * 0.7;
      rings += exp(-pow((ringR - rr) * 56.0, 2.0)) * (1.0 - phase);
    }
    col += vec3(0.32, 0.82, 0.98) * rings * 0.16 * (0.35 + 0.65 * pulse) * (0.25 + 0.75 * open);
  }

  col += vec3(0.12, 0.4, 0.48) * exp(-abs(uv.y - horizon) * 46.0) * 0.1 * (0.4 + open);
  fragColor = vec4(col, 1.0);
}
