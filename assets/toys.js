// Things to play with on the Misc page: a curve to draw and flow, a soap film, a neckpinch, the Hopf fibration, a torus in four dimensions.
// Each lives in a <section class="play" id="play-..."> that holds a canvas; a toy whose section is missing is skipped.
(function () {
'use strict';
// ---------- numerics shared by the toys (no DOM) ----------
// Resample a polyline to n points equally spaced by arclength. closed: last joins first.
function resample(P, n, closed) {
  var len = [0], m = P.length, i, out = [], j = 0, segs = closed ? m : m - 1;
  for (i = 0; i < segs; i++) { var a = P[i], b = P[(i + 1) % m]; len.push(len[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  var tot = len[segs], cnt = closed ? n : n - 1;
  for (i = 0; i < n; i++) {
    var s = Math.min(tot, tot * i / cnt); while (j < segs - 1 && len[j + 1] < s) j++;
    var d = len[j + 1] - len[j], f = d > 0 ? (s - len[j]) / d : 0, A = P[j], B = P[(j + 1) % m];
    out.push([A[0] + f * (B[0] - A[0]), A[1] + f * (B[1] - A[1])]);
  }
  out.total = tot; return out;
}
// Soap film between two coaxial unit rings a distance d apart: the stable catenoid r = c cosh(z/c),
// where c cosh(d/2c) = 1. Returns c, or null when d exceeds the critical distance (about 1.3255).
var U_STAR = 1.1996786402577339;          // root of u tanh u = 1
var D_CRIT = 2 * U_STAR / Math.cosh(U_STAR);
function catenoidNeck(d) {
  if (d > D_CRIT) return null;
  var lo = d / (2 * U_STAR), hi = 1;      // f is increasing on [lo, 1], f(lo) <= 0 <= f(1)
  for (var i = 0; i < 60; i++) { var c = (lo + hi) / 2; if (c * Math.cosh(d / (2 * c)) - 1 > 0) hi = c; else lo = c; }
  return (lo + hi) / 2;
}
function catenoidArea(d, c) { return Math.PI * c * c * (Math.sinh(d / c) + d / c); }

// Mean curvature flow of a surface of revolution. The profile is a polyline of points [z, r] from one
// pole (r = 0) to the other. One explicit step; returns the time step taken.
//   velocity = (curvature vector of the profile) - (nu_r / r) nu,   nu = outward normal of the profile
function mcfStep(P) {
  var n = P.length, h = Math.hypot(P[1][0] - P[0][0], P[1][1] - P[0][1]), rmin = 1e9, i;
  for (i = 1; i < n - 1; i++) rmin = Math.min(rmin, P[i][1]);
  var dt = 0.2 * Math.min(h * h, rmin * rmin + 0.25 * h * h), Q = [];
  for (i = 0; i < n; i++) {
    var b = P[i];
    if (i === 0 || i === n - 1) {         // on the axis the two principal curvatures agree
      var nb = P[i === 0 ? 1 : n - 2];
      Q.push([b[0] + dt * 2 * (2 * (nb[0] - b[0]) / (h * h)), 0]); continue;
    }
    var a = P[i - 1], c = P[i + 1], tz = (c[0] - a[0]) / (2 * h), tr = (c[1] - a[1]) / (2 * h), tl = Math.hypot(tz, tr) || 1;
    var nz = tr / tl, nr = -tz / tl;      // outward normal (the profile runs from the +z pole to the -z pole)
    var k2 = nr * b[1] / (b[1] * b[1] + 0.01 * h * h);   // nu_r / r, kept finite within a tenth of a grid step of the axis
    Q.push([b[0] + dt * ((a[0] - 2 * b[0] + c[0]) / (h * h) - k2 * nz), Math.max(0, b[1] + dt * ((a[1] - 2 * b[1] + c[1]) / (h * h) - k2 * nr))]);
  }
  for (i = 0; i < n; i++) P[i] = Q[i];
  return dt;
}
// The neck: an interior local minimum of r, if there is one.
function neckOf(P) {
  var best = null;
  for (var i = 3; i < P.length - 3; i++) if (P[i][1] < P[i - 1][1] && P[i][1] <= P[i + 1][1]) { if (!best || P[i][1] < best.r) best = { i: i, r: P[i][1], z: P[i][0] }; }
  return best;
}

// Closed-curve resampling to n points equally spaced by arclength, along a Catmull-Rom spline through the points
// (so that resampling does not cut corners and lose area).
function resampleClosed(P, n) {
  var m = P.length, SUB = 4, F = [], i, k;
  for (i = 0; i < m; i++) {
    var p0 = P[(i + m - 1) % m], p1 = P[i], p2 = P[(i + 1) % m], p3 = P[(i + 2) % m];
    for (k = 0; k < SUB; k++) {
      var t = k / SUB, t2 = t * t, t3 = t2 * t;
      F.push([0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
              0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)]);
    }
  }
  var M = F.length, len = [0];
  for (i = 0; i < M; i++) { var a = F[i], b = F[(i + 1) % M]; len.push(len[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  var tot = len[M], out = [], j = 0;
  for (i = 0; i < n; i++) {
    var s = tot * i / n; while (j < M - 1 && len[j + 1] < s) j++;
    var d = len[j + 1] - len[j], f = d > 0 ? (s - len[j]) / d : 0, A = F[j], B = F[(j + 1) % M];
    out.push([A[0] + f * (B[0] - A[0]), A[1] + f * (B[1] - A[1])]);
  }
  out.len = tot; return out;
}
function polyArea(P) { var s = 0, n = P.length; for (var i = 0; i < n; i++) { var b = P[(i + 1) % n]; s += P[i][0] * b[1] - b[0] * P[i][1]; } return s / 2; }
function polyLen(P) { var s = 0, n = P.length; for (var i = 0; i < n; i++) { var b = P[(i + 1) % n]; s += Math.hypot(b[0] - P[i][0], b[1] - P[i][1]); } return s; }
// One explicit step of curve shortening flow. The curvature vector at a vertex is the second difference
// with respect to arclength, written for unequal spacing. Returns the time step taken.
function csfStep(P) {
  var n = P.length, i, hmin = 1e9, H = [];
  for (i = 0; i < n; i++) { var b = P[(i + 1) % n], h = Math.hypot(b[0] - P[i][0], b[1] - P[i][1]); H.push(h); if (h < hmin) hmin = h; }
  var dt = 0.2 * hmin * hmin, Q = [];
  for (i = 0; i < n; i++) {
    var a = P[(i + n - 1) % n], p = P[i], c = P[(i + 1) % n], h1 = H[(i + n - 1) % n] || 1e-9, h2 = H[i] || 1e-9, w = 2 / (h1 + h2);
    Q.push([p[0] + dt * w * ((c[0] - p[0]) / h2 - (p[0] - a[0]) / h1), p[1] + dt * w * ((c[1] - p[1]) / h2 - (p[1] - a[1]) / h1)]);
  }
  for (i = 0; i < n; i++) P[i] = Q[i];
  return dt;
}
// Advance by a given amount of flow time, keeping the points about h0 apart.
function csfAdvance(S, T, h0) {
  var t = 0, guard = 0;
  while (t < T && guard++ < 1500) {
    t += csfStep(S.P); S.k = (S.k || 0) + 1;
    if (S.k % 8 === 0) { var L = polyLen(S.P); S.P = resampleClosed(S.P, Math.max(14, Math.min(400, Math.round(L / h0)))); }
  }
  S.t += t; return t;
}

// The starting shape: an oval about 4 long and 2 across, its middle squeezed to w times its width (w = 1 leaves the plain oval).
function dumbbell1(w, n) {
  var P = [];
  for (var i = 0; i < n; i++) { var th = Math.PI * i / (n - 1), z = 1.99 * Math.cos(th); P.push([z, Math.sin(th) * (1 - (1 - w) * Math.exp(-(z * z) / 0.49))]); }
  P[0][1] = 0; P[n - 1][1] = 0; return resample(P, n, false);
}
function openLen(P) { var s = 0; for (var i = 1; i < P.length; i++) s += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); return s; }
function isConvex(P) {            // the profile, as a curve from pole to pole, never turns the wrong way
  for (var i = 2; i < P.length - 2; i++) {
    var a = P[i - 1], b = P[i], c = P[i + 1];
    if ((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) < -1e-7) return false;
  }
  return true;
}
function mcfNew(w) { return { parts: [{ P: dumbbell1(w, 121), k: 0, t: 0 }], t: 0, events: [], split: false }; }
// Advance every living piece by flow time T. A neck thinner than 0.04 is cut (once); a piece shorter than 0.15 is gone.
// Each piece keeps its own clock, so that the size of the frames does not affect the times reported.
function mcfAdvance(S, T) {
  var target = S.t + T, next = [];
  S.parts.forEach(function (part) {
    if (part.gone) { next.push(part); return; }
    var g = 0, P = part.P;
    while (part.t < target && g++ < 4000) {
      part.t += mcfStep(P); part.k++;
      if (part.k % 2 === 0) { P = resample(trimPoles(P), Math.max(17, Math.min(121, Math.round(openLen(P) / 0.04))), false); }
      var n = P.length, ext = Math.abs(P[0][0] - P[n - 1][0]);
      if (ext < 0.15) { part.gone = true; S.events.push({ what: 'point', t: part.t, z: (P[0][0] + P[n - 1][0]) / 2 }); break; }
      if (!S.split) {
        var nk = neckOf(P);
        if (nk && nk.r < 0.04) {
          S.split = true; S.events.push({ what: 'pinch', t: part.t, z: nk.z });
          var A = P.slice(0, nk.i + 1), B = P.slice(nk.i); A[A.length - 1] = [nk.z, 0]; B[0] = [nk.z, 0];
          next.push({ P: resample(A, Math.max(17, Math.round(openLen(A) / 0.04)), false), k: 0, t: part.t });
          part = { P: resample(B, Math.max(17, Math.round(openLen(B) / 0.04)), false), k: 0, t: part.t }; P = part.P; break;
        }
      }
    }
    part.P = P; next.push(part);
  });
  S.parts = next; S.t = target;
}
// Points that have reached the axis next to a pole become the pole.
function trimPoles(P) {
  var n = P.length, h = Math.hypot(P[1][0] - P[0][0], P[1][1] - P[0][1]), a = 0, b = n - 1, lim = Math.floor(n / 3);
  for (var i = 1; i < lim; i++) if (P[i][1] <= 0.12 * h) a = i;
  for (i = n - 2; i > n - 1 - lim; i--) if (P[i][1] <= 0.12 * h) b = i;
  if (a === 0 && b === n - 1) return P;
  var Q = P.slice(a, b + 1); Q[0] = [Q[0][0], 0]; Q[Q.length - 1] = [Q[Q.length - 1][0], 0]; return Q;
}

// ---------- shared drawing ----------
var TAU = 2 * Math.PI;
// Nothing moves here unless the visitor sets it going, with one exception (the spiral that starts by itself), which this switches off.
var STILL = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
var C = {};
function hex(name) {
  var s = getComputedStyle(document.documentElement).getPropertyValue(name).trim(), n = parseInt(s.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
function css(c, al) { return 'rgba(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ',' + (al === undefined ? 1 : al.toFixed(3)) + ')'; }
function readTheme() {
  C.paper = hex('--paper'); C.raised = hex('--paper-raised'); C.ink = hex('--ink'); C.soft = hex('--ink-soft'); C.faint = hex('--ink-faint'); C.acc = hex('--accent');
  C.dark = (C.paper[0] + C.paper[1] + C.paper[2]) / 3 < 110;
}
readTheme();
var stages = [];
// A canvas kept sharp at any size; draw() is called whenever it needs repainting.
function stage(cv, draw) {
  var s = { cv: cv, W: 0, H: 0, g: cv.getContext('2d'), draw: draw };
  function size() {
    var d = window.devicePixelRatio || 1, r = cv.getBoundingClientRect(); if (!r.width) return;
    s.W = r.width; s.H = r.height; cv.width = Math.round(s.W * d); cv.height = Math.round(s.H * d); s.g.setTransform(d, 0, 0, d, 0, 0); draw();
  }
  s.size = size;
  if (window.ResizeObserver) new ResizeObserver(size).observe(cv); else window.addEventListener('resize', size);
  stages.push(s); return s;
}
new MutationObserver(function () { readTheme(); stages.forEach(function (s) { s.draw(); }); })
  .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
var TOUCH = window.matchMedia && matchMedia('(pointer: coarse)').matches;
function hint(s, text, top) {
  var g = s.g; g.font = '500 12px Inter, -apple-system, "Segoe UI", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  g.fillStyle = css(C.faint, 0.95); g.fillText(text, s.W / 2, top ? 24 : s.H - 14);
}
function local(cv, e) { var r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }

// ---------- turning things freely ----------
function mmul(A, B) {
  var M = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (var i = 0; i < 3; i++) for (var j = 0; j < 3; j++) M[i][j] = A[i][0] * B[0][j] + A[i][1] * B[1][j] + A[i][2] * B[2][j];
  return M;
}
function rotXm(a) { var c = Math.cos(a), s = Math.sin(a); return [[1, 0, 0], [0, c, -s], [0, s, c]]; }     // about the screen's horizontal axis
function rotYm(a) { var c = Math.cos(a), s = Math.sin(a); return [[c, 0, s], [0, 1, 0], [-s, 0, c]]; }     // about the screen's vertical axis
function orth(R) {                  // keep the matrix a rotation after many small turns
  var a = R[0], b = R[1], n = Math.hypot(a[0], a[1], a[2]); a = [a[0] / n, a[1] / n, a[2] / n];
  var d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; b = [b[0] - d * a[0], b[1] - d * a[1], b[2] - d * a[2]]; n = Math.hypot(b[0], b[1], b[2]); b = [b[0] / n, b[1] / n, b[2] / n];
  return [a, b, [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]];
}
// A view that can be dragged round in any direction and flung, as the playdough can: the surface follows the pointer,
// and a quick release leaves it spinning, slowly losing speed. V.R is the rotation; V.k (pixels per unit) sets the feel.
function tumbler(cv, V, yaw, tilt, repaint) {
  var vel = [0, 0], spinning = false, visible = true, moved = 0, T = {};
  function home() { V.R = mmul(rotXm(tilt), rotYm(yaw)); }
  function turn(ax, ay) { V.R = orth(mmul(rotYm(ax), mmul(rotXm(ay), V.R))); }
  function spin() {
    if (!spinning) return;
    turn(vel[0], vel[1]); vel[0] *= 0.995; vel[1] *= 0.995; repaint();
    if (Math.hypot(vel[0], vel[1]) < 0.0006 || !visible) { spinning = false; return; }
    requestAnimationFrame(spin);
  }
  T.grab = function () { spinning = false; vel = [0, 0]; };
  T.drag = function (dx, dy) { var ax = dx / V.k, ay = dy / V.k; turn(ax, ay); vel = [0.8 * vel[0] + 0.2 * ax, 0.8 * vel[1] + 0.2 * ay]; moved = performance.now(); };
  T.release = function () { if (performance.now() - moved < 90 && Math.hypot(vel[0], vel[1]) > 0.004 && !spinning) { spinning = true; requestAnimationFrame(spin); } };
  T.reset = function () { spinning = false; vel = [0, 0]; home(); };
  if (window.IntersectionObserver) new IntersectionObserver(function (en) { visible = en[0].isIntersecting; }).observe(cv);
  home(); return T;
}

// A surface of revolution, drawn solid (or as a translucent film), lit from the upper left.
// parts: [{ P: profile [[z, r], ...], film: bool, edges: { row: { col, lw, al } } }];  V: { cx, cy, k, R }  (R = rotation of the view)
// The axis of revolution is drawn left to right.
function drawRev(g, parts, V) {
  var R = V.R, NA = V.NA || 40, quads = [], j;
  function rot(x, y, z) { return [R[0][0] * x + R[0][1] * y + R[0][2] * z, R[1][0] * x + R[1][1] * y + R[1][2] * z, R[2][0] * x + R[2][1] * y + R[2][2] * z]; }
  var cs = [], sn = []; for (j = 0; j < NA; j++) { cs.push(Math.cos(TAU * j / NA)); sn.push(Math.sin(TAU * j / NA)); }
  parts.forEach(function (pt) {
    var P = pt.P, n = P.length, zmid = (P[0][0] + P[n - 1][0]) / 2, VV = [], NN = [], i;
    for (i = 0; i < n; i++) {
      var a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], tz = b[0] - a[0], tr = b[1] - a[1], tl = Math.hypot(tz, tr) || 1, nz = tr / tl, nr = -tz / tl;
      if (nr < -1e-9 || (Math.abs(nr) <= 1e-9 && nz * (P[i][0] - zmid) < 0)) { nz = -nz; nr = -nr; }
      var rv = [], rn = [];
      for (j = 0; j < NA; j++) { rv.push(rot(P[i][0], P[i][1] * cs[j], P[i][1] * sn[j])); rn.push(rot(nz, nr * cs[j], nr * sn[j])); }
      VV.push(rv); NN.push(rn);
    }
    for (i = 0; i < n - 1; i++) for (j = 0; j < NA; j++) {
      if (P[i][1] <= 1e-9 && P[i + 1][1] <= 1e-9) continue;        // nothing there: both ends of this strip are on the axis
      var j2 = (j + 1) % NA, A = VV[i][j], B = VV[i][j2], Cc = VV[i + 1][j2], D = VV[i + 1][j];
      var m = [NN[i][j][0] + NN[i][j2][0] + NN[i + 1][j][0] + NN[i + 1][j2][0], NN[i][j][1] + NN[i][j2][1] + NN[i + 1][j][1] + NN[i + 1][j2][1], NN[i][j][2] + NN[i][j2][2] + NN[i + 1][j][2] + NN[i + 1][j2][2]];
      var ml = Math.hypot(m[0], m[1], m[2]) || 1; m[0] /= ml; m[1] /= ml; m[2] /= ml;
      if (!pt.film && m[2] < -0.03) continue;
      quads.push({ d: (A[2] + B[2] + Cc[2] + D[2]) / 4, A: A, B: B, C: Cc, D: D, n: m, pt: pt, i: i, j: j, last: i === n - 2 });
    }
  });
  quads.sort(function (p, q) { return p.d - q.d; });
  var Lx = -0.46, Ly = 0.64, Lz = 0.615, k = V.k, cx = V.cx, cy = V.cy;
  var lit = C.dark ? mix(C.paper, C.ink, 0.80) : mix(C.raised, C.acc, 0.02), shade = C.dark ? mix(C.paper, C.ink, 0.13) : mix(mix(C.paper, C.ink, 0.40), C.acc, 0.14);
  var rimc = C.dark ? mix(C.paper, C.ink, 0.04) : mix(C.paper, C.ink, 0.62), white = [255, 255, 255];
  g.lineJoin = 'round'; g.lineCap = 'round';
  function X(p) { return cx + k * p[0]; } function Y(p) { return cy - k * p[1]; }
  function seg(p, q, e) { g.strokeStyle = css(e.col, e.al === undefined ? 1 : e.al); g.lineWidth = e.lw || 1; g.beginPath(); g.moveTo(X(p), Y(p)); g.lineTo(X(q), Y(q)); g.stroke(); }
  quads.forEach(function (q) {
    var n = q.n, pt = q.pt, e = pt.edges || {};
    g.beginPath(); g.moveTo(X(q.A), Y(q.A)); g.lineTo(X(q.B), Y(q.B)); g.lineTo(X(q.C), Y(q.C)); g.lineTo(X(q.D), Y(q.D)); g.closePath();
    if (pt.film) {
      var f = 1 - Math.abs(n[2]), sp = Math.pow(Math.abs(n[0] * -0.25 + n[1] * 0.42 + n[2] * 0.87), 40);
      g.fillStyle = css(mix(C.acc, white, 0.55 * sp), 0.075 + 0.30 * Math.pow(f, 1.6) + 0.25 * sp); g.fill();
      if (q.i % 2 === 0) seg(q.A, q.B, { col: C.acc, al: 0.20, lw: 0.7 });
      if (q.j % 2 === 0) seg(q.A, q.D, { col: C.acc, al: 0.20, lw: 0.7 });
    } else {
      var df = clamp((n[0] * Lx + n[1] * Ly + n[2] * Lz + 0.38) / 1.38, 0, 1), rim = Math.pow(1 - clamp(n[2], 0, 1), 2.6);
      var hl = Math.pow(clamp(n[0] * -0.27 + n[1] * 0.37 + n[2] * 0.89, 0, 1), 34);
      var col = mix(mix(mix(shade, lit, df * df * (3 - 2 * df)), rimc, 0.34 * rim), white, (C.dark ? 0.22 : 0.5) * hl);
      g.fillStyle = css(col); g.fill(); g.strokeStyle = css(col); g.lineWidth = 0.7; g.stroke();
      if (q.i % 5 === 0) seg(q.A, q.B, { col: C.ink, al: C.dark ? 0.10 : 0.075, lw: 0.6 });
    }
    if (e[q.i]) seg(q.A, q.B, e[q.i]);
    if (q.last && e[q.i + 1]) seg(q.D, q.C, e[q.i + 1]);
  });
}
function thin(P, max) {           // at most max points of a profile, always keeping both ends
  if (P.length <= max) return P;
  var out = [], n = P.length; for (var i = 0; i < max; i++) out.push(P[Math.round(i * (n - 1) / (max - 1))]); return out;
}

// ============================ 1. Draw a curve, watch it flow ============================
(function () {
  var root = document.getElementById('play-csf'); if (!root) return;
  var cv = root.querySelector('canvas'), read = root.querySelector('.play-read'), note = root.querySelector('.play-note');
  var S = null, raw = null, trail = [], hist = [], mode = 'idle', A0 = 0, T = 0, crossing = false, dot = null, raf = null, last = 0, nextTrail = 0, touched = false, DUR = 7.5;
  function selfCrosses(P) {
    var n = P.length;
    function side(a, b, c) { return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); }
    for (var i = 0; i < n; i++) for (var j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      var a = P[i], b = P[(i + 1) % n], c = P[j], d = P[(j + 1) % n];
      if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) return true;
    }
    return false;
  }
  function spiral() {
    var W = st.W, H = st.H, R = 0.40 * Math.min(W, H * 1.15), TH = 2.75 * TAU, t0 = 0.9, gp = R / (TH + 0.5 * TAU), w = 0.5 * gp * TAU, P = [], i, N = 260, th;
    for (i = 0; i <= N; i++) { th = t0 + (TH - t0) * i / N; P.push([W / 2 + (gp * th + w) * Math.cos(th), H / 2 + (gp * th + w) * Math.sin(th) * 0.92]); }
    for (i = N; i >= 0; i--) { th = t0 + (TH - t0) * i / N; P.push([W / 2 + gp * th * Math.cos(th), H / 2 + gp * th * Math.sin(th) * 0.92]); }
    return P;
  }
  function begin(P) {
    var L = polyLen(P), h0 = Math.max(2.5, L / 400);
    S = { P: resampleClosed(P, Math.max(14, Math.round(L / h0))), t: 0, k: 0, h0: h0 };
    A0 = Math.abs(polyArea(S.P)); crossing = selfCrosses(S.P);
    T = (crossing ? Math.max(A0, 0.3 * L * L / (2 * TAU)) : A0) / TAU;
    trail = [S.P.slice()]; hist = [[0, A0]]; nextTrail = T / 13; dot = null; mode = 'flow';
    note.textContent = crossing ? 'This loop crosses itself, so the theorem does not cover it. A small loop can pinch off into a cusp, and after that the picture is only the computer smoothing things over.' : '';
    last = performance.now(); if (!raf) raf = requestAnimationFrame(tick);
  }
  function centroid(P) { var x = 0, y = 0; P.forEach(function (p) { x += p[0]; y += p[1]; }); return [x / P.length, y / P.length]; }
  function tick(now) {
    raf = null; if (mode !== 'flow') return;
    var dt = Math.min(0.05, (now - last) / 1000); last = now;
    csfAdvance(S, T / DUR * dt, S.h0);
    var A = Math.abs(polyArea(S.P)), L = polyLen(S.P);
    hist.push([S.t, A]);
    if (S.t >= nextTrail) { trail.push(S.P.slice()); nextTrail += T / 13; }
    var over = crossing ? (L < 14 || S.P.length <= 14 && L < 30 || S.t > 3 * T) : (S.t >= 0.994 * T || A < 0.003 * A0 || L < 10);
    if (over) { dot = { p: centroid(S.P), t: now }; mode = 'gone'; }
    paint(); raf = requestAnimationFrame(mode === 'flow' ? tick : fade);
  }
  function fade(now) { raf = null; paint(now); if (dot && now - dot.t < 1400) raf = requestAnimationFrame(fade); }
  function path(g, P, close) { g.beginPath(); g.moveTo(P[0][0], P[0][1]); for (var i = 1; i < P.length; i++) g.lineTo(P[i][0], P[i][1]); if (close) g.closePath(); }
  function paint(now) {
    var g = st.g, W = st.W, H = st.H, i; g.clearRect(0, 0, W, H); g.lineJoin = 'round'; g.lineCap = 'round';
    for (i = 0; i < trail.length; i++) { path(g, trail[i], true); g.strokeStyle = css(C.soft, i === 0 ? 0.42 : 0.24); g.lineWidth = i === 0 ? 1.1 : 0.9; g.stroke(); }
    if (S && (mode === 'flow' || mode === 'ready')) {
      path(g, S.P, true); g.fillStyle = css(C.acc, 0.06); g.fill(); g.strokeStyle = css(C.acc, 0.95); g.lineWidth = 1.9; g.stroke();
    }
    if (mode === 'draw' && raw && raw.length > 1) {
      path(g, raw, false); g.strokeStyle = css(C.ink, 0.9); g.lineWidth = 1.7; g.stroke();
      g.setLineDash([3, 5]); g.beginPath(); g.moveTo(raw[raw.length - 1][0], raw[raw.length - 1][1]); g.lineTo(raw[0][0], raw[0][1]); g.strokeStyle = css(C.faint, 0.9); g.lineWidth = 1; g.stroke(); g.setLineDash([]);
    }
    if (dot) { var age = clamp(((now || performance.now()) - dot.t) / 1400, 0, 1); g.beginPath(); g.arc(dot.p[0], dot.p[1], 2.6 + 9 * age, 0, TAU); g.strokeStyle = css(C.acc, 0.8 * (1 - age)); g.lineWidth = 1.2; g.stroke(); g.beginPath(); g.arc(dot.p[0], dot.p[1], 2.2, 0, TAU); g.fillStyle = css(C.acc, 0.9); g.fill(); }
    if (mode === 'idle') hint(st, 'Draw a closed loop here');
    else if (!touched && mode !== 'draw') hint(st, 'Draw your own loop anywhere');
    if (S && !crossing && (mode === 'flow' || mode === 'gone') && W > 420) plot(g, W, H);
    report();
  }
  function plot(g, W, H) {          // area against time: the dashed line is the exact law, the solid one is what the curve did
    var w = 128, h = 70, x0 = W - w - 22, y0 = H - 26;
    g.strokeStyle = css(C.faint, 0.7); g.lineWidth = 1; g.beginPath(); g.moveTo(x0, y0 - h); g.lineTo(x0, y0); g.lineTo(x0 + w, y0); g.stroke();
    g.setLineDash([3, 4]); g.beginPath(); g.moveTo(x0, y0 - h + 4); g.lineTo(x0 + w - 4, y0); g.strokeStyle = css(C.soft, 0.6); g.stroke(); g.setLineDash([]);
    g.beginPath(); for (var i = 0; i < hist.length; i += 2) { var px = x0 + (w - 4) * hist[i][0] / T, py = y0 - (h - 4) * hist[i][1] / A0; if (i) g.lineTo(px, py); else g.moveTo(px, py); }
    g.strokeStyle = css(C.acc, 0.95); g.lineWidth = 1.6; g.stroke();
    g.font = '500 10.5px Inter, -apple-system, "Segoe UI", sans-serif'; g.fillStyle = css(C.faint, 1); g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.fillText('area', x0 + 6, y0 - h + 6); g.textAlign = 'right'; g.fillText('time', x0 + w, y0 + 14);
  }
  function report() {
    if (mode === 'flow' && S) {
      var A = Math.abs(polyArea(S.P)), L = polyLen(S.P);
      read.innerHTML = crossing ? 'Flowing&hellip;' : 'Area left <b>' + (100 * A / A0).toFixed(0) + '%</b> &nbsp;&middot;&nbsp; roundness L&sup2;/4&pi;A <b>' + (L * L / (2 * TAU * A)).toFixed(2) + '</b> <span>(a circle scores 1)</span>';
    } else if (mode === 'gone') read.innerHTML = crossing ? 'Gone. Draw another.' : 'Gone, in exactly the time its area allowed: area &divide; 2&pi;. Draw another.';
    else if (mode === 'draw') read.innerHTML = 'Let go and it closes up.';
    else read.innerHTML = '&nbsp;';
  }
  function stop() { mode = 'idle'; S = null; trail = []; hist = []; dot = null; note.textContent = ''; }
  function ready() { var P = spiral(), L = polyLen(P); S = { P: resampleClosed(P, Math.round(L / 3)), t: 0, k: 0 }; crossing = false; mode = 'ready'; trail = []; }
  var st = stage(cv, function () { if (mode === 'ready') ready(); paint(); });
  mode = 'ready'; st.size();
  cv.addEventListener('pointerdown', function (e) { if (e.button) return; touched = true; stop(); mode = 'draw'; raw = [local(cv, e)]; cv.setPointerCapture(e.pointerId); paint(); e.preventDefault(); });
  cv.addEventListener('pointermove', function (e) {
    if (mode !== 'draw') return; var p = local(cv, e), q = raw[raw.length - 1];
    if (Math.hypot(p[0] - q[0], p[1] - q[1]) > 2.5) { raw.push(p); paint(); }
  });
  function up() {
    if (mode !== 'draw') return;
    var L = 0; for (var i = 1; i < raw.length; i++) L += Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]);
    if (raw.length < 8 || L < 90) { stop(); paint(); return; }
    begin(raw); raw = null;
  }
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  root.querySelector('[data-do="spiral"]').addEventListener('click', function () { stop(); begin(spiral()); });
  root.querySelector('[data-do="clear"]').addEventListener('click', function () { touched = true; stop(); paint(); });
  if (window.IntersectionObserver && !STILL) {
    var io = new IntersectionObserver(function (en) { if (en[0].isIntersecting && mode === 'ready') { begin(spiral()); io.disconnect(); } }, { threshold: 0.55 });
    io.observe(cv);
  }
})();

// ============================ 2. Soap film between two rings ============================
(function () {
  var root = document.getElementById('play-film'); if (!root) return;
  var cv = root.querySelector('canvas'), read = root.querySelector('.play-read'), note = root.querySelector('.play-note');
  var d = 0.62, film = true, snap = null, raf = null, drag = null, hover = 0, touched = false, V = { NA: 44 }, T = tumbler(cv, V, 0.62, 0.17, function () { paint(); });
  var C_CRIT = catenoidNeck(D_CRIT - 1e-9);
  function filmProfile() {
    var c = catenoidNeck(d), P = [], n = 32;
    for (var i = 0; i <= n; i++) { var z = d * (i / n - 0.5); P.push([z, c * Math.cosh(z / c)]); }
    return P;
  }
  function snapProfile(s) {         // an illustration of the collapse, not a computation: the neck closes and the two halves draw back to the rings
    var kk = Math.exp(s < 0.34 ? 0.8 * s / 0.34 : 0.8 + 5.4 * Math.pow((s - 0.34) / 0.66, 1.6)), P = [], n = 48;
    for (var i = 0; i <= n; i++) {
      var u = 2 * i / n - 1, v = (u < 0 ? -1 : 1) * (1 - Math.pow(1 - Math.abs(u), 2.4)), z = d / 2 * v, zc = D_CRIT / 2 * v;
      P.push([z, Math.max(0, 1 - (1 - C_CRIT * Math.cosh(zc / C_CRIT)) * kk)]);
    }
    return P;
  }
  function disc(z) { return [[z, 1], [z, 0.75], [z, 0.5], [z, 0.25], [z, 0]]; }
  function paint() {
    var g = st.g, W = st.W, H = st.H; g.clearRect(0, 0, W, H);
    V.k = Math.min(W / 3.1, H / 2.8); V.cx = W / 2; V.cy = H / 2 - 8;
    var held = drag && drag.side ? drag.side : hover, neck = { col: C.acc, lw: 1.5, al: 0.95 }, parts, e;
    function ring(side) { return side === held ? { col: C.acc, lw: 3 } : { col: C.ink, lw: 2.4 }; }      // the ring under the pointer lights up
    if (film && snap === null) { var P = filmProfile(); e = {}; e[0] = ring(-1); e[P.length - 1] = ring(1); e[(P.length - 1) / 2] = neck; parts = [{ P: P, film: true, edges: e }]; }
    else if (snap !== null && snap < 1) { var Q = snapProfile(snap); e = {}; e[0] = ring(-1); e[Q.length - 1] = ring(1); parts = [{ P: Q, film: true, edges: e }]; }
    else parts = [{ P: disc(-d / 2), film: true, edges: { 0: ring(-1) } }, { P: disc(d / 2), film: true, edges: { 0: ring(1) } }];
    drawRev(g, parts, V);
    if (!touched) hint(st, 'Drag a ring to pull. Drag or fling anywhere else to turn.');
    report();
  }
  function report() {
    if (film && snap === null) {
      var c = catenoidNeck(d), ar = catenoidArea(d, c) / TAU;
      read.innerHTML = 'Rings <b>' + d.toFixed(2) + '</b> radii apart &nbsp;&middot;&nbsp; neck <b>' + c.toFixed(2) + '</b> &nbsp;&middot;&nbsp; area <b>' + ar.toFixed(2) + '</b> &times; two flat discs';
      note.textContent = ar < 1 ? 'The film has less area than two flat discs across the rings.'
        : 'Two flat discs would now have less area. The film holds anyway: it only feels nearby shapes, and every nearby shape is worse.';
    } else {
      read.innerHTML = 'Rings <b>' + d.toFixed(2) + '</b> radii apart &nbsp;&middot;&nbsp; two flat discs';
      note.textContent = d > D_CRIT ? 'Snap. Beyond 1.3255 radii there is no catenoid joining the rings at all.' : 'The discs stay put: they are a minimal surface too. Dip the rings again to get the film back.';
    }
  }
  function step(now) {
    raf = null; if (snap === null) return;
    snap = Math.min(1, (now - snapT0) / 850); paint(); if (snap < 1) raf = requestAnimationFrame(step);
  }
  var snapT0 = 0;
  function setD(x) {
    d = clamp(x, 0.16, 1.62);
    if (film && snap === null && d > D_CRIT) { film = false; snap = 0; snapT0 = performance.now(); raf = requestAnimationFrame(step); }
    paint();
  }
  // Which ring, if either, is under the point p of the canvas: -1, +1 or 0. (Same view as drawRev.)
  function ringAt(p) {
    var R = V.R, tol = TOUCH ? 26 : 13, best = 0, bd = tol;
    [-1, 1].forEach(function (side) {
      for (var j = 0; j < 96; j++) {
        var x = side * d / 2, y = Math.cos(TAU * j / 96), z = Math.sin(TAU * j / 96);
        var dist = Math.hypot(V.cx + V.k * (R[0][0] * x + R[0][1] * y + R[0][2] * z) - p[0], V.cy - V.k * (R[1][0] * x + R[1][1] * y + R[1][2] * z) - p[1]);
        if (dist < bd) { bd = dist; best = side; }
      }
    });
    return best;
  }
  var st = stage(cv, paint); st.size();
  cv.addEventListener('pointerdown', function (e) {
    if (e.button) return; touched = true; T.grab();
    drag = { x: e.clientX, y: e.clientY, side: ringAt(local(cv, e)) }; cv.setPointerCapture(e.pointerId); cv.style.cursor = 'grabbing'; paint();
  });
  cv.addEventListener('pointermove', function (e) {
    if (!drag) {
      var h = ringAt(local(cv, e)); if (h !== hover) { hover = h; paint(); }
      cv.style.cursor = h ? (Math.abs(V.R[0][0]) > Math.abs(V.R[1][0]) ? 'ew-resize' : 'ns-resize') : ''; return;
    }
    var dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
    if (drag.side) {                    // pulling a ring: it follows the pointer along the axis, as the axis appears on screen
      var ax = V.k * V.R[0][0], ay = -V.k * V.R[1][0], l2 = Math.max(ax * ax + ay * ay, 0.09 * V.k * V.k);
      setD(d + 2 * drag.side * (dx * ax + dy * ay) / l2);
    } else { T.drag(dx, dy); paint(); }
  });
  function up() { if (drag && !drag.side) T.release(); drag = null; cv.style.cursor = ''; paint(); }
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('pointerleave', function () { if (hover && !drag) { hover = 0; paint(); } });
  cv.addEventListener('dblclick', function () { T.reset(); paint(); });
  cv.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { touched = true; setD(d + (e.key === 'ArrowRight' ? 0.02 : -0.02)); e.preventDefault(); } });
  root.querySelector('[data-do="dip"]').addEventListener('click', function () { touched = true; if (d > 1.2) d = 0.8; film = true; snap = null; paint(); });
})();

// ============================ 3. Neckpinch under mean curvature flow ============================
(function () {
  var root = document.getElementById('play-neck'); if (!root) return;
  var cv = root.querySelector('canvas'), read = root.querySelector('.play-read'), note = root.querySelector('.play-note');
  var slider = root.querySelector('input[type=range]'), go = root.querySelector('[data-do="go"]'), track = root.querySelector('.play-tries');
  var w = +slider.value, S = mcfNew(w), P0 = S.parts[0].P, mode = 'ready', raf = null, last = 0, conv = isConvex(P0) ? 0 : null, marks = [], drag = null, touched = false, V = { NA: 56 }, RATE = 0.05, tries = [];
  var T = tumbler(cv, V, 0.5, 0.2, function () { if (!raf) paint(); });
  function paint(now) {
    var g = st.g, W = st.W, H = st.H; g.clearRect(0, 0, W, H); now = now || performance.now();
    V.k = Math.min(W / 4.5, H / 4.35); V.cx = W / 2; V.cy = H / 2 - 6;      // small enough to stand on end
    var live = S.parts.filter(function (p) { return !p.gone; }), R = V.R, a0 = R[0][0], a1 = R[1][0];   // (a0, a1): the axis as it lies on the screen
    function scr(x, y, z) { return [V.cx + V.k * (R[0][0] * x + R[0][1] * y + R[0][2] * z), V.cy - V.k * (R[1][0] * x + R[1][1] * y + R[1][2] * z)]; }
    live.forEach(function (p) {           // a soft shadow on the ground under each piece
      var P = p.P, zm = (P[0][0] + P[P.length - 1][0]) / 2, ext = Math.abs(P[0][0] - P[P.length - 1][0]) / 2, rm = 0; P.forEach(function (q) { if (q[1] > rm) rm = q[1]; });
      var x = V.cx + V.k * zm * a0, y = V.cy + V.k * 1.5, rx = V.k * Math.sqrt(ext * ext * a0 * a0 + rm * rm * (1 - a0 * a0)) * 1.05, ry = Math.max(2, V.k * 0.14 * rm);
      g.save(); g.translate(x, y); g.scale(1, ry / rx); var gr = g.createRadialGradient(0, 0, 0, 0, 0, rx);
      gr.addColorStop(0, css(C.dark ? [0, 0, 0] : C.ink, C.dark ? 0.45 : 0.17)); gr.addColorStop(1, css(C.dark ? [0, 0, 0] : C.ink, 0));
      g.fillStyle = gr; g.beginPath(); g.arc(0, 0, rx, 0, TAU); g.fill(); g.restore();
    });
    if (mode !== 'ready') {             // where it started, as a faint cage: some circles of latitude and four meridians
      g.strokeStyle = css(C.faint, C.dark ? 0.5 : 0.42); g.lineWidth = 0.8; g.beginPath();
      var i, j, q, p;
      for (i = 6; i < P0.length - 1; i += 12) { q = P0[i]; for (j = 0; j <= 48; j++) { p = scr(q[0], q[1] * Math.cos(TAU * j / 48), q[1] * Math.sin(TAU * j / 48)); if (j) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); } }
      for (j = 0; j < 4; j++) for (i = 0; i < P0.length; i++) { q = P0[i]; p = scr(q[0], q[1] * Math.cos(TAU * j / 4), q[1] * Math.sin(TAU * j / 4)); if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }
      g.stroke();
    }
    drawRev(g, live.map(function (p) {
      var P = thin(p.P, 81), e = {}, nk = !S.split && neckOf(P); if (nk) e[nk.i] = { col: C.acc, lw: 1.6, al: 0.95 };
      return { P: P, edges: e };
    }), V);
    marks = marks.filter(function (m) { return now - m.t < 1500; });
    marks.forEach(function (m) {
      var age = (now - m.t) / 1500, x = V.cx + V.k * m.z * a0, y = V.cy - V.k * m.z * a1;
      g.beginPath(); g.arc(x, y, 3 + 16 * age, 0, TAU); g.strokeStyle = css(C.acc, 0.85 * (1 - age)); g.lineWidth = 1.3; g.stroke();
      if (m.what === 'point') { g.beginPath(); g.arc(x, y, 2, 0, TAU); g.fillStyle = css(C.acc, 1 - age); g.fill(); }
    });
    if (!touched) hint(st, 'Drag to turn it, or fling it');
    report();
  }
  function report() {
    var pinch = S.events.filter(function (e) { return e.what === 'pinch'; })[0], pts = S.events.filter(function (e) { return e.what === 'point'; });
    if (mode === 'ready') { read.innerHTML = 'Neck <b>' + Math.round(100 * w) + '%</b> as wide as it would be with no squeeze'; note.textContent = ''; return; }
    var s = 't = <b>' + S.t.toFixed(2) + '</b>';
    if (mode === 'flow') {
      var nk = !S.split && neckOf(S.parts[0].P);
      if (nk) s += ' &nbsp;&middot;&nbsp; neck radius <b>' + nk.r.toFixed(2) + '</b>';
      else if (!S.split) s += ' &nbsp;&middot;&nbsp; ' + (conv !== null ? 'convex' : 'no neck left');
      else s += ' &nbsp;&middot;&nbsp; two pieces';
      read.innerHTML = s;
    }
    if (pinch) note.textContent = 'Neckpinch at t = ' + pinch.t.toFixed(2) + '. The neck closed before the rest could shrink away. Past the singularity the two halves carry on separately' + (mode === 'done' ? ', and each vanished at t = ' + pts[pts.length - 1].t.toFixed(2) + '.' : '.');
    else if (mode === 'done') note.textContent = 'No pinch. ' + (conv === 0 ? 'It was convex from the start,' : 'The neck filled out' + (conv !== null ? ', the surface became convex at t = ' + conv.toFixed(2) + ',' : '')) + ' and it shrank to a single point at t = ' + pts[0].t.toFixed(2) + '.';
    else note.textContent = conv === null ? '' : (conv === 0 ? 'Convex from the start.' : 'Convex since t = ' + conv.toFixed(2) + '.') + ' From here on it can only shrink to a point.';
    if (mode === 'done') read.innerHTML = pinch ? 'It <b>pinched</b>. Try a thicker neck.' : 'It <b>survived</b>. Try a thinner neck.';
  }
  function tick(now) {
    raf = null; if (mode !== 'flow') { paint(now); if (marks.length) raf = requestAnimationFrame(tick); return; }
    var dt = Math.min(0.05, (now - last) / 1000), ne = S.events.length; last = now;
    mcfAdvance(S, RATE * dt);
    if (conv === null && !S.split && S.parts.length === 1 && !S.parts[0].gone && isConvex(S.parts[0].P)) conv = S.t;
    for (var i = ne; i < S.events.length; i++) marks.push({ what: S.events[i].what, z: S.events[i].z, t: now });
    if (!S.parts.some(function (p) { return !p.gone; })) { mode = 'done'; tries.push({ w: w, pinch: S.split }); drawTries(); go.textContent = 'Reset'; }
    paint(now); raf = requestAnimationFrame(tick);
  }
  function drawTries() {
    track.innerHTML = '';
    tries.forEach(function (t) { var el = document.createElement('i'); el.className = t.pinch ? 'pinch' : 'ok'; el.style.left = (100 * (t.w - +slider.min) / (+slider.max - +slider.min)) + '%'; el.title = (t.pinch ? 'pinched' : 'survived') + ' at ' + Math.round(100 * t.w) + '%'; track.appendChild(el); });
  }
  function reset() { mode = 'ready'; S = mcfNew(w); P0 = S.parts[0].P; conv = isConvex(P0) ? 0 : null; marks = []; go.textContent = 'Let go'; paint(); }
  slider.addEventListener('input', function () { w = +slider.value; reset(); });
  go.addEventListener('click', function () {
    if (mode !== 'ready') { reset(); return; }
    mode = 'flow'; go.textContent = 'Stop'; last = performance.now(); if (!raf) raf = requestAnimationFrame(tick);
  });
  var st = stage(cv, function () { paint(); }); st.size();
  cv.addEventListener('pointerdown', function (e) { if (e.button) return; touched = true; T.grab(); drag = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); cv.style.cursor = 'grabbing'; });
  cv.addEventListener('pointermove', function (e) { if (!drag) return; T.drag(e.clientX - drag[0], e.clientY - drag[1]); drag = [e.clientX, e.clientY]; if (!raf) paint(); });
  function up() { if (drag) T.release(); drag = null; cv.style.cursor = ''; }
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('dblclick', function () { T.reset(); if (!raf) paint(); });
})();

// ============================ 4. The Hopf fibration, one fibre at a time ============================
(function () {
  var root = document.getElementById('play-hopf'); if (!root) return;
  var cv = root.querySelector('canvas'), read = root.querySelector('.play-read');
  var th = 1.15, ph = 0.6, trailF = [], pins = [], touched = false, down = null, YAW = 0.45, TILT = 1.02, MAXT = 54;
  function view(p) {
    var c = Math.cos(YAW), s = Math.sin(YAW), x = p[0] * c + p[2] * s, z = -p[0] * s + p[2] * c, y = p[1], ct = Math.cos(TILT), sn = Math.sin(TILT);
    return [x, y * ct - z * sn, y * sn + z * ct];
  }
  function fibre(th, ph) {          // the circle in the three-sphere lying over the point (th, ph) of the two-sphere, projected stereographically
    var A = Math.cos(th / 2), B = Math.sin(th / 2), P = [], N = 96;
    for (var i = 0; i <= N; i++) {
      var t = TAU * i / N, x4 = B * Math.sin(t + ph), dd = 1 - x4;
      P.push(dd < 0.03 ? null : view([A * Math.cos(t) / dd, B * Math.cos(t + ph) / dd, A * Math.sin(t) / dd]));
    }
    return P;
  }
  function strokeFibre(g, P, k, cx, cy, col, al, lw, fadeDepth) {
    g.lineWidth = lw;
    if (!fadeDepth) {
      g.strokeStyle = css(col, al); g.beginPath(); var pen = false;
      for (var i = 0; i < P.length; i++) { if (!P[i]) { pen = false; continue; } if (pen) g.lineTo(cx + k * P[i][0], cy - k * P[i][1]); else g.moveTo(cx + k * P[i][0], cy - k * P[i][1]); pen = true; }
      g.stroke(); return;
    }
    for (var j = 1; j < P.length; j++) {
      var a = P[j - 1], b = P[j]; if (!a || !b) continue;
      var f = clamp(((a[2] + b[2]) / 2 / 2.4 + 1) / 2, 0, 1);
      g.strokeStyle = css(col, al * (0.35 + 0.65 * f)); g.beginPath(); g.moveTo(cx + k * a[0], cy - k * a[1]); g.lineTo(cx + k * b[0], cy - k * b[1]); g.stroke();
    }
  }
  function globe(g, x, y, R) {      // the two-sphere the point lives on
    function pr(t, p) { var v = [Math.sin(t) * Math.cos(p), Math.cos(t), Math.sin(t) * Math.sin(p)], c = Math.cos(0.5), s = Math.sin(0.5); return [x + R * v[0], y - R * (v[1] * c - v[2] * s), v[1] * s + v[2] * c]; }
    g.beginPath(); g.arc(x, y, R, 0, TAU); g.fillStyle = css(C.raised, C.dark ? 0.5 : 0.85); g.fill(); g.strokeStyle = css(C.faint, 0.9); g.lineWidth = 1; g.stroke();
    [Math.PI / 2, Math.PI / 4, 3 * Math.PI / 4].forEach(function (t) {
      for (var i = 0; i < 48; i++) { var a = pr(t, TAU * i / 48), b = pr(t, TAU * (i + 1) / 48); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.strokeStyle = css(C.faint, a[2] > 0 ? 0.55 : 0.18); g.lineWidth = 0.8; g.stroke(); }
    });
    trailF.forEach(function (f, i) { var q = pr(f.th, f.ph); g.beginPath(); g.arc(q[0], q[1], 1.3, 0, TAU); g.fillStyle = css(C.soft, (q[2] > 0 ? 0.8 : 0.25) * (i + 1) / trailF.length); g.fill(); });
    pins.forEach(function (f) { var q = pr(f.th, f.ph); g.beginPath(); g.arc(q[0], q[1], 2.6, 0, TAU); g.fillStyle = css(C.acc, q[2] > 0 ? 0.9 : 0.35); g.fill(); });
    var q = pr(th, ph); g.beginPath(); g.arc(q[0], q[1], 4, 0, TAU); g.fillStyle = css(C.acc, q[2] > 0 ? 1 : 0.45); g.fill(); g.strokeStyle = css(C.raised, 0.9); g.lineWidth = 1.2; g.stroke();
  }
  function paint() {
    var g = st.g, W = st.W, H = st.H; g.clearRect(0, 0, W, H); g.lineJoin = 'round'; g.lineCap = 'round';
    var k = Math.min(W, H) * 0.40 / 2.2, cx = W / 2 + 14, cy = H / 2 + 4;
    g.save(); g.beginPath(); g.rect(0, 0, W, H); g.clip();
    trailF.forEach(function (f, i) { strokeFibre(g, f.P, k, cx, cy, C.soft, 0.07 + 0.38 * (i + 1) / trailF.length, 0.9, false); });
    pins.forEach(function (f) { strokeFibre(g, f.P, k, cx, cy, C.acc, 0.8, 1.5, true); });
    strokeFibre(g, fibre(th, ph), k, cx, cy, C.acc, 1, 2.1, true);
    g.restore();
    var R = clamp(Math.min(W, H) * 0.115, 26, 44); globe(g, 16 + R, H - 16 - R, R);
    if (!touched) hint(st, TOUCH ? 'Drag across the picture. Tap to pin a circle.' : 'Move across the picture. Click to pin a circle.', true);
    read.innerHTML = 'Latitude <b>' + (90 - th * 180 / Math.PI).toFixed(0) + '&deg;</b> &nbsp;&middot;&nbsp; longitude <b>' + (((ph * 180 / Math.PI) % 360 + 360) % 360).toFixed(0) + '&deg;</b>' + (pins.length ? ' &nbsp;&middot;&nbsp; ' + pins.length + ' pinned' : '');
  }
  function move(e) {
    var p = local(cv, e), nth = clamp(Math.PI * p[1] / st.H, 0.02, Math.PI - 0.02), nph = TAU * p[0] / st.W;
    if (Math.abs(nth - th) + Math.abs(nph - ph) < 0.012) return;
    trailF.push({ th: th, ph: ph, P: fibre(th, ph) }); if (trailF.length > MAXT) trailF.shift();
    th = nth; ph = nph; touched = true; paint();
  }
  var st = stage(cv, function () { paint(); });
  cv.addEventListener('pointermove', move);
  cv.addEventListener('pointerdown', function (e) { if (e.button) return; down = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); move(e); });
  cv.addEventListener('pointerup', function (e) {
    if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 5) { pins.push({ th: th, ph: ph, P: fibre(th, ph) }); if (pins.length > 9) pins.shift(); paint(); }
    down = null;
  });
  root.querySelector('[data-do="clear"]').addEventListener('click', function () { trailF = []; pins = []; paint(); });
  // something to look at before anyone touches it: a few fibres over one circle of latitude
  for (var i = 0; i < 16; i++) trailF.push({ th: 1.15, ph: 0.6 - TAU * (16 - i) / 17, P: fibre(1.15, 0.6 - TAU * (16 - i) / 17) });
  st.size();
})();

// ============================ 5. A torus turned in four dimensions ============================
(function () {
  var root = document.getElementById('play-torus'); if (!root) return;
  var cv = root.querySelector('canvas'), read = root.querySelector('.play-read'), note = root.querySelector('.play-note');
  var al = 0, be = 0, drag = null, touched = false, YAW = 0.5, TILT = 0.62, R2 = Math.SQRT1_2;
  function pt(s, t) {
    var x1 = R2 * Math.cos(s), x2 = R2 * Math.sin(s), x3 = R2 * Math.cos(t), x4 = R2 * Math.sin(t), ca = Math.cos(al), sa = Math.sin(al), cb = Math.cos(be), sb = Math.sin(be);
    var y1 = x1 * ca - x4 * sa, y4 = x1 * sa + x4 * ca, y3 = x3 * cb - y4 * sb, z4 = x3 * sb + y4 * cb, dd = 1 - z4;
    if (dd < 0.012) return null;
    var p = [y1 / dd, y3 / dd, x2 / dd], c = Math.cos(YAW), sn = Math.sin(YAW), x = p[0] * c + p[2] * sn, z = -p[0] * sn + p[2] * c, ct = Math.cos(TILT), stt = Math.sin(TILT);
    return [x, p[1] * ct - z * stt, p[1] * stt + z * ct];
  }
  function paint() {
    var g = st.g, W = st.W, H = st.H, i, j; g.clearRect(0, 0, W, H); g.lineCap = 'round';
    var k = Math.min(W, H) * 0.36 / 2.5, cx = W / 2, cy = H / 2, N = 90, L = 20, lim = Math.max(W, H) * 1.5 / k;
    function line(f, col, al0, lw) {
      g.lineWidth = lw;
      for (var i = 1; i <= N; i++) {
        var a = f(TAU * (i - 1) / N), b = f(TAU * i / N); if (!a || !b) continue;
        if (Math.abs(a[0]) > lim || Math.abs(a[1]) > lim || Math.abs(b[0]) > lim || Math.abs(b[1]) > lim) continue;
        var fd = clamp(((a[2] + b[2]) / 2 / 3 + 1) / 2, 0, 1);
        g.strokeStyle = css(col, al0 * (0.3 + 0.7 * fd)); g.beginPath(); g.moveTo(cx + k * a[0], cy - k * a[1]); g.lineTo(cx + k * b[0], cy - k * b[1]); g.stroke();
      }
    }
    for (j = 0; j < L; j++) (function (u) { line(function (v) { return pt(u, v); }, C.soft, 0.5, 0.9); })(TAU * j / L);
    for (j = 0; j < L; j++) (function (u, hi) { line(function (v) { return pt(v, u); }, hi ? C.acc : C.soft, hi ? 0.95 : 0.42, hi ? 1.5 : 0.9); })(TAU * j / L, j % 5 === 0);
    if (!touched) hint(st, 'Drag to turn it through the fourth dimension');
    var ca = Math.cos(al), sa = Math.sin(al), cb = Math.cos(be), sb = Math.sin(be), reach = R2 * (Math.hypot(sb, ca * cb) + Math.abs(sa * cb));
    read.innerHTML = 'Turned <b>' + (al * 180 / Math.PI).toFixed(0) + '&deg;</b> in the x&#8321;x&#8324; plane &nbsp;&middot;&nbsp; <b>' + (be * 180 / Math.PI).toFixed(0) + '&deg;</b> in the x&#8323;x&#8324; plane';
    note.textContent = reach > 0.992 ? 'It is passing through the point at infinity.' : '';
  }
  var st = stage(cv, paint); st.size();
  cv.addEventListener('pointerdown', function (e) { if (e.button) return; touched = true; drag = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); cv.style.cursor = 'grabbing'; });
  cv.addEventListener('pointermove', function (e) { if (!drag) return; al += (e.clientX - drag[0]) * 0.006; be -= (e.clientY - drag[1]) * 0.006; drag = [e.clientX, e.clientY]; paint(); });
  function up() { drag = null; cv.style.cursor = ''; }
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  root.querySelector('[data-do="reset"]').addEventListener('click', function () { al = 0; be = 0; paint(); });
  root.querySelector('[data-do="quarter"]').addEventListener('click', function () {
    touched = true; var a0 = al, b0 = be, a1 = Math.round(al / (Math.PI / 2)) * (Math.PI / 2) + Math.PI / 2, t0 = performance.now();
    (function go(now) { var s = clamp((now - t0) / 2600, 0, 1), e = s * s * (3 - 2 * s); al = a0 + (a1 - a0) * e; be = b0 * (1 - e); paint(); if (s < 1) requestAnimationFrame(go); })(t0);
  });
})();
})();
