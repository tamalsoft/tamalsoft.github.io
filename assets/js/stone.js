// The foundation stone of "How we work". Tamal is the foundation, and "tamal toshi" the first stone a builder lays, with
// a mark cut into it. Every step leaves its own mark on it:
//   0 consultation: a rough stone, one flake struck off to see what is inside
//   1 brief:        the plan drawn on it, with our t
//   2 build:        cut side by side, the chisel's marks still there
//   3 launch:       every side smooth and polished, the t cut into it, set down in its place
//   4 support:      what the customer builds on it goes up, its windows light, and the t with them
// draw(p) shows any moment from 0 to 4 and always the same one for the same p, so going back undoes the work. Where the
// stone stands goes with the moment, or with the hand that leads it (process.js).
// Plain WebGL 2, no library. The stone is what is left inside many planes: to cut it, a plane moves in.

const clamp = (x, max = 1) => Math.min(max, Math.max(0, x))
const ease = (x) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2)
const part = (p, from, to) => clamp((p - from) / (to - from))
const soft = (p, from, to) => ease(part(p, from, to))
const mix = (a, b, k) => a + (b - a) * k
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const unit = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l) }
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
let seed = 11
const chance = (from = 0, to = 1) => { seed = (seed * 16807) % 2147483647; return from + (to - from) * (seed / 2147483647) } // the same stone every time

/* ---- The story: what is where at p ---- */

/** How far the stone has come, in steps: it rolls, is pushed while it is cut, is carried, and is pushed to its place. */
const WAYS = [[0.05, 0.8], [1.04, 1.44], [2.1, 2.7], [3.02, 3.36]]
export const travel = (p) => WAYS.reduce((sum, way) => sum + soft(p, ...way), 0)
/** The other way round, for a hand that leads it: the moment at which it is at `place`. Close to a step the step is done.
    Nothing is built before the stone is at the last one, so no floor waits in the air for the hand to go on. */
export const momentAt = (place) => {
  const NEAR = 0.06, i = Math.floor(place), k = (place - i - NEAR) / (1 - 2 * NEAR)
  if (k <= 0 || k >= 1) return Math.round(place)
  return Math.min(mix(...WAYS[i], k < 0.5 ? Math.cbrt(k / 4) : 1 - Math.cbrt((1 - k) / 4)), FLOORS[0].from)
}
const yawAt = (p) => 0.46 - 0.88 * soft(p, 1.04, 1.44) - 2 * Math.PI * soft(p, 2.06, 2.7) - 0.06 * soft(p, 3, 3.4)
const rollAt = (p) => -2.9 * (1 - soft(p, 0.05, 0.8))
const liftAt = (p) => 0.62 * Math.sin(Math.PI * part(p, 2.36, 2.72)) ** 1.4
const LANDS = 2.72
/** How it lies at p when it goes by itself: rolled, turned, lifted. */
export const poseAt = (p) => [rollAt(p), yawAt(p), liftAt(p)]
/** The same for a stone that a mouse leads, by where it stands: it rolls and turns as far as it goes and stays on the ground.
    Going right round and being carried takes a second at least, and a mouse is quicker. At every step both lie the same. */
export const ledAt = (place) => [-2.9 * (1 - clamp(place)), 0.46 - 0.88 * clamp(place - 1) - 0.06 * clamp(place - 3), 0]

// The sides in the order they are cut, and when: a few blows each, and each blow takes a layer off
const CUTS = [
  { n: [0, 0, 1], from: 1.1, to: 1.44, blows: 4 },
  { n: [0, 1, 0], from: 1.46, to: 1.7, blows: 3 },
  { n: [1, 0, 0], from: 2.04, to: 2.2, blows: 3 },
  { n: [0, 0, -1], from: 2.1, to: 2.28, blows: 2 },
  { n: [-1, 0, 0], from: 2.16, to: 2.34, blows: 3 },
  { n: [0, -1, 0], from: 2.16, to: 2.34, blows: 1 },
]
const blown = ({ from, to, blows }, p) => { const x = part(p, from, to) * blows, i = Math.min(blows - 1, Math.floor(x)); return (i + 1 - (1 - (x - i)) ** 3) / blows }
/** For a mouse no blows: it goes on evenly until the step is done. The first part of the way is outside the stone, so it is quicker. */
const evenly = (p, from, to) => 1 - (1 - part(p, from, to)) ** 2

// What is built on the stone: the middle of its floor, half its width and depth, its height, when it comes, windows in a row
const FLOORS = [
  { x: 0, z: 0, w: 0.86, d: 0.86, h: 0.76, from: 3.2, windows: 4 },
  { x: -0.1, z: -0.08, w: 0.7, d: 0.7, h: 0.68, from: 3.3, windows: 3 },
  { x: -0.24, z: -0.18, w: 0.52, d: 0.54, h: 0.64, from: 3.4, windows: 2 },
  { x: -0.38, z: -0.3, w: 0.32, d: 0.36, h: 0.56, from: 3.5, windows: 1 },
]
const FALLS = 0.16 // how long a floor takes to come down
const SLAB = 0.07 // the pale edge on top of each floor

/* ---- The stone as planes: [direction, distance] ---- */

const corners = [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z) => [x, y, z])))
const edges = [-1, 1].flatMap((a) => [-1, 1].flatMap((b) => [[a, b, 0], [a, 0, b], [0, a, b]])).map(unit)
const reach = (n) => Math.abs(n[0]) + Math.abs(n[1]) + Math.abs(n[2]) // how far the finished block goes in a direction
const CRUST = 0, CUT = 1, SMOOTH = 2, WALL = 3, EDGE = 4, CHIP = 5, PEBBLE = 6
const rough = [...Array(38).keys()].map((i) => {
  const y = 1 - (2 * (i + 0.5)) / 38, turn = i * 2.39996 + chance() * 0.5
  const n = unit([Math.sqrt(1 - y * y) * Math.cos(turn), y + chance(-0.07, 0.07), Math.sqrt(1 - y * y) * Math.sin(turn)])
  return { n, d: mix(reach(n), 1.72, 0.42) * chance(0.97, 1.06), kind: CRUST }
})
const FLAKE = unit([-1, -1, 1]) // a corner that looks at us at the start, and none of the finished block
const planesAt = (p, even) => [
  ...rough,
  { n: FLAKE, d: mix(2, 1.575, blown({ from: -0.3, to: -0.18, blows: 1 }, p)), kind: SMOOTH },
  ...CUTS.map((cut) => ({ n: cut.n, d: mix(1.95, 1, even ? evenly(p, Math.floor(cut.from), Math.ceil(cut.to)) : blown(cut, p)), kind: CUT })),
  ...edges.map((n) => ({ n, d: mix(1.72, 1.345, even ? evenly(p, 2.3, 3) : soft(p, 2.34, 2.56)), kind: SMOOTH })),
  ...corners.map((v) => ({ n: unit(v), d: mix(1.95, 1.58, even ? evenly(p, 2.3, 3) : soft(p, 2.34, 2.56)), kind: SMOOTH })),
]
/** The side of the stone on one plane: a big square on it, cut by all the others. */
const side = (plane, planes) => {
  const a = unit(cross(plane.n, Math.abs(plane.n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), b = cross(plane.n, a)
  let shape = [[-3, -3], [3, -3], [3, 3], [-3, 3]].map(([u, v]) => [0, 1, 2].map((i) => plane.n[i] * plane.d + a[i] * u + b[i] * v))
  for (const other of planes) {
    if (other === plane) continue
    const next = []
    for (let i = 0; i < shape.length; i++) {
      const v = shape[i], w = shape[(i + 1) % shape.length]
      const dv = dot(other.n, v) - other.d, dw = dot(other.n, w) - other.d
      if (dv <= 0) next.push(v)
      if ((dv < 0 && dw > 0) || (dv > 0 && dw < 0)) { const k = dv / (dv - dw); next.push([mix(v[0], w[0], k), mix(v[1], w[1], k), mix(v[2], w[2], k)]) }
    }
    shape = next
    if (shape.length < 3) return null
  }
  return shape
}

/* ---- Chips, pebbles and dust: where they start, and by the laws of falling where they are at p ---- */

const turned = ([x, y, z], yaw) => [x * Math.cos(yaw) + z * Math.sin(yaw), y, -x * Math.sin(yaw) + z * Math.cos(yaw)]
const SECONDS = 2.4 // of falling, in one step
const G = 7
const chips = CUTS.flatMap(({ n, from, to, blows }, i) => i > 4 ? [] : [...Array(blows).keys()].flatMap((blow) => [...Array(i < 2 ? 7 : 4).keys()].map(() => {
  const at = from + ((to - from) * blow) / blows + chance(0, 0.015)
  const yaw = yawAt(at)
  const a = unit(cross(n, Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), b = cross(n, a)
  const u = chance(-0.85, 0.85), v = chance(-0.8, 0.8)
  const start = turned(n.map((x, k) => x * 1.2 + a[k] * u + b[k] * v), yaw)
  const out = turned(n[1] ? unit([u, 0, v + 0.3]) : n, yaw)
  const push = chance(0.4, 1.15), up = chance(0.3, 1.7)
  const size = chance(0.045, 0.1) * (chance() < 0.2 ? 1.7 : 1)
  const y = start[1] + 1.05
  return {
    at, size, y, up, lands: (up + Math.sqrt(up * up + 2 * G * (y - size * 0.4))) / G,
    x: start[0], z: start[2], vx: out[0] * push + chance(-0.35, 0.35), vz: out[2] * push * 0.5 + chance(-0.2, 0.15),
    spin: chance(-9, 9), tilt: chance(0, 6), away: chance(0, 0.12), radii: [...Array(6)].map(() => chance(0.6, 1.5)),
  }
})))
for (const chip of chips) chip.pace = Math.max(SECONDS, chip.lands / ((Math.ceil(chip.at) - chip.at) * 0.95)) // when a step is done nothing is in the air
// Small stones where the big one lay, behind it and in front
const pebbles = [[-1.8, -0.7, 0.2], [-2.2, 0.35, 0.11], [-1.25, 1.2, 0.09], [0.85, 1.35, 0.11], [1.2, 1.05, 0.07]].map(([x, z, size]) => (
  { x, z, size, tilt: chance(0, 6), radii: [...Array(6)].map(() => chance(0.8, 1.4)) }))
const dust = []
const puff = (at, count, make) => { for (let i = 0; i < count; i++) dust.push({ at: at + chance(0, 0.02), lasts: chance(0.14, 0.27), size: chance(0.4, 0.8), dark: chance(0.5, 1), ...make() }) }
for (let at = 0.16; at < 0.7; at += 0.04) puff(at, 2, () => ({ x: chance(-0.7, 0.1), y: 0.06, z: chance(-0.7, 0.8), vx: chance(-0.7, -0.1), vy: chance(0.1, 0.4), vz: chance(-0.1, 0.3) }))
puff(-0.3, 6, () => ({ x: chance(-0.5, 0.2), y: chance(1.4, 1.9), z: 1.2, vx: chance(-0.5, 0.3), vy: chance(-0.4, 0.3), vz: 0.4 }))
CUTS.slice(0, 5).forEach(({ n, from, to, blows }) => {
  for (let blow = 0; blow < blows; blow++) {
    const at = from + ((to - from) * blow) / blows
    puff(at, 7, () => {
      const [x, y, z] = turned(n.map((c) => c * 1.1 + (c ? 0 : chance(-0.8, 0.8))), yawAt(at)), [ox, , oz] = turned(n, yawAt(at))
      return { x, y: y + 1.05, z, vx: ox * chance(0.2, 0.8) + chance(-0.2, 0.2), vy: chance(-0.3, 0.5), vz: oz * chance(0.2, 0.8) }
    })
  }
})
const ring = (at, count, r, y, speed) => puff(at, count, () => { const a = chance(0, 2 * Math.PI); return { x: Math.cos(a) * r, y, z: Math.sin(a) * r, vx: Math.cos(a) * speed * chance(0.6, 1.2), vy: chance(0.05, 0.3), vz: Math.sin(a) * speed * chance(0.6, 1.2) } })
ring(LANDS, 26, 1.1, 0.08, 1.3)
FLOORS.forEach(({ from, w }, i) => ring(from + FALLS, 7, w, 2 + FLOORS.slice(0, i).reduce((sum, f) => sum + f.h + SLAB, 0), 0.45))

/* ---- The logo's t on the front, as a picture of how far every place is from its edge ---- */

const bow = (cx, cy, r, from, to) => [...Array(9).keys()].map((i) => { const a = ((from + ((to - from) * i) / 8) * Math.PI) / 180; return [cx + r * Math.cos(a), cy + r * Math.sin(a)] })
const letter = [[40.25, 23], [53.75, 17], [53.75, 33], [68, 33], [68, 45], [53.75, 45], ...bow(60.25, 59.5, 6.5, 180, 90), [70, 66], [70, 80], ...bow(56.25, 64, 16, 90, 180), [40.25, 45], [26, 45], [26, 33], [40.25, 33]]
  .map(([x, y]) => [((x - 48) / 50) * 0.98, ((48.5 - y) / 50) * 0.98])
const LETTER = 128
function letterMap() {
  const map = new Uint8Array(LETTER * LETTER)
  for (let j = 0; j < LETTER; j++) for (let i = 0; i < LETTER; i++) {
    const x = ((i + 0.5) / LETTER) * 1.6 - 0.8, y = ((j + 0.5) / LETTER) * 1.6 - 0.8
    let near = 9, inside = false // near: squared, one root at the end is much quicker than one for every edge
    letter.forEach(([ax, ay], n) => {
      const [bx, by] = letter[(n + 1) % letter.length], ex = bx - ax, ey = by - ay
      const k = clamp(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey))
      near = Math.min(near, (x - ax - ex * k) ** 2 + (y - ay - ey * k) ** 2)
      if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside
    })
    map[j * LETTER + i] = Math.round(255 * clamp(0.5 + (inside ? 2 : -2) * Math.sqrt(near)))
  }
  return map
}

/** The stone's grain: a small cube of chance that repeats; in rgb which way it rises, in alpha how high it is. */
const GRAIN = 32
function grainMap() {
  const at = (x, y, z) => (((z + GRAIN) % GRAIN) * GRAIN + ((y + GRAIN) % GRAIN)) * GRAIN + ((x + GRAIN) % GRAIN)
  const high = new Float32Array(GRAIN ** 3).map(() => 127.5 * chance())
  const map = new Uint8Array(4 * GRAIN ** 3)
  for (let z = 0; z < GRAIN; z++) for (let y = 0; y < GRAIN; y++) for (let x = 0; x < GRAIN; x++) {
    const i = at(x, y, z)
    map[4 * i] = 128 + high[at(x + 1, y, z)] - high[at(x - 1, y, z)]
    map[4 * i + 1] = 128 + high[at(x, y + 1, z)] - high[at(x, y - 1, z)]
    map[4 * i + 2] = 128 + high[at(x, y, z + 1)] - high[at(x, y, z - 1)]
    map[4 * i + 3] = 2 * high[i]
  }
  return map
}

/* ---- The drawing programs ---- */

const VIEW = `
uniform vec3 target; uniform vec4 tip; uniform vec4 frame; uniform vec2 far;
vec4 onScreen(vec3 at) { // tip: cos and sin of the camera's turn and tilt; frame: middle x, ground y, size of 1 across and up
  vec3 q = at - target;
  q = vec3(q.x * tip.x - q.z * tip.y, q.y, q.x * tip.y + q.z * tip.x);
  float y = q.y * tip.z - q.z * tip.w, z = q.y * tip.w + q.z * tip.z, w = 1. - z * far.x;
  return vec4(frame.x * w + q.x * frame.z, frame.y * w + y * frame.w, -z * far.y, w);
}`
const SHADOW = `
uniform vec3 sunX, sunY, sun;
vec3 inShadow(vec3 at) { vec3 q = at - vec3(target.x, 1.6, 0.); return vec3(dot(q, sunX) / 5.6, dot(q, sunY) / 5.6, -dot(q, sun) / 9.) * .5 + .5; }`
// What GLSL leaves undefined looks right on one graphics chip and wrong on another: smoothstep with its edges equal or the
// wrong way round, the direction of nothing, a division by a change of 0. So everything here goes through these three.
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D; precision highp sampler2DShadow;
float fall(float from, float to, float x) { return 1. - smoothstep(from, to, x); } // 1 before from, 0 after to
vec3 way(vec3 v) { return v / max(length(v), 1e-5); }
float change(float dx, float dy) { return max(abs(dx) + abs(dy), 1e-4); } // like fwidth, but never 0
`

const solid = {
  vertex: `${HEAD}${VIEW}${SHADOW}
layout(location=0) in vec3 at; layout(location=1) in vec3 normal; layout(location=2) in vec3 own; layout(location=3) in vec3 what;
out vec3 wAt, wNormal, wOwn, wShade; flat out vec3 wWhat;
void main() { wAt = at; wNormal = normal; wOwn = own; wWhat = what; wShade = inShadow(at + normal * .035); gl_Position = onScreen(at); }`,
  fragment: `${HEAD}
in vec3 wAt, wNormal, wOwn, wShade; flat in vec3 wWhat; out vec4 colour;
uniform mat3 turn; uniform vec3 eye, lamp, sun, sunlight; uniform vec2 edge, size;
uniform float chisel, polish, carve, lit, glow;
uniform sampler3D grain; uniform sampler2D letter; uniform sampler2DShadow shadow;
float shade() {
  float s = 0.;
  for (int i = 0; i < 6; i++) { float a = float(i) * 2.4, r = .0045 * sqrt(float(i) + .5); s += texture(shadow, wShade + vec3(cos(a) * r, sin(a) * r, -.004)); }
  return s / 6.;
}
float deep(vec2 at) { return (texture(letter, at / 1.6 + .5).r - .5) * .5; } // how far inside the t, below 0 outside
float hash(float n) { n = fract(n * .1031); n *= n + 33.33; return fract(2. * n * n); } // no sine: chips round it differently
void main() {
  float kind = wWhat.x;
  vec3 flatly = way(wNormal), n = flatly, v = way(eye - wAt), l = way(lamp - wAt);
  float ground = smoothstep(-.1, 1.1, wAt.y);
  vec4 g1 = texture(grain, wOwn * .055) * 2. - 1., g2 = texture(grain, wOwn * .19 + .3) * 2. - 1., g3 = texture(grain, wOwn * .62 + .7) * 2. - 1.;
  vec3 dim, bright; float shine = 0., gleam = 0.; vec3 light = vec3(0.);

  if (kind < 2.5 || kind > 4.5) {
    bool chip = kind > 4.5;
    float crust = kind < .5 || kind > 5.5 ? 1. : 0.;
    // The same layers run through the whole stone, so every new side shows the next piece of them
    float layers = .5 + .5 * sin(wOwn.y * 11. + g1.a * 2.6 + wOwn.x * 1.3);
    // Two veins through all of it, seen best once it is polished
    float vein = dot(wOwn, vec3(.62, .74, -.3)) + .3 * g1.a + .1 * g2.a + .02 * g3.a, other = dot(wOwn, vec3(-.45, .8, .38)) + .26 * g1.b + .09 * g2.a;
    float thin = fall(.0, .035, abs(vein + .52) - .006) + .55 * fall(.0, .022, abs(vein + .4)) + .7 * fall(.0, .028, abs(other - .66));
    vec3 insideDim = mix(vec3(.56, .465, .34), vec3(.6, .505, .375), layers), inside = mix(vec3(.945, .885, .775), vec3(.985, .945, .87), layers);
    inside = mix(inside, vec3(.86, .68, .42), min(thin, 1.) * mix(.2, .72, polish)); insideDim = mix(insideDim, vec3(.46, .33, .17), min(thin, 1.) * mix(.2, .6, polish));
    vec3 crustDim = mix(vec3(.31, .255, .19), vec3(.4, .335, .25), .5 + .5 * g1.a), crustBright = mix(vec3(.62, .525, .4), vec3(.78, .69, .555), .5 + .5 * g2.a + .25 * g1.a);
    dim = mix(insideDim, crustDim, crust); bright = mix(inside, crustBright, crust);
    vec3 bump = crust > .5 ? g2.rgb * .5 + g3.rgb * .62 : g3.rgb * .24 * (1. - .95 * polish);
    n = way(n + (chip ? bump * .5 : turn * bump * (kind > 1.5 ? .6 : 1.)));
    bright *= 1. + .07 * g3.a * (1. - .7 * polish);
    shine = polish * (1. - crust) * (kind > 1.5 ? .45 : 1.);

    if (kind > .5 && kind < 1.5) {
      vec3 own = abs(transpose(turn) * flatly);
      vec2 uv = own.x > .5 ? wOwn.zy : own.y > .5 ? wOwn.xz : wOwn.xy;
      vec3 across = turn * (own.x > .5 ? vec3(0., 0., 1.) : vec3(1., 0., 0.));
      // The chisel's marks: rows of slanting grooves
      float row = uv.y / .3 + .22 * uv.x + .08 * g1.a, r = floor(row), rows = fract(row);
      float s = uv.x * 9. + (rows - .5) * .9 + hash(r) * 5. + g2.a * .18, f = fract(s), wide = change(dFdx(s), dFdy(s));
      float keep = chisel * fall(.25, .6, wide);
      n = way(n + across * keep * mix(-.26, .6, smoothstep(.72, .8, f)) * (.35 + hash(floor(s) + r * 7.)));
      bright *= 1. - keep * .1 * smoothstep(.62, .8, f) * fall(.84, 1., f);
      bright *= 1. - chisel * .09 * (1. - smoothstep(.0, .07, rows) * fall(.93, 1., rows));

      // The t cut into the front, from the top down: a real hollow with walls, a floor and a shadow in it
      vec3 lv = transpose(turn) * v, ll = transpose(turn) * l;
      if (carve > 0. && wOwn.z > .9 && own.z > .5) {
        float done = smoothstep(-.03, .03, wOwn.y - mix(.68, -.68, carve)), hollow = .1 * done;
        float here = deep(wOwn.xy), aa = change(dFdx(here), dFdy(here));
        vec2 rise = vec2(deep(wOwn.xy + vec2(.012, 0.)) - deep(wOwn.xy - vec2(.012, 0.)), deep(wOwn.xy + vec2(0., .012)) - deep(wOwn.xy - vec2(0., .012)));
        vec2 inwards = rise / max(length(rise), .0001);
        float open = smoothstep(-aa, aa, here) * done;
        n = way(n - turn * vec3(inwards, 0.) * .55 * done * smoothstep(-.028, -.012, here) * (1. - open));
        vec2 floorAt = wOwn.xy - lv.xy / max(lv.z, .3) * hollow;
        float bottom = deep(floorAt), onFloor = smoothstep(-.006, .006, bottom);
        float sunny = smoothstep(-.02, .03, deep(floorAt + ll.xy / max(ll.z, .35) * hollow));
        vec3 wall = mix(insideDim, inside, clamp(dot(turn * vec3(inwards, .1), l), 0., 1.));
        vec3 bed = mix(vec3(.045, .12, .2), vec3(.09, .24, .39), sunny) * (1. + .1 * g3.a);
        bed = mix(bed, vec3(1., .8, .45) * (.86 + .14 * smoothstep(0., .07, bottom)), glow);
        wall = mix(wall, wall * vec3(1.1, .86, .58) + vec3(.16, .08, 0.), glow);
        light = mix(wall, bed, onFloor);
        gleam = open;
      }
    }
  } else if (kind < 3.5) {
    // A wall: its windows, lit one after the other
    dim = vec3(.1, .215, .36); bright = vec3(.4, .58, .8) / mix(vec3(1.), sunlight, .75);
    float cell = wOwn.x * wWhat.y, id = floor(cell) + wWhat.z * 13.;
    vec2 q = abs(vec2(fract(cell) - .5, (wOwn.y - .5) * 1.)) - vec2(.24, .25), aw = vec2(change(dFdx(cell), dFdy(cell)), change(dFdx(wOwn.y), dFdy(wOwn.y)));
    float d = max(q.x / aw.x, q.y / aw.y), glass = fall(-.6, .6, d);
    float on = smoothstep(0., .12, lit * 1.12 - hash(id));
    vec2 inner = vec2(fract(cell) - .26, .75 - wOwn.y);
    vec3 dark = mix(vec3(.05, .12, .2), vec3(.2, .33, .47), smoothstep(.2, .8, wOwn.y + .3 * fract(cell)));
    vec3 warm = mix(vec3(.98, .66, .3), vec3(1., .87, .56), smoothstep(.0, .5, inner.y + .15));
    light = mix(dark, warm, on) * mix(.72, 1., smoothstep(.0, .07, min(inner.x, inner.y)));
    gleam = glass;
    bright += on * vec3(.4, .2, .0) * exp(-16. * max(max(q.x, q.y), 0.)) * (1. - glass);
    n = way(n + g3.rgb * .03);
  } else { dim = vec3(.5, .47, .43); bright = vec3(.98, .955, .91); }

  float facing = dot(n, l), sunny = shade() * smoothstep(0., .12, dot(flatly, sun));
  float direct = clamp(facing * .92 + .08, 0., 1.) * sunny;
  float sky = .5 + .5 * n.y;
  float k = (.1 + .17 * sky + .1 * clamp(dot(n, way(vec3(-lamp.x, 1., 5.))), 0., 1.)) * mix(.55, 1., ground) + direct * .8;
  colour.rgb = mix(dim * mix(vec3(.9, .96, 1.1), vec3(1.), k), bright * sunlight, clamp(k, 0., 1.12));
  // Polished stone mirrors the bright sky and the lamp
  vec3 mirror = reflect(-v, way(mix(flatly, n, .6)));
  float window = smoothstep(.72, .97, dot(mirror, way(l + vec3(0., .25, 0.))));
  colour.rgb += shine * sunlight * (window * .2 * (.35 + .65 * sunny) + .22 * pow(1. - clamp(dot(n, v), 0., 1.), 4.));
  colour.rgb = mix(colour.rgb, light, gleam);
  float side = smoothstep(0., edge.y, min(gl_FragCoord.x, edge.x - gl_FragCoord.x)) * smoothstep(0., .07, 1. - gl_FragCoord.y / size.y); // what falls in from above is not cut off
  colour = vec4(clamp(colour.rgb, 0., 1.) * side, side);
}`,
}
const caster = {
  vertex: `${HEAD}uniform vec3 target;${SHADOW}\nlayout(location=0) in vec3 at; void main() { gl_Position = vec4(inShadow(at) * 2. - 1., 1.); }`,
  fragment: `${HEAD}void main() {}`,
}
const ground = {
  vertex: `${HEAD}${VIEW}${SHADOW}
out vec3 wAt, wShade; void main() { vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; wAt = vec3(target.x + q.x * 7., 0., q.y * 4.6); wShade = inShadow(wAt); gl_Position = onScreen(wAt); }`,
  fragment: `${HEAD}
in vec3 wAt, wShade; out vec4 colour; uniform vec3 target; uniform vec2 edge, foot; uniform float lifted, glow, night; uniform sampler2DShadow shadow;
void main() {
  float s = 0., spin = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))); // turned a little at every dot: a smooth edge from few looks
  for (int i = 0; i < 20; i++) { float a = float(i) * 2.4 + spin, r = .0065 * sqrt(float(i) + .5); s += texture(shadow, wShade + vec3(cos(a) * r, sin(a) * r, -.002)); }
  vec2 q = wAt.xz - vec2(target.x, 0.), t = vec2(q.x * foot.x - q.y * foot.y, q.x * foot.y + q.y * foot.x);
  float near = length(max(abs(t) - .72, 0.));
  float dark = (1. - s / 20.) * .3 * fall(2.6, 5.4, length(q)) + .42 * exp(-near * near * 9.) * (1. - lifted) + .1 * exp(-near * 1.9) * fall(1.2, 3.6, length(q)) * (1. - .5 * lifted);
  float side = smoothstep(0., edge.y, min(gl_FragCoord.x, edge.x - gl_FragCoord.x)) * smoothstep(0., edge.y * .4, gl_FragCoord.y);
  dark = clamp(dark * mix(1., 1.35, night), 0., .8) * side;
  float warm = glow * .34 * exp(-near * 1.5) * smoothstep(-1.2, 1.4, q.y) * side;
  colour = vec4(mix(vec3(.05, .12, .2), vec3(.005, .03, .065), night) * dark + vec3(1., .68, .3) * warm, dark + warm * .35);
  // A grain too fine to see, so the soft edges show no rings
  vec4 seed = gl_FragCoord.x * vec4(12.99, 39.35, 73.16, 26.65) + gl_FragCoord.y * vec4(78.23, 11.14, 52.24, 93.99);
  colour = max(colour + (fract(sin(seed) * 43758.5) - .5) / 255., 0.);
}`,
}
/** Lines of the same width everywhere: `side` says which edge of the line a corner is on. */
const line = {
  vertex: `${HEAD}${VIEW}
layout(location=0) in vec3 at; layout(location=1) in vec3 next; layout(location=2) in vec2 side; uniform vec2 size; uniform float thick; out float wSide;
void main() {
  vec4 a = onScreen(at), b = onScreen(next); vec2 to = way(vec3((b.xy / b.w - a.xy / a.w) * size, 0.)).xy * side.y; wSide = side.x;
  gl_Position = vec4(a.xy + (vec2(-to.y, to.x) * side.x - to * .3) * thick / size * 2. * a.w, a.z, a.w);
}`,
  fragment: `${HEAD}
in float wSide; out vec4 colour; uniform vec4 ink;
void main() { float a = ink.a * fall(.35, 1., abs(wSide)); colour = vec4(ink.rgb * a, a); }`,
}
const mist = {
  vertex: `${HEAD}${VIEW}
layout(location=0) in vec4 at; layout(location=1) in vec4 look; uniform float dots; out vec4 wLook;
void main() { wLook = look; gl_Position = onScreen(at.xyz); gl_PointSize = at.w * dots / gl_Position.w; }`,
  fragment: `${HEAD}
in vec4 wLook; out vec4 colour; uniform vec2 edge;
void main() {
  vec2 q = gl_PointCoord * 2. - 1.; float a = wLook.a * pow(max(0., 1. - dot(q, q)), 1.6);
  a *= smoothstep(0., edge.y, min(gl_FragCoord.x, edge.x - gl_FragCoord.x));
  colour = vec4(wLook.rgb * a, a);
}`,
}

/* ---- Drawing ---- */

const SIZE = 12 // numbers per corner: place, direction, place on the stone itself, what it is
const SHADE = 1024

/** The stone on a canvas: { resize(view), draw(p, how) }, or null where the browser cannot draw it. */
export async function stone(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, failIfMajorPerformanceCaveat: true, powerPreference: 'low-power' })
  if (!gl) return null
  const build = ({ vertex, fragment }) => {
    const id = gl.createProgram()
    for (const [type, code] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type)
      gl.shaderSource(shader, code)
      gl.compileShader(shader)
      gl.attachShader(id, shader)
    }
    gl.linkProgram(id)
    return id
  }
  const program = (id) => {
    if (!gl.getProgramParameter(id, gl.LINK_STATUS)) throw new Error(gl.getAttachedShaders(id).map((s) => gl.getShaderInfoLog(s)).join('\n') || gl.getProgramInfoLog(id))
    const places = {}
    for (let i = gl.getProgramParameter(id, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const { name, type } = gl.getActiveUniform(id, i); places[name] = [gl.getUniformLocation(id, name), type] }
    const set = { [gl.FLOAT]: 'uniform1f', [gl.FLOAT_VEC2]: 'uniform2fv', [gl.FLOAT_VEC3]: 'uniform3fv', [gl.FLOAT_VEC4]: 'uniform4fv' }
    return (values) => {
      gl.useProgram(id)
      for (const [name, [place, type]] of Object.entries(places)) {
        const value = values[name]
        if (type === gl.FLOAT_MAT3) gl.uniformMatrix3fv(place, false, value)
        else if (set[type]) gl[set[type]](place, value)
        else gl.uniform1i(place, value)
      }
    }
  }
  // The graphics driver gets everything at once and works beside the page, which goes on between the parts of this
  const breath = () => new Promise((done) => setTimeout(done, 40))
  const programs = [solid, caster, ground, line, mist].map(build), beside = gl.getExtension('KHR_parallel_shader_compile')
  await breath()
  const grain = grainMap()
  await breath()
  const t = letterMap()
  do await breath(); while (beside && !gl.isContextLost() && !programs.every((id) => gl.getProgramParameter(id, beside.COMPLETION_STATUS_KHR)))
  const [useSolid, useCaster, useGround, useLine, useMist] = programs.map(program)

  const texture = (unitNo, target, filter, wrap, fill) => {
    gl.activeTexture(gl.TEXTURE0 + unitNo)
    gl.bindTexture(target, gl.createTexture())
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
    fill()
    for (const key of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(target, key, filter)
    for (const key of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) if (target === gl.TEXTURE_3D || key !== gl.TEXTURE_WRAP_R) gl.texParameteri(target, key, wrap)
  }
  texture(0, gl.TEXTURE_3D, gl.LINEAR, gl.REPEAT, () => gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, GRAIN, GRAIN, GRAIN, 0, gl.RGBA, gl.UNSIGNED_BYTE, grain))
  texture(1, gl.TEXTURE_2D, gl.LINEAR, gl.CLAMP_TO_EDGE, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, LETTER, LETTER, 0, gl.RED, gl.UNSIGNED_BYTE, t))
  const shades = gl.createFramebuffer()
  texture(2, gl.TEXTURE_2D, gl.LINEAR, gl.CLAMP_TO_EDGE, () => {
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADE, SHADE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE)
    gl.bindFramebuffer(gl.FRAMEBUFFER, shades)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, gl.getParameter(gl.TEXTURE_BINDING_2D), 0)
    gl.drawBuffers([gl.NONE])
  })

  const arrays = (sizes) => {
    const all = gl.createVertexArray(), buffer = gl.createBuffer(), stride = sizes.reduce((a, b) => a + b) * 4
    gl.bindVertexArray(all)
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    sizes.reduce((from, size, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, gl.FLOAT, false, stride, from * 4); return from + size }, 0)
    return (data, length) => { gl.bindVertexArray(all); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); if (data) gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, length), gl.DYNAMIC_DRAW) }
  }
  const useBodies = arrays([3, 3, 3, 3]), useLines = arrays([3, 3, 2]), useDust = arrays([4, 4])
  const empty = gl.createVertexArray()
  const bodies = new Float32Array(SIZE * 9000), strokes = new Float32Array(8 * 6 * 600), specks = new Float32Array(8 * (dust.length + 8))
  let used = 0
  const corner = (at, n, own, kind, a, b) => { bodies.set(at, used); bodies.set(n, used + 3); bodies.set(own, used + 6); bodies[used + 9] = kind; bodies[used + 10] = a; bodies[used + 11] = b; used += SIZE }
  const face = (shape, n, owns, kind, a = 0, b = 0) => { for (let i = 1; i < shape.length - 1; i++) for (const k of [0, i, i + 1]) corner(shape[k], n, owns[k], kind, a, b) }

  /** A small broken piece: six points round a middle, turned by `spin` and `tilt`. */
  const piece = (at, { size, radii, tilt }, spin, kind) => {
    const [cs, ss, ct, st] = [Math.cos(spin), Math.sin(spin), Math.cos(tilt), Math.sin(tilt)]
    const points = [0, 180, 120, 300, 240, 60].map((angle, i) => { // three on top, three below: it lies on a side, not on a point
      const [x, y, z] = [Math.cos((angle * Math.PI) / 180), i % 2 ? -0.42 : 0.42, Math.sin((angle * Math.PI) / 180)].map((c) => c * radii[i] * size)
      const [a, b] = [x * cs - y * ss, x * ss + y * cs]
      return [a * ct + z * st, b, z * ct - a * st]
    })
    for (const x of [0, 1]) for (const y of [2, 3]) for (const z of [4, 5]) {
      const three = [points[x], points[y], points[z]]
      let n = unit(cross(three[1].map((c, i) => c - three[0][i]), three[2].map((c, i) => c - three[0][i])))
      if (dot(n, three[0]) < 0) n = n.map((c) => -c)
      const shape = three.map((v) => v.map((c, i) => c + at[i]))
      face(shape, n, three.map((v) => v.map((c, i) => c * 3 + at[i] * 0.7 + tilt)), kind)
    }
  }
  const box = (x, z, y, w, d, h, kind, windows, no) => {
    const [x0, x1, y0, y1, z0, z1] = [x - w, x + w, y, y + h, z - d, z + d]
    const flat = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]]
    face([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1], flat, kind, windows, no)
    face([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [1, 0, 0], flat, kind, windows, no + 0.31)
    face([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0], flat, kind, windows, no + 0.57)
    face([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], [0, 0, -1], flat, kind, windows, no + 0.83)
    face([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [0, 1, 0], flat, EDGE)
  }

  let view = { width: 1, height: 1, ratio: 1, scale: 60, end: 60, base: 60, step: 4 }
  const resize = (next) => {
    view = next
    const [w, h] = [Math.round(view.width * view.ratio), Math.round(view.height * view.ratio)]
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
  }

  /** `place`: where the stone stands, in steps, and `pose`: how it lies. `haste`, 0 to 1: the work is caught up with fast, so
      chips are on the ground at once and there is no dust. `near`, 1 to 0: the stone is still where the work is, or a fast hand
      has it far ahead, and then there are no chips either. `even`: led by a mouse, so nothing is struck, flies or falls: the
      sides are cut evenly, the chips grow where they lie, the drawn t turns into the cut one and the building grows out of
      the stone. */
  const draw = (p, { place = travel(p), pose = poseAt(p), haste = 0, near = 1, even = false } = {}) => {
    const night = document.documentElement.dataset.theme === 'dark' ? 1 : 0
    const X = place * view.step, [roll, yaw, lift] = pose
    const [cy, sy, cr, sr] = [Math.cos(yaw), Math.sin(yaw), Math.cos(roll), Math.sin(roll)]
    const rotate = ([x, y, z]) => { const a = x * cy + z * sy; return [a * cr - y * sr, a * sr + y * cr, -x * sy + z * cy] }
    const turn = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].flatMap(rotate)

    /* The bodies */
    used = 0
    const planes = planesAt(p, even)
    const sides = planes.map((plane) => [plane, side(plane, planes)]).filter(([, shape]) => shape).map(([plane, shape]) => [plane, shape, shape.map(rotate)])
    const lowest = sides.reduce((low, [, , shape]) => shape.reduce((m, v) => Math.min(m, v[1]), low), 9)
    for (const [plane, shape, placed] of sides) face(placed.map(([x, y, z]) => [x + X, y - lowest + lift, z]), rotate(plane.n), shape, plane.kind)
    const left = (at) => travel(at) * view.step // what fell stays where it fell
    const stay = 1 - (even ? part(p, 1, 1.6) : soft(p, 1.02, 1.3))
    if (stay > 0.01) for (const pebble of pebbles) piece([pebble.x, pebble.size * 0.5 * stay, pebble.z], { ...pebble, size: pebble.size * stay }, 0, PEBBLE)
    for (const chip of chips) {
      const t = (p - chip.at) * chip.pace, size = chip.size * near * (even ? part(p, chip.at, Math.ceil(chip.at)) * (1 - part(p, 2, 2.5)) : 1 - soft(p, 2.22 + chip.away, 2.38 + chip.away))
      if (t <= 0 || size < 0.002) continue
      const air = mix(Math.min(t, chip.lands), chip.lands, haste), slide = 0.12 * (1 - Math.exp(-7 * Math.max(0, t - chip.lands)))
      const at = [left(chip.at) + chip.x + chip.vx * (air + slide), Math.max(size * 0.4, chip.y + chip.up * air - (G / 2) * air * air), chip.z + chip.vz * (air + slide)]
      piece(at, { ...chip, size }, chip.spin * (chip.lands - air), CHIP)
    }
    let y = 2
    const risen = even ? part(p, 3.1, 3.95) : 1 // how high the building is
    FLOORS.forEach((floor, i) => {
      const k = even ? Number(risen > 0) : part(p, floor.from, floor.from + FALLS), up = (1 - k * k) * 1.1 // it falls faster and faster
      if (k > 0) {
        const grown = even ? clamp(risen * 4) : 0.6 + 0.4 * clamp(k * 2.5)
        const [x, z] = [floor.x, floor.z]
        const start = used
        box(x, z, y + up, floor.w * grown, floor.d * grown, floor.h * risen * grown, WALL, floor.windows, i + 1)
        box(x, z, y + up + floor.h * risen * grown, (floor.w + 0.035) * grown, (floor.d + 0.035) * grown, SLAB * risen * grown, EDGE, 0, 0)
        for (let c = start; c < used; c += SIZE) for (const o of [c, c + 3]) { // turned with the stone
          const [bx, bz] = [bodies[o], bodies[o + 2]]
          bodies[o] = bx * cy + bz * sy + (o === c ? X : 0); bodies[o + 2] = -bx * sy + bz * cy
        }
      }
      y += (floor.h + SLAB) * risen
    })
    const triangles = used / SIZE

    /* The light: from the left in the morning, over the stone, to a low warm one from the right in the evening */
    const evening = soft(p, 3.05, 3.9)
    const from = mix(-0.95, 0.42, clamp((p + 0.3) / 4.3)) - 0.35 * (1 - soft(p, -0.35, 0))
    const height = 0.72 + 0.28 * Math.sin(Math.PI * clamp(p / 4)) - 0.08 * evening
    const sun = [Math.sin(from) * Math.cos(height), Math.sin(height), Math.cos(from) * Math.cos(height)]
    const sunX = unit(cross([0, 1, 0], sun)), sunY = cross(sun, sunX)
    const warm = Math.max(evening, 0.6 * (1 - soft(p, 0, 1.2)))
    const around = 0.075 * (place - 2), tilt = 0.34
    const FAR = 13
    const scale = mix(view.scale, view.end, soft(p, 3.05, 3.6))
    const target = [X, 0, 0]
    const [ca, sa, ct, st] = [Math.cos(around), Math.sin(around), Math.cos(tilt), Math.sin(tilt)]
    const inked = soft(p, 1.12, 1.4) // chalk on the rough stone, ink on the cut one
    const lit = part(p, 3.64, 3.94), glow = soft(p, 3.78, 3.97)
    const values = {
      target, tip: [ca, sa, ct, st], far: [1 / FAR, 1 / 24],
      frame: [0, (2 * view.base) / view.height - 1, (2 * scale) / view.width, (2 * scale) / view.height],
      sun, sunX, sunY, lamp: sun.map((c, i) => c * 6.5 + (i === 0 ? X : i === 1 ? 1 : 0)), sunlight: [1.02, mix(1, 0.935, warm), mix(0.97, 0.8, warm)],
      eye: [X + FAR * ct * sa, FAR * st, FAR * ct * ca], turn, edge: [canvas.width, 44 * view.ratio], thick: 1.15 * view.ratio,
      chisel: 1 - soft(p, 2.3, 2.56), polish: soft(p, 2.4, 2.7), carve: even ? part(p, 2.35, 2.9) : soft(p, 2.7, 2.96),
      lit, glow, night, ink: [...[1, 0.97, 0.9].map((c, i) => mix(c, [0.07, 0.19, 0.31][i], inked)), 1 - (even ? part(p, 2.35, 2.9) : soft(p, 2.1, 2.3))], size: [canvas.width, canvas.height], lifted: clamp(lift * 2.2), foot: [cy, sy], dots: scale * view.ratio * 2, grain: 0, letter: 1, shadow: 2,
    }

    /* First what the light sees, for the shadows; then the ground, the bodies and the dust */
    gl.enable(gl.DEPTH_TEST)
    gl.disable(gl.BLEND)
    gl.depthMask(true)
    gl.bindFramebuffer(gl.FRAMEBUFFER, shades)
    gl.viewport(0, 0, SHADE, SHADE)
    gl.clear(gl.DEPTH_BUFFER_BIT)
    useBodies(bodies, used)
    useCaster(values)
    gl.drawArrays(gl.TRIANGLES, 0, triangles)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    gl.depthMask(false)
    useGround(values)
    gl.bindVertexArray(empty)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    gl.depthMask(true)
    useSolid(values)
    useBodies()
    gl.drawArrays(gl.TRIANGLES, 0, triangles)

    /* The plan, drawn over the stone: the finished block in dashes, and the t on its front */
    let stroke = 0
    const lines = (a, b) => {
      const [from, to] = [a, b].map((v) => rotate(v).map((c, i) => c + (i === 0 ? X : i === 1 ? lift - lowest : 0)))
      for (const [at, other, x, way] of [[from, to, -1, 1], [from, to, 1, 1], [to, from, 1, -1], [to, from, 1, -1], [from, to, 1, 1], [to, from, -1, -1]]) { strokes.set([...at, ...other, x * way, way], stroke); stroke += 8 }
    }
    const eye = values.eye.map((c, i) => c - (i === 0 ? X : 0))
    const faces = (n) => dot(rotate(n), eye) > 1
    const drawn = soft(p, 0.58, 0.84), written = soft(p, 0.72, 0.96), carved = values.carve
    if (drawn && values.ink[3]) {
      for (const v of corners) for (let i = 0; i < 3; i++) {
        if (v[i] > 0 || ![0, 1, 2].some((k) => k !== i && faces([0, 1, 2].map((m) => (m === k ? v[k] : 0))))) continue
        const DASHES = 11
        for (let d = 0; d < DASHES * drawn; d++) lines(...[d, Math.min(d + 0.58, DASHES * drawn)].map((x) => v.map((c, k) => (k === i ? (2 * x) / (DASHES - 0.42) - 1 : c))))
      }
      if (faces([0, 0, 1])) letter.forEach(([x, y], n) => {
        const [x1, y1] = letter[(n + 1) % letter.length], k = clamp(written * letter.length - n)
        if (k && (even || !carved)) lines([x, y, 1.002], [mix(x, x1, k), mix(y, y1, k), 1.002])
      })
    }
    if (stroke) {
      gl.disable(gl.DEPTH_TEST)
      useLine(values)
      useLines(strokes, stroke)
      gl.drawArrays(gl.TRIANGLES, 0, stroke / 8)
      gl.enable(gl.DEPTH_TEST)
    }

    let count = 0
    const speck = (at, size, colour, a) => { specks.set([...at, size, ...colour, a], 8 * count); count += 1 }
    for (const d of dust) {
      const k = (p - d.at) / d.lasts
      if (k <= 0 || k >= 1) continue
      const far = 0.62 * (1 - Math.exp(-3 * k))
      speck([left(d.at) + d.x + d.vx * far, Math.max(0.03, d.y + d.vy * far), d.z + d.vz * far], d.size * (0.5 + 1.3 * k), [0.86, 0.77, 0.62].map((c) => c * mix(0.86, 1, d.dark)), 0.3 * (1 - haste) * near * Math.min(1, k * 9) * (1 - k) ** 1.5)
    }
    if (count) {
      gl.depthMask(false)
      useMist(values)
      useDust(specks, count * 8)
      gl.drawArrays(gl.POINTS, 0, count)
      gl.depthMask(true)
    }
  }
  return { resize, draw }
}
