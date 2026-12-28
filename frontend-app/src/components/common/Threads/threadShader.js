// Shader của ThreadCanvas. Toạ độ tính bằng px CSS để khớp với nhãn HTML đặt chồng lên.
// Hình A: chùm sợi xoè ở hai đầu, bện lại ở điểm thắt. Hình B: 5 bó sợi nối từng hàng bên trái với một hàng bên phải.
export const VERTEX = `#version 300 es
precision highp float;
in vec2 aStrip;   // x: vị trí dọc sợi 0..1, y: mép -1/+1
in vec4 aSeed;    // pha, bán kính, tần số sóng, độ dày
in float aGroup;  // bó 0..4 ở hình B
uniform vec2 uSize;
uniform float uTime, uGrow, uRows, uTwist, uTight;
uniform vec2 uPinch;      // điểm thắt (px)
uniform vec4 uFan;        // bán kính trái, bán kính phải, tâm y trái, tâm y phải (px)
uniform vec4 uGrid;       // x trái, x phải, y hàng đầu, khoảng cách hàng (px)
uniform float uLink[5];
uniform float uWidth;
out float vEdge; out float vTone; out float vAlpha;
const float TAU = 6.2831853;
const float RIGHT[5] = float[5](1., 3., 0., 2., 4.);

vec3 fan(float t) {
  float x = mix(-0.05, 1.05, t) * uSize.x;
  float d = x - uPinch.x;
  float left = step(d, 0.);
  float k = abs(d) / mix(uSize.x - uPinch.x, uPinch.x, left);
  float open = pow(k, 1.55) * (1. - uTight);
  float r = 5. + mix(uFan.y, uFan.x, left) * open;
  float axis = mix(uPinch.y, mix(uFan.w, uFan.z, left), pow(k, 1.7) * (1. - uTight * .8));
  float ph = aSeed.x * TAU + uTwist * atan(d / uSize.x * 7.) + uTime * .16;
  float rad = mix(.3, 1., sqrt(aSeed.y));
  float wave = sin(x * .005 * (1. + aSeed.z) + uTime * (.5 + aSeed.w * .4) + aSeed.z * TAU) * 16. * open;
  return vec3(x, axis + r * rad * sin(ph) + wave, cos(ph));
}
vec3 rows(float t) {
  int g = int(aGroup);
  // Đầu còn buông thì mỗi sợi dài ngắn khác nhau, nối xong thì bằng nhau
  float link = uLink[g] * mix(mix(.45, 1.15, fract(aSeed.x * 7.3)), 1., smoothstep(.6, 1., uLink[g]));
  // Kỹ năng còn thiếu: sợi buông từ phía tin tuyển dụng, chưa với tới hồ sơ
  float known = step(aGroup, 2.5);
  float s = mix(1. - t * link, t * link, known);
  float x = mix(uGrid.x, uGrid.y, s);
  float y = uGrid.z + uGrid.w * mix(aGroup, RIGHT[g], smoothstep(0.08, .92, s));
  float loose = (1. - link) * t * t;
  float ph = aSeed.x * TAU + x * .035 + uTime * .5;
  y += (3.5 + 26. * loose) * mix(.4, 1., aSeed.y) * sin(ph) + loose * 34. + sin(uTime * .8 + aGroup) * 5. * loose;
  return vec3(x, y, cos(ph));
}
vec3 at(float t) {
  float m = smoothstep(aSeed.y * .35, aSeed.y * .35 + .65, uRows);
  // Bó còn thiếu vẽ từ phải sang trái: đảo chiều hình A để điểm đầu trùng nhau khi chuyển hình
  float ta = mix(1. - t, t, step(aGroup, 2.5));
  return mix(fan(ta), rows(t), m);
}
void main() {
  float t = aStrip.x;
  vec3 p = at(t);
  vec2 dir = normalize(at(t + .004).xy - at(t - .004).xy + vec2(1e-4, 0.));
  float w = uWidth * mix(.55, 1.5, aSeed.w) * mix(.7, 1.25, p.z * .5 + .5);
  vec2 q = p.xy + vec2(-dir.y, dir.x) * aStrip.y * (w + 1.);
  gl_Position = vec4(q.x / uSize.x * 2. - 1., 1. - q.y / uSize.y * 2., 0., 1.);
  vEdge = aStrip.y * (w + 1.) / w;
  float across = smoothstep(uPinch.x - uSize.x * .1, uPinch.x + uSize.x * .1, p.x);
  float inRow = smoothstep(uGrid.x, uGrid.y, p.x);
  vTone = mix(across, inRow, uRows);
  float from = p.x / uSize.x;
  float grown = smoothstep(0., .06, uGrow * 1.12 - from - aSeed.y * .06);
  float loose = uRows * (1. - smoothstep(.85, 1., uLink[int(aGroup)]));
  grown *= 1. - loose * smoothstep(.45, 1., t);
  vAlpha = grown * mix(.28, 1., p.z * .5 + .5) * mix(.45, 1., aSeed.w);
}`;

export const FRAGMENT = `#version 300 es
precision highp float;
in float vEdge; in float vTone; in float vAlpha;
uniform vec3 uWarm, uCool;
uniform float uAlpha, uGlow;
out vec4 color;
void main() {
  float a = exp(-vEdge * vEdge * 1.6) * vAlpha * uAlpha;
  vec3 c = mix(uWarm, uCool, vTone);
  color = vec4(c * a, a * (1. - uGlow)); // uGlow = 1: cộng sáng trên nền tối
}`;
