// Everything in the garden is drawn as if it had been carved in linoleum and
// printed with a few inks. There are no lights and no textures: each surface
// has one flat colour and a set of carved lines. In the light the lines are
// thin. In the shade they get thicker, until they join and become solid ink.

export const MAX_PLANTS = 7

const COMMON = /* glsl */ `
uniform float uTime;
uniform float uWind;
uniform vec3 uSun;      // direction towards the sun (or the moon)
uniform vec4 uRoot[${MAX_PLANTS}];   // x, y, z of the foot, thickness of the stem
uniform vec4 uHead[${MAX_PLANTS}];   // x, y, z of the flower, size of the flower
uniform vec4 uFace[${MAX_PLANTS}];   // where the flower looks, how open it is
uniform vec4 uGrow[${MAX_PLANTS}];   // growth 0 to 4, wetness, alive, glow when it sings

float groundHeight(vec2 p) {
  return 0.16 * sin(p.x * 0.55 + 0.6) * cos(p.y * 0.5) - 0.012 * p.x * p.x - 0.03 * max(0.0, -p.y - 1.5) * max(0.0, -p.y - 1.5);
}

// The stem is a curve from the ground to the back of the flower.
vec3 stemPoint(int i, float t) {
  vec3 a = uRoot[i].xyz;
  vec3 d = uHead[i].xyz;
  float tall = max(0.05, d.y - a.y);
  vec3 b = a + vec3(0.0, tall * 0.5, 0.0);
  vec3 c = d - uFace[i].xyz * tall * 0.22 + vec3(0.0, tall * 0.04, 0.0);
  float m = 1.0 - t;
  return m * m * m * a + 3.0 * m * m * t * b + 3.0 * m * t * t * c + t * t * t * d;
}

// In the shadow pass every point slides along the light until it hits the soil.
vec3 castShadow(vec3 p) {
  vec3 l = normalize(vec3(uSun.x, max(uSun.y, 0.34), uSun.z));
  float far = max(0.0, p.y - groundHeight(p.xz)) / l.y;
  vec3 q = p - l * far;
  q.y = groundHeight(q.xz) + 0.03;
  return q;
}
`

const CARVE = /* glsl */ `
uniform vec3 uInk;
uniform vec3 uTint;     // colour of the light at this hour
// coord counts the carved lines, light goes from 0 to 1. Returns 1 for ink.
float carve(float coord, float light) {
  float ink = 1.0 - clamp(light, 0.0, 1.0);
  if (ink < 0.05) return 0.0;
  if (ink > 0.96) return 1.0;
  float w = fwidth(coord);
  float t = abs(fract(coord) - 0.5) * 2.0;
  float aa = w * 1.4 + 0.02;
  float line = 1.0 - smoothstep(ink - aa, ink + aa, t);
  return mix(line, ink, smoothstep(0.35, 0.8, w)); // too small to see: use the average
}
// Ink along a border, always about the same number of pixels wide.
float border(float away, float pixels) {
  float w = fwidth(away);
  return 1.0 - smoothstep(w * (pixels - 0.7), w * (pixels + 0.7), away);
}
float hand(vec2 p) { // a slow wobble, because hands are not rulers
  return sin(p.x * 3.1 + p.y * 1.7) * 0.5 + sin(p.x * 1.3 - p.y * 2.9 + 1.3) * 0.5;
}
`

const SHADOW_FRAGMENT = /* glsl */ `
uniform vec3 uInk;
varying vec3 vWorld;
void main() {
  float c = vWorld.x * 4.2 + vWorld.z * 5.4 + sin(vWorld.x * 2.0) * 0.2;
  float w = fwidth(c);
  float t = abs(fract(c) - 0.5) * 2.0;
  float line = 1.0 - smoothstep(0.62 - w, 0.62 + w, t);
  if (max(line, smoothstep(0.5, 1.0, w)) < 0.5) discard;
  gl_FragColor = vec4(uInk, 1.0);
}
`

// ------------------------------------------------------------------ petals
// One small sheet, drawn hundreds of times. Every copy knows its flower, its
// angle and its size, and bends itself here. Green copies are the sepals.

export const petalVertex = /* glsl */ `
${COMMON}
attribute vec4 aPetal;  // plant, angle, length, width
attribute vec3 aLook;   // layer (0 front, 1 back, 2 sepal), random number, curl
varying vec2 vUv2;
varying vec3 vNormal2;
varying vec3 vWorld;
varying float vLayer;
varying float vSeed;
varying float vSing;

mat3 facing(vec3 f) {
  vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), f));
  return mat3(side, cross(f, side), f);
}
float outline(float u) { return pow(sin(3.14159 * pow(u * 0.93 + 0.07, 0.78)), 0.8); }

vec3 petalPoint(float u, float v, float from, float bend, float len, float wide) {
  float b = abs(bend) < 0.01 ? 0.01 : bend;
  float r = (sin(from + b * u) - sin(from)) / b * len;
  float z = (cos(from) - cos(from + b * u)) / b * len;
  float w = outline(u) * wide;
  return vec3(0.3 + r, v * w, z + v * v * w * 0.45);
}

void main() {
  int i = int(aPetal.x + 0.5);
  float open = uFace[i].w;
  float size = uHead[i].w;
  float layer = aLook.x;
  float own = smoothstep(0.0, 1.0, clamp(open * 1.35 - aLook.y * 0.35, 0.0, 1.0));
  float flutter = sin(uTime * 2.3 + aLook.y * 40.0 + aPetal.y) * 0.07 * uWind;
  float from = mix(1.15, 0.42 - layer * 0.16, own);
  float bend = mix(0.95, -0.55 - aLook.z * 0.6 + flutter * 2.0, own);
  float len = aPetal.z * mix(0.62, 1.0, own);
  float wide = aPetal.w * mix(0.75, 1.0, own);
  if (layer > 1.5) { // sepals: they hold the bud and then fall back
    from = mix(1.25, -0.55, own);
    bend = mix(0.75, -0.7, own);
    len = aPetal.z * mix(1.25, 0.8, own);
  }
  float u = position.y, v = position.x;
  vec3 p = petalPoint(u, v, from, bend, len, wide);
  vec3 pu = petalPoint(u + 0.02, v, from, bend, len, wide) - p;
  vec3 pv = petalPoint(u, v + 0.05, from, bend, len, max(wide, 0.02)) - petalPoint(u, v - 0.05, from, bend, len, max(wide, 0.02));
  p.z -= layer * 0.05;
  p.x -= layer > 1.5 ? 0.14 : 0.0;
  float c = cos(aPetal.y), s = sin(aPetal.y);
  mat3 spin = mat3(c, s, 0.0, -s, c, 0.0, 0.0, 0.0, 1.0);
  mat3 turn = facing(uFace[i].xyz) * spin;
  float pulse = 1.0 + uGrow[i].w * 0.12;
  vec3 world = uHead[i].xyz + turn * p * size * pulse;
  vNormal2 = turn * normalize(cross(pu, pv) + vec3(0.0, 0.0, 1e-5));
  vUv2 = vec2(v, u);
  vLayer = layer;
  vSeed = aLook.y;
  vSing = uGrow[i].w;
  #ifdef SHADOW
    world = castShadow(world);
  #endif
  vWorld = world;
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}
`

export const petalFragment = /* glsl */ `
#ifdef SHADOW
${SHADOW_FRAGMENT}
#else
${CARVE}
uniform vec3 uSun;
uniform vec3 uPetal;
uniform vec3 uPetalDeep;
uniform vec3 uLeaf;
varying vec2 vUv2;
varying vec3 vNormal2;
varying float vLayer;
varying float vSeed;
varying float vSing;
void main() {
  float v = vUv2.x, u = vUv2.y;
  vec3 n = normalize(vNormal2);
  float lit = abs(dot(n, uSun)) * 0.75 + 0.3 - vLayer * 0.16;
  vec3 colour = vLayer > 1.5 ? uLeaf : mix(uPetal, uPetalDeep, step(0.5, vLayer) * 0.85);
  // Veins run from the base to the tip. They are deep near the middle.
  float wobble = sin(u * 9.0 + vSeed * 30.0) * 0.05;
  float light = lit + smoothstep(0.0, 0.65, u) * 0.6 - 0.28 + vSing * 0.4;
  float ink = carve((v + wobble) * 3.0 + 0.5, light);
  ink *= 1.0 - smoothstep(0.75, 0.95, u) * step(0.35, light);
  ink = max(ink, border(1.0 - abs(v), 1.6));
  ink = max(ink, 1.0 - smoothstep(0.02, 0.1, u));
  gl_FragColor = vec4(mix(colour * uTint, uInk, ink), 1.0);
}
#endif
`

// ------------------------------------------------------------------- seeds
// Seed number n sits at n times 137.5 degrees and at distance sqrt(n).

export const seedVertex = /* glsl */ `
${COMMON}
attribute vec2 aSeed;   // plant, n / total
attribute float aTurn;  // n times the golden angle
varying vec3 vNormal2;
varying float vRing;
varying vec3 vWorld;
mat3 facing(vec3 f) {
  vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), f));
  return mat3(side, cross(f, side), f);
}
void main() {
  int i = int(aSeed.x + 0.5);
  float ring = sqrt(aSeed.y);
  float open = smoothstep(0.25, 1.0, uFace[i].w);
  float r = ring * 0.4;
  // They swell from the rim to the middle, as they do in real flowers.
  float ripe = clamp(open * 2.0 - (1.0 - ring), 0.0, 1.0);
  float size = 0.029 * (0.65 + ring * 0.6) * ripe;
  vec3 centre = vec3(cos(aTurn) * r, sin(aTurn) * r, 0.13 * (1.0 - ring * ring) + 0.03);
  vec3 p = centre + position * vec3(size, size, size * 1.7);
  mat3 turn = facing(uFace[i].xyz);
  float pulse = 1.0 + uGrow[i].w * 0.12;
  vec3 world = uHead[i].xyz + turn * p * uHead[i].w * pulse;
  vNormal2 = turn * normal;
  vRing = ring;
  vWorld = world;
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}
`

export const seedFragment = /* glsl */ `
${CARVE}
uniform vec3 uSun;
uniform vec3 uPetal;
uniform vec3 uPetalDeep;
uniform vec3 uSeed;
varying vec3 vNormal2;
varying float vRing;
void main() {
  float lit = dot(normalize(vNormal2), uSun) * 0.5 + 0.5;
  vec3 colour = vRing > 0.86 ? uPetal : vRing > 0.6 ? uPetalDeep : uSeed;
  float ink = 1.0 - smoothstep(0.34, 0.5, lit + (vRing - 0.5) * 0.35);
  gl_FragColor = vec4(mix(colour * uTint, uInk, ink), 1.0);
}
`

// The dark cushion under the seeds.
export const discVertex = /* glsl */ `
${COMMON}
attribute float aPlant;
varying vec3 vWorld;
mat3 facing(vec3 f) {
  vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), f));
  return mat3(side, cross(f, side), f);
}
void main() {
  int i = int(aPlant + 0.5);
  float open = smoothstep(0.1, 0.9, uFace[i].w);
  vec3 p = position * vec3(0.43, 0.43, 0.15) * mix(0.55, 1.0, open);
  vec3 world = uHead[i].xyz + facing(uFace[i].xyz) * p * uHead[i].w * (1.0 + uGrow[i].w * 0.12);
  #ifdef SHADOW
    world = castShadow(world);
  #endif
  vWorld = world;
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}
`
export const discFragment = /* glsl */ `
#ifdef SHADOW
${SHADOW_FRAGMENT}
#else
uniform vec3 uInk;
void main() { gl_FragColor = vec4(uInk, 1.0); }
#endif
`

// ------------------------------------------------------------ stems, leaves

export const stemVertex = /* glsl */ `
${COMMON}
attribute float aPlant;
uniform float uFat;     // extra width for the ink outline
varying vec3 vNormal2;
varying vec2 vUv2;
varying vec3 vWorld;
void main() {
  int i = int(aPlant + 0.5);
  float t = position.y;
  vec3 c = stemPoint(i, t);
  vec3 along = normalize(stemPoint(i, min(1.0, t + 0.02)) - stemPoint(i, max(0.0, t - 0.02)) + vec3(0.0, 1e-4, 0.0));
  vec3 side = normalize(cross(along, vec3(0.0, 0.0, 1.0)));
  vec3 front = cross(side, along);
  vec3 n = side * position.x + front * position.z;
  float thick = uRoot[i].w * (1.1 - t * 0.35) * uGrow[i].z;
  vec3 world = c + n * (thick + uFat * step(0.001, thick));
  vNormal2 = n;
  vUv2 = vec2(atan(position.x, position.z), t * length(uHead[i].xyz - uRoot[i].xyz));
  #ifdef SHADOW
    world = castShadow(world);
  #endif
  vWorld = world;
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}
`
export const stemFragment = /* glsl */ `
#ifdef SHADOW
${SHADOW_FRAGMENT}
#else
${CARVE}
uniform vec3 uSun;
uniform vec3 uLeaf;
uniform float uFat;
varying vec3 vNormal2;
varying vec2 vUv2;
void main() {
  if (uFat > 0.0) { gl_FragColor = vec4(uInk, 1.0); return; }
  float lit = dot(normalize(vNormal2), uSun) * 0.6 + 0.55;
  float ink = carve(vUv2.y * 9.0 + vUv2.x * 0.8, lit);
  gl_FragColor = vec4(mix(uLeaf * uTint, uInk, ink), 1.0);
}
#endif
`

export const leafVertex = /* glsl */ `
${COMMON}
attribute vec4 aLeaf;   // plant, height on the stem, angle around it, size
attribute float aBorn;  // growth at which it appears
varying vec2 vUv2;
varying vec3 vNormal2;
varying vec3 vWorld;
vec3 leafPoint(float u, float v, float droop) {
  float a = 0.75 - u * droop;
  float r = u * 0.95;
  float w = pow(sin(3.14159 * pow(clamp(u, 0.0, 1.0), 0.62)), 0.85) * 0.36;
  return vec3(r * cos(a * 0.8), r * sin(a) * 0.8 + abs(v) * w * 0.35, v * w);
}
void main() {
  int i = int(aLeaf.x + 0.5);
  float grown = smoothstep(aBorn, aBorn + 0.9, uGrow[i].x) * uGrow[i].z;
  float sway = sin(uTime * 1.6 + aLeaf.z * 5.0 + aLeaf.x) * 0.12 * uWind;
  float droop = 1.5 + sway;
  float u = position.y, v = position.x;
  vec3 p = leafPoint(u, v, droop);
  vec3 pu = leafPoint(u + 0.03, v, droop) - p;
  vec3 pv = leafPoint(max(u, 0.05), v + 0.05, droop) - leafPoint(max(u, 0.05), v - 0.05, droop);
  float c = cos(aLeaf.z), s = sin(aLeaf.z);
  mat3 spin = mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c);
  // Young plants carry their two first leaves on top.
  // Later they stay well below the flower.
  float t = min(aLeaf.y * 4.4 / max(uGrow[i].x + 0.4, 1.2), mix(0.96, 0.58, smoothstep(1.8, 3.6, uGrow[i].x)));
  vec3 world = stemPoint(i, t) + spin * p * aLeaf.w * grown;
  vNormal2 = spin * normalize(cross(pv, pu) + vec3(0.0, 1e-5, 0.0));
  vUv2 = vec2(v, u);
  #ifdef SHADOW
    world = castShadow(world);
  #endif
  vWorld = world;
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}
`
export const leafFragment = /* glsl */ `
#ifdef SHADOW
${SHADOW_FRAGMENT}
#else
${CARVE}
uniform vec3 uSun;
uniform vec3 uLeaf;
varying vec2 vUv2;
varying vec3 vNormal2;
void main() {
  float v = vUv2.x, u = vUv2.y;
  float lit = dot(normalize(vNormal2) * (gl_FrontFacing ? 1.0 : -1.0), uSun) * 0.45 + 0.55;
  lit += v > 0.0 ? 0.12 : -0.12;
  float ink = carve(u * 9.0 - abs(v) * 2.6, lit);
  ink = max(ink, border(abs(v), 1.2));
  ink = max(ink, border(1.0 - abs(v), 1.8));
  gl_FragColor = vec4(mix(uLeaf * uTint, uInk, ink), 1.0);
}
#endif
`

// ------------------------------------------------------------------ ground

export const groundVertex = /* glsl */ `
${COMMON}
varying vec3 vWorld;
varying vec3 vNormal2;
void main() {
  vec3 p = position;
  p.y = groundHeight(p.xz);
  for (int i = 0; i < ${MAX_PLANTS}; i++) {
    float d = distance(p.xz, uRoot[i].xz);
    p.y += 0.1 * exp(-d * d * 9.0) * uGrow[i].z;
  }
  float e = 0.05;
  vNormal2 = normalize(vec3(groundHeight(p.xz - vec2(e, 0.0)) - groundHeight(p.xz + vec2(e, 0.0)), 2.0 * e,
    groundHeight(p.xz - vec2(0.0, e)) - groundHeight(p.xz + vec2(0.0, e))));
  vWorld = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`
export const groundFragment = /* glsl */ `
${CARVE}
uniform vec3 uSun;
uniform vec3 uEarth;
uniform vec4 uRoot[${MAX_PLANTS}];
uniform vec4 uGrow[${MAX_PLANTS}];
uniform vec3 uPointer;  // x, z and whether you can plant there
varying vec3 vWorld;
varying vec3 vNormal2;
void main() {
  vec2 p = vWorld.xz;
  // Furrows: long lines that follow the hill, with some gaps.
  float rows = p.y * 2.6 + sin(p.x * 0.55) * 0.55 + hand(p) * 0.16;
  float gap = smoothstep(0.1, 0.5, sin(p.x * 0.9 + floor(rows) * 2.4) * 0.5 + 0.5);
  float light = 0.8 + dot(normalize(vNormal2), uSun) * 0.1 + (1.0 - gap) * 0.14;
  float line = carve(rows, min(light, 0.92));
  for (int i = 0; i < ${MAX_PLANTS}; i++) {
    float here = uGrow[i].z;
    if (here < 0.01) continue;
    vec2 q = p - uRoot[i].xz;
    float d = length(q * vec2(1.0, 1.25)) + hand(q * 3.0) * 0.025;
    float size = 0.42 * here;
    float inside = 1.0 - smoothstep(size - 0.02, size + 0.02, d);
    float rings = carve(d * 11.0, 0.72 - uGrow[i].y * 0.5 - q.y * 0.5);
    line = mix(line, rings, inside);
    line = max(line, 1.0 - smoothstep(0.012, 0.03, abs(d - size)));
  }
  // Where the next one would go.
  if (uPointer.z > 0.5) {
    vec2 q = p - uPointer.xy;
    float d = length(q * vec2(1.0, 1.25));
    float dash = step(0.35, fract(atan(q.y, q.x) * 1.9099));
    line = max(line, (1.0 - smoothstep(0.015, 0.035, abs(d - 0.36))) * dash);
  }
  gl_FragColor = vec4(mix(uEarth * uTint, uInk, line), 1.0);
}
`

// ------------------------------------------------------ grass on the horizon

export const grassVertex = /* glsl */ `
${COMMON}
attribute vec4 aBlade;  // x, z, height, random number
varying float vUp;
varying float vSide;
varying float vRand;
void main() {
  vec3 p = vec3(aBlade.x, groundHeight(aBlade.xy) - 0.02, aBlade.y);
  float up = position.y;
  float wind = (sin(uTime * 1.8 + aBlade.x * 1.4) * 0.16 + 0.06) * uWind + (aBlade.w - 0.5) * 0.5;
  p.x += position.x * 0.05 * (1.0 - up) + wind * up * up * aBlade.z;
  p.y += up * aBlade.z;
  vUp = up;
  vSide = position.x;
  vRand = aBlade.w;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`
export const grassFragment = /* glsl */ `
uniform vec3 uInk;
uniform vec3 uLeaf;
uniform vec3 uTint;
varying float vUp;
varying float vSide;
varying float vRand;
void main() {
  gl_FragColor = vec4(mix(uLeaf * uTint, uInk, step(vSide, vRand * 1.1 - 0.35)), 1.0);
}
`

// -------------------------------------------------------- far hills (2 layers)

export const hillVertex = /* glsl */ `
varying vec2 vUv2;
void main() {
  vUv2 = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`
export const hillFragment = /* glsl */ `
${CARVE}
uniform vec3 uHill;
uniform float uSeedHill;
uniform vec3 uSun;
varying vec2 vUv2;
float top(float x) {
  return sin(x * 0.21 + uSeedHill) * 1.1 + sin(x * 0.47 + uSeedHill * 2.3) * 0.45 + sin(x * 1.9) * 0.03;
}
void main() {
  float away = top(vUv2.x) - vUv2.y;
  if (away < 0.0) discard;
  float slope = (top(vUv2.x + 0.1) - top(vUv2.x - 0.1)) / 0.2;
  float lit = 0.74 - slope * uSun.x * 0.75 - away * 0.03;
  float ink = carve(away * 2.1 + hand(vUv2 * 0.6) * 0.16, clamp(lit, 0.2, 0.93));
  ink = max(ink, border(away, 2.2));
  gl_FragColor = vec4(mix(uHill * uTint, uInk, ink), 1.0);
}
`

// ------------------------------------------- solid things: cat, bee, the can

export const solidVertex = /* glsl */ `
uniform float uFat;
attribute vec3 aColour;
varying vec3 vColour;
varying vec3 vNormal2;
varying vec3 vLocal;
varying vec3 vWorld;
#ifdef SHADOW
${COMMON}
#endif
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vec3 n = normalize(mat3(modelMatrix) * normal);
  world.xyz += n * uFat;
  vNormal2 = n;
  vColour = aColour;
  vLocal = position;
  #ifdef SHADOW
    world.xyz = castShadow(world.xyz);
  #endif
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`
export const solidFragment = /* glsl */ `
#ifdef SHADOW
${SHADOW_FRAGMENT}
#else
${CARVE}
uniform vec3 uSun;
uniform float uFat;
uniform float uLines;
uniform float uSlant;
varying vec3 vColour;
varying vec3 vNormal2;
varying vec3 vLocal;
void main() {
  if (uFat > 0.0) { gl_FragColor = vec4(uInk, 1.0); return; }
  vec3 n = normalize(vNormal2);
  float lit = dot(n, uSun) * 0.55 + 0.62;
  float coord = (vLocal.y + vLocal.x * uSlant) * uLines + hand(vLocal.xy * 4.0) * 0.12;
  if (vColour.r < 0.0) { // black fur: solid ink with a few carved hairs in the light
    float hair = 1.0 - carve(coord, 1.0 - smoothstep(0.86, 1.3, lit) * 0.3);
    gl_FragColor = vec4(mix(uTint * vec3(0.55, 0.66, 0.9), uInk, hair), 1.0);
    return;
  }
  float ink = carve(coord, lit);
  gl_FragColor = vec4(mix(vColour * uTint, uInk, ink), 1.0);
}
#endif
`

// ---------------------------------------------------------- drops, fireflies

export const dropVertex = /* glsl */ `
attribute vec4 aDrop;   // x, y, z, size
void main() {
  vec4 view = viewMatrix * vec4(aDrop.xyz, 1.0);
  view.xy += position.xy * aDrop.w;
  gl_Position = projectionMatrix * view;
}
`
export const dropFragment = /* glsl */ `
uniform vec3 uDrop;
void main() { gl_FragColor = vec4(uDrop, 1.0); }
`
