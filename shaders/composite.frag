#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uScene;
uniform sampler2D uBloom;
uniform vec2 uResolution;
uniform float uBloomStrength;
uniform float uExposure;
uniform float uVignette;
uniform float uProgress;
out vec4 fragColor;

vec3 aces(vec3 x) {
  const float a = 2.51;
  const float b = 0.03;
  const float c = 2.43;
  const float d = 0.59;
  const float e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

void main() {
  vec3 scene = texture(uScene, vUv).rgb;
  vec3 bloom = texture(uBloom, vUv).rgb;
  vec3 hdr = scene + bloom * uBloomStrength;
  hdr *= uExposure;
  vec3 col = aces(hdr);

  vec2 uv = vUv * 2.0 - 1.0;
  uv.x *= uResolution.x / max(uResolution.y, 1.0);
  float vig = smoothstep(1.55, 0.35, length(uv));
  col *= mix(1.0, vig, uVignette);

  float phase = sin(uProgress * 6.28318530718);
  float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233)) + phase * 19.19) * 43758.5453);
  col += (grain - 0.5) * 0.016;

  fragColor = vec4(col, 1.0);
}
