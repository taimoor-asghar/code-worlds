#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uDirection;
out vec4 fragColor;
void main() {
  vec2 texel = uDirection;
  vec3 c = texture(uTex, vUv).rgb * 0.227027;
  c += texture(uTex, vUv + texel * 1.384615).rgb * 0.316216;
  c += texture(uTex, vUv - texel * 1.384615).rgb * 0.316216;
  c += texture(uTex, vUv + texel * 3.230769).rgb * 0.070270;
  c += texture(uTex, vUv - texel * 3.230769).rgb * 0.070270;
  fragColor = vec4(c, 1.0);
}
