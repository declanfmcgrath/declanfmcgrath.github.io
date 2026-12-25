// Soap on a frame: a wire frame dipped in soap carries a film of several sheets, which meet three at a time along
// lines and those lines four at a time at points: Plateau's laws. The arrangement of sheets is set by hand (the one
// real soap takes on each frame); the shape is then relaxed numerically, as in the Plateau toy, by stepping down the
// exact gradient of the area. A vertex on a junction line belongs to three sheets and simply feels all of them; that
// balance is what produces the 120 degrees.
(function () {
var root = document.getElementById('play-frame'); if (!root) return;
var cv = root.querySelector('canvas'), read = root.querySelector('.play-read'), note = root.querySelector('.play-note');
var TAU = 2 * Math.PI;
function hex(name) { var s = getComputedStyle(document.documentElement).getPropertyValue(name).trim(), n = parseInt(s.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
var C = {}; function theme() { C.ink = hex('--ink'); C.soft = hex('--ink-soft'); C.faint = hex('--ink-faint'); C.acc = hex('--accent'); C.raised = hex('--paper-raised'); C.paper = hex('--paper'); C.dark = (C.paper[0] + C.paper[1] + C.paper[2]) / 3 < 110; }
theme(); new MutationObserver(function () { theme(); paint(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
function css(c, a) { return 'rgba(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ',' + (a === undefined ? 1 : a.toFixed(3)) + ')'; }
function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
function mul(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function len(a) { return Math.sqrt(dot(a, a)); }
function unit(a) { var l = len(a) || 1; return mul(a, 1 / l); }
function lerp(a, b, t) { return add(a, mul(sub(b, a), t)); }
function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }

// ---------- the frames, and the film each one carries ----------
// corners: frame vertices (fixed). joints: points where four junction lines meet (free), with a deliberately
// unbalanced starting guess. edges: the frame's wires. lines: junction lines, joint to corner or joint to joint.
// sheets: each a triangle or quadrilateral bounded by wires and junction lines, listed round its boundary.
var FRAMES = {
  tetrahedron: function () {
    var s = 0.78, V = [[s, s, s], [s, -s, -s], [-s, s, -s], [-s, -s, s]];
    var sheets = [];
    [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]].forEach(function (e) { sheets.push(['c' + e[0], 'c' + e[1], 'j0']); });
    return { corners: V, joints: [[0.32, -0.22, 0.28]], edges: [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]],
             lines: [['j0', 'c0'], ['j0', 'c1'], ['j0', 'c2'], ['j0', 'c3']], sheets: sheets };
  },
  prism: function () {
    var r = 0.68, h = 0.95, V = [];
    for (var i = 0; i < 3; i++) { var a = TAU * i / 3 + Math.PI / 2; V.push([r * Math.cos(a), r * Math.sin(a), h]); }
    for (i = 0; i < 3; i++) { a = TAU * i / 3 + Math.PI / 2; V.push([r * Math.cos(a), r * Math.sin(a), -h]); }
    var sheets = [], lines = [['j0', 'j1']];
    for (i = 0; i < 3; i++) {
      var j = (i + 1) % 3;
      lines.push(['j0', 'c' + i], ['j1', 'c' + (i + 3)]);
      sheets.push(['c' + i, 'c' + j, 'j0'], ['c' + (i + 3), 'c' + (j + 3), 'j1'], ['c' + (i + 3), 'c' + i, 'j0', 'j1']);
    }
    return { corners: V, joints: [[0.2, 0.1, 0.55], [-0.15, 0.12, -0.5]],
             edges: [[0, 1], [1, 2], [2, 0], [3, 4], [4, 5], [5, 3], [0, 3], [1, 4], [2, 5]], lines: lines, sheets: sheets };
  },
  cube: function () {
    var s = 0.72, V = [], J = [], sq = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
    sq.forEach(function (p) { V.push([s * p[0], s * p[1], s]); });
    sq.forEach(function (p) { V.push([s * p[0], s * p[1], -s]); });
    sq.forEach(function (p, i) { J.push([0.42 * p[0] + 0.08, 0.42 * p[1], 0.12 * (i % 2 ? 1 : -1)]); });
    var edges = [], lines = [], sheets = [['j0', 'j1', 'j2', 'j3']];
    for (var i = 0; i < 4; i++) {
      var j = (i + 1) % 4;
      edges.push([i, j], [i + 4, j + 4], [i, i + 4]);
      lines.push(['j' + i, 'c' + i], ['j' + i, 'c' + (i + 4)], ['j' + i, 'j' + j]);
      sheets.push(['c' + (i + 4), 'c' + i, 'j' + i]);                 // the vertical edge, down to the square's corner
      sheets.push(['c' + i, 'c' + j, 'j' + j, 'j' + i]);               // a top edge, down to a side of the square
      sheets.push(['c' + (j + 4), 'c' + (i + 4), 'j' + i, 'j' + j]);   // a bottom edge, up to the same side
    }
    return { corners: V, joints: J, edges: edges, lines: lines, sheets: sheets };
  }
};

// ---------- building the mesh ----------
var N = 10, X = [], fixed = [], tris = [], F = null, curves = {}, cornerId = {}, jointId = {}, lineCurves = [], name = 'tetrahedron';
var edgeTris = {}, sheetAt = [], prm = [];
// build(nm) meshes frame nm with N segments per side. With prev (an earlier, coarser mesh of the same frame), the new
// mesh starts from the old one's shape, interpolated, instead of from the unbalanced guess.
function build(nm, prev) {
  var n = N;
  name = nm; F = FRAMES[nm](); X = []; fixed = []; tris = []; curves = {}; cornerId = {}; jointId = {}; lineCurves = []; edgeTris = {}; sheetAt = []; prm = [];
  var newV = function (p, fx, pr) { X.push(p.slice()); fixed.push(fx); prm.push(pr); return X.length - 1; };
  F.corners.forEach(function (p, i) { cornerId['c' + i] = newV(p, true, null); });
  F.joints.forEach(function (p, i) { jointId['j' + i] = newV(p, false, { joint: 'j' + i }); });
  var pid = function (k) { return k[0] === 'c' ? cornerId[k] : jointId[k]; };
  var makeCurve = function (a, b, fx) {
    var ids = [pid(a)], key = a + '>' + b;
    for (var t = 1; t < n; t++) ids.push(newV(lerp(X[pid(a)], X[pid(b)], t / n), fx, { curve: key, t: t / n }));
    ids.push(pid(b)); curves[key] = ids; curves[b + '>' + a] = ids.slice().reverse(); return ids;
  };
  F.edges.forEach(function (e) { makeCurve('c' + e[0], 'c' + e[1], true); });
  F.lines.forEach(function (l) { lineCurves.push(makeCurve(l[0], l[1], false)); });
  var get = function (a, b) { return curves[a + '>' + b]; };
  F.sheets.forEach(function (sh, si) {
    if (sh.length === 3) {                     // triangle: grid (i, j) with i + j <= n
      var c0 = get(sh[0], sh[1]), c1 = get(sh[1], sh[2]), c2 = get(sh[2], sh[0]), P0 = X[c0[0]], P1 = X[c1[0]], P2 = X[c2[0]];
      var g = function (i, j) {
        if (j === 0) return c0[i]; if (i + j === n) return c1[j]; if (i === 0) return c2[n - j];
        var key = i + ',' + j; if (g.m[key] === undefined) g.m[key] = newV(add(add(mul(P0, 1 - (i + j) / n), mul(P1, i / n)), mul(P2, j / n)), false, { sheet: si, u: i / n, v: j / n }); return g.m[key];
      }; g.m = {}; g.tri = true; g.n = n; sheetAt.push(g);
      for (var i = 0; i < n; i++) for (var j = 0; i + j < n; j++) {
        tris.push([g(i, j), g(i + 1, j), g(i, j + 1)]);
        if (i + j < n - 1) tris.push([g(i + 1, j), g(i + 1, j + 1), g(i, j + 1)]);
      }
    } else {                                   // quadrilateral: grid (i, j), 0..n each way
      var q0 = get(sh[0], sh[1]), q1 = get(sh[1], sh[2]), q2 = get(sh[2], sh[3]), q3 = get(sh[3], sh[0]);
      var A = X[q0[0]], B = X[q1[0]], Cc = X[q2[0]], D = X[q3[0]];
      var h = function (i, j) {
        if (j === 0) return q0[i]; if (i === n) return q1[j]; if (j === n) return q2[n - i]; if (i === 0) return q3[n - j];
        var key = i + ',' + j, u = i / n, v = j / n;
        if (h.m[key] === undefined) h.m[key] = newV(add(add(mul(A, (1 - u) * (1 - v)), mul(B, u * (1 - v))), add(mul(Cc, u * v), mul(D, (1 - u) * v))), false, { sheet: si, u: u, v: v }); return h.m[key];
      }; h.m = {}; h.tri = false; h.n = n; sheetAt.push(h);
      for (i = 0; i < n; i++) for (j = 0; j < n; j++) {
        if ((i + j) % 2) { tris.push([h(i, j), h(i + 1, j), h(i + 1, j + 1)], [h(i, j), h(i + 1, j + 1), h(i, j + 1)]); }
        else { tris.push([h(i, j), h(i + 1, j), h(i, j + 1)], [h(i + 1, j), h(i + 1, j + 1), h(i, j + 1)]); }
      }
    }
  });
  tris.forEach(function (t, k) { for (var e = 0; e < 3; e++) { var a = t[e], b = t[(e + 1) % 3], key = a < b ? a + ',' + b : b + ',' + a; (edgeTris[key] = edgeTris[key] || []).push(k); } });
  classify();
  if (prev) X = X.map(function (x, v) { return prm[v] ? prev.at(prm[v]) : x; });
}
// The current mesh as a function of position on it, for starting a finer one from it.
function snapshot() {
  var OX = X.slice(), oc = curves, oj = jointId, os = sheetAt;
  return { at: function (pr) {
    if (pr.joint) return OX[oj[pr.joint]].slice();
    if (pr.curve) { var c = oc[pr.curve], m = c.length - 1, x = pr.t * m, k = Math.min(m - 1, Math.floor(x)); return lerp(OX[c[k]], OX[c[k + 1]], x - k); }
    var g = os[pr.sheet], m2 = g.n, a = pr.u * m2, b = pr.v * m2, i = Math.floor(a), j = Math.floor(b), fu = a - i, fv = b - j;
    if (g.tri) {
      if (i + j >= m2) { i = Math.min(i, m2 - 1); j = m2 - 1 - i; fu = a - i; fv = b - j; }
      var p = OX[g(i, j)];
      if (fu + fv <= 1) return add(p, add(mul(sub(OX[g(i + 1, j)], p), fu), mul(sub(OX[g(i, j + 1)], p), fv)));
      var r = OX[g(i + 1, j + 1)]; return add(r, add(mul(sub(OX[g(i, j + 1)], r), 1 - fu), mul(sub(OX[g(i + 1, j)], r), 1 - fv)));
    }
    i = Math.min(i, m2 - 1); j = Math.min(j, m2 - 1); fu = a - i; fv = b - j;
    return add(add(mul(OX[g(i, j)], (1 - fu) * (1 - fv)), mul(OX[g(i + 1, j)], fu * (1 - fv))), add(mul(OX[g(i + 1, j + 1)], fu * fv), mul(OX[g(i, j + 1)], (1 - fu) * fv)));
  } };
}

// ---------- relaxing ----------
// Each step moves a vertex down the exact gradient of the area (cotangent formula), scaled as in a Jacobi step.
// Only the part of that motion across the surface counts; along the surface the mesh is merely kept even, which
// changes nothing geometric. A vertex on a junction line may move only across the line, and slides along it to stay
// evenly spaced. A joint moves freely. At rest the forces of the sheets balance: that is where the angles come from.
var kind = [], lineNb = [];      // kind: 0 fixed, 1 sheet, 2 junction line, 3 joint
function classify() {
  kind = X.map(function (x, i) { return fixed[i] ? 0 : 1; }); lineNb = X.map(function () { return null; });
  lineCurves.forEach(function (c) { for (var i = 1; i < N; i++) { kind[c[i]] = 2; lineNb[c[i]] = [c[i - 1], c[i + 1]]; } });
  Object.keys(jointId).forEach(function (kk) { kind[jointId[kk]] = 3; });
}
var W = null, D = null, NR = null, NB = null;
function weights() {
  W = X.map(function () { return {}; }); NR = X.map(function () { return [0, 0, 0]; });
  tris.forEach(function (t) {
    var n = cross(sub(X[t[1]], X[t[0]]), sub(X[t[2]], X[t[0]]));
    for (var e = 0; e < 3; e++) {
      var i = t[e], j = t[(e + 1) % 3], o = t[(e + 2) % 3];
      var u = sub(X[i], X[o]), v = sub(X[j], X[o]), cr = len(cross(u, v)), ct = cr > 1e-12 ? dot(u, v) / cr : 0;
      var w = 0.5 * ct;
      W[i][j] = (W[i][j] || 0) + w; W[j][i] = (W[j][i] || 0) + w;
      NR[t[e]] = add(NR[t[e]], n);
    }
  });
}
var OMEGA = 0.9, MU = 0.25;
function sweep() {
  var big = 0;
  for (var v = 0; v < X.length; v++) {
    var kd = kind[v]; if (!kd) continue;
    var ws = W[v], x = X[v], g = [0, 0, 0], den = 0, nb = 0, avg = [0, 0, 0];
    for (var j in ws) { var w = ws[j], d = sub(X[j], x); g = add(g, mul(d, w)); den += Math.abs(w); avg = add(avg, X[j]); nb++; }
    var st = mul(g, OMEGA / (den || 1)), mv;
    if (kd === 1) {
      var nu = unit(NR[v]); mv = mul(nu, dot(st, nu));
      var u = sub(mul(avg, 1 / nb), x); mv = add(mv, mul(sub(u, mul(nu, dot(u, nu))), MU));
    } else if (kd === 2) {
      var a = X[lineNb[v][0]], b = X[lineNb[v][1]], tau = unit(sub(b, a));
      mv = sub(st, mul(tau, dot(st, tau)));
      var m = sub(mul(add(a, b), 0.5), x); mv = add(mv, mul(tau, MU * 2 * dot(m, tau)));
    } else mv = st;
    var lm = len(mv); if (lm > 0.01) mv = mul(mv, 0.01 / lm);   // never a big jump
    big = Math.max(big, lm); X[v] = add(x, mv);
  }
  return big;
}
function area() { var A = 0; tris.forEach(function (t) { A += 0.5 * len(cross(sub(X[t[1]], X[t[0]]), sub(X[t[2]], X[t[0]]))); }); return A; }

// ---------- measuring Plateau's angles ----------
function sheetAngles() {          // at the middle of each junction line: the three sheets, seen end on
  var out = [];
  lineCurves.forEach(function (c) {
    var m = N >> 1, a = c[m], b = c[m + 1], key = a < b ? a + ',' + b : b + ',' + a, ts = edgeTris[key] || [];
    if (ts.length !== 3) return;
    var e = unit(sub(X[b], X[a])), mid = mul(add(X[a], X[b]), 0.5);
    var u = unit(Math.abs(e[0]) < 0.9 ? cross(e, [1, 0, 0]) : cross(e, [0, 1, 0])), w = cross(e, u);
    var ang = ts.map(function (n) {
      var t = tris[n], o = t[0] !== a && t[0] !== b ? t[0] : t[1] !== a && t[1] !== b ? t[1] : t[2];
      var d = sub(X[o], mid); d = sub(d, mul(e, dot(d, e)));
      return Math.atan2(dot(d, w), dot(d, u));
    }).sort(function (p, q) { return p - q; });
    out.push(ang[1] - ang[0], ang[2] - ang[1], TAU - (ang[2] - ang[0]));
  });
  return out.map(function (x) { return x * 180 / Math.PI; });
}
function jointAngles() {          // at each joint: the angles between the four junction lines leaving it
  var out = [];
  Object.keys(jointId).forEach(function (k) {
    var J = jointId[k], dirs = [];
    lineCurves.forEach(function (c) {
      var a = c[0] === J ? [c[0], c[1], c[2]] : c[N] === J ? [c[N], c[N - 1], c[N - 2]] : null;
      if (a) dirs.push(unit(add(add(mul(X[a[0]], -3), mul(X[a[1]], 4)), mul(X[a[2]], -1))));   // tangent, to second order
    });
    for (var i = 0; i < dirs.length; i++) for (var j = i + 1; j < dirs.length; j++) out.push(Math.acos(clamp(dot(dirs[i], dirs[j]), -1, 1)) * 180 / Math.PI);
  });
  return out;
}
function rough() {               // are the angles more than 3 degrees from Plateau's?
  var off = 0;
  sheetAngles().forEach(function (x) { off = Math.max(off, Math.abs(x - 120)); });
  jointAngles().forEach(function (x) { off = Math.max(off, Math.abs(x - 109.47)); });
  return off > 3;
}
function range(a) { var lo = 1e9, hi = -1e9; a.forEach(function (x) { lo = Math.min(lo, x); hi = Math.max(hi, x); }); return hi - lo < 0.05 ? lo.toFixed(1) + '&deg;' : lo.toFixed(1) + '&deg; to ' + hi.toFixed(1) + '&deg;'; }

// ---------- view ----------
var st = { W: 0, H: 0, g: cv.getContext('2d') }, R = null, k = 1, cx = 0, cy = 0;
function rotX(a) { var c = Math.cos(a), s = Math.sin(a); return [[1, 0, 0], [0, c, -s], [0, s, c]]; }
function rotY(a) { var c = Math.cos(a), s = Math.sin(a); return [[c, 0, s], [0, 1, 0], [-s, 0, c]]; }
function rotZ(a) { var c = Math.cos(a), s = Math.sin(a); return [[c, -s, 0], [s, c, 0], [0, 0, 1]]; }
function mm(A, B) { return A.map(function (r) { return [0, 1, 2].map(function (j) { return r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]; }); }); }
function orth(M) {
  var a = unit(M[0]), b = M[1], d = dot(a, b); b = unit(sub(b, mul(a, d)));
  return [a, b, cross(a, b)];
}
var VIEWS = { tetrahedron: [-0.9, 0.62], prism: [-1.0, 0.3], cube: [-1.0, 0.3] };
function home() { var h = VIEWS[name] || [-1, 0.3]; R = mm(rotX(h[0]), rotZ(h[1])); }
home();
function rot(p) { return [dot(R[0], p), dot(R[1], p), dot(R[2], p)]; }
function P(p) { var q = rot(p); return [cx + k * q[0], cy - k * q[1], q[2]]; }
function size() {
  var d = window.devicePixelRatio || 1, r = cv.getBoundingClientRect(); if (!r.width) return;
  st.W = r.width; st.H = r.height; cv.width = Math.round(st.W * d); cv.height = Math.round(st.H * d); st.g.setTransform(d, 0, 0, d, 0, 0); paint();
}
var film = false, settled = false, A0 = 0, dragging = null, touched = false;
function seg(g, a, b) { g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }
function paint() {
  var g = st.g, Wd = st.W, Hd = st.H; if (!Wd) return; g.clearRect(0, 0, Wd, Hd);
  k = Math.min(Wd, Hd) * 0.34; cx = Wd / 2; cy = Hd / 2 - 4;
  var PX = X.map(P), items = [];
  if (film) tris.forEach(function (t) { items.push({ kind: 0, t: t, z: (PX[t[0]][2] + PX[t[1]][2] + PX[t[2]][2]) / 3 }); });
  // the frame's wires and the junction lines are drawn segment by segment, sorted in with the sheets
  F.edges.forEach(function (e) { var c = curves['c' + e[0] + '>c' + e[1]]; for (var i = 0; i < N; i++) items.push({ kind: 1, a: c[i], b: c[i + 1], z: (PX[c[i]][2] + PX[c[i + 1]][2]) / 2 + 1e-3 }); });
  if (film) sheetAt.forEach(function (g2) {     // each sheet's grid lines, every other one, parallel to each of its sides
    var n = g2.n, fams = g2.tri ? 3 : 2;
    for (var m = 2; m < n; m += 2) for (var fi = 0; fi < fams; fi++) {
      var pts = [], i, j;
      if (g2.tri) {
        if (fi === 0) for (j = 0; j <= n - m; j++) pts.push(g2(m, j));
        else if (fi === 1) for (i = 0; i <= n - m; i++) pts.push(g2(i, m));
        else for (i = 0; i <= m; i++) pts.push(g2(i, m - i));
      } else if (fi === 0) { for (j = 0; j <= n; j++) pts.push(g2(m, j)); }
      else { for (i = 0; i <= n; i++) pts.push(g2(i, m)); }
      for (var q = 0; q + 1 < pts.length; q++) items.push({ kind: 3, a: pts[q], b: pts[q + 1], z: (PX[pts[q]][2] + PX[pts[q + 1]][2]) / 2 + 5e-4 });
    }
  });
  if (film) lineCurves.forEach(function (c) { for (var i = 0; i < N; i++) items.push({ kind: 2, a: c[i], b: c[i + 1], z: (PX[c[i]][2] + PX[c[i + 1]][2]) / 2 + 1e-3 }); });
  items.sort(function (a, b) { return a.z - b.z; });
  g.lineCap = 'round';
  items.forEach(function (o) {
    if (o.kind === 0) {
      var t = o.t, n = unit(cross(sub(X[t[1]], X[t[0]]), sub(X[t[2]], X[t[0]]))), nv = rot(n);
      // soap, as on the other films: clear face-on, denser where seen edge-on, with a small highlight
      var f = 1 - Math.abs(nv[2]), sp = Math.pow(Math.abs(nv[0] * -0.25 + nv[1] * 0.42 + nv[2] * 0.87), 40);
      g.fillStyle = css(mix(C.acc, [255, 255, 255], 0.55 * sp), 0.06 + 0.26 * Math.pow(f, 1.6) + 0.2 * sp);
      g.beginPath(); g.moveTo(PX[t[0]][0], PX[t[0]][1]); g.lineTo(PX[t[1]][0], PX[t[1]][1]); g.lineTo(PX[t[2]][0], PX[t[2]][1]); g.closePath(); g.fill();
    } else if (o.kind === 1) {
      var d = clamp((o.z / k + 1.3) / 2.6, 0, 1);
      var ink = C.ink.map(function (x, i) { return x + (C.raised[i] - x) * 0.4 * (1 - d); });   // opaque, so the joins between segments do not show
      g.strokeStyle = css(ink, 1); g.lineWidth = 1.8 + 1.6 * d; seg(g, PX[o.a], PX[o.b]);
    } else if (o.kind === 3) {
      g.strokeStyle = css(C.acc, 0.22); g.lineWidth = 0.6; seg(g, PX[o.a], PX[o.b]);
    } else {
      g.strokeStyle = css(C.acc, 1); g.lineWidth = 1.8; seg(g, PX[o.a], PX[o.b]);
    }
  });
  if (film) Object.keys(jointId).forEach(function (kk) { var p = PX[jointId[kk]]; g.beginPath(); g.arc(p[0], p[1], 4, 0, TAU); g.fillStyle = css(C.acc, 1); g.fill(); g.strokeStyle = css(C.raised, 1); g.lineWidth = 1.5; g.stroke(); });
  if (!touched) { g.font = '500 12px Inter, -apple-system, sans-serif'; g.textAlign = 'center'; g.fillStyle = css(C.faint, 0.95); g.fillText(Wd < 560 ? 'Drag to turn the frame, or fling it to spin.' : 'Drag to turn the frame, or fling it to spin. Double-click to set it straight.', Wd / 2, Hd - 14); }
  if (film) {
    var sa = sheetAngles(), ja = jointAngles(), off = 0;
    ja.forEach(function (x) { off = Math.max(off, Math.abs(x - 109.47)); });
    read.innerHTML = 'Sheets meet at <b>' + range(sa) + '</b> &nbsp;&middot;&nbsp; lines meet at <b>' + range(ja) + '</b>';
    note.textContent = settled ? 'Settled' + (N > 10 ? ' on the finer mesh' : '') + '. Plateau’s laws ask for 120° and arccos(−1/3) ≈ 109.47°. Film area ' + area().toFixed(3) + ', down from ' + A0.toFixed(3) + '.'
      + (off > 2 ? ' The joints sit close together, so the mesh is coarsest there: the angles are good to within ' + off.toFixed(1) + '\u00b0.' : '')
      : N > 10 ? 'The angles were still rough, so the mesh has been made twice as fine; settling again…'
      : 'Relaxing… the red points and lines start out of balance and slide into place.';
  } else { read.innerHTML = '<span>No film yet.</span>'; note.textContent = ''; }
}
// ---------- running ----------
var raf = 0, lastA = 0, calm = 0, age = 0, vel = [0, 0], spinning = false, moved = 0;
function turn(ax, ay) { R = orth(mm(rotY(ax), mm(rotX(ay), R))); }
function loop() {
  if (raf) return;
  (function step() {
    raf = 0;
    // two sweeps a frame (the cube, slowest to settle, three); if it is still moving after about two seconds,
    // more sweeps a frame, up to eight, so the slow last stretch does not crawl
    if (film && !settled) {
      age++; weights(); var n = (name === 'cube' ? 3 : 2) + (age < 120 ? 0 : Math.min(5, Math.floor((age - 120) / 30))), big = 0;
      var t0 = performance.now(); for (var q = 0; q < n; q++) { big = sweep(); if (q && performance.now() - t0 > 14) break; }   // keep each frame light
      calm = big < 1.5e-5 ? calm + 1 : 0; settled = calm > 20;
      if (settled && N === 10 && rough()) { var snap = snapshot(); N = 20; build(name, snap); settled = false; calm = 0; age = 60; weights(); }   // not settling well: refine once
    }
    if (spinning) { turn(vel[0], vel[1]); vel = [vel[0] * 0.985, vel[1] * 0.985]; if (Math.hypot(vel[0], vel[1]) < 0.0004) spinning = false; }
    paint();
    if ((film && !settled) || spinning) raf = requestAnimationFrame(step);
  })();
}
function dip() { N = 10; build(name); film = true; settled = false; calm = 0; age = 0; weights(); A0 = area(); lastA = A0; loop(); }
function local(e) { var r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
cv.addEventListener('pointerdown', function (e) { if (e.button) return; touched = true; spinning = false; vel = [0, 0]; dragging = { p: local(e) }; cv.setPointerCapture(e.pointerId); cv.style.cursor = 'grabbing'; });
cv.addEventListener('pointermove', function (e) {
  if (!dragging) return;
  var p = local(e), dx = p[0] - dragging.p[0], dy = p[1] - dragging.p[1]; dragging.p = p;
  var ax = dx / k, ay = dy / k; turn(ax, ay); vel = [0.8 * vel[0] + 0.2 * ax, 0.8 * vel[1] + 0.2 * ay]; moved = performance.now(); paint();
});
function up(e) { if (dragging && e.type === 'pointerup' && performance.now() - moved < 90 && Math.hypot(vel[0], vel[1]) > 0.004) { spinning = true; loop(); } dragging = null; cv.style.cursor = 'grab'; paint(); }
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('dblclick', function () { spinning = false; home(); paint(); });
var segBtns = root.querySelectorAll('[data-frame]');
Array.prototype.forEach.call(segBtns, function (b) {
  b.addEventListener('click', function () {
    Array.prototype.forEach.call(segBtns, function (o) { o.classList.toggle('on', o === b); });
    N = 10; build(b.getAttribute('data-frame')); film = false; settled = false; spinning = false; home(); paint();
  });
});
root.querySelector('[data-do="dip"]').addEventListener('click', dip);
root.querySelector('[data-do="pop"]').addEventListener('click', function () { film = false; paint(); });
build('tetrahedron');
if (window.ResizeObserver) new ResizeObserver(size).observe(cv); else window.addEventListener('resize', size);
size();
})();
