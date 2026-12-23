// What each bird looks like. Units are roughly pixels at scale 1.
// adult = what the player grows into, juv = first-year plumage worn on the journey, chick = hatchling.
import { shade } from '../util.js';

const isObj = (o) => o && typeof o === 'object' && !Array.isArray(o);
export function merge(a, b) {
  const r = { ...a };
  for (const k in b) r[k] = isObj(b[k]) && isObj(a[k]) ? merge(a[k], b[k]) : b[k];
  return r;
}

const CAP = (c, low = 0.18, back = 0.74) => ({ p: [[back, 0.45], [0.84, low], [0.94, low - 0.05], [1, 0.05], [1, 1.3], [back, 1.3]], c });

const tern = {
  seed: 11, body: [52, 19], neck: [6, 8], head: 8.6, stance: 0.12, neckStand: 0.75, neckFly: 0.05, headFly: -0.08,
  bill: { len: 15, depth: 3.4, color: '#b3161f', curve: 0.03, mouth: '#d8443c' },
  eye: { r: 1.7, u: 0.9, v: 0.2 },
  legs: { len: 6, w: 1.8, toe: 5, web: true, color: '#b3161f' },
  tail: { len: 30, width: 2.6, shape: 'fork', streamer: 16, color: '#f1f4f6', spread: 0.24, rump: '#f4f6f7', n: 6 },
  colors: { back: '#a9b5c1', belly: '#d3dae0' },
  marks: [
    { p: [[0.74, 0.35], [0.86, 0.12], [1, 0.0], [1, -0.4], [0.86, -0.5], [0.74, -0.1]], c: '#f4f6f7' },
    CAP('#14171d', 0.16, 0.71),
  ],
  wing: {
    span: 84, arm: 0.4, chord: 19, chordTip: 14, bone: 0.4, sweep: 0.5, point: 1.05, tipAngle: 0.02, amp: 0.8, dihedral: 0.16, featherW: 3.2,
    fold: { ext: 0.52, drop: 0.05 }, tipFrom: 0.2, tipLen: 0.2,
    colors: {
      up: { cov: '#a9b5c1', sec: '#c1cad3', pri: '#c5cdd6', tip: '#6d7683', edge: '#eef2f4', foldTip: '#8d97a4' },
      under: { cov: '#f2f5f7', sec: '#eef2f5', pri: '#e9eef2', tip: '#4d5563' },
    },
  },
};

const hummer = {
  seed: 12, body: [46, 21], neck: [3, 9], head: 11, stance: 0.75, neckStand: 0.9, neckFly: 0.35, headFly: 0,
  bill: { len: 27, depth: 2.3, color: '#15171c', curve: 0.02, gape: 0.1 },
  eye: { r: 2.2, u: 0.9, v: 0.12 },
  legs: { len: 3, w: 1.2, toe: 3, color: '#22242a' },
  tail: { len: 20, width: 3.4, shape: 'fork', color: '#22382f', spread: 0.3, n: 7, lift: -0.25 },
  colors: { back: '#2f8a55', belly: '#d9d8cc' },
  marks: [
    { p: [[0.1, 0.2], [0.42, -0.12], [0.6, -0.02], [0.6, -0.5], [0.3, -0.62], [0.1, -0.3]], c: '#6fa276', a: 0.75 },
    { p: [[0.76, 0.1], [0.86, 0.0], [1, -0.05], [1, -0.32], [0.86, -0.25], [0.76, -0.25]], c: '#15201c' },
    { p: [[0.71, -0.1], [0.84, -0.22], [1, -0.25], [1, -1.3], [0.68, -1.3]], c: '#c3122f' },
    { p: [[0.76, -0.5], [0.94, -0.4], [0.94, -0.62], [0.76, -0.8]], c: '#ff4a5e', a: 0.65 },
  ],
  wing: {
    span: 50, arm: 0.18, chord: 13, chordTip: 14, bone: 0.25, sweep: 0.3, point: 0.9, tipAngle: 0.02, amp: 1.05, flex: 0.08, featherW: 2.8, nSec: 5,
    fold: { ext: 0.36, drop: -0.05 },
    colors: {
      up: { cov: '#2f8a55', sec: '#4b4f58', pri: '#4b4f58', foldTip: '#3b3e48' },
      under: { cov: '#6b7f74', sec: '#6a6d75', pri: '#6a6d75' },
    },
  },
};

const goose = {
  seed: 13, body: [70, 32], neck: [31, 6.4], head: 9.6, stance: 0.1, neckStand: 1.35, neckFly: 0.1, neckBend: 0.1, face: 0.5,
  bill: { len: 14, depth: 7.2, color: '#f2a52a', tip: ['#1c1a1a', 0.16], mouth: '#d2705a' },
  eye: { r: 1.6, u: 0.9, v: 0.28 },
  legs: { len: 15, w: 3.2, toe: 11, web: true, color: '#ef9a2d', trail: 0 },
  tail: { len: 20, width: 5, shape: 'round', color: '#b9bec2', spread: 0.3, rump: '#eef0f0' },
  colors: { back: '#a4acb2', belly: '#bcc2c5', head: '#f7f7f4' },
  marks: [
    { p: [[0.55, 0.2], [0.76, 0.45], [0.76, 1.3], [0.55, 1.3]], c: '#33363c' },
    { p: [[0.58, -1.3], [0.76, -1.3], [0.76, 0.42], [0.6, 0.3]], c: '#474b52' },
    { p: [[0.61, 0.02], [0.79, 0.12], [0.79, 0.5], [0.61, 0.38]], c: '#f4f4f1' },
    { p: [[0.88, 0.35], [0.915, 0.3], [0.9, 1.3], [0.855, 1.3]], c: '#17181c' },
    { p: [[0.8, 0.3], [0.835, 0.25], [0.82, 1.3], [0.785, 1.3]], c: '#17181c' },
    { p: [[0.1, 0.0], [0.34, -0.1], [0.34, -0.55], [0.12, -0.5]], c: '#6f767d', a: 0.7 },
    { p: [[0, 0.5], [0.16, 0.3], [0.16, -1.3], [0, -1.3]], c: '#f1f1ee' },
  ],
  wing: {
    span: 100, arm: 0.46, chord: 31, chordTip: 23, bone: 0.42, sweep: 0.3, point: 1.3, tipAngle: 0.1, amp: 0.62, dihedral: 0.12,
    fold: { ext: 0.16, drop: 0.1 }, tipFrom: 0.1, tipLen: 0.45,
    colors: {
      up: { cov: '#b4bbc0', sec: '#4b5058', pri: '#9aa2a8', tip: '#26292f', scallop: '#e3e6e7' },
      under: { cov: '#cdd2d5', sec: '#5d636b', pri: '#7f868d', tip: '#2e3138' },
    },
  },
};

const osprey = {
  seed: 14, body: [62, 25], neck: [8, 10], head: 10.4, stance: 0.85, neckStand: 1.15, neckFly: 0.08, headFly: -0.12, face: 0.46,
  bill: { len: 10, depth: 6.6, color: '#1c1d22', hook: true, cere: '#9db0bd' },
  eye: { r: 2.3, u: 0.9, v: 0.22, iris: '#f3c313' },
  legs: { len: 14, w: 3.4, toe: 8.5, color: '#b9c4c9', talon: true, thigh: '#f3f2ec' },
  tail: { len: 30, width: 5.6, shape: 'square', color: '#8f8271', spread: 0.32, bars: ['#4b3d31', 4] },
  colors: { back: '#4a392d', belly: '#f6f4ee' },
  marks: [
    { p: [[0.76, 0.25], [1, 0.1], [1, 1.3], [0.76, 1.3]], c: '#f7f5ef' },
    { p: [[0.66, 0.65], [0.8, 0.12], [0.95, 0.12], [0.95, 0.38], [0.82, 0.45], [0.68, 1.0]], c: '#3a2b22' },
    { streaks: [0.8, 0.96, 0.7, 1, 9], c: '#4a392d', w: 1.3 },
    { streaks: [0.54, 0.66, -0.8, -0.1, 22], c: '#8c6d52', w: 1.7, a: 0.6 },
  ],
  wing: {
    span: 122, arm: 0.45, chord: 29, chordTip: 23, bone: 0.4, sweep: 0.42, point: 1.2, tipAngle: 0.14, amp: 0.55, dihedral: 0.05, droop: -0.18, fingers: 5,
    fold: { ext: 0.5, drop: 0.02 }, tipFrom: 0.35, tipLen: 0.5,
    colors: {
      up: { cov: '#4f3d30', sec: '#54422f', pri: '#43342a', tip: '#251d18' },
      under: { cov: '#f5f3ec', gcov: '#8d7a66', sec: '#c9bfae', pri: '#d7cfc0', tip: '#2f2721', wrist: '#2d231d', barring: '#5b4a3b' },
    },
  },
};

const stork = {
  seed: 15, body: [64, 28], neck: [34, 6.6], head: 9.4, stance: 0.38, neckStand: 1.25, neckFly: 0.0, neckBend: 0.24, headFly: -0.06, face: 0.45,
  bill: { len: 34, depth: 5, color: '#d6301f', angle: -0.06, mouth: '#a51c14', gape: 0.3 },
  eye: { r: 1.5, u: 0.93, v: 0.2, ring: '#1b1b1e' },
  legs: { len: 48, w: 2.7, toe: 11, color: '#d8432c', trail: 0.72, thigh: '#efeeea' },
  tail: { len: 17, width: 5, shape: 'round', color: '#f5f4f0', spread: 0.28 },
  colors: { back: '#faf9f5', belly: '#f1efe9' },
  marks: [{ streaks: [0.54, 0.64, -1.05, -0.7, 14], c: '#d9d5cc', w: 1.6, l: 0.05 }],
  wing: {
    span: 126, arm: 0.5, chord: 37, chordTip: 30, bone: 0.36, sweep: 0.14, point: 1, tipAngle: 0.2, amp: 0.46, dihedral: 0.1, fingers: 6, nPri: 11, nSec: 13,
    fold: { ext: 0.18, drop: -0.06 },
    colors: {
      up: { cov: '#faf9f5', gcov: '#f0eee8', sec: '#17181d', pri: '#17181d' },
      under: { cov: '#f4f2ec', gcov: '#eceae3', sec: '#23242a', pri: '#1e1f25' },
    },
  },
};

const godwit = {
  seed: 16, body: [54, 24], neck: [16, 6.4], head: 7.8, stance: 0.16, neckStand: 1.1, neckFly: 0.06, neckTuck: 0.4, face: 0.42,
  bill: { len: 34, depth: 3.2, color: '#d98279', tip: ['#26211f', 0.5], curve: 0.09, gape: 0.12 },
  eye: { r: 1.6, u: 0.9, v: 0.25 },
  legs: { len: 25, w: 2, toe: 8, color: '#33383c', trail: 0.35 },
  tail: { len: 18, width: 4, shape: 'square', color: '#d9d2c5', spread: 0.26, bars: ['#4c4239', 4] },
  colors: { back: '#6b5846', belly: '#b4552f' },
  divide: [[0, 0.0], [0.4, 0.05], [0.6, 0.35], [0.76, 0.55], [0.86, 0.4], [1, 0.3]],
  marks: [
    { p: [[0.78, 0.18], [0.9, 0.3], [1, 0.2], [1, 0.42], [0.88, 0.55], [0.78, 0.4]], c: '#c97a4e' },
    { streaks: [0.6, 0.95, 0.5, 1, 26], c: '#3d3027', w: 1 },
    { streaks: [0.1, 0.55, 0.1, 0.9, 34], c: '#d9b98f', w: 1.7, l: 0.02 },
    { streaks: [0.1, 0.55, 0.1, 0.9, 22], c: '#33281f', w: 1.7, l: 0.02 },
  ],
  wing: {
    span: 82, arm: 0.42, chord: 21, chordTip: 16, bone: 0.4, sweep: 0.5, point: 1.05, tipAngle: 0.02, amp: 0.75, featherW: 3.6,
    fold: { ext: 0.3, drop: 0.04 }, tipFrom: 0.2, tipLen: 0.4,
    colors: {
      up: { cov: '#8c7a66', sec: '#7a6b5a', pri: '#564a40', tip: '#2b2521', edge: '#d8cdbd', scallop: '#d8c8ac' },
      under: { cov: '#cfc6b8', sec: '#bdb3a4', pri: '#a9a093', tip: '#5a5048', barring: '#7d6f60' },
    },
  },
};

const cuckoo = {
  seed: 17, body: [58, 21], neck: [6, 9], head: 9, stance: 0.18, neckStand: 0.65, neckFly: 0.03, face: 0.42,
  bill: { len: 11, depth: 3.8, color: '#33363b', curve: 0.1, lower: '#c9a43c', mouth: '#ec7a2c' },
  eye: { r: 1.9, u: 0.9, v: 0.2, iris: '#e8a81e', ring: '#edc02f' },
  legs: { len: 8, w: 2, toe: 6, color: '#e9b528', thigh: '#dfe0dc' },
  tail: { len: 46, width: 5, shape: 'long', color: '#454b55', spread: 0.2, bars: ['#e7eaec', 4] },
  colors: { back: '#7f8c99', belly: '#eef0ee' },
  marks: [
    { p: [[0.62, 1.3], [1, 1.3], [1, -1.3], [0.62, -1.3]], c: '#93a0ac' },
    { p: [[0, 0.05], [0.4, 0], [0.62, 0.1], [0.62, 1.3], [0, 1.3]], c: '#7f8c99' },
    { bars: [0.1, 0.59, -1.2, -0.05, 13], c: '#3d434c', a: 0.8 },
  ],
  wing: {
    span: 78, arm: 0.36, chord: 20, chordTip: 17, bone: 0.4, sweep: 0.55, point: 1.1, tipAngle: 0.04, amp: 0.6, droop: -0.12,
    fold: { ext: 0.42, drop: -0.16 }, tipFrom: 0.2, tipLen: 0.3,
    colors: {
      up: { cov: '#7f8c99', sec: '#737f8b', pri: '#59626d', tip: '#3c434c' },
      under: { cov: '#e2e5e6', sec: '#aeb5bb', pri: '#9aa2a9', tip: '#5a626b', barring: '#6a727b' },
    },
  },
};

const falcon = {
  seed: 18, body: [60, 28], neck: [6, 12], head: 11, stance: 0.92, neckStand: 1.25, neckFly: 0.05, headFly: -0.1, face: 0.5, chest: 1.12,
  bill: { len: 8.5, depth: 6.4, color: '#4a5866', hook: true, cere: '#f0bd1f' },
  eye: { r: 2.5, u: 0.9, v: 0.16, ring: '#f0bd1f', iris: '#2a1a12' },
  legs: { len: 11, w: 3.4, toe: 9.5, color: '#efb91d', talon: true, thigh: '#eceae4' },
  tail: { len: 28, width: 5.4, shape: 'square', color: '#717c89', spread: 0.24, bars: ['#39424f', 5] },
  colors: { back: '#5c6a7b', belly: '#f2efe8' },
  marks: [
    { p: [[0.76, 0.25], [0.86, 0.0], [1, 0.0], [1, 1.3], [0.74, 1.3]], c: '#2a323e' },
    { p: [[0.87, 0.1], [0.955, 0.1], [0.93, -0.62], [0.9, -0.62]], c: '#2a323e' },
    { bars: [0.08, 0.5, -1.2, -0.1, 11], c: '#39424f', a: 0.75 },
  ],
  wing: {
    span: 104, arm: 0.4, chord: 28, chordTip: 21, bone: 0.4, sweep: 0.52, point: 1.0, tipAngle: 0.0, amp: 0.55,
    fold: { ext: 0.42, drop: 0.0 }, tipFrom: 0.2, tipLen: 0.35,
    colors: {
      up: { cov: '#5c6a7b', sec: '#566373', pri: '#444f5e', tip: '#262d38' },
      under: { cov: '#e6e4de', sec: '#c3c4c3', pri: '#b4b7b9', tip: '#404855', barring: '#55606d' },
    },
  },
};

const scops = {
  seed: 19, body: [44, 27], neck: [2, 13], head: 13.6, stance: 1.12, neckStand: 1.35, neckFly: 0.12, face: 0.66, rump: 0.86,
  bill: { len: 6, depth: 5, color: '#4a463f', hook: true, angle: -0.6 },
  eye: { r: 3.2, u: 0.9, v: 0.1, iris: '#f5c722', disc: '#b9a88e' },
  tufts: '#7d6b55',
  legs: { len: 8, w: 3, toe: 6, color: '#a08c74', talon: true, thigh: '#a08c74' },
  tail: { len: 15, width: 4.6, shape: 'square', color: '#8d7a62', spread: 0.24, bars: ['#4a3e31', 3] },
  colors: { back: '#8d7a62', belly: '#b9a88e' },
  marks: [
    { streaks: [0.08, 0.96, -1, 1, 60], c: '#33291f', w: 1.3, l: 0.05, a: 0.7 },
    { streaks: [0.08, 0.7, -1, 1, 40], c: '#e8dcc4', w: 1.8, l: 0.02, a: 0.75 },
    { streaks: [0.1, 0.6, -0.9, 0, 18], c: '#a65f35', w: 2, l: 0.03, a: 0.5 },
  ],
  wing: {
    span: 74, arm: 0.42, chord: 24, chordTip: 21, bone: 0.4, sweep: 0.3, point: 1.4, round: true, tipAngle: 0.12, amp: 0.7,
    fold: { ext: 0.34, drop: 0.02 },
    colors: {
      up: { cov: '#8d7a62', sec: '#7d6b55', pri: '#6e5d49', scallop: '#e6d8bb', barring: '#e0d2b6' },
      under: { cov: '#cbbda5', sec: '#b8a98f', pri: '#a89980', barring: '#5b4d3d' },
    },
  },
};

const shearwater = {
  seed: 20, body: [64, 24], neck: [7, 8.4], head: 8.8, stance: 0.06, neckStand: 0.5, neckFly: 0.03, face: 0.42,
  bill: { len: 14, depth: 4, color: '#33323a', hook: true, tube: true },
  eye: { r: 1.6, u: 0.9, v: 0.22 },
  legs: { len: 6, w: 2.4, toe: 8, web: true, color: '#55525e' },
  tail: { len: 17, width: 4.6, shape: 'round', color: '#2f2926', spread: 0.24 },
  colors: { back: '#3c3430', belly: '#544a44' },
  marks: [],
  wing: {
    span: 122, arm: 0.48, chord: 17, chordTip: 13, bone: 0.42, sweep: 0.3, point: 1.05, tipAngle: 0.03, amp: 0.38, dihedral: 0.05, droop: -0.08, nSec: 13, featherW: 3.4,
    fold: { ext: 0.34, drop: 0.12 },
    colors: {
      up: { cov: '#40372f', sec: '#372f2a', pri: '#2a2421' },
      under: { cov: '#d9d6d0', gcov: '#aaa59d', sec: '#6a615a', pri: '#554d47' },
    },
  },
};

/** First-year birds, where they differ from adults. */
const juv = {
  arcticTern: merge(tern, {
    bill: { color: '#2a2326', lower: '#7a2a2a' }, legs: { color: '#8a3a34' }, tail: { len: 26, streamer: 3 },
    marks: [
      { p: [[0.74, 0.35], [0.86, 0.12], [1, 0.0], [1, -0.4], [0.86, -0.5], [0.74, -0.1]], c: '#f4f6f7' },
      { p: [[0.86, 0.3], [1, 0], [1, 1.3], [0.9, 1.3]], c: '#eef1f3' },
      { p: [[0.71, 0.4], [0.84, 0.12], [0.91, 0.14], [0.89, 0.6], [0.88, 1.3], [0.7, 1.3]], c: '#1a1d23' },
      { bars: [0.18, 0.52, 0.3, 1.2, 7], c: '#84776a', a: 0.45 },
    ],
    wing: { colors: { up: { bar: '#59606b', scallop: '#c9bda9' } } },
  }),
  rubyThroat: merge(hummer, {
    marks: [
      { p: [[0.1, 0.2], [0.42, -0.12], [0.6, -0.02], [0.6, -0.4], [0.3, -0.5], [0.1, -0.3]], c: '#9fb596', a: 0.6 },
      { p: [[0.66, -0.1], [0.84, -0.2], [1, -0.2], [1, -1.3], [0.62, -1.3]], c: '#efeee6' },
      { streaks: [0.74, 0.95, -0.9, -0.3, 16], c: '#7a8a7c', w: 0.9, l: 0.015 },
      { p: [[0.88, 0.0], [0.95, 0.0], [0.93, 0.32], [0.87, 0.32]], c: '#22332b' },
    ],
    tail: { band: ['#efeee6', 0.82, 1] },
  }),
  barHeaded: merge(goose, {
    colors: { head: '#d9d6cd' },
    marks: [
      { p: [[0.55, 0.2], [0.76, 0.45], [0.76, 1.3], [0.55, 1.3]], c: '#6a6660' },
      { p: [[0.58, -1.3], [0.76, -1.3], [0.76, 0.42], [0.6, 0.3]], c: '#a9a9a4' },
      { p: [[0.8, 0.4], [0.93, 0.5], [0.9, 1.3], [0.78, 1.3]], c: '#7a746b' },
      { p: [[0, 0.5], [0.16, 0.3], [0.16, -1.3], [0, -1.3]], c: '#ecebe6' },
    ],
    bill: { color: '#c9a25c' }, legs: { color: '#c39a5e' },
  }),
  osprey: merge(osprey, {
    eye: { iris: '#e88b1b' }, colors: { back: '#584537' },
    wing: { colors: { up: { scallop: '#efe2cb', edge: '#e6d8bf' } } },
  }),
  whiteStork: merge(stork, {
    bill: { color: '#a8503e', tip: ['#33292a', 0.35], len: 31 }, legs: { color: '#a8604e' },
    wing: { colors: { up: { sec: '#2c2824', pri: '#2a2622' } } },
  }),
  godwit: merge(godwit, {
    colors: { back: '#75634f', belly: '#ddcfb9' },
    marks: [
      { p: [[0.78, 0.25], [0.92, 0.28], [1, 0.18], [1, 0.4], [0.88, 0.52], [0.78, 0.45]], c: '#efe4d0' },
      { p: [[0.5, -0.9], [0.78, -0.9], [0.78, 0.4], [0.58, 0.25]], c: '#cdb795', a: 0.7 },
      { streaks: [0.58, 0.95, 0.3, 1, 30], c: '#54463a', w: 1 },
      { streaks: [0.1, 0.55, 0.1, 0.9, 34], c: '#ecd9b6', w: 1.8, l: 0.02 },
      { streaks: [0.1, 0.55, 0.1, 0.9, 22], c: '#3f3329', w: 1.7, l: 0.02 },
    ],
    bill: { len: 31 },
  }),
  cuckoo: merge(cuckoo, {
    colors: { back: '#5d554f', belly: '#ece8df' },
    marks: [
      { p: [[0.62, 1.3], [1, 1.3], [1, -1.3], [0.62, -1.3]], c: '#8a7d70' },
      { bars: [0.1, 0.98, -1.2, 0, 21], c: '#37312d', a: 0.8 },
      { bars: [0.2, 0.95, 0.1, 1.2, 16], c: '#8f5f3d', a: 0.4 },
      { p: [[0.76, 0.6], [0.8, 0.5], [0.81, 1.3], [0.76, 1.3]], c: '#f6f4ee' },
    ],
    eye: { iris: '#5c4334', ring: '#c9a95a' },
    wing: { colors: { up: { cov: '#61574f', sec: '#574e47', pri: '#463f3a', scallop: '#efe6d8' } } },
  }),
  peregrine: merge(falcon, {
    colors: { back: '#66503f', belly: '#efe2c8' },
    bill: { cere: '#a9bcc6' }, eye: { ring: '#a9bcc6' }, legs: { color: '#cdbb6a', thigh: '#e4d3b4' },
    marks: [
      { p: [[0.76, 0.25], [0.86, 0.1], [1, 0.05], [1, 1.3], [0.74, 1.3]], c: '#a98c6a' },
      { p: [[0.8, 0.35], [0.95, 0.25], [0.93, 0.06], [0.78, 0.1]], c: '#4a382c' },
      { p: [[0.885, 0.1], [0.945, 0.1], [0.925, -0.6], [0.905, -0.6]], c: '#4a382c' },
      { streaks: [0.1, 0.7, -0.95, -0.1, 40], c: '#5c4534', w: 1.9, l: 0.045, a: 0.85 },
    ],
    wing: { colors: { up: { cov: '#66503f', sec: '#5b4738', pri: '#493a30', tip: '#2b221d', scallop: '#d8bd95' }, under: { cov: '#dccbb0' } } },
    tail: { color: '#7d6550', bars: ['#d3bb97', 5] },
  }),
  scops: merge(scops, {}),
  shearwater: merge(shearwater, {}),
};

/** Hatchling: big head, small bill, stub wings, down instead of feathers. */
export function chickOf(L, o = {}) {
  const c = merge(L, {
    chick: true, fluff: !o.naked, tufts: null, over: null,
    body: [L.body[0] * 0.66, L.body[1] * (o.fat ?? 0.98)],
    neck: [L.neck[0] * 0.55, L.neck[1] * 0.98],
    head: L.head * (o.head ?? 1.06),
    bill: { len: Math.max(6, L.bill.len * (o.bill ?? 0.42)), depth: L.bill.depth * 0.95, color: o.billColor || L.bill.color, mouth: o.mouth || '#e8604a', cere: null, gape: 0.95 },
    legs: { len: L.legs.len * (o.legs ?? 0.6), w: L.legs.w * 0.95, toe: (L.legs.toe ?? L.legs.len * 0.32) * 0.8, color: o.legColor || L.legs.color, thigh: o.down, trail: 0 },
    tail: { len: 5, width: 2.4, shape: 'round', color: o.down, streamer: 0, n: 3 },
    colors: { back: o.down, belly: o.belly || shade(o.down, 0.25) },
    eye: { ...L.eye, r: L.eye.r * 1.06, iris: o.iris ?? L.eye.iris, disc: null, ring: null },
  });
  c.tail.bars = c.tail.band = c.tail.rump = c.tail.outer = null;
  c.colors.head = null;
  c.marks = o.marks || [];
  c.divide = undefined;
  return c;
}

const spots = (c, n = 22, u0 = 0.1, u1 = 0.95) => ({ streaks: [u0, u1, 0.1, 1, n], c, w: 2.6, l: 0.02 });
const chick = {
  arcticTern: chickOf(tern, { down: '#a8957a', belly: '#e9e4d8', marks: [spots('#2e2823', 26), { p: [[0.86, 0.1], [1, 0.1], [1, -1.3], [0.86, -1.3]], c: '#2e2823' }], billColor: '#c9675a', legs: 0.9 }),
  rubyThroat: chickOf(hummer, { down: '#3a3432', belly: '#5b4c47', naked: true, bill: 0.28, billColor: '#d6a640', mouth: '#f0a63c', marks: [{ streaks: [0.1, 0.9, 0.5, 1, 14], c: '#c7a46b', w: 1.2, l: 0.05 }] }),
  barHeaded: chickOf(goose, { down: '#a59a5c', belly: '#ecdf94', marks: [{ p: [[0.78, 0.6], [0.95, 0.6], [0.95, 1.3], [0.78, 1.3]], c: '#7a6f45' }], billColor: '#3b3a3c', legColor: '#5c5b52', bill: 0.6, legs: 0.7 }),
  osprey: chickOf(osprey, { down: '#a8937a', belly: '#d9cdb8', marks: [{ p: [[0.3, 0.7], [0.9, 0.6], [0.9, 1.3], [0.3, 1.3]], c: '#e6dcc9' }, { p: [[0.8, 0.12], [0.95, 0.12], [0.95, 0.36], [0.8, 0.36]], c: '#4a3a2e' }], bill: 0.75 }),
  whiteStork: chickOf(stork, { down: '#efede7', belly: '#faf9f5', billColor: '#2c2a2d', legColor: '#c9a99a', bill: 0.3, legs: 0.32, iris: '#23211f' }),
  godwit: chickOf(godwit, { down: '#c79f64', belly: '#ead9b8', marks: [spots('#3a2c20', 24), { p: [[0.8, 0.12], [0.97, 0.12], [0.97, 0.3], [0.8, 0.3]], c: '#3a2c20' }], billColor: '#4b4a4c', legColor: '#7e8b91', bill: 0.34, legs: 0.85, fat: 0.86 }),
  cuckoo: chickOf(cuckoo, { down: '#4a3a38', belly: '#7a5a55', naked: true, mouth: '#ff8a2a', billColor: '#c99a4c', bill: 0.62, fat: 1.15, marks: [spots('#2e2524', 10)] }),
  peregrine: chickOf(falcon, { down: '#eceae4', belly: '#faf8f2', billColor: '#9fb0ba', legColor: '#b9c0b4', bill: 0.8 }),
  scops: chickOf(scops, { down: '#d9d2c4', belly: '#efeae0', marks: [{ bars: [0.1, 0.9, -1, 1, 12], c: '#a89c88', a: 0.35 }], bill: 0.9, head: 0.95 }),
  shearwater: chickOf(shearwater, { down: '#6e655e', belly: '#8f867d', fat: 1.35, bill: 0.7, head: 1.0 }),
};

const adult = {
  arcticTern: tern, rubyThroat: hummer, barHeaded: goose, osprey, whiteStork: stork,
  godwit, cuckoo, peregrine: falcon, scops, shearwater,
};
export const LOOKS = Object.fromEntries(Object.keys(adult).map((k) => [k, { adult: adult[k], juv: juv[k], chick: chick[k] }]));
export const BASE = { tern, hummer, goose, osprey, stork, godwit, cuckoo, falcon, scops, shearwater };
