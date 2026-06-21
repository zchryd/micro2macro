/* ============================================================
   MICRO ⟶ MACRO — an infinite looping cosmic zoom engine
   ------------------------------------------------------------
   Scenes are placed along a logarithmic zoom axis, 2.0 "decades"
   apart. The camera's log-zoom advances forever; rendering wraps
   it around a 18-unit loop. The final scene (the cosmic web) is
   built from the SAME geometry as the first (the atom) — same
   nucleus cluster, same orbital ellipses, same moving bodies —
   so the universe resolves into the opening frame and the zoom
   loops seamlessly.
   ============================================================ */
(() => {
'use strict';

/* ---------------- canvas ---------------- */
const canvas = document.getElementById('view');
const ctx = canvas.getContext('2d');
let W = 0, H = 0, DPR = 1, minDim = 0;

function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 1.75);
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  canvas.style.width = W + 'px';
  canvas.style.height = H + 'px';
  minDim = Math.min(W, H);
}
window.addEventListener('resize', resize);
resize();

/* ---------------- math helpers ---------------- */
const TAU = Math.PI * 2;
const clamp01 = x => x < 0 ? 0 : x > 1 ? 1 : x;
const lerp = (a, b, t) => a + (b - a) * t;
function smooth(a, b, x) { x = clamp01((x - a) / (b - a)); return x * x * (3 - 2 * x); }
function mod(x, m) { return ((x % m) + m) % m; }
function sWrap(x, span) { x = mod(x, span); return x > span / 2 ? x - span : x; }

function mulberry32(seed) {
  return function () {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

/* scale-aware particle: crisp rect when tiny on screen, soft disc when large */
function dot(c, x, y, s, sc) {
  if (s * sc < 3) c.fillRect(x - s / 2, y - s / 2, s, s);
  else { c.beginPath(); c.arc(x, y, s * 0.55, 0, TAU); c.fill(); }
}

/* deterministic fract noise for hand-drawn jitter */
function n1(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }

/* sketchy curve through midpoints of jittered control points.
   pts is a flat [x0,y0,x1,y1,...] array; w = wobble amplitude;
   b = boil frame (quantized time) so lines shiver like hand-drawn
   animation; caller strokes or fills the resulting path. */
function sketchPath(c, pts, w, b, seed, close) {
  const q = [];
  for (let i = 0; i < pts.length; i += 2) {
    const j = i / 2;
    q.push(pts[i] + (n1(seed + j * 7.31 + b * 131.7) - 0.5) * 2 * w,
           pts[i + 1] + (n1(seed + j * 9.17 + b * 97.3) - 0.5) * 2 * w);
  }
  c.beginPath();
  c.moveTo(q[0], q[1]);
  for (let i = 2; i < q.length - 2; i += 2) {
    c.quadraticCurveTo(q[i], q[i + 1], (q[i] + q[i + 2]) / 2, (q[i + 1] + q[i + 3]) / 2);
  }
  c.lineTo(q[q.length - 2], q[q.length - 1]);
  if (close) c.closePath();
}

/* straight-edged jittered polygon (for cubist facets) */
function roughPoly(c, pts, w, b, seed) {
  c.beginPath();
  for (let i = 0; i < pts.length; i += 2) {
    const j = i / 2;
    const x = pts[i] + (n1(seed + j * 5.7 + b * 113.1) - 0.5) * 2 * w;
    const y = pts[i + 1] + (n1(seed + j * 6.3 + b * 89.9) - 0.5) * 2 * w;
    if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
  }
  c.closePath();
}

/* a small painted person for crowd scenes */
const SKIN = ['#f0c49a', '#c98e5f', '#8a5a38', '#6e4226'];
const CLOTHES = ['#e8645a', '#3e9d8e', '#e8b14e', '#7a5ab0', '#5a8fd0', '#d65a8c'];
function person(c, x, y, s, col, skin, pose, ph, t, a) {
  const bob = Math.sin(t * 2.1 + ph) * s * 0.04;
  c.fillStyle = `rgba(0,0,0,${(0.22 * a).toFixed(3)})`;
  c.beginPath(); c.ellipse(x, y + s * 0.02, s * 0.16, s * 0.045, 0, 0, TAU); c.fill();
  c.save();
  c.translate(x, y + bob);
  c.rotate(Math.sin(t * 1.3 + ph) * 0.07);
  c.strokeStyle = col; c.lineWidth = s * 0.05; c.lineCap = 'round';
  // legs
  c.beginPath(); c.moveTo(-s * 0.05, -s * 0.16); c.lineTo(-s * 0.06, -bob);
  c.moveTo(s * 0.05, -s * 0.16); c.lineTo(s * 0.07, -bob); c.stroke();
  // body
  c.fillStyle = col;
  c.beginPath(); c.ellipse(0, -s * 0.26, s * 0.095, s * 0.155, 0, 0, TAU); c.fill();
  // arms
  c.lineWidth = s * 0.045;
  c.beginPath();
  if (pose === 0) {        // arms up — cheering
    c.moveTo(-s * 0.07, -s * 0.34); c.lineTo(-s * 0.19, -s * 0.52);
    c.moveTo(s * 0.07, -s * 0.34); c.lineTo(s * 0.18, -s * 0.50);
  } else if (pose === 1) { // one up, one down
    c.moveTo(-s * 0.07, -s * 0.34); c.lineTo(-s * 0.20, -s * 0.48);
    c.moveTo(s * 0.07, -s * 0.34); c.lineTo(s * 0.14, -s * 0.18);
  } else {                 // at ease
    c.moveTo(-s * 0.07, -s * 0.34); c.lineTo(-s * 0.13, -s * 0.16);
    c.moveTo(s * 0.07, -s * 0.34); c.lineTo(s * 0.13, -s * 0.17);
  }
  c.stroke();
  // head + hair
  c.fillStyle = skin;
  c.beginPath(); c.arc(0, -s * 0.46, s * 0.085, 0, TAU); c.fill();
  c.fillStyle = 'rgba(20,12,10,0.85)';
  c.beginPath(); c.arc(0, -s * 0.48, s * 0.082, Math.PI * 1.05, Math.PI * 1.95); c.fill();
  c.restore();
}

/* out-of-focus highlight: bright-rimmed disc, the signature of a lens */
function bokeh(c, x, y, r, col, a) {
  if (a <= 0.003 || r <= 0) return;
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, col.replace('$', (a * 0.55).toFixed(3)));
  g.addColorStop(0.78, col.replace('$', (a * 0.75).toFixed(3)));
  g.addColorStop(0.93, col.replace('$', a.toFixed(3)));
  g.addColorStop(1, col.replace('$', '0'));
  c.fillStyle = g;
  c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
}

/* tapered quad between two points — limbs, streaks */
function limb(c, x0, y0, x1, y1, w0, w1, fill, outline) {
  const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1;
  const nx = -dy / L, ny = dx / L;
  c.beginPath();
  c.moveTo(x0 + nx * w0, y0 + ny * w0);
  c.lineTo(x1 + nx * w1, y1 + ny * w1);
  c.lineTo(x1 - nx * w1, y1 - ny * w1);
  c.lineTo(x0 - nx * w0, y0 - ny * w0);
  c.closePath();
  c.fillStyle = fill; c.fill();
  if (outline) { c.strokeStyle = outline; c.stroke(); }
}

/* soft radial glow — col is an rgba template with '$' for alpha */
function glow(c, x, y, r, col, a) {
  if (a <= 0.003 || r <= 0) return;
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, col.replace('$', a.toFixed(3)));
  g.addColorStop(1, col.replace('$', '0'));
  c.fillStyle = g;
  c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
}

/* ============================================================
   SHARED GEOMETRY — the atom and the cosmic web are built from
   these same constants. This is what closes the loop.
   ============================================================ */
const ORBITS = [
  { r: 0.50, asp: 0.42, tilt: 0.0,           speed: 0.55,  ea: 0.4, n: 2 },
  { r: 0.74, asp: 0.40, tilt: Math.PI / 3,   speed: -0.38, ea: 2.2, n: 2 },
  { r: 0.98, asp: 0.44, tilt: -Math.PI / 3,  speed: 0.27,  ea: 4.8, n: 3 },
];
function orbitPt(o, ang, out) {
  const x = Math.cos(ang) * o.r, y = Math.sin(ang) * o.r * o.asp;
  const c = Math.cos(o.tilt), s = Math.sin(o.tilt);
  out[0] = x * c - y * s; out[1] = x * s + y * c;
}
const NUC = [
  [0, 0], [0.075, 0.018], [-0.045, 0.062], [-0.063, -0.045],
  [0.027, -0.072], [0.081, -0.054], [-0.009, 0.09], [0.045, 0.08],
];

/* ============================================================
   SCENES
   ============================================================ */
const D = 2.0;            // decades between scenes on the visual axis
const _p = [0, 0];        // scratch point

const SCENES = [

/* ---------- 0 · THE ATOM · 10⁻¹⁰ m ---------- */
{
  name: 'THE ATOM', rail: 'ATOM', sub: 'electron shells · helium', exp: -10,
  bg: [6, 9, 20], maxR: 1.6,
  init() {
    const r = mulberry32(11);
    this.fuzz = [];
    for (let i = 0; i < 46; i++) this.fuzz.push({
      a: r() * TAU, r: 0.18 + r() * 1.1, sp: (r() - 0.5) * 0.2,
      sz: 0.004 + r() * 0.007, al: 0.08 + r() * 0.22, tw: 0.5 + r() * 2, ph: r() * TAU,
    });
  },
  draw(c, t, rel, a, sc) {
    const sol = smooth(-0.9, -0.25, rel);   // nucleus crispness (soft while huge)
    const hf = lerp(0.5, 1, smooth(-1.4, -0.5, rel));   // settle in gently while huge
    glow(c, 0, 0, 1.5, 'rgba(70,120,255,$)', a * 0.05);

    // quantum fuzz
    for (const p of this.fuzz) {
      const rr = p.r + 0.03 * Math.sin(t * p.tw + p.ph);
      const x = Math.cos(p.a + t * p.sp) * rr, y = Math.sin(p.a + t * p.sp) * rr * 0.9;
      c.globalAlpha = a * p.al * (0.6 + 0.4 * Math.sin(t * 2 + p.ph));
      c.fillStyle = 'rgba(140,210,255,0.6)';
      dot(c, x, y, p.sz, sc);
    }
    c.globalAlpha = a;

    // orbital shells
    c.strokeStyle = `rgba(120,225,255,${(0.30 * hf).toFixed(3)})`;
    c.lineWidth = 0.007;
    for (const o of ORBITS) {
      c.beginPath(); c.ellipse(0, 0, o.r, o.r * o.asp, o.tilt, 0, TAU); c.stroke();
    }

    // electrons + trails
    for (const o of ORBITS) {
      for (let j = 0; j < o.n; j++) {
        const base = o.ea + j * TAU / o.n + t * o.speed;
        for (let k = 7; k >= 1; k--) {
          orbitPt(o, base - k * 0.09 * Math.sign(o.speed), _p);
          const f = 1 - k / 8;
          glow(c, _p[0], _p[1], 0.045 * f + 0.01, 'rgba(150,235,255,$)', a * 0.45 * f * f * hf);
        }
        orbitPt(o, base, _p);
        glow(c, _p[0], _p[1], 0.075, 'rgba(170,240,255,$)', a * 0.85 * hf);
        c.globalAlpha = a * hf;
        c.fillStyle = '#eafcff';
        c.beginPath(); c.arc(_p[0], _p[1], 0.016, 0, TAU); c.fill();
      }
    }

    // nucleus — violet haze when distant (echoing the cosmic web), crisp nucleons up close
    glow(c, 0, 0, 0.30, 'rgba(190,150,255,$)', a * 0.55);
    if (sol > 0.01) {
      for (let i = 0; i < NUC.length; i++) {
        const n = NUC[i];
        const wob = 0.004 * Math.sin(t * 3 + i * 2.1);
        const g = c.createRadialGradient(n[0] - 0.018, n[1] - 0.018, 0.004, n[0], n[1], 0.058);
        g.addColorStop(0, '#fff3e2');
        g.addColorStop(0.4, i % 2 ? '#ffb36b' : '#9fb0d8');
        g.addColorStop(1, 'rgba(25,22,48,0.95)');
        c.globalAlpha = a * sol;
        c.fillStyle = g;
        c.beginPath(); c.arc(n[0] + wob, n[1] - wob, 0.052, 0, TAU); c.fill();
      }
      c.globalAlpha = a;
    }
    glow(c, 0, 0, 0.15, 'rgba(255,225,190,$)', a * 0.45);
  },
},

/* ---------- 1 · MOLECULE · 10⁻⁹ m ---------- */
{
  name: 'MOLECULE', rail: 'MOLECULE', sub: 'covalent lattice · 10⁻⁹ m', exp: -9,
  bg: [3, 14, 12], maxR: 1.3,
  init() {
    const r = mulberry32(23);
    this.atoms = [{ x: 0, y: 0, rad: 0.115, col: 0, center: true }];
    this.bonds = [];
    const ring1 = [], ring2 = [];
    for (let i = 0; i < 6; i++) {
      const a1 = i / 6 * TAU;
      ring1.push(this.atoms.length);
      this.atoms.push({ x: Math.cos(a1) * 0.5, y: Math.sin(a1) * 0.5, rad: 0.09, col: 1 + i % 2, center: false });
      this.bonds.push({ a: 0, b: ring1[i], c: true });
    }
    for (let i = 0; i < 6; i++) {
      const a2 = (i + 0.5) / 6 * TAU;
      ring2.push(this.atoms.length);
      this.atoms.push({ x: Math.cos(a2) * 0.95, y: Math.sin(a2) * 0.95, rad: 0.07 + r() * 0.015, col: 1 + (i + 1) % 2, center: false });
      this.bonds.push({ a: ring1[i], b: ring2[i], c: false });
      this.bonds.push({ a: ring1[(i + 1) % 6], b: ring2[i], c: false });
    }
    for (let i = 0; i < 6; i++) this.bonds.push({ a: ring1[i], b: ring1[(i + 1) % 6], c: false });
    this.cols = ['#7ee8c9', '#3fd9a4', '#58a8e8'];
  },
  draw(c, t, rel, a) {
    const ca = smooth(-0.85, -0.18, rel);   // central atom yields to the real atom inside
    const hf = lerp(0.35, 1, smooth(-1.3, -0.4, rel)); // soften the lattice while huge
    glow(c, 0, 0, 1.4, 'rgba(40,200,150,$)', a * 0.05);

    const px = i => this.atoms[i].x + 0.008 * Math.sin(t * 2 + i * 1.7);
    const py = i => this.atoms[i].y + 0.008 * Math.cos(t * 1.7 + i * 2.3);

    // bonds
    for (const b of this.bonds) {
      const al = (b.c ? ca : 1) * hf;
      if (al < 0.02) continue;
      c.strokeStyle = `rgba(190,255,230,${(0.22 * al * a).toFixed(3)})`;
      c.lineWidth = 0.022;
      c.beginPath(); c.moveTo(px(b.a), py(b.a)); c.lineTo(px(b.b), py(b.b)); c.stroke();
      c.strokeStyle = `rgba(240,255,250,${(0.30 * al * a).toFixed(3)})`;
      c.lineWidth = 0.007;
      c.beginPath(); c.moveTo(px(b.a), py(b.a)); c.lineTo(px(b.b), py(b.b)); c.stroke();
    }

    // atoms as shaded spheres
    for (let i = 0; i < this.atoms.length; i++) {
      const at = this.atoms[i];
      const al = at.center ? ca : 1;
      if (al < 0.02) continue;
      const x = px(i), y = py(i);
      glow(c, x, y, at.rad * 2.2, 'rgba(120,255,210,$)', a * al * 0.25);
      const g = c.createRadialGradient(x - at.rad * 0.35, y - at.rad * 0.35, at.rad * 0.08, x, y, at.rad);
      g.addColorStop(0, '#eafff6');
      g.addColorStop(0.45, this.cols[at.col]);
      g.addColorStop(1, 'rgba(6,30,26,0.95)');
      c.globalAlpha = a * al;
      c.fillStyle = g;
      c.beginPath(); c.arc(x, y, at.rad, 0, TAU); c.fill();
    }
    c.globalAlpha = a;
  },
},

/* ---------- 2 · DNA · 10⁻⁸ m ---------- */
{
  name: 'DNA', rail: 'DNA', sub: 'the double helix · 10⁻⁸ m', exp: -8,
  bg: [4, 13, 16], maxR: 1.3,
  init() {},
  draw(c, t, rel, a) {
    glow(c, 0, 0, 1.35, 'rgba(60,180,200,$)', a * 0.05);
    a *= lerp(0.35, 1, smooth(-1.35, -0.45, rel)); // soften while huge
    const f = 5.2, amp = 0.40, ph0 = t * 0.45;

    // base-pair rungs (two-tone, meeting at centre)
    let idx = 0;
    for (let y = -1.0; y <= 1.001; y += 0.105, idx++) {
      const ph = y * f + ph0;
      const x1 = Math.sin(ph) * amp, x2 = -x1;
      const depth = Math.cos(ph) * 0.5 + 0.5;
      if (Math.abs(x1) < 0.06) continue;
      const al = a * (0.30 + 0.45 * depth);
      const colA = idx % 2 ? '255,157,92' : '255,209,102';
      const colB = idx % 2 ? '92,232,200' : '74,168,255';
      c.lineWidth = 0.024;
      c.strokeStyle = `rgba(${colA},${al.toFixed(3)})`;
      c.beginPath(); c.moveTo(x1, y); c.lineTo(0, y); c.stroke();
      c.strokeStyle = `rgba(${colB},${al.toFixed(3)})`;
      c.beginPath(); c.moveTo(0, y); c.lineTo(x2, y); c.stroke();
    }

    // the two backbones, as depth-shaded beads
    for (let s = 0; s < 2; s++) {
      const off = s * Math.PI;
      const col = s ? '255,180,84' : '86,232,200';
      for (let y = -1.08; y <= 1.081; y += 0.026) {
        const ph = y * f + ph0 + off;
        const x = Math.sin(ph) * amp;
        const depth = Math.cos(ph) * 0.5 + 0.5;
        const rr = 0.030 * (0.7 + 0.45 * depth);
        c.globalAlpha = a * (0.35 + 0.6 * depth);
        c.fillStyle = `rgb(${col})`;
        c.beginPath(); c.arc(x, y, rr, 0, TAU); c.fill();
      }
    }
    c.globalAlpha = a;
    glow(c, 0, 0, 0.5, 'rgba(120,240,230,$)', a * 0.08);
  },
},

/* ---------- 3 · THE CELL · 10⁻⁵ m ---------- */
{
  name: 'THE CELL', rail: 'CELL', sub: 'nucleus & organelles · 10⁻⁵ m', exp: -5,
  bg: [16, 8, 14], maxR: 1.3,
  init() {
    const r = mulberry32(37);
    this.mito = [];
    for (let i = 0; i < 9; i++) {
      const ang = r() * TAU, rad = 0.42 + r() * 0.42;
      this.mito.push({
        x: Math.cos(ang) * rad, y: Math.sin(ang) * rad * 0.92,
        rot: r() * TAU, len: 0.15 + r() * 0.09, wid: 0.055 + r() * 0.02, ph: r() * TAU,
      });
    }
    this.ribo = [];
    for (let i = 0; i < 44; i++) {
      const ang = r() * TAU, rad = 0.36 + r() * 0.55;
      this.ribo.push({ x: Math.cos(ang) * rad, y: Math.sin(ang) * rad * 0.92, s: 0.005 + r() * 0.005 });
    }
    this.cyto = [];
    for (let i = 0; i < 60; i++) this.cyto.push({
      r: 0.40 + r() * 0.5, a: r() * TAU, sp: 0.015 + r() * 0.05, s: 0.006 + r() * 0.009, al: 0.15 + r() * 0.3,
    });
    this.chrom = [];
    for (let i = 0; i < 5; i++) {
      const pts = [];
      let x = (r() - 0.5) * 0.2, y = (r() - 0.5) * 0.2;
      for (let k = 0; k < 6; k++) { pts.push([x, y]); x += (r() - 0.5) * 0.16; y += (r() - 0.5) * 0.16; }
      this.chrom.push(pts);
    }
  },
  membranePath(c, t, s) {
    c.beginPath();
    for (let i = 0; i <= 64; i++) {
      const th = i / 64 * TAU;
      const rr = (1 + 0.05 * Math.sin(3 * th + t * 0.5 + 1.7)
                    + 0.03 * Math.sin(5 * th - t * 0.33)
                    + 0.018 * Math.sin(8 * th + t * 0.7 + 4)) * s;
      const x = Math.cos(th) * rr, y = Math.sin(th) * rr * 0.94;
      if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
    }
    c.closePath();
  },
  draw(c, t, rel, a) {
    const ca = smooth(-0.9, -0.2, rel);   // nucleus opens up while huge (DNA inside)
    glow(c, 0, 0, 1.35, 'rgba(255,120,140,$)', a * 0.05);

    // membrane
    this.membranePath(c, t, 1);
    c.fillStyle = `rgba(255,150,160,${(0.05 * a).toFixed(3)})`; c.fill();
    c.strokeStyle = `rgba(255,170,190,${(0.5 * a).toFixed(3)})`; c.lineWidth = 0.014; c.stroke();
    this.membranePath(c, t, 0.962);
    c.strokeStyle = `rgba(255,170,190,${(0.18 * a).toFixed(3)})`; c.lineWidth = 0.008; c.stroke();

    // cytoplasm flow
    for (const p of this.cyto) {
      const ang = p.a + t * p.sp;
      c.globalAlpha = a * p.al;
      c.fillStyle = '#ffd2c8';
      c.beginPath(); c.arc(Math.cos(ang) * p.r, Math.sin(ang) * p.r * 0.9, p.s, 0, TAU); c.fill();
    }
    c.globalAlpha = a;

    // ribosomes
    c.fillStyle = `rgba(255,217,176,${(0.35 * a).toFixed(3)})`;
    for (const p of this.ribo) { c.beginPath(); c.arc(p.x, p.y, p.s, 0, TAU); c.fill(); }

    // mitochondria
    for (const m of this.mito) {
      c.save();
      c.translate(m.x + 0.006 * Math.sin(t + m.ph), m.y + 0.006 * Math.cos(t * 0.8 + m.ph));
      c.rotate(m.rot + 0.05 * Math.sin(t * 0.6 + m.ph));
      c.fillStyle = `rgba(255,120,110,${(0.28 * a).toFixed(3)})`;
      c.beginPath(); c.ellipse(0, 0, m.len, m.wid, 0, 0, TAU); c.fill();
      c.strokeStyle = `rgba(255,160,140,${(0.5 * a).toFixed(3)})`;
      c.lineWidth = 0.007;
      c.beginPath(); c.ellipse(0, 0, m.len, m.wid, 0, 0, TAU); c.stroke();
      c.lineWidth = 0.006;
      c.strokeStyle = `rgba(255,190,170,${(0.4 * a).toFixed(3)})`;
      for (let k = -1; k <= 1; k++) {
        c.beginPath();
        c.arc(k * m.len * 0.45, m.wid * 0.9, m.wid * 0.85, Math.PI * 1.15, Math.PI * 1.85);
        c.stroke();
      }
      c.restore();
    }

    // nucleus
    const nf = a * lerp(0.3, 1, ca);
    const g = c.createRadialGradient(-0.05, -0.05, 0.02, 0, 0, 0.30);
    g.addColorStop(0, `rgba(58,28,64,${(0.85 * nf).toFixed(3)})`);
    g.addColorStop(1, `rgba(30,14,36,${(0.9 * nf).toFixed(3)})`);
    c.fillStyle = g;
    c.beginPath(); c.arc(0, 0, 0.30, 0, TAU); c.fill();
    c.strokeStyle = `rgba(220,150,235,${(0.55 * a * ca).toFixed(3)})`;
    c.lineWidth = 0.010;
    c.beginPath(); c.arc(0, 0, 0.30, 0, TAU); c.stroke();
    c.strokeStyle = `rgba(220,150,235,${(0.2 * a * ca).toFixed(3)})`;
    c.beginPath(); c.arc(0, 0, 0.317, 0, TAU); c.stroke();

    // chromatin (a whisper of the DNA within) — yields to the real DNA inside
    if (ca > 0.02) {
      c.strokeStyle = `rgba(176,122,208,${(0.6 * a * ca).toFixed(3)})`;
      c.lineWidth = 0.012; c.lineJoin = 'round';
      for (const pts of this.chrom) {
        c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
        for (let k = 1; k < pts.length; k++) c.lineTo(pts[k][0], pts[k][1]);
        c.stroke();
      }
    }
    glow(c, 0, 0, 0.34, 'rgba(200,120,230,$)', a * 0.18 * ca);
  },
},

/* ---------- 4 · THE EYE · 10⁻² m ---------- */
{
  name: 'THE EYE', rail: 'EYE', sub: 'human iris · 10⁻² m', exp: -2,
  bg: [14, 10, 7], maxR: 5.2,
  init() {
    const r = mulberry32(53);
    this.fibers = [];
    for (let i = 0; i < 230; i++) {
      const hue = r();
      this.fibers.push({
        ang: r() * TAU, inn: 0.265 + r() * 0.04, out: 0.46 + r() * 0.155,
        bow: (r() - 0.5) * 0.06, w: 0.0035 + r() * 0.0055,
        al: 0.18 + r() * 0.42, hue,
      });
    }
    this.flecks = [];
    for (let i = 0; i < 42; i++) {
      const ang = r() * TAU, rad = 0.29 + r() * 0.09;
      this.flecks.push({ x: Math.cos(ang) * rad, y: Math.sin(ang) * rad, s: 0.006 + r() * 0.008, al: 0.3 + r() * 0.4 });
    }
    this.veins = [];
    for (let i = 0; i < 10; i++) {
      const side = r() > 0.5 ? 1 : -1;
      const a0 = (r() - 0.5) * 1.1 + (side > 0 ? 0 : Math.PI);
      this.veins.push({
        x0: Math.cos(a0) * 1.28, y0: Math.sin(a0) * 0.55,
        x1: Math.cos(a0) * 0.78, y1: Math.sin(a0) * 0.40,
        cx: Math.cos(a0) * 1.0 + (r() - 0.5) * 0.3, cy: Math.sin(a0) * 0.5 + (r() - 0.5) * 0.3,
        w: 0.006 + r() * 0.009,
      });
    }
  },
  draw(c, t, rel, a) {
    // sclera
    const sg = c.createRadialGradient(0, -0.06, 0.2, 0, 0, 1.38);
    sg.addColorStop(0, `rgba(216,207,192,${a.toFixed(3)})`);
    sg.addColorStop(0.62, `rgba(168,156,138,${a.toFixed(3)})`);
    sg.addColorStop(1, `rgba(82,73,62,${a.toFixed(3)})`);
    c.fillStyle = sg;
    c.beginPath(); c.arc(0, 0, 1.38, 0, TAU); c.fill();

    // veins
    c.lineCap = 'round';
    for (const v of this.veins) {
      c.strokeStyle = `rgba(190,62,52,${(0.15 * a).toFixed(3)})`;
      c.lineWidth = v.w;
      c.beginPath(); c.moveTo(v.x0, v.y0); c.quadraticCurveTo(v.cx, v.cy, v.x1, v.y1); c.stroke();
    }

    // iris base
    const ig = c.createRadialGradient(0, 0, 0.18, 0, 0, 0.62);
    ig.addColorStop(0, `rgba(28,18,8,${a.toFixed(3)})`);
    ig.addColorStop(0.4, `rgba(122,85,38,${a.toFixed(3)})`);
    ig.addColorStop(0.82, `rgba(74,58,22,${a.toFixed(3)})`);
    ig.addColorStop(1, `rgba(36,26,10,${a.toFixed(3)})`);
    c.fillStyle = ig;
    c.beginPath(); c.arc(0, 0, 0.62, 0, TAU); c.fill();

    // fibers
    for (const f of this.fibers) {
      const drift = f.ang + 0.01 * Math.sin(t * 0.3 + f.ang * 3);
      const ca = Math.cos(drift), sa = Math.sin(drift);
      const r1 = f.inn, r2 = f.out, rm = (r1 + r2) / 2;
      const red =   Math.round(lerp(201, 94, f.hue));
      const green = Math.round(lerp(138, 125, f.hue));
      const blue =  Math.round(lerp(61, 74, f.hue));
      c.strokeStyle = `rgba(${red},${green},${blue},${(f.al * a).toFixed(3)})`;
      c.lineWidth = f.w;
      c.beginPath();
      c.moveTo(ca * r1, sa * r1);
      c.quadraticCurveTo(ca * rm - sa * f.bow, sa * rm + ca * f.bow, ca * r2, sa * r2);
      c.stroke();
    }

    // collar flecks
    for (const fl of this.flecks) {
      c.fillStyle = `rgba(232,186,96,${(fl.al * a).toFixed(3)})`;
      c.beginPath(); c.arc(fl.x, fl.y, fl.s, 0, TAU); c.fill();
    }

    // sphincter & limbal rings
    c.strokeStyle = `rgba(18,12,4,${(0.5 * a).toFixed(3)})`;
    c.lineWidth = 0.065;
    c.beginPath(); c.arc(0, 0, 0.30, 0, TAU); c.stroke();
    c.strokeStyle = `rgba(8,6,3,${(0.85 * a).toFixed(3)})`;
    c.lineWidth = 0.05;
    c.beginPath(); c.arc(0, 0, 0.612, 0, TAU); c.stroke();

    // pupil — the dark doorway the cell shrinks into
    const pr = 0.225 + 0.013 * Math.sin(t * 0.45);
    c.fillStyle = `rgba(3,3,4,${a.toFixed(3)})`;
    c.beginPath(); c.arc(0, 0, pr, 0, TAU); c.fill();

    // catchlights
    glow(c, -0.17, -0.22, 0.16, 'rgba(255,250,240,$)', a * 0.32);
    c.fillStyle = `rgba(255,255,255,${(0.8 * a).toFixed(3)})`;
    c.beginPath(); c.arc(-0.15, -0.20, 0.038, 0, TAU); c.fill();
    c.fillStyle = `rgba(255,255,255,${(0.35 * a).toFixed(3)})`;
    c.beginPath(); c.arc(0.10, 0.14, 0.016, 0, TAU); c.fill();

    // eyelids — skin dissolves into the dark with distance from the eye
    const lg = c.createRadialGradient(0, 0, 1.3, 0, 0, 4.2);
    lg.addColorStop(0, `rgba(21,13,9,${a.toFixed(3)})`);
    lg.addColorStop(0.45, `rgba(13,8,6,${(0.85 * a).toFixed(3)})`);
    lg.addColorStop(1, 'rgba(8,5,4,0)');
    c.fillStyle = lg;
    c.beginPath();
    c.moveTo(-5, 0.0); c.lineTo(-1.75, 0.0); c.quadraticCurveTo(0, -1.16, 1.75, 0.0); c.lineTo(5, 0.0);
    c.lineTo(5, -5); c.lineTo(-5, -5); c.closePath(); c.fill();
    c.beginPath();
    c.moveTo(-5, 0.0); c.lineTo(-1.75, 0.0); c.quadraticCurveTo(0, 1.06, 1.75, 0.0); c.lineTo(5, 0.0);
    c.lineTo(5, 5); c.lineTo(-5, 5); c.closePath(); c.fill();

    // lid edges
    c.strokeStyle = `rgba(0,0,0,${(0.55 * a).toFixed(3)})`;
    c.lineWidth = 0.04;
    c.beginPath(); c.moveTo(-1.75, 0.0); c.quadraticCurveTo(0, -1.16, 1.75, 0.0); c.stroke();
    c.lineWidth = 0.028;
    c.beginPath(); c.moveTo(-1.75, 0.0); c.quadraticCurveTo(0, 1.06, 1.75, 0.0); c.stroke();

    // tear duct
    c.fillStyle = `rgba(150,62,52,${(0.4 * a).toFixed(3)})`;
    c.beginPath(); c.ellipse(-1.5, 0.01, 0.09, 0.05, 0.2, 0, TAU); c.fill();
  },
},

/* ============================================================
   THE LIVED HOUR — eye to Earth. One human evening, shot on
   film: golden hour on skin, the peak of the air, a night that
   holds its breath, blue-hour streets, a nervous system of
   city light, and dawn at the edge of the map. Rotoscoped
   figures, photographic light, frozen peak-action frames.
   The camera cuts hard here; everywhere else it floats.
   ============================================================ */

/* ---------- THE FACE · 2 × 10⁻¹ m ---------- */
{
  name: 'THE FACE', rail: 'FACE', sub: 'golden hour on skin · 2 × 10⁻¹ m', exp: -0.7,
  bg: [14, 11, 12], maxR: 1.9,
  init() {
    const r = mulberry32(149);
    // three-quarter profile, the right eye at the origin
    this.silh = [
      0.55, -0.95, 0.10, -0.84, -0.10, -0.74, -0.24, -0.44, -0.29, -0.27, -0.26, -0.18,
      -0.36, 0.02, -0.42, 0.12, -0.31, 0.17, -0.34, 0.30, -0.30, 0.42, -0.24, 0.50,
      -0.16, 0.62, 0.05, 0.71, 0.24, 0.73, 0.52, 0.55, 0.60, 0.28, 0.62, 0.10,
      0.70, -0.20, 0.72, -0.50, 0.66, -0.75,
    ];
    this.hairTop = [
      -0.10, -0.74, 0.02, -0.92, 0.30, -1.02, 0.62, -0.96, 0.82, -0.72, 0.88, -0.38,
      0.80, -0.05, 0.66, 0.06, 0.62, 0.10, 0.70, -0.20, 0.72, -0.50, 0.66, -0.75,
      0.55, -0.95, 0.10, -0.84,
    ];
    this.strands = [];
    for (let i = 0; i < 9; i++) {
      const sy = -0.95 + r() * 0.50, sx = 0.55 + r() * 0.25;
      this.strands.push({
        p: [sx, sy, sx + 0.22, sy - 0.02 + r() * 0.05, sx + 0.45 + r() * 0.22, sy + 0.05 + r() * 0.13],
        w: 0.009 + r() * 0.011, al: 0.3 + r() * 0.5,
      });
    }
    this.stubble = [];
    for (let i = 0; i < 110; i++) {
      const x = -0.16 + r() * 0.55, y = 0.36 + r() * 0.34;
      if (y > 0.72 - x * 0.12) continue;
      this.stubble.push({ x, y, s: 0.0035 + r() * 0.0035 });
    }
    this.beads = [
      { x: 0.30, y: -0.46 }, { x: 0.41, y: -0.22 }, { x: 0.12, y: -0.62 },
      { x: 0.45, y: 0.06 }, { x: 0.26, y: -0.08 },
    ];
    this.fly = [];
    for (let i = 0; i < 5; i++) this.fly.push({
      x: -0.50 - r() * 0.28, y: -0.28 + r() * 0.60, s: 0.007 + r() * 0.006,
    });
    this.lashes = [];
    for (let i = 0; i < 9; i++) {
      const u = i / 8;
      this.lashes.push({
        x: lerp(-0.15, 0.13, u), y: -0.050 - Math.sin(u * Math.PI) * 0.012,
        dx: -0.014 - u * 0.010, dy: -0.028 + u * 0.008,
      });
    }
    this.browHairs = [];
    for (let i = 0; i < 13; i++) {
      const u = i / 12;
      this.browHairs.push({
        x: lerp(-0.26, 0.18, u), y: -0.150 - Math.sin(u * Math.PI) * 0.045,
        dx: 0.020 + u * 0.012, dy: -0.016 + u * 0.010,
      });
    }
  },
  silhPath(c, b) { sketchPath(c, this.silh, 0.004, b, 1.1, true); },
  draw(c, t, rel, a) {
    const b = Math.floor(t * 6);
    const ca = smooth(-0.85, -0.15, rel);
    const hf = lerp(0.45, 1, smooth(-1.3, -0.4, rel));

    // sunset through trees, out of focus
    bokeh(c, 0.98, -0.45, 0.34, 'rgba(255,150,60,$)', a * 0.16);
    bokeh(c, 1.12, 0.18, 0.26, 'rgba(255,190,90,$)', a * 0.12);
    bokeh(c, -1.08, -0.72, 0.30, 'rgba(90,140,160,$)', a * 0.08);
    bokeh(c, -1.18, 0.55, 0.22, 'rgba(255,120,70,$)', a * 0.07);

    // skin — golden key from the right, teal fill from the left
    const base = c.createLinearGradient(-0.5, 0, 0.75, 0);
    base.addColorStop(0, `rgba(74,42,40,${a.toFixed(3)})`);
    base.addColorStop(0.45, `rgba(138,82,56,${a.toFixed(3)})`);
    base.addColorStop(1, `rgba(214,140,88,${a.toFixed(3)})`);
    c.fillStyle = base;
    this.silhPath(c, b); c.fill();

    c.save();
    this.silhPath(c, b); c.clip();
    const teal = c.createLinearGradient(-0.45, 0, 0.15, 0);
    teal.addColorStop(0, `rgba(38,68,86,${(0.40 * a).toFixed(3)})`);
    teal.addColorStop(1, 'rgba(38,68,86,0)');
    c.fillStyle = teal; c.fillRect(-0.6, -1.1, 0.8, 2.2);
    glow(c, 0.20, 0.13, 0.30, 'rgba(255,196,130,$)', a * 0.40);   // cheek
    glow(c, 0.16, -0.55, 0.32, 'rgba(255,210,150,$)', a * 0.22);  // forehead
    glow(c, -0.01, -0.01, 0.21, 'rgba(36,18,16,$)', a * 0.50);    // socket
    glow(c, 0.02, 0.62, 0.30, 'rgba(20,10,12,$)', a * 0.45);      // jaw shadow
    glow(c, -0.22, -0.02, 0.12, 'rgba(40,20,18,$)', a * 0.35);    // nose shadow
    c.fillStyle = `rgba(30,16,12,${(0.30 * a).toFixed(3)})`;
    for (const sb of this.stubble) c.fillRect(sb.x, sb.y, sb.s, sb.s);
    c.restore();

    // hair mass, rim-lit, whipping
    c.fillStyle = `rgba(16,9,8,${(0.96 * a).toFixed(3)})`;
    sketchPath(c, this.hairTop, 0.006, b, 2.2, true); c.fill();
    c.lineCap = 'round';
    for (let i = 0; i < this.strands.length; i++) {
      const st = this.strands[i];
      c.lineWidth = st.w;
      c.save(); c.translate(0.05, -0.015);            // motion ghost
      c.strokeStyle = `rgba(255,170,90,${(st.al * 0.18 * a * hf).toFixed(3)})`;
      sketchPath(c, st.p, 0.006, b, 50 + i, false); c.stroke();
      c.restore();
      c.strokeStyle = `rgba(255,196,120,${(st.al * a * hf).toFixed(3)})`;
      sketchPath(c, st.p, 0.006, b, 50 + i, false); c.stroke();
    }
    // rim light down the back of the skull and neck
    c.strokeStyle = `rgba(255,206,140,${(0.75 * a * hf).toFixed(3)})`;
    c.lineWidth = 0.018;
    sketchPath(c, [0.63, 0.12, 0.705, -0.20, 0.72, -0.50], 0.004, b, 3.3, false); c.stroke();
    c.lineWidth = 0.012;
    sketchPath(c, [0.52, 0.55, 0.40, 0.78, 0.38, 0.95], 0.004, b, 3.4, false); c.stroke();

    // neck falls to shadow
    const ng = c.createLinearGradient(0, 0.62, 0, 1.05);
    ng.addColorStop(0, `rgba(96,52,38,${a.toFixed(3)})`);
    ng.addColorStop(1, `rgba(28,14,14,${a.toFixed(3)})`);
    c.fillStyle = ng;
    c.beginPath();
    c.moveTo(-0.12, 0.64); c.quadraticCurveTo(0.10, 0.74, 0.34, 0.66);
    c.lineTo(0.40, 1.05); c.lineTo(-0.10, 1.05); c.closePath(); c.fill();

    // brow — a dark decisive stroke, then its hairs
    c.fillStyle = `rgba(26,13,8,${(0.9 * a).toFixed(3)})`;
    roughPoly(c, [-0.28, -0.125, -0.10, -0.195, 0.16, -0.185, 0.21, -0.140, 0.00, -0.150, -0.24, -0.095], 0.004, b, 4.4);
    c.fill();
    c.strokeStyle = `rgba(20,10,6,${(0.7 * a).toFixed(3)})`;
    c.lineWidth = 0.006;
    for (const bh of this.browHairs) {
      c.beginPath(); c.moveTo(bh.x, bh.y); c.lineTo(bh.x + bh.dx, bh.y + bh.dy); c.stroke();
    }
    // furrow — the effort
    c.strokeStyle = `rgba(50,24,18,${(0.55 * a).toFixed(3)})`;
    c.lineWidth = 0.009;
    sketchPath(c, [-0.27, -0.30, -0.255, -0.22], 0.003, b, 5.5, false); c.stroke();
    sketchPath(c, [-0.225, -0.31, -0.215, -0.235], 0.003, b, 5.6, false); c.stroke();

    // the eye — wet, lit, alive
    if (ca > 0.02) {
      c.fillStyle = `rgba(235,225,212,${(0.85 * a * ca).toFixed(3)})`;
      c.beginPath(); c.ellipse(-0.01, -0.004, 0.135, 0.048, 0.02, 0, TAU); c.fill();
      const ig = c.createRadialGradient(-0.015, -0.002, 0.004, -0.01, 0, 0.052);
      ig.addColorStop(0, `rgba(168,112,44,${(a * ca).toFixed(3)})`);
      ig.addColorStop(0.7, `rgba(106,64,24,${(a * ca).toFixed(3)})`);
      ig.addColorStop(1, `rgba(40,24,10,${(a * ca).toFixed(3)})`);
      c.fillStyle = ig;
      c.beginPath(); c.arc(-0.01, 0, 0.052, 0, TAU); c.fill();
      c.fillStyle = `rgba(5,4,4,${(a * ca).toFixed(3)})`;
      c.beginPath(); c.arc(-0.01, 0, 0.022, 0, TAU); c.fill();
      c.fillStyle = `rgba(255,252,245,${(0.9 * a * ca).toFixed(3)})`;
      c.beginPath(); c.arc(-0.024, -0.014, 0.0085, 0, TAU); c.fill();
      // anamorphic streak across the catchlight
      c.fillStyle = `rgba(150,220,255,${(0.13 * a * ca).toFixed(3)})`;
      c.beginPath(); c.ellipse(-0.02, -0.012, 0.20, 0.005, 0, 0, TAU); c.fill();
    }
    // lids over the eye
    c.strokeStyle = `rgba(28,13,8,${(0.9 * a).toFixed(3)})`;
    c.lineWidth = 0.013;
    sketchPath(c, [-0.17, -0.005, -0.08, -0.058, 0.04, -0.058, 0.15, 0.0], 0.003, b, 6.6, false); c.stroke();
    c.lineWidth = 0.008;
    c.strokeStyle = `rgba(40,20,14,${(0.45 * a).toFixed(3)})`;
    sketchPath(c, [-0.16, -0.045, -0.05, -0.095, 0.08, -0.090], 0.003, b, 6.7, false); c.stroke();
    c.strokeStyle = `rgba(30,16,10,${(0.6 * a).toFixed(3)})`;
    sketchPath(c, [-0.16, 0.012, -0.05, 0.048, 0.07, 0.045, 0.15, 0.006], 0.003, b, 6.8, false); c.stroke();
    // wet waterline
    c.strokeStyle = `rgba(255,240,220,${(0.5 * a).toFixed(3)})`;
    c.lineWidth = 0.004;
    sketchPath(c, [-0.13, 0.020, -0.04, 0.052, 0.07, 0.050], 0.002, b, 6.9, false); c.stroke();
    // lashes
    c.strokeStyle = `rgba(14,7,5,${(0.85 * a).toFixed(3)})`;
    c.lineWidth = 0.006;
    for (const ls of this.lashes) {
      c.beginPath(); c.moveTo(ls.x, ls.y);
      c.quadraticCurveTo(ls.x + ls.dx * 0.5, ls.y + ls.dy, ls.x + ls.dx, ls.y + ls.dy * 1.4);
      c.stroke();
    }

    // nose, lips, ear — contour over light
    c.strokeStyle = `rgba(30,14,8,${(0.7 * a).toFixed(3)})`;
    c.lineWidth = 0.011;
    sketchPath(c, [-0.26, -0.20, -0.355, 0.02, -0.42, 0.12, -0.335, 0.165], 0.004, b, 7.7, false); c.stroke();
    c.strokeStyle = `rgba(255,210,160,${(0.4 * a * hf).toFixed(3)})`;
    c.lineWidth = 0.008;
    sketchPath(c, [-0.21, -0.26, -0.30, -0.02, -0.345, 0.07], 0.004, b, 7.8, false); c.stroke();
    c.strokeStyle = `rgba(26,12,8,${(0.85 * a).toFixed(3)})`;
    c.lineWidth = 0.011;
    sketchPath(c, [-0.315, 0.345, -0.20, 0.375, -0.10, 0.365], 0.004, b, 8.8, false); c.stroke();
    c.strokeStyle = `rgba(255,180,140,${(0.45 * a).toFixed(3)})`;
    c.lineWidth = 0.008;
    sketchPath(c, [-0.275, 0.435, -0.165, 0.465, -0.075, 0.445], 0.004, b, 8.9, false); c.stroke();
    c.strokeStyle = `rgba(40,20,12,${(0.5 * a).toFixed(3)})`;
    c.lineWidth = 0.009;
    sketchPath(c, [0.50, 0.02, 0.575, 0.07, 0.585, 0.18, 0.51, 0.225], 0.004, b, 9.9, false); c.stroke();
    // jawline
    c.strokeStyle = `rgba(24,11,7,${(0.6 * a).toFixed(3)})`;
    c.lineWidth = 0.012;
    sketchPath(c, [0.52, 0.55, 0.24, 0.73, -0.04, 0.685], 0.004, b, 10.1, false); c.stroke();

    // sweat — beads on skin, drops torn loose
    for (const bd of this.beads) {
      glow(c, bd.x, bd.y, 0.018, 'rgba(255,230,200,$)', a * 0.5);
      c.fillStyle = `rgba(255,248,238,${(0.85 * a).toFixed(3)})`;
      c.beginPath(); c.arc(bd.x - 0.003, bd.y - 0.003, 0.0045, 0, TAU); c.fill();
    }
    for (const fl of this.fly) {
      c.strokeStyle = `rgba(220,235,245,${(0.30 * a * hf).toFixed(3)})`;
      c.lineWidth = fl.s * 0.8;
      c.beginPath(); c.moveTo(fl.x + 0.06, fl.y - 0.02); c.lineTo(fl.x, fl.y); c.stroke();
      c.fillStyle = `rgba(240,248,252,${(0.8 * a * hf).toFixed(3)})`;
      c.beginPath(); c.arc(fl.x, fl.y, fl.s, 0, TAU); c.fill();
    }
  },
},

/* ---------- THE AIR · 3 m ---------- */
{
  name: 'THE AIR', rail: 'AIR', sub: 'peak of the arc, shutter open · 3 m', exp: 0.5,
  bg: [24, 13, 19], maxR: 1.8,
  init() {
    const r = mulberry32(157);
    this.dust = [];
    for (let i = 0; i < 14; i++) this.dust.push({
      x: -0.42 + (r() - 0.3) * 0.3, y: 0.50 + (r() - 0.7) * 0.3,
      s: 0.004 + r() * 0.005, tx: (r() - 0.2) * 0.05, ty: -(r()) * 0.04,
    });
    this.crowdF = [];
    for (let i = 0; i < 6; i++) this.crowdF.push({
      x: -0.9 + i * 0.36 + (r() - 0.5) * 0.1, y: 1.02 + r() * 0.15, r: 0.10 + r() * 0.07,
    });
  },
  figure(c, a, ca, hf, ghost) {
    const al = x => (x * a).toFixed(3);
    const tee = ghost ? `rgba(13,10,16,${al(1)})` : `rgba(110,36,48,${al(1)})`;
    const denim = ghost ? `rgba(13,10,16,${al(1)})` : `rgba(44,56,80,${al(1)})`;
    const skin = ghost ? `rgba(13,10,16,${al(1)})` : `rgba(201,142,98,${al(1)})`;
    const ink = ghost ? null : `rgba(18,10,12,${al(0.9)})`;
    if (ink) c.lineWidth = 0.010;
    // grab arm behind the legs
    limb(c, 0.10, 0.12, 0.205, 0.305, 0.030, 0.022, tee, ink);
    limb(c, 0.205, 0.305, 0.262, 0.50, 0.020, 0.014, skin, ink);
    // torso + shorts
    c.beginPath();
    c.moveTo(-0.02, 0.07); c.lineTo(0.105, 0.09); c.lineTo(0.135, 0.305); c.lineTo(0.02, 0.325);
    c.closePath(); c.fillStyle = tee; c.fill();
    if (ink) { c.strokeStyle = ink; c.stroke(); }
    c.beginPath();
    c.moveTo(0.02, 0.30); c.lineTo(0.145, 0.30); c.lineTo(0.165, 0.435); c.lineTo(0.0, 0.435);
    c.closePath(); c.fillStyle = denim; c.fill();
    if (ink) { c.strokeStyle = ink; c.stroke(); }
    // legs folded into the grab
    limb(c, 0.06, 0.43, 0.235, 0.485, 0.042, 0.034, denim, ink);
    limb(c, 0.235, 0.485, 0.205, 0.625, 0.030, 0.022, denim, ink);
    limb(c, 0.105, 0.43, -0.02, 0.525, 0.040, 0.032, denim, ink);
    limb(c, -0.02, 0.525, 0.05, 0.675, 0.028, 0.020, denim, ink);
    // lead arm thrown skyward
    limb(c, -0.005, 0.085, -0.135, 0.02, 0.030, 0.024, tee, ink);
    limb(c, -0.135, 0.02, -0.245, -0.105, 0.022, 0.016, skin, ink);
    // shoes
    c.fillStyle = ghost ? tee : `rgba(221,213,200,${al(0.95)})`;
    c.save(); c.translate(0.21, 0.652); c.rotate(-0.2);
    c.beginPath(); c.ellipse(0, 0, 0.044, 0.019, 0, 0, TAU); c.fill();
    if (ink) { c.strokeStyle = ink; c.stroke(); }
    c.restore();
    c.save(); c.translate(0.062, 0.692); c.rotate(-0.2);
    c.beginPath(); c.ellipse(0, 0, 0.044, 0.019, 0, 0, TAU); c.fill();
    if (ink) { c.strokeStyle = ink; c.stroke(); }
    c.restore();
    // board, gripped
    const ba = -0.18, bdx = Math.cos(ba), bdy = Math.sin(ba), bnx = 0.179, bny = 0.984;
    const bcx = 0.135, bcy = 0.748;
    c.fillStyle = ghost ? tee : `rgba(24,18,14,${al(1)})`;
    c.beginPath();
    c.moveTo(bcx - bdx * 0.215 - bnx * 0.030, bcy - bdy * 0.215 - bny * 0.030);
    c.quadraticCurveTo(bcx, bcy + 0.018, bcx + bdx * 0.215 - bnx * 0.030, bcy + bdy * 0.215 - bny * 0.030);
    c.quadraticCurveTo(bcx + bdx * 0.19, bcy + bdy * 0.19 + 0.012, bcx + bdx * 0.17, bcy + bdy * 0.17 + 0.012);
    c.lineTo(bcx - bdx * 0.17, bcy - bdy * 0.17 + 0.018);
    c.quadraticCurveTo(bcx - bdx * 0.19, bcy - bdy * 0.19 + 0.014, bcx - bdx * 0.215 - bnx * 0.030, bcy - bdy * 0.215 - bny * 0.030);
    c.closePath(); c.fill();
    if (!ghost) {
      c.strokeStyle = `rgba(255,200,140,${al(0.6)})`;
      c.lineWidth = 0.006;
      c.beginPath();
      c.moveTo(bcx - bdx * 0.19 - bnx * 0.026, bcy - bdy * 0.19 - bny * 0.026);
      c.quadraticCurveTo(bcx, bcy - 0.004, bcx + bdx * 0.19 - bnx * 0.026, bcy + bdy * 0.19 - bny * 0.026);
      c.stroke();
      c.fillStyle = `rgba(232,217,196,${al(0.9)})`;
      for (const s of [-0.105, 0.105]) {
        c.beginPath();
        c.arc(bcx + bdx * s + bnx * 0.034, bcy + bdy * s + bny * 0.034, 0.015, 0, TAU);
        c.fill();
      }
    }
    // head
    if (ghost) {
      c.fillStyle = tee;
      c.beginPath(); c.arc(0, 0, 0.072, 0, TAU); c.fill();
    } else {
      if (ca > 0.02) {
        const hg = c.createRadialGradient(0.03, -0.02, 0.01, 0, 0, 0.075);
        hg.addColorStop(0, `rgba(224,164,116,${(a * ca).toFixed(3)})`);
        hg.addColorStop(1, `rgba(116,70,48,${(a * ca).toFixed(3)})`);
        c.fillStyle = hg;
        c.beginPath(); c.arc(0, 0, 0.072, 0, TAU); c.fill();
        c.fillStyle = `rgba(22,12,10,${(0.95 * a * ca).toFixed(3)})`;
        c.beginPath(); c.arc(0, -0.015, 0.071, Math.PI * 0.92, Math.PI * 1.98); c.fill();
      }
      c.strokeStyle = `rgba(18,10,12,${al(0.9)})`;
      c.lineWidth = 0.010;
      c.beginPath(); c.arc(0, 0, 0.072, 0, TAU); c.stroke();
      // sun rakes the right side of everything
      c.strokeStyle = `rgba(255,214,150,${(0.85 * a * hf).toFixed(3)})`;
      c.lineWidth = 0.008;
      c.beginPath(); c.arc(0, 0, 0.074, -0.9, 0.5); c.stroke();
      c.beginPath(); c.moveTo(0.108, 0.095); c.lineTo(0.138, 0.30); c.stroke();
      c.beginPath(); c.moveTo(0.075, 0.418); c.lineTo(0.235, 0.468); c.stroke();
      c.beginPath(); c.moveTo(0.208, 0.31); c.lineTo(0.262, 0.49); c.stroke();
    }
  },
  draw(c, t, rel, a) {
    const ca = smooth(-0.85, -0.15, rel);
    const hf = lerp(0.45, 1, smooth(-1.3, -0.4, rel));
    const bgf = 1 - smooth(0.35, 1.0, rel);   // full-bleed sky dissolves once we've left the shot

    // dusk sky, sun low and blown out
    const ba2 = a * bgf;
    const sky = c.createLinearGradient(0, -1.6, 0, 1.6);
    sky.addColorStop(0, `rgba(18,12,34,${ba2.toFixed(3)})`);
    sky.addColorStop(0.5, `rgba(74,34,56,${ba2.toFixed(3)})`);
    sky.addColorStop(0.85, `rgba(150,62,56,${ba2.toFixed(3)})`);
    c.fillStyle = sky;
    c.fillRect(-3.2, -3.2, 6.4, 6.4);
    const S = [0.66, -0.16];
    glow(c, S[0], S[1], 0.85, 'rgba(255,150,70,$)', ba2 * 0.30);
    glow(c, S[0], S[1], 0.30, 'rgba(255,205,130,$)', ba2 * 0.75);
    glow(c, S[0], S[1], 0.10, 'rgba(255,245,225,$)', ba2 * 0.95);
    // anamorphic flare + ghost chain
    c.fillStyle = `rgba(160,220,255,${(0.22 * a * hf).toFixed(3)})`;
    c.beginPath(); c.ellipse(S[0], S[1], 0.62, 0.009, 0, 0, TAU); c.fill();
    c.fillStyle = `rgba(190,235,255,${(0.10 * a * hf).toFixed(3)})`;
    c.beginPath(); c.ellipse(S[0], S[1], 0.95, 0.004, 0, 0, TAU); c.fill();
    bokeh(c, -S[0] * 0.45, -S[1] * 0.45, 0.035, 'rgba(140,220,200,$)', a * 0.20);
    bokeh(c, -S[0] * 0.8, -S[1] * 0.8, 0.06, 'rgba(255,170,120,$)', a * 0.12);
    bokeh(c, -S[0] * 1.15, -S[1] * 1.15, 0.10, 'rgba(150,180,255,$)', a * 0.07);
    // backlit cloud slats
    for (const [cy2, cw] of [[-0.52, 0.55], [-0.30, 0.8], [0.05, 0.65]]) {
      c.fillStyle = `rgba(30,16,34,${(0.40 * a).toFixed(3)})`;
      c.beginPath(); c.ellipse(0.25, cy2, cw, 0.013, 0, 0, TAU); c.fill();
      c.strokeStyle = `rgba(255,150,90,${(0.30 * a * hf).toFixed(3)})`;
      c.lineWidth = 0.003;
      c.beginPath(); c.ellipse(0.25, cy2 + 0.014, cw * 0.92, 0.008, 0, 0, Math.PI); c.stroke();
    }
    // birds
    c.strokeStyle = `rgba(16,10,16,${(0.8 * a).toFixed(3)})`;
    c.lineWidth = 0.006;
    for (const [bx, by] of [[-0.55, -0.66], [-0.40, -0.58]]) {
      c.beginPath(); c.arc(bx - 0.012, by, 0.013, Math.PI * 1.1, Math.PI * 1.9);
      c.arc(bx + 0.012, by, 0.013, Math.PI * 1.1, Math.PI * 1.9); c.stroke();
    }

    // burst-mode ghosts back along the arc
    c.save(); c.translate(-0.34, 0.38); c.rotate(0.22); c.scale(0.97, 0.97);
    this.figure(c, a * 0.15, 1, hf, true);
    c.restore();
    c.save(); c.translate(-0.60, 0.68); c.rotate(0.42); c.scale(0.94, 0.94);
    this.figure(c, a * 0.07, 1, hf, true);
    c.restore();
    // speed streaks
    for (let i = 0; i < 4; i++) {
      c.strokeStyle = `rgba(255,190,140,${((0.10 - i * 0.018) * a * hf).toFixed(3)})`;
      c.lineWidth = 0.014;
      c.beginPath();
      c.moveTo(-0.10 - i * 0.07, 0.16 + i * 0.13);
      c.lineTo(-0.52 - i * 0.09, 0.60 + i * 0.14);
      c.stroke();
    }

    // the rider — shutter open at the apex
    c.save(); c.rotate(-0.14);
    this.figure(c, a, ca, hf, false);
    c.restore();

    // quarterpipe — hard foreground wedge
    const qg = c.createLinearGradient(-1.0, 0.6, -0.4, 1.1);
    qg.addColorStop(0, `rgba(22,16,18,${a.toFixed(3)})`);
    qg.addColorStop(1, `rgba(8,6,9,${a.toFixed(3)})`);
    c.fillStyle = qg;
    c.beginPath();
    c.moveTo(-1.45, 1.35); c.lineTo(-1.45, 0.80);
    c.quadraticCurveTo(-0.85, 0.62, -0.44, 0.545);
    c.lineTo(-0.40, 0.545); c.lineTo(-0.28, 1.35);
    c.closePath(); c.fill();
    c.strokeStyle = `rgba(255,205,140,${(0.7 * a * hf).toFixed(3)})`;
    c.lineWidth = 0.008;
    c.beginPath();
    c.moveTo(-1.45, 0.80); c.quadraticCurveTo(-0.85, 0.62, -0.42, 0.545);
    c.stroke();
    glow(c, -0.41, 0.545, 0.05, 'rgba(255,225,170,$)', a * 0.85);

    // dust torn off the coping, hanging lit
    for (const d of this.dust) {
      c.strokeStyle = `rgba(255,210,160,${(0.30 * a * hf).toFixed(3)})`;
      c.lineWidth = d.s * 0.8;
      c.beginPath(); c.moveTo(d.x - d.tx, d.y - d.ty); c.lineTo(d.x, d.y); c.stroke();
      c.fillStyle = `rgba(255,235,200,${(0.65 * a * hf).toFixed(3)})`;
      c.beginPath(); c.arc(d.x, d.y, d.s, 0, TAU); c.fill();
    }

    // crowd out of focus at the bottom of frame
    for (const cf of this.crowdF) {
      const hg = c.createRadialGradient(cf.x, cf.y, cf.r * 0.2, cf.x, cf.y, cf.r);
      hg.addColorStop(0, `rgba(12,8,14,${(0.95 * a).toFixed(3)})`);
      hg.addColorStop(0.7, `rgba(12,8,14,${(0.9 * a).toFixed(3)})`);
      hg.addColorStop(1, 'rgba(12,8,14,0)');
      c.fillStyle = hg;
      c.beginPath(); c.arc(cf.x, cf.y, cf.r, 0, TAU); c.fill();
    }
    bokeh(c, 0.55, 1.05, 0.06, 'rgba(190,230,255,$)', a * 0.35);   // a phone, filming
    bokeh(c, -0.05, 1.12, 0.045, 'rgba(255,200,120,$)', a * 0.28);
  },
},

/* ---------- THE BACKYARD · 3 × 10¹ m ---------- */
{
  name: 'THE BACKYARD', rail: 'PARTY', sub: 'the night holds its breath · 3 × 10¹ m', exp: 1.5,
  bg: [8, 8, 13], maxR: 1.8,
  init() {
    const r = mulberry32(163);
    this.crowd = [];
    for (let i = 0; i < 14; i++) {
      const ang = r() * TAU, rad = 0.30 + r() * 0.55;
      const x = Math.cos(ang) * rad * 1.1, y = Math.sin(ang) * rad * 0.6 + 0.28;
      if (y < -0.18) continue;
      this.crowd.push({
        x, y, h: 0.22 * (0.8 + 0.5 * (y + 0.2) / 1.1),
        up: r() < 0.5, cup: r() < 0.4, ph: r() * TAU,
      });
    }
    this.crowd.sort((p, q) => p.y - q.y);
    this.fgHeads = [
      { x: -0.55, y: 1.02, r: 0.20 }, { x: 0.18, y: 1.10, r: 0.24 }, { x: 0.82, y: 1.00, r: 0.18 },
    ];
    this.spray = [];
    for (let s = 0; s < 2; s++) {
      const x0 = s ? 0.46 : -0.30, y0 = s ? 0.06 : 0.14;
      for (let i = 0; i < 8; i++) {
        const u = i / 7;
        this.spray.push({
          x: x0 + u * (s ? 0.22 : -0.18), y: y0 - Math.sin(u * Math.PI) * 0.14 + u * 0.05,
          s: 0.005 + r() * 0.005,
        });
      }
    }
    this.bok = [];
    for (let i = 0; i < 9; i++) {
      const ang = r() * TAU, rad = 0.85 + r() * 0.45;
      this.bok.push({
        x: Math.cos(ang) * rad * 1.2, y: Math.sin(ang) * rad,
        r: 0.07 + r() * 0.13, warm: r() < 0.75, al: 0.13 + r() * 0.12, tw: 0.3 + r() * 1.2, ph: r() * TAU,
      });
    }
    this.conf = [];
    for (let i = 0; i < 10; i++) this.conf.push({
      x: (r() - 0.5) * 1.6, y: (r() - 0.6) * 1.2, r: 0.014 + r() * 0.018,
      col: ['255,120,110', '120,200,255', '255,210,110', '190,140,255'][Math.floor(r() * 4)],
    });
    this.sparks = [];
    for (let i = 0; i < 14; i++) {
      const ang = r() * TAU, len = 0.04 + r() * 0.055;
      this.sparks.push({ ang, len });
    }
  },
  draw(c, t, rel, a) {
    const ca = smooth(-0.85, -0.15, rel);
    const hf = lerp(0.45, 1, smooth(-1.3, -0.4, rel));
    const bgf = 1 - smooth(0.35, 1.0, rel);

    // night ground + far house
    const gg = c.createLinearGradient(0, -0.7, 0, 1.6);
    gg.addColorStop(0, `rgba(13,12,20,${(a * bgf).toFixed(3)})`);
    gg.addColorStop(1, `rgba(14,20,13,${(a * bgf).toFixed(3)})`);
    c.fillStyle = gg;
    c.fillRect(-3.2, -0.62, 6.4, 3.9);
    c.fillStyle = `rgba(10,9,15,${(0.97 * a * bgf).toFixed(3)})`;
    c.fillRect(-3.2, -3.2, 6.4, 2.58);
    // the lit window
    glow(c, 0.51, -0.78, 0.22, 'rgba(255,190,110,$)', a * 0.35);
    c.fillStyle = `rgba(255,205,130,${(0.8 * a).toFixed(3)})`;
    c.fillRect(0.42, -0.86, 0.18, 0.16);
    c.fillStyle = `rgba(10,9,15,${(0.97 * a).toFixed(3)})`;
    c.fillRect(0.505, -0.86, 0.012, 0.16);
    c.fillRect(0.42, -0.785, 0.18, 0.010);
    // someone in the doorway
    c.fillStyle = `rgba(255,190,110,${(0.22 * a).toFixed(3)})`;
    c.fillRect(-0.88, -0.92, 0.14, 0.30);
    c.fillStyle = `rgba(6,5,10,${(0.97 * a).toFixed(3)})`;
    c.beginPath(); c.ellipse(-0.81, -0.70, 0.034, 0.095, 0, 0, TAU); c.fill();
    c.beginPath(); c.arc(-0.81, -0.825, 0.027, 0, TAU); c.fill();

    // floodlight cone onto the ramp
    const fl = c.createLinearGradient(-0.62, -0.78, 0.1, 0.1);
    fl.addColorStop(0, `rgba(255,220,170,${(0.16 * a).toFixed(3)})`);
    fl.addColorStop(1, 'rgba(255,220,170,0)');
    c.fillStyle = fl;
    c.beginPath();
    c.moveTo(-0.62, -0.80); c.lineTo(0.42, 0.28); c.lineTo(-0.50, 0.55);
    c.closePath(); c.fill();
    glow(c, -0.62, -0.80, 0.09, 'rgba(255,240,210,$)', a * 0.9);
    c.strokeStyle = `rgba(255,240,210,${(0.4 * a * hf).toFixed(3)})`;
    c.lineWidth = 0.004;
    c.beginPath();
    c.moveTo(-0.70, -0.80); c.lineTo(-0.54, -0.80);
    c.moveTo(-0.62, -0.88); c.lineTo(-0.62, -0.72);
    c.stroke();
    // haze drifting through the beam
    for (let k = 0; k < 3; k++) {
      const hx = -0.4 + mod(t * 0.012 + k * 0.4, 1.1) - 0.2;
      c.fillStyle = `rgba(255,220,180,${(0.05 * a).toFixed(3)})`;
      c.beginPath(); c.ellipse(hx, -0.18 + k * 0.16, 0.35, 0.07, -0.5, 0, TAU); c.fill();
    }

    // in-focus string of bulbs at the back
    c.strokeStyle = `rgba(20,16,16,${(0.8 * a).toFixed(3)})`;
    c.lineWidth = 0.005;
    c.beginPath(); c.moveTo(-0.95, -0.38); c.quadraticCurveTo(0, -0.10, 0.95, -0.45); c.stroke();
    for (let u = 0.05; u < 1; u += 0.09) {
      const v = 1 - u;
      const bx = v * v * -0.95 + 2 * v * u * 0 + u * u * 0.95;
      const by = v * v * -0.38 + 2 * v * u * -0.10 + u * u * -0.45;
      glow(c, bx, by + 0.014, 0.030, 'rgba(255,200,125,$)', a * 0.5);
      c.fillStyle = `rgba(255,228,175,${(0.95 * a).toFixed(3)})`;
      c.beginPath(); c.arc(bx, by + 0.014, 0.0075, 0, TAU); c.fill();
    }

    // the ramp and the rider, a silhouette inside the light
    if (ca > 0.02) {
      glow(c, 0, -0.02, 0.13, 'rgba(255,225,180,$)', a * 0.85 * ca);
      c.fillStyle = `rgba(26,20,16,${(0.9 * a * ca).toFixed(3)})`;
      c.beginPath();
      c.moveTo(-0.115, 0.115); c.quadraticCurveTo(-0.06, 0.105, -0.005, 0.072);
      c.lineTo(0.06, 0.072); c.lineTo(0.07, 0.115); c.closePath(); c.fill();
      c.strokeStyle = `rgba(255,235,200,${(0.8 * a * ca).toFixed(3)})`;
      c.lineWidth = 0.004;
      c.beginPath(); c.moveTo(-0.115, 0.115); c.quadraticCurveTo(-0.06, 0.105, -0.005, 0.072); c.stroke();
      // the frozen silhouette
      c.fillStyle = `rgba(4,3,6,${(a * ca).toFixed(3)})`;
      c.beginPath(); c.arc(0.002, -0.052, 0.011, 0, TAU); c.fill();
      c.save(); c.translate(0, -0.02); c.rotate(-0.2);
      c.fillRect(-0.008, -0.022, 0.018, 0.034);
      c.fillRect(-0.020, 0.014, 0.042, 0.007);
      c.restore();
      c.strokeStyle = `rgba(4,3,6,${(a * ca).toFixed(3)})`;
      c.lineWidth = 0.006;
      c.beginPath();
      c.moveTo(-0.004, -0.036); c.lineTo(-0.024, -0.052);
      c.moveTo(0.010, -0.030); c.lineTo(0.026, -0.012);
      c.stroke();
    }

    // the crowd, backs to us, rim-lit by the flood
    for (const p of this.crowd) {
      const lit = Math.atan2(-(p.y - p.h * 0.55), -p.x);
      c.fillStyle = `rgba(9,7,12,${(0.96 * a).toFixed(3)})`;
      c.beginPath(); c.ellipse(p.x, p.y - p.h * 0.26, p.h * 0.115, p.h * 0.30, 0, 0, TAU); c.fill();
      c.beginPath(); c.arc(p.x, p.y - p.h * 0.55, p.h * 0.115, 0, TAU); c.fill();
      if (p.up) {
        c.strokeStyle = `rgba(9,7,12,${(0.96 * a).toFixed(3)})`;
        c.lineWidth = p.h * 0.055;
        c.beginPath();
        c.moveTo(p.x + p.h * 0.06, p.y - p.h * 0.42);
        c.lineTo(p.x + p.h * 0.16, p.y - p.h * 0.72);
        c.stroke();
        if (p.cup) {
          c.fillStyle = `rgba(220,215,225,${(0.55 * a).toFixed(3)})`;
          c.fillRect(p.x + p.h * 0.135, p.y - p.h * 0.78, p.h * 0.05, p.h * 0.065);
        }
      }
      c.strokeStyle = `rgba(255,205,140,${(0.45 * a * hf).toFixed(3)})`;
      c.lineWidth = 0.005;
      c.beginPath();
      c.arc(p.x, p.y - p.h * 0.55, p.h * 0.118, lit - 0.75, lit + 0.75);
      c.stroke();
    }

    // a sparkler, writing nothing into the dark
    glow(c, -0.58, 0.32, 0.07, 'rgba(255,240,210,$)', a * 0.8);
    c.strokeStyle = `rgba(255,235,190,${(0.75 * a * hf).toFixed(3)})`;
    c.lineWidth = 0.004;
    for (const sp of this.sparks) {
      c.beginPath();
      c.moveTo(-0.58 + Math.cos(sp.ang) * 0.012, 0.32 + Math.sin(sp.ang) * 0.012);
      c.lineTo(-0.58 + Math.cos(sp.ang) * sp.len, 0.32 + Math.sin(sp.ang) * sp.len);
      c.stroke();
    }

    // beer thrown, frozen mid-arc, catching the flood
    for (const d of this.spray) {
      c.fillStyle = `rgba(255,230,180,${(0.7 * a * hf).toFixed(3)})`;
      c.beginPath(); c.arc(d.x, d.y, d.s, 0, TAU); c.fill();
    }
    // confetti bokeh mid-air
    for (const cf of this.conf) {
      bokeh(c, cf.x, cf.y, cf.r, `rgba(${cf.col},$)`, a * 0.30);
    }

    // foreground heads, deep out of focus
    for (const fh of this.fgHeads) {
      const hg = c.createRadialGradient(fh.x, fh.y, fh.r * 0.1, fh.x, fh.y, fh.r);
      hg.addColorStop(0, `rgba(7,6,11,${(0.97 * a).toFixed(3)})`);
      hg.addColorStop(0.65, `rgba(7,6,11,${(0.92 * a).toFixed(3)})`);
      hg.addColorStop(1, 'rgba(7,6,11,0)');
      c.fillStyle = hg;
      c.beginPath(); c.arc(fh.x, fh.y, fh.r, 0, TAU); c.fill();
    }
    // foreground bokeh from the strings we're standing under
    for (const bk of this.bok) {
      bokeh(c, bk.x, bk.y, bk.r,
        bk.warm ? 'rgba(255,190,110,$)' : 'rgba(140,200,255,$)',
        a * bk.al * (0.8 + 0.2 * Math.sin(t * bk.tw + bk.ph)));
    }
  },
},

/* ---------- THE STREETS · 10³ m ---------- */
{
  name: 'THE STREETS', rail: 'STREETS', sub: 'long shadows, blue hour · 10³ m', exp: 3,
  bg: [11, 13, 22], maxR: 1.8,
  init() {
    const r = mulberry32(173);
    this.roads = [-0.96, -0.32, 0.32, 0.96];
    const roofsLit = ['#6a5c4c', '#5e564e', '#71604a', '#56524e'];
    const roofsDark = ['#232838', '#1e2433', '#262a36', '#20262f'];
    this.houses = [];
    for (const bx of [-0.64, 0, 0.64]) for (const by of [-0.64, 0, 0.64]) {
      for (let i = 0; i < 4; i++) {
        if (bx === 0 && by === 0 && i === 3) continue;
        const k = Math.floor(r() * roofsLit.length);
        this.houses.push({
          x: bx - 0.14 + (i % 2) * 0.28 + (r() - 0.5) * 0.05,
          y: by - 0.14 + Math.floor(i / 2) * 0.28 + (r() - 0.5) * 0.05,
          w: 0.15 + r() * 0.05, h: 0.11 + r() * 0.04,
          lit: roofsLit[k], dark: roofsDark[k], porch: r() < 0.4,
        });
      }
    }
    this.trees = [];
    for (let i = 0; i < 30; i++) {
      const bx = [-0.64, 0, 0.64][Math.floor(r() * 3)], by = [-0.64, 0, 0.64][Math.floor(r() * 3)];
      this.trees.push({ x: bx + (r() - 0.5) * 0.52, y: by + (r() - 0.5) * 0.52, s: 0.024 + r() * 0.022 });
    }
    this.lamps = [];
    for (const rx of this.roads) for (const ry of this.roads) this.lamps.push({ x: rx, y: ry });
    for (const rx of this.roads) this.lamps.push({ x: rx, y: 0 }, { x: 0, y: rx });
  },
  draw(c, t, rel, a) {
    const ca = smooth(-0.85, -0.15, rel);
    const hf = lerp(0.45, 1, smooth(-1.3, -0.4, rel));
    const bgf = 1 - smooth(0.35, 1.0, rel);
    const sx = 0.22, sy = 0.095;   // the sun is nearly down; shadows run long

    c.save();
    c.rotate(0.49);   // the drone banks — a new diagonal on the same ground

    // ground
    c.fillStyle = `rgba(20,24,36,${(a * bgf).toFixed(3)})`;
    c.fillRect(-3.4, -3.4, 6.8, 6.8);
    // roads
    c.strokeStyle = `rgba(28,33,48,${(a * bgf).toFixed(3)})`;
    c.lineWidth = 0.075; c.lineCap = 'butt';
    for (const rx of this.roads) {
      c.beginPath(); c.moveTo(rx, -3.4); c.lineTo(rx, 3.4); c.stroke();
      c.beginPath(); c.moveTo(-3.4, rx); c.lineTo(3.4, rx); c.stroke();
    }
    c.lineCap = 'round';

    // long tree shadows first, then trees
    for (const tr of this.trees) {
      c.fillStyle = `rgba(4,6,14,${(0.45 * a).toFixed(3)})`;
      c.beginPath(); c.ellipse(tr.x + sx * 0.6, tr.y + sy * 0.6, tr.s * 2.6, tr.s * 0.8, Math.atan2(sy, sx), 0, TAU); c.fill();
    }
    // house shadows
    c.fillStyle = `rgba(4,6,14,${(0.50 * a).toFixed(3)})`;
    for (const h of this.houses) {
      c.beginPath();
      c.moveTo(h.x - h.w / 2, h.y + h.h / 2);
      c.lineTo(h.x + h.w / 2, h.y + h.h / 2);
      c.lineTo(h.x + h.w / 2 + sx, h.y + h.h / 2 + sy);
      c.lineTo(h.x - h.w / 2 + sx, h.y + h.h / 2 + sy);
      c.closePath(); c.fill();
    }
    // rooftops: one slope still catching the sun
    for (const h of this.houses) {
      c.fillStyle = h.dark;
      c.globalAlpha = a;
      c.fillRect(h.x - h.w / 2, h.y - h.h / 2, h.w, h.h);
      c.fillStyle = h.lit;
      c.fillRect(h.x - h.w / 2, h.y - h.h / 2, h.w, h.h / 2);
      c.strokeStyle = `rgba(180,150,110,${(0.40 * a * hf).toFixed(3)})`;
      c.lineWidth = 0.004;
      c.beginPath(); c.moveTo(h.x - h.w / 2, h.y); c.lineTo(h.x + h.w / 2, h.y); c.stroke();
      if (h.porch) glow(c, h.x + h.w * 0.4, h.y + h.h * 0.62, 0.020, 'rgba(255,190,110,$)', a * 0.6);
    }
    c.globalAlpha = a;
    // trees on top of their shadows
    for (const tr of this.trees) {
      c.fillStyle = `rgba(13,20,15,${(0.95 * a).toFixed(3)})`;
      c.beginPath(); c.arc(tr.x, tr.y, tr.s, 0, TAU); c.fill();
      c.fillStyle = `rgba(46,52,38,${(0.5 * a).toFixed(3)})`;
      c.beginPath(); c.arc(tr.x - tr.s * 0.35, tr.y - tr.s * 0.35, tr.s * 0.6, 0, TAU); c.fill();
    }

    // somebody's pool, glowing like a held jewel
    glow(c, 0.62, -0.50, 0.10, 'rgba(60,200,230,$)', a * 0.5);
    c.fillStyle = `rgba(38,170,200,${(0.85 * a).toFixed(3)})`;
    c.beginPath(); c.ellipse(0.62, -0.50, 0.052, 0.034, 0.3, 0, TAU); c.fill();

    // streetlamps coming on
    for (const lp of this.lamps) {
      glow(c, lp.x, lp.y, 0.030, 'rgba(255,180,90,$)', a * 0.55);
      c.fillStyle = `rgba(255,200,120,${(0.06 * a).toFixed(3)})`;
      c.beginPath(); c.ellipse(lp.x, lp.y + 0.02, 0.07, 0.04, 0, 0, TAU); c.fill();
    }

    // long-exposure traffic
    const u1 = mod(t * 0.06, 2.6) - 1.3;
    const lg = c.createLinearGradient(u1 - 0.45, 0, u1, 0);
    lg.addColorStop(0, 'rgba(255,255,245,0)');
    lg.addColorStop(1, `rgba(255,255,245,${(0.6 * a * hf).toFixed(3)})`);
    c.strokeStyle = lg; c.lineWidth = 0.010;
    c.beginPath(); c.moveTo(u1 - 0.45, 0.305); c.lineTo(u1, 0.305); c.stroke();
    const u2 = 1.3 - mod(t * 0.05 + 0.9, 2.6);
    const rg2 = c.createLinearGradient(u2 + 0.4, 0, u2, 0);
    rg2.addColorStop(0, 'rgba(255,70,50,0)');
    rg2.addColorStop(1, `rgba(255,70,50,${(0.55 * a * hf).toFixed(3)})`);
    c.strokeStyle = rg2; c.lineWidth = 0.009;
    c.beginPath(); c.moveTo(u2 + 0.4, 0.345); c.lineTo(u2, 0.345); c.stroke();

    // the party — one yard burning warm in the blue
    if (ca > 0.02) {
      glow(c, 0, 0, 0.14, 'rgba(255,190,110,$)', a * 0.55 * ca);
      glow(c, 0, 0, 0.05, 'rgba(255,228,175,$)', a * 0.85 * ca);
      c.fillStyle = `rgba(255,228,175,${(0.9 * a * ca).toFixed(3)})`;
      for (let i = 0; i < 6; i++) {
        c.fillRect(-0.05 + i * 0.018, -0.010 + Math.sin(i * 2.1) * 0.010, 0.005, 0.005);
      }
      c.fillStyle = `rgba(255,170,120,${(0.75 * a * ca).toFixed(3)})`;
      for (let i = 0; i < 5; i++) {
        c.beginPath(); c.arc(-0.03 + i * 0.015, 0.024, 0.004, 0, TAU); c.fill();
      }
      // smoke drifting out of the yard, lit from below
      c.strokeStyle = `rgba(216,184,154,${(0.18 * a * ca).toFixed(3)})`;
      c.lineWidth = 0.018;
      c.beginPath();
      c.moveTo(0.04, -0.02);
      c.quadraticCurveTo(0.10 + Math.sin(t * 0.4) * 0.02, -0.14, 0.07, -0.26);
      c.stroke();
    }
    c.restore();

    // blue-hour grade: warmth dying in one corner of the sky
    const dg = c.createLinearGradient(-1.2, -1.2, 0.6, 0.6);
    dg.addColorStop(0, `rgba(255,140,70,${(0.10 * a * bgf).toFixed(3)})`);
    dg.addColorStop(0.5, 'rgba(255,140,70,0)');
    c.fillStyle = dg;
    c.fillRect(-3.4, -3.4, 6.8, 6.8);
  },
},

/* ---------- THE CITY · 3 × 10⁴ m ---------- */
{
  name: 'THE CITY', rail: 'CITY', sub: 'a nervous system of light · 3 × 10⁴ m', exp: 4.5,
  bg: [4, 5, 10], maxR: 1.7,
  init() {
    const r = mulberry32(181);
    this.dots = [];
    const add = (x, y, s, warm, al) => {
      this.dots.push({ x, y, s, warm, al, tw: 0.2 + r() * 1.2, ph: r() * TAU });
    };
    // arterials crawling out from the centre
    for (let k = 0; k < 9; k++) {
      let ang = k / 9 * TAU + (r() - 0.5) * 0.3;
      let rad = 0.04;
      while (rad < 1.25) {
        rad += 0.012 + r() * 0.010;
        ang += (r() - 0.5) * 0.05;
        const fall = Math.max(0.12, 1 - rad * 0.7);
        if (r() < 0.85) add(Math.cos(ang) * rad, Math.sin(ang) * rad * 0.92, 0.0032 + r() * 0.0035, r() < 0.85, fall * (0.35 + r() * 0.5));
        if (r() < 0.05 && rad > 0.15) {     // a capillary street wanders off
          let bAng = ang + (r() < 0.5 ? 1 : -1) * (1.2 + r() * 0.5);
          let bx = Math.cos(ang) * rad, by = Math.sin(ang) * rad * 0.92;
          const steps = 4 + Math.floor(r() * 10);
          for (let s2 = 0; s2 < steps; s2++) {
            bx += Math.cos(bAng) * 0.018; by += Math.sin(bAng) * 0.018;
            bAng += (r() - 0.5) * 0.35;
            add(bx, by, 0.0028 + r() * 0.003, true, Math.max(0.10, 0.5 - Math.hypot(bx, by) * 0.3));
          }
        }
      }
    }
    // ring roads
    for (const rr of [0.22, 0.45, 0.72]) {
      const n = Math.floor(rr * 250), gap = r() * TAU;
      for (let i = 0; i < n; i++) {
        const ang = i / n * TAU;
        if (rr > 0.5 && Math.abs(sWrap(ang - gap, TAU)) < 0.5) continue;
        add(Math.cos(ang) * rr + (r() - 0.5) * 0.035, Math.sin(ang) * rr * 0.92 + (r() - 0.5) * 0.035,
          0.0028 + r() * 0.003, true, Math.max(0.15, 0.8 - rr * 0.6) * (0.4 + r() * 0.4));
      }
    }
    // the core
    for (let i = 0; i < 230; i++) {
      const g1 = (r() + r() + r() - 1.5) * 0.12, g2 = (r() + r() + r() - 1.5) * 0.10;
      add(g1, g2, 0.0030 + r() * 0.004, r() < 0.6, 0.4 + r() * 0.5);
    }
    this.riverPts = [-1.35, 0.40, -0.6, 0.27, -0.1, 0.45, 0.5, 0.21, 1.35, -0.06];
  },
  draw(c, t, rel, a, sc) {
    const b = Math.floor(t * 6);
    const ca = smooth(-0.85, -0.15, rel);
    const hf = lerp(0.45, 1, smooth(-1.3, -0.4, rel));

    // the sodium haze that hangs over every city
    glow(c, 0, 0, 0.9, 'rgba(255,150,70,$)', a * 0.10);
    glow(c, 0, 0, 0.35, 'rgba(255,170,90,$)', a * 0.12);

    // the web of light
    for (const p of this.dots) {
      c.globalAlpha = Math.min(1, a * p.al * 1.45) * hf * (0.75 + 0.25 * Math.sin(t * p.tw + p.ph));
      c.fillStyle = p.warm ? '#ffbe78' : '#e4eeff';
      dot(c, p.x, p.y, p.s, sc);
    }
    c.globalAlpha = a;
    glow(c, 0, 0, 0.14, 'rgba(255,200,120,$)', a * 0.40);

    // the river — a dark vein the light cannot cross
    c.strokeStyle = `rgba(3,4,9,${(0.75 * a).toFixed(3)})`;
    c.lineWidth = 0.07; c.lineCap = 'round';
    sketchPath(c, this.riverPts, 0.014, b, 61.1, false);
    c.stroke();
    // ...except at the bridges
    c.fillStyle = `rgba(255,210,150,${(0.8 * a * hf).toFixed(3)})`;
    for (const u of [[-0.62, 0.27], [0.0, 0.40], [0.52, 0.20]]) {
      for (let k = -2; k <= 2; k++) {
        c.beginPath(); c.arc(u[0] + k * 0.009, u[1] - 0.055 + Math.abs(k) * 0.002 + k * 0.022, 0.0035, 0, TAU); c.fill();
      }
    }

    // airport — two cool blue needles
    c.strokeStyle = `rgba(150,190,255,${(0.45 * a * hf).toFixed(3)})`;
    c.lineWidth = 0.006;
    c.beginPath(); c.moveTo(0.62, -0.58); c.lineTo(0.86, -0.50); c.stroke();
    c.beginPath(); c.moveTo(0.63, -0.545); c.lineTo(0.87, -0.465); c.stroke();
    glow(c, 0.62, -0.58, 0.025, 'rgba(150,220,255,$)', a * (0.4 + 0.4 * (Math.sin(t * 3.5) > 0.6 ? 1 : 0)));
    // the stadium, mid-game
    glow(c, 0.42, 0.46, 0.07, 'rgba(210,255,230,$)', a * 0.5);
    c.fillStyle = `rgba(230,255,240,${(0.6 * a).toFixed(3)})`;
    c.beginPath(); c.ellipse(0.42, 0.46, 0.026, 0.018, 0.4, 0, TAU); c.fill();
    // industry burning orange by the water
    glow(c, -0.72, 0.52, 0.10, 'rgba(255,120,40,$)', a * 0.30);

    // clouds lit from beneath
    for (let k = 0; k < 2; k++) {
      const cwx = -1.1 + mod(t * 0.010 + k * 1.2, 2.6);
      c.fillStyle = `rgba(120,86,72,${(0.07 * a).toFixed(3)})`;
      c.beginPath(); c.ellipse(cwx, -0.55 + k * 0.85, 0.30, 0.08, 0.1, 0, TAU); c.fill();
    }

    // a red-eye climbing out
    const pu = mod(t * 0.035, 1.5) - 0.25;
    const px = -1.25 + pu * 2.0, py = -0.85 + Math.sin(pu * 2.5) * 0.06;
    c.fillStyle = `rgba(255,120,100,${((Math.sin(t * 6) > 0.4 ? 0.9 : 0.25) * a).toFixed(3)})`;
    c.beginPath(); c.arc(px, py, 0.006, 0, TAU); c.fill();

    // home — the block we can still find from here
    if (ca > 0.02) {
      glow(c, 0, 0, 0.08, 'rgba(255,190,110,$)', a * 0.65 * ca);
      c.strokeStyle = `rgba(255,215,160,${(0.55 * a * ca).toFixed(3)})`;
      c.lineWidth = 0.0035;
      for (let k = 0; k < 6; k++) {
        const ang = k / 6 * TAU + 0.3;
        c.beginPath(); c.moveTo(Math.cos(ang) * 0.012, Math.sin(ang) * 0.012);
        c.lineTo(Math.cos(ang) * 0.05, Math.sin(ang) * 0.05); c.stroke();
      }
      glow(c, 0, 0, 0.025, 'rgba(255,235,190,$)', a * 0.95 * ca);
    }
  },
},

/* ---------- THE COAST · 10⁶ m ---------- */
{
  name: 'THE COAST', rail: 'COAST', sub: 'dawn at the edge of the map · 10⁶ m', exp: 6,
  bg: [4, 7, 14], maxR: 1.9,
  init() {
    const r = mulberry32(191);
    this.coast = [
      -0.75, -1.35, -0.45, -0.70, -0.60, -0.30, -0.30, 0.00, -0.50, 0.45,
      -0.10, 0.70, -0.35, 1.10, 0.20, 1.35, 1.45, 1.45, 1.45, -1.45, -0.45, -1.45,
    ];
    this.ridges = [];
    for (let i = 0; i < 9; i++) {
      const x0 = 0.30 + r() * 0.7, y0 = -0.8 + r() * 1.4;
      this.ridges.push({ p: [x0, y0, x0 + 0.12 + r() * 0.1, y0 - 0.03 + r() * 0.06, x0 + 0.3 + r() * 0.12, y0 + (r() - 0.5) * 0.1] });
    }
    this.coastTowns = [];
    for (let i = 0; i < 7; i++) {
      const u = i / 6;
      this.coastTowns.push({
        x: lerp(-0.45, -0.18, Math.sin(u * Math.PI)) + (r() - 0.5) * 0.10 + 0.05,
        y: -1.15 + u * 2.3, s: 0.35 + r() * 0.6,
      });
    }
    this.inland = [];
    for (let i = 0; i < 5; i++) this.inland.push({ x: 0.35 + r() * 0.7, y: (r() - 0.5) * 1.6, s: 0.3 + r() * 0.5 });
    this.cityWeb = [];
    for (let i = 0; i < 70; i++) {
      const ang = r() * TAU, rad = Math.pow(r(), 1.4) * 0.13;
      this.cityWeb.push({ x: Math.cos(ang) * rad, y: Math.sin(ang) * rad * 0.9, s: 0.0028 + r() * 0.0028, al: 0.3 + r() * 0.6 });
    }
    this.glintDots = [];
    for (let i = 0; i < 24; i++) this.glintDots.push({ x: -1.05 + r() * 0.45, y: -0.5 + r() * 1.3, s: 0.003 + r() * 0.004, al: 0.15 + r() * 0.4 });
    this.clouds = [];
    for (let i = 0; i < 4; i++) this.clouds.push({
      x: -1.0 + r() * 2.0, y: -0.9 + i * 0.55 + (r() - 0.5) * 0.2,
      rx: 0.10 + r() * 0.14, ry: 0.035 + r() * 0.025, rot: (r() - 0.5) * 0.5, sp: 0.006 + r() * 0.006,
    });
  },
  draw(c, t, rel, a) {
    const b = Math.floor(t * 3);
    const ca = smooth(-0.85, -0.15, rel);
    const hf = lerp(0.45, 1, smooth(-1.3, -0.4, rel));
    const bgf = 1 - smooth(0.35, 1.0, rel);   // the sea hands over to Earth's ocean

    // the sea before sunrise
    const sea = c.createLinearGradient(-1.3, 0, 1.3, 0);
    sea.addColorStop(0, `rgba(6,11,24,${(a * bgf).toFixed(3)})`);
    sea.addColorStop(1, `rgba(16,26,44,${(a * bgf).toFixed(3)})`);
    c.fillStyle = sea;
    c.fillRect(-3.2, -3.2, 6.4, 6.4);
    // dawn coming over the eastern edge
    glow(c, 1.35, -0.25, 1.1, 'rgba(255,140,60,$)', a * 0.16 * bgf);
    glow(c, 1.40, -0.25, 0.55, 'rgba(255,190,110,$)', a * 0.18 * bgf);
    // first light on the water
    for (const g of this.glintDots) {
      c.fillStyle = `rgba(180,200,225,${(g.al * a * hf).toFixed(3)})`;
      c.fillRect(g.x, g.y, g.s * 2.2, g.s * 0.7);
    }

    // land, still asleep
    c.fillStyle = `rgba(17,24,16,${(0.97 * a).toFixed(3)})`;
    sketchPath(c, this.coast, 0.012, b, 71.1, true); c.fill();
    c.save();
    sketchPath(c, this.coast, 0.012, b, 71.1, true); c.clip();
    // relief — ridgelines barely catching the coming light
    c.strokeStyle = `rgba(72,82,58,${(0.65 * a).toFixed(3)})`;
    c.lineWidth = 0.010;
    for (const rd of this.ridges) { sketchPath(c, rd.p, 0.008, b, rd.p[0] * 37, false); c.stroke(); }
    // dawn warmth creeping onto the eastern slopes
    const lw = c.createLinearGradient(0.4, 0, 1.4, 0);
    lw.addColorStop(0, 'rgba(120,70,40,0)');
    lw.addColorStop(1, `rgba(120,70,40,${(0.30 * a).toFixed(3)})`);
    c.fillStyle = lw;
    c.fillRect(-0.5, -1.5, 2.0, 3.0);
    c.restore();
    // surf line
    c.strokeStyle = `rgba(190,215,228,${(0.30 * a * hf).toFixed(3)})`;
    c.lineWidth = 0.007;
    sketchPath(c, this.coast.slice(0, 16), 0.010, b, 75.5, false); c.stroke();

    // towns strung down the coastline like fairy lights
    for (const tn of this.coastTowns) {
      glow(c, tn.x, tn.y, 0.030 * tn.s + 0.012, 'rgba(255,190,110,$)', a * 0.5 * tn.s);
      c.fillStyle = `rgba(255,210,140,${(0.6 * a).toFixed(3)})`;
      c.fillRect(tn.x, tn.y, 0.005, 0.005);
    }
    for (const tn of this.inland) {
      glow(c, tn.x, tn.y, 0.022 * tn.s + 0.008, 'rgba(255,180,100,$)', a * 0.35 * tn.s);
    }
    // highways — dotted constellail lines between lights
    c.setLineDash([0.006, 0.022]);
    c.strokeStyle = `rgba(255,200,130,${(0.16 * a * hf).toFixed(3)})`;
    c.lineWidth = 0.004;
    for (const tn of this.coastTowns) {
      c.beginPath(); c.moveTo(0, 0); c.lineTo(tn.x, tn.y); c.stroke();
    }
    for (const tn of this.inland) {
      c.beginPath(); c.moveTo(0, 0); c.lineTo(tn.x, tn.y); c.stroke();
    }
    c.setLineDash([]);

    // our city — the whole night still glowing at the centre
    if (ca > 0.02) {
      glow(c, 0, 0, 0.13, 'rgba(255,170,90,$)', a * 0.5 * ca);
      for (const p of this.cityWeb) {
        c.globalAlpha = a * p.al * ca;
        c.fillStyle = '#ffc380';
        c.fillRect(p.x, p.y, p.s, p.s);
      }
      c.globalAlpha = a;
      glow(c, 0, 0, 0.035, 'rgba(255,225,180,$)', a * 0.85 * ca);
    }

    // clouds with their shadows beside them — the sun is that low
    for (const cl of this.clouds) {
      const cx2 = ((cl.x + t * cl.sp + 1.3) % 2.6) - 1.3;
      c.fillStyle = `rgba(2,4,8,${(0.28 * a).toFixed(3)})`;
      c.beginPath(); c.ellipse(cx2 - 0.06, cl.y + 0.05, cl.rx * 0.95, cl.ry * 0.9, cl.rot, 0, TAU); c.fill();
      const cg = c.createLinearGradient(cx2 - cl.rx, cl.y, cx2 + cl.rx, cl.y);
      cg.addColorStop(0, `rgba(150,150,165,${(0.40 * a).toFixed(3)})`);
      cg.addColorStop(1, `rgba(255,205,160,${(0.55 * a).toFixed(3)})`);
      c.fillStyle = cg;
      c.beginPath(); c.ellipse(cx2, cl.y, cl.rx, cl.ry, cl.rot, 0, TAU); c.fill();
      c.beginPath(); c.ellipse(cx2 + cl.rx * 0.55, cl.y + cl.ry * 0.4, cl.rx * 0.55, cl.ry * 0.7, cl.rot, 0, TAU); c.fill();
      c.beginPath(); c.ellipse(cx2 - cl.rx * 0.5, cl.y + cl.ry * 0.5, cl.rx * 0.45, cl.ry * 0.6, cl.rot, 0, TAU); c.fill();
    }
    // cirrus
    c.strokeStyle = `rgba(220,225,235,${(0.10 * a).toFixed(3)})`;
    c.lineWidth = 0.012;
    for (const [cy3, cl2] of [[-0.95, 0.5], [0.85, 0.4]]) {
      c.beginPath(); c.moveTo(-cl2, cy3); c.quadraticCurveTo(0, cy3 - 0.05, cl2, cy3); c.stroke();
    }

    // the air itself, visible at the edges of the frame
    const limb2 = c.createRadialGradient(0, 0, 0.9, 0, 0, 1.8);
    limb2.addColorStop(0, 'rgba(140,180,220,0)');
    limb2.addColorStop(1, `rgba(140,180,220,${(0.13 * a * bgf).toFixed(3)})`);
    c.fillStyle = limb2;
    c.fillRect(-3.2, -3.2, 6.4, 6.4);
  },
},

/* ---------- EARTH · 10⁷ m ---------- */
{
  name: 'EARTH', rail: 'EARTH', sub: 'the blue marble · 1.3 × 10⁷ m', exp: 7.1,
  bg: [2, 5, 14], maxR: 1.4,
  init() {
    const r = mulberry32(71);
    this.land = [];
    const pal = ['#3d7a4d', '#5d8a4e', '#b09a62', '#6f7f5e'];
    for (let cn = 0; cn < 9; cn++) {
      let lon = r() * TAU, lat = (r() - 0.5) * 2.2;
      const base = pal[cn % pal.length];
      for (let k = 0; k < 20; k++) {
        this.land.push({ lon, lat, r: 0.055 + r() * 0.105, col: r() < 0.75 ? base : pal[(cn + 1) % pal.length] });
        lon += (r() - 0.5) * 0.30; lat += (r() - 0.5) * 0.22;
        lat = Math.max(-1.25, Math.min(1.25, lat));
      }
    }
    this.clouds = [];
    for (let i = 0; i < 32; i++) this.clouds.push({
      lon: r() * TAU, lat: (r() - 0.5) * 2.4, r: 0.04 + r() * 0.08, off: r() * TAU, sp: 0.06 + r() * 0.05,
    });
  },
  draw(c, t, rel, a) {
    a *= lerp(0.42, 1, smooth(-1.5, -0.45, rel)); // keep the looming planet from washing out the eye
    const laf = smooth(-1.15, -0.35, rel);        // while huge, just sky & cloud — land resolves on approach
    glow(c, 0, 0, 1.5, 'rgba(60,120,255,$)', a * 0.06);

    // atmosphere halo
    c.strokeStyle = `rgba(120,185,255,${(0.30 * a).toFixed(3)})`;
    c.lineWidth = 0.09;
    c.beginPath(); c.arc(0, 0, 1.01, 0, TAU); c.stroke();
    c.strokeStyle = `rgba(140,200,255,${(0.13 * a).toFixed(3)})`;
    c.lineWidth = 0.05;
    c.beginPath(); c.arc(0, 0, 1.07, 0, TAU); c.stroke();

    c.save();
    c.beginPath(); c.arc(0, 0, 0.96, 0, TAU); c.clip();

    // ocean
    const og = c.createRadialGradient(-0.35, -0.35, 0.1, 0, 0, 1.35);
    og.addColorStop(0, `rgba(62,131,216,${a.toFixed(3)})`);
    og.addColorStop(0.55, `rgba(27,78,166,${a.toFixed(3)})`);
    og.addColorStop(1, `rgba(7,28,70,${a.toFixed(3)})`);
    c.fillStyle = og;
    c.fillRect(-1, -1, 2, 2);
    glow(c, -0.34, -0.36, 0.55, 'rgba(190,225,255,$)', a * 0.16);

    // continents — orthographic projection, slow rotation
    const rot = t * 0.045;
    if (laf > 0.02) {
      for (const b of this.land) {
        const lon = b.lon + rot;
        const cl = Math.cos(b.lat);
        const z = Math.cos(lon) * cl;
        if (z < 0.02) continue;
        const x = Math.sin(lon) * cl * 0.96, y = -Math.sin(b.lat) * 0.96;
        c.globalAlpha = a * laf * Math.min(1, z * 3) * 0.95;
        c.fillStyle = b.col;
        c.beginPath(); c.arc(x, y, b.r * (0.5 + 0.5 * z), 0, TAU); c.fill();
      }
      c.globalAlpha = a;
    }

    // polar ice
    c.fillStyle = `rgba(235,244,250,${(0.55 * a * laf).toFixed(3)})`;
    c.beginPath(); c.ellipse(0, -0.87, 0.34, 0.10, 0, 0, TAU); c.fill();
    c.beginPath(); c.ellipse(0, 0.89, 0.29, 0.09, 0, 0, TAU); c.fill();

    // clouds
    for (const cd of this.clouds) {
      const lon = cd.lon + t * cd.sp + rot;
      const cl = Math.cos(cd.lat);
      const z = Math.cos(lon) * cl;
      if (z < 0.02) continue;
      const x = Math.sin(lon) * cl * 0.96, y = -Math.sin(cd.lat) * 0.96;
      c.globalAlpha = a * 0.17 * Math.min(1, z * 3);
      c.fillStyle = '#ffffff';
      c.beginPath(); c.ellipse(x, y, cd.r * 1.9 * (0.5 + 0.5 * z), cd.r * 0.5, 0, 0, TAU); c.fill();
    }
    c.globalAlpha = a;

    // night side
    const ng = c.createLinearGradient(-0.5, -0.5, 0.85, 0.85);
    ng.addColorStop(0, 'rgba(2,5,16,0)');
    ng.addColorStop(0.55, 'rgba(2,5,16,0)');
    ng.addColorStop(1, `rgba(2,5,16,${(0.85 * a).toFixed(3)})`);
    c.fillStyle = ng;
    c.fillRect(-1, -1, 2, 2);

    c.restore();

    // crisp rim light
    c.strokeStyle = `rgba(170,215,255,${(0.5 * a).toFixed(3)})`;
    c.lineWidth = 0.014;
    c.beginPath(); c.arc(0, 0, 0.96, 0, TAU); c.stroke();
  },
},

/* ---------- 6 · SOLAR SYSTEM · 10¹³ m ---------- */
{
  name: 'SOLAR SYSTEM', rail: 'SOLAR', sub: 'heliosphere · 10¹³ m', exp: 13,
  bg: [5, 4, 9], maxR: 1.65,
  init() {
    const r = mulberry32(89);
    this.S = [-0.58, -0.16];
    this.planets = [
      { r: 0.16, a0: r() * TAU, s: 0.010, col: '#b8a89a' },
      { r: 0.30, a0: r() * TAU, s: 0.014, col: '#e8c79a' },
      { r: 0.80, a0: r() * TAU, s: 0.011, col: '#e08a5a' },
      { r: 1.08, a0: r() * TAU, s: 0.030, col: '#d9b48a', big: true },
      { r: 1.38, a0: r() * TAU, s: 0.026, col: '#e6cf9f', ring: true },
    ];
    for (const p of this.planets) p.sp = 0.12 * Math.pow(0.602 / p.r, 1.5);
    this.belt = [];
    for (let i = 0; i < 90; i++) this.belt.push({
      r: 0.88 + r() * 0.12, a0: r() * TAU, sp: 0.12 * Math.pow(0.602 / 0.94, 1.5) * (0.9 + r() * 0.2),
      s: 0.003 + r() * 0.004, al: 0.15 + r() * 0.35,
    });
    this.earthOrbitR = Math.hypot(this.S[0], this.S[1]);
  },
  draw(c, t, rel, a, sc) {
    const [sx, sy] = this.S;
    const ca = smooth(-0.85, -0.18, rel);   // Earth-dot yields to the real Earth inside
    const hf = lerp(0.3, 1, smooth(-1.2, -0.3, rel)); // soften rings while huge

    // the sun
    glow(c, sx, sy, 0.95, 'rgba(255,150,60,$)', a * 0.16);
    glow(c, sx, sy, 0.38, 'rgba(255,190,90,$)', a * 0.55);
    glow(c, sx, sy, 0.16 + 0.015 * Math.sin(t * 2.2), 'rgba(255,235,190,$)', a * 0.9);
    c.fillStyle = `rgba(255,240,207,${a.toFixed(3)})`;
    c.beginPath(); c.arc(sx, sy, 0.082, 0, TAU); c.fill();

    // orbits
    const orbits = [0.16, 0.30, this.earthOrbitR, 0.80, 1.08, 1.38];
    for (const orad of orbits) {
      const isEarth = orad === this.earthOrbitR;
      c.strokeStyle = `rgba(255,210,160,${((isEarth ? 0.17 : 0.09) * a * hf).toFixed(3)})`;
      c.lineWidth = isEarth ? 0.006 : 0.0045;
      c.beginPath(); c.arc(sx, sy, orad, 0, TAU); c.stroke();
    }

    // asteroid belt
    for (const b of this.belt) {
      const ang = b.a0 + t * b.sp;
      c.globalAlpha = a * b.al * hf;
      c.fillStyle = '#cdb89e';
      dot(c, sx + Math.cos(ang) * b.r, sy + Math.sin(ang) * b.r, b.s, sc);
    }
    c.globalAlpha = a;

    // planets
    for (const p of this.planets) {
      const ang = p.a0 + t * p.sp;
      const x = sx + Math.cos(ang) * p.r, y = sy + Math.sin(ang) * p.r;
      glow(c, x, y, p.s * 3.2, 'rgba(255,220,180,$)', a * 0.3);
      c.fillStyle = p.col;
      c.beginPath(); c.arc(x, y, p.s, 0, TAU); c.fill();
      if (p.ring) {
        c.save(); c.translate(x, y); c.rotate(0.42);
        c.strokeStyle = `rgba(230,210,160,${(0.6 * a).toFixed(3)})`;
        c.lineWidth = 0.006;
        c.beginPath(); c.ellipse(0, 0, p.s * 2.1, p.s * 0.75, 0, 0, TAU); c.stroke();
        c.restore();
      }
    }

    // Earth — pinned at the centre of our gaze
    if (ca > 0.02) {
      glow(c, 0, 0, 0.06, 'rgba(110,180,255,$)', a * 0.85 * ca);
      c.fillStyle = `rgba(127,192,255,${(a * ca).toFixed(3)})`;
      c.beginPath(); c.arc(0, 0, 0.018, 0, TAU); c.fill();
      c.strokeStyle = `rgba(200,210,230,${(0.22 * a * ca).toFixed(3)})`;
      c.lineWidth = 0.003;
      c.beginPath(); c.arc(0, 0, 0.05, 0, TAU); c.stroke();
      const ma = t * 0.6;
      c.fillStyle = `rgba(220,220,225,${(0.8 * a * ca).toFixed(3)})`;
      c.beginPath(); c.arc(Math.cos(ma) * 0.05, Math.sin(ma) * 0.05, 0.006, 0, TAU); c.fill();
    }
  },
},

/* ---------- 7 · GALAXY · 10²¹ m ---------- */
{
  name: 'THE GALAXY', rail: 'GALAXY', sub: 'the milky way · 10²¹ m', exp: 21,
  bg: [6, 3, 15], maxR: 1.4,
  init() {
    const r = mulberry32(101);
    const gauss = () => (r() + r() + r() - 1.5);
    this.stars = [];
    // spiral arms
    for (let i = 0; i < 520; i++) {
      const rr = 0.07 + Math.pow(r(), 0.72) * 1.0;
      const ang = (i % 2) * Math.PI + Math.log(rr / 0.07) * 2.6 + gauss() * (0.06 + rr * 0.16);
      this.stars.push({ r: rr, a: ang, s: 0.004 + r() * 0.007, type: 0, al: 0.2 + r() * 0.55 });
    }
    // core bulge
    for (let i = 0; i < 170; i++) {
      this.stars.push({ r: Math.abs(gauss()) * 0.13 + 0.01, a: r() * TAU, s: 0.004 + r() * 0.006, type: 1, al: 0.3 + r() * 0.5 });
    }
    // HII nebulae
    for (let i = 0; i < 46; i++) {
      const rr = 0.18 + Math.pow(r(), 0.8) * 0.85;
      const ang = (i % 2) * Math.PI + Math.log(rr / 0.07) * 2.6 + gauss() * 0.07;
      this.stars.push({ r: rr, a: ang, s: 0.018 + r() * 0.02, type: 2, al: 0.15 + r() * 0.25 });
    }
    // dust lanes
    for (let i = 0; i < 130; i++) {
      const rr = 0.15 + Math.pow(r(), 0.75) * 0.9;
      const ang = (i % 2) * Math.PI + Math.log(rr / 0.07) * 2.6 + 0.10 + gauss() * 0.05;
      this.stars.push({ r: rr, a: ang, s: 0.012 + r() * 0.014, type: 3, al: 0.25 + r() * 0.3 });
    }
  },
  draw(c, t, rel, a, sc) {
    const hf = lerp(0.4, 1, smooth(-1.3, -0.45, rel)); // soften the disc while huge
    c.save();
    c.rotate(-0.38);
    glow(c, 0, 0, 0.55, 'rgba(255,225,190,$)', a * 0.30);

    c.globalCompositeOperation = 'lighter';
    for (const p of this.stars) {
      const ang = p.a + t * 0.10 / (0.22 + p.r);
      const x = Math.cos(ang) * p.r, y = Math.sin(ang) * p.r * 0.58;
      if (p.type === 3) {
        c.globalCompositeOperation = 'source-over';
        c.globalAlpha = a * p.al * 0.8 * hf;
        c.fillStyle = '#070512';
        c.beginPath(); c.arc(x, y, p.s, 0, TAU); c.fill();
        c.globalCompositeOperation = 'lighter';
      } else if (p.type === 2) {
        glow(c, x, y, p.s * 2.4, 'rgba(255,140,205,$)', a * p.al * hf);
      } else {
        c.globalAlpha = a * p.al * hf;
        c.fillStyle = p.type === 1 ? '#ffe3bd' : '#bcd2ff';
        dot(c, x, y, p.s, sc);
      }
    }
    c.globalAlpha = a;
    c.globalCompositeOperation = 'source-over';

    glow(c, 0, 0, 0.20, 'rgba(255,240,215,$)', a * 0.75);
    c.restore();
  },
},

/* ---------- 8 · THE COSMIC WEB · 10²⁶ m ----------
   Built from the atom's geometry. The universe, at its
   largest, takes the shape of the very first frame.    */
{
  name: 'THE COSMIC WEB', rail: 'COSMOS', sub: 'observable universe · 10²⁶ m', exp: 26.95,
  bg: [7, 4, 18], maxR: 1.5,
  init() {
    const r = mulberry32(131);
    this.attr = [];
    for (let i = 0; i < 14; i++) {
      const ang = r() * TAU, rad = 0.25 + r() * 0.95;
      this.attr.push([Math.cos(ang) * rad, Math.sin(ang) * rad * 0.95]);
    }
    this.web = [];
    for (let i = 0; i < 380; i++) {
      const i1 = Math.floor(r() * 14), i2 = Math.floor(r() * 14);
      const f = r();
      this.web.push({
        x: lerp(this.attr[i1][0], this.attr[i2][0], f) + (r() - 0.5) * 0.07,
        y: lerp(this.attr[i1][1], this.attr[i2][1], f) + (r() - 0.5) * 0.07,
        s: 0.003 + r() * 0.008, al: 0.10 + r() * 0.35, tw: 0.4 + r() * 1.4, ph: r() * TAU,
      });
    }
    // galaxies strung along the atom's orbital ellipses
    this.ringGals = [];
    for (const o of ORBITS) {
      for (let i = 0; i < 85; i++) {
        this.ringGals.push({
          o, ang: r() * TAU, jx: (r() - 0.5) * 0.05, jy: (r() - 0.5) * 0.05,
          s: 0.0035 + r() * 0.007, al: 0.18 + r() * 0.4,
        });
      }
    }
  },
  draw(c, t, rel, a, sc) {
    const hf = lerp(0.4, 1, smooth(-1.3, -0.45, rel)); // soften while huge
    glow(c, 0, 0, 1.5, 'rgba(110,70,220,$)', a * 0.06);

    // the deep field
    for (const p of this.web) {
      c.globalAlpha = a * p.al * hf * (0.7 + 0.3 * Math.sin(t * p.tw + p.ph));
      c.fillStyle = '#cdbcf5';
      dot(c, p.x, p.y, p.s, sc);
    }
    c.globalAlpha = a;

    // supercluster knots
    for (const at of this.attr) glow(c, at[0], at[1], 0.075, 'rgba(190,150,255,$)', a * 0.30);

    // ghost rings — the atom's shells, written in filaments
    c.strokeStyle = `rgba(190,150,255,${(0.10 * a * hf).toFixed(3)})`;
    c.lineWidth = 0.012;
    for (const o of ORBITS) {
      c.beginPath(); c.ellipse(0, 0, o.r, o.r * o.asp, o.tilt, 0, TAU); c.stroke();
    }
    for (const g of this.ringGals) {
      orbitPt(g.o, g.ang + t * 0.02, _p);
      c.globalAlpha = a * g.al * hf;
      c.fillStyle = '#d9c8ff';
      dot(c, _p[0] + g.jx, _p[1] + g.jy, g.s, sc);
    }
    c.globalAlpha = a;

    // bright galaxies riding the electron paths — same angles, same speeds
    for (const o of ORBITS) {
      for (let j = 0; j < o.n; j++) {
        const base = o.ea + j * TAU / o.n + t * o.speed;
        for (let k = 5; k >= 1; k--) {
          orbitPt(o, base - k * 0.07 * Math.sign(o.speed), _p);
          const f = 1 - k / 6;
          glow(c, _p[0], _p[1], 0.04 * f + 0.008, 'rgba(220,180,255,$)', a * 0.35 * f * f);
        }
        orbitPt(o, base, _p);
        glow(c, _p[0], _p[1], 0.07, 'rgba(225,190,255,$)', a * 0.7);
        c.globalAlpha = a;
        c.fillStyle = '#f3eaff';
        c.beginPath(); c.arc(_p[0], _p[1], 0.013, 0, TAU); c.fill();
      }
    }

    // the central supercluster — the nucleus of the next atom
    glow(c, 0, 0, 0.34, 'rgba(225,170,255,$)', a * 0.5);
    for (const n of NUC) glow(c, n[0], n[1], 0.07, 'rgba(255,225,250,$)', a * 0.42);
    glow(c, 0, 0, 0.13, 'rgba(255,235,255,$)', a * 0.5);
  },
},
];

const SPAN = SCENES.length * D;
SCENES.forEach((s, i) => { s.u = i * D; s.init(); });

/* ============================================================
   AMBIENT DUST — screen-space specks that fall toward the
   centre as you zoom out, selling the motion between scenes.
   ============================================================ */
const dust = [];
{
  const r = mulberry32(7);
  for (let i = 0; i < 90; i++) {
    const ang = r() * TAU, rad = 0.05 + r() * 1.25;
    dust.push({
      x: Math.cos(ang) * rad, y: Math.sin(ang) * rad,
      s: 0.7 + r() * 1.6, tw: 0.5 + r() * 2.5, ph: r() * TAU, al: 0.04 + r() * 0.10,
    });
  }
}
function respawnDust(p, rng, outward) {
  const ang = rng() * TAU;
  const rad = outward ? 0.9 + rng() * 0.45 : 0.03 + rng() * 0.25;
  p.x = Math.cos(ang) * rad; p.y = Math.sin(ang) * rad;
}
const dustRng = mulberry32(977);

/* ============================================================
   ZOOM STATE & INPUT
   ============================================================ */
const BASE_SPEED = 0.22;            // axis units / second
const SPEEDS = [0.5, 1, 2, 4];
let speedIdx = 1;
let playing = true;
let zoom = -0.6;                    // start just before the atom settles
let targetZoom = -0.6;

/* hard-cut state for the cinematic band (face → coast) */
let lastBeat = -1, kickT = -9, kickSX = 0, kickSY = 0, kickSR = 0;
const cineTop = document.getElementById('cineTop');
const cineBot = document.getElementById('cineBot');

const playBtn = document.getElementById('playBtn');
const speedBtn = document.getElementById('speedBtn');

playBtn.addEventListener('click', togglePlay);
speedBtn.addEventListener('click', () => {
  speedIdx = (speedIdx + 1) % SPEEDS.length;
  speedBtn.textContent = SPEEDS[speedIdx] + '×';
});
function togglePlay() {
  playing = !playing;
  playBtn.textContent = playing ? '❚❚' : '▶';
}

window.addEventListener('keydown', e => {
  if (e.code === 'Space') { e.preventDefault(); togglePlay(); }
  else if (e.code === 'ArrowRight') targetZoom += 0.5;
  else if (e.code === 'ArrowLeft') targetZoom -= 0.5;
});

window.addEventListener('wheel', e => {
  e.preventDefault();
  targetZoom += e.deltaY * 0.0016;
}, { passive: false });

let dragX = null;
window.addEventListener('pointerdown', e => { if (!e.target.closest('button')) dragX = e.clientX; });
window.addEventListener('pointermove', e => {
  if (dragX === null) return;
  targetZoom += (e.clientX - dragX) * 0.004;
  dragX = e.clientX;
});
window.addEventListener('pointerup', () => { dragX = null; });

/* ============================================================
   HUD — scale rail, labels, magnitude readout
   ============================================================ */
const rail = document.getElementById('rail');
const railMarker = document.getElementById('railMarker');
const railStops = [];
SCENES.forEach((s, i) => {
  const b = document.createElement('button');
  b.className = 'railStop';
  b.innerHTML = `<span class="lab">${s.rail}</span><span class="tick"></span>`;
  b.addEventListener('click', () => {
    const pos = mod(targetZoom, SPAN);
    targetZoom += sWrap(s.u - pos, SPAN);
  });
  rail.appendChild(b);
  railStops.push(b);
});

const sceneNameEl = document.getElementById('sceneName');
const sceneSubEl = document.getElementById('sceneSub');
const scaleValEl = document.getElementById('scaleVal');

const SUP = { '-': '⁻', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };
const supStr = n => String(n).split('').map(ch => SUP[ch] || ch).join('');

let shownScene = -1;
function updateHUD(pos, nearest, nearestAbs) {
  // scale readout — interpolate real exponents between scenes
  const i = Math.floor(pos / D) % SCENES.length;
  const frac = (pos - Math.floor(pos / D) * D) / D;
  const e0 = SCENES[i].exp;
  const e1 = i === SCENES.length - 1 ? 27.0 : SCENES[i + 1].exp;
  const e = lerp(e0, e1, frac);
  let flo = Math.floor(e);
  let m = Math.pow(10, e - flo);
  if (m >= 9.95) { m = 1; flo += 1; }
  scaleValEl.textContent = `${m.toFixed(1)} × 10${supStr(flo)} m`;

  // scene name crossfade — text swaps while fully transparent
  if (nearest !== shownScene) {
    shownScene = nearest;
    sceneNameEl.textContent = SCENES[nearest].name;
    sceneSubEl.textContent = SCENES[nearest].sub;
  }
  const o = clamp01(1.25 - nearestAbs * 1.25);
  sceneNameEl.style.opacity = o;
  sceneSubEl.style.opacity = o * 0.9;

  railMarker.style.top = (pos / SPAN * 100) + '%';
  railStops.forEach((b, k) => b.classList.toggle('active', k === nearest));
}

/* ============================================================
   MAIN LOOP
   ============================================================ */
const visible = [];
let last = performance.now();
let elapsed = 0;

function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  elapsed += dt;
  const t = elapsed;

  if (playing) targetZoom += BASE_SPEED * SPEEDS[speedIdx] * dt;
  const prevZoom = zoom;
  zoom += (targetZoom - zoom) * (1 - Math.exp(-dt * 3.5));
  const dz = zoom - prevZoom;

  const pos = mod(zoom, SPAN);
  const baseR = 0.36 * minDim;

  // ---- the lived hour: film grammar between face and coast ----
  // letterbox, grade, hard cuts with flash frames, handheld drift
  const bandW = smooth(9.2, 10.2, pos) * (1 - smooth(20.4, 21.6, pos));
  if (bandW > 0.5) {
    const beat = Math.floor(pos * 2);
    if (lastBeat !== -1 && beat !== lastBeat) {
      kickT = t;
      kickSX = (n1(beat * 3.7) - 0.5) * 0.06;
      kickSY = (n1(beat * 7.9) - 0.5) * 0.04;
      kickSR = (n1(beat * 5.3) - 0.5) * 0.05;
    }
    lastBeat = beat;
  } else lastBeat = -1;
  const kd = Math.exp(-(t - kickT) * 7);
  const camX = bandW * (0.030 * Math.sin(t * 0.13 + 1) + kickSX * kd) * minDim;
  const camY = bandW * (0.022 * Math.sin(t * 0.09 + 4) + kickSY * kd) * minDim;
  const camR = bandW * (0.014 * Math.sin(t * 0.07) + kickSR * kd);

  // gather visible scenes
  visible.length = 0;
  let nearest = 0, nearestAbs = 1e9;
  let bw = 0, br = 3, bgG = 4, bb = 8;
  for (const s of SCENES) {
    const rel = sWrap(pos - s.u, SPAN);
    const abs = Math.abs(rel);
    if (abs < nearestAbs) { nearestAbs = abs; nearest = SCENES.indexOf(s); }
    const alpha = smooth(-1.7, -0.85, rel) * (1 - smooth(1.15, 1.95, rel));
    if (alpha < 0.005) continue;
    const scale = baseR * Math.pow(10, -rel);
    if (scale * s.maxR < 0.4) continue;
    visible.push({ s, rel, alpha, scale });
    const w = alpha * (1 - clamp01(abs / 1.6));
    bw += w; br += s.bg[0] * w; bgG += s.bg[1] * w; bb += s.bg[2] * w;
  }
  // larger (earlier) scenes draw later, on top — they wrap around the new view
  visible.sort((p, q) => p.rel - q.rel);

  // background
  const k = Math.min(1, bw);
  const base = [3, 4, 8];
  const bg = bw > 0
    ? [lerp(base[0], br / bw, k), lerp(base[1], bgG / bw, k), lerp(base[2], bb / bw, k)]
    : base;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = `rgb(${bg[0] | 0},${bg[1] | 0},${bg[2] | 0})`;
  ctx.fillRect(0, 0, W, H);

  // ambient dust — collapses toward centre as we zoom out
  const cx = W / 2, cy = H / 2;
  const shrink = Math.exp(-dz * Math.LN10 * 0.45);
  ctx.fillStyle = '#cfe2ff';
  for (const p of dust) {
    p.x *= shrink; p.y *= shrink;
    const rr = Math.hypot(p.x, p.y);
    if (rr < 0.012) respawnDust(p, dustRng, dz >= 0);
    else if (rr > 1.4) respawnDust(p, dustRng, !(dz >= 0));
    ctx.globalAlpha = p.al * (0.6 + 0.4 * Math.sin(t * p.tw + p.ph));
    ctx.fillRect(cx + p.x * minDim, cy + p.y * minDim, p.s, p.s);
  }
  ctx.globalAlpha = 1;

  // scenes — through the camera
  for (const v of visible) {
    ctx.save();
    ctx.translate(cx + camX, cy + camY);
    ctx.rotate(camR);
    ctx.scale(v.scale, v.scale);
    ctx.lineCap = 'round';
    v.s.draw(ctx, t, v.rel, v.alpha, v.scale);
    ctx.restore();
  }

  // flash frame on each cut
  if (bandW > 0.001) {
    const fa = bandW * 0.38 * Math.exp(-(t - kickT) * 11);
    if (fa > 0.012) {
      ctx.fillStyle = `rgba(255,250,242,${fa.toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);
    }
  }
  // letterbox + film grade follow the band
  cineTop.style.transform = `translateY(${((bandW - 1) * 101).toFixed(1)}%)`;
  cineBot.style.transform = `translateY(${((1 - bandW) * 101).toFixed(1)}%)`;
  canvas.style.filter = bandW > 0.02
    ? `contrast(${(1 + 0.09 * bandW).toFixed(3)}) saturate(${(1 + 0.16 * bandW).toFixed(3)})`
    : 'none';

  updateHUD(pos, nearest, nearestAbs);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

})();
