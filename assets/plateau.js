// Plateau's problem: bend a wire, dip it in soap, and watch the film settle to the disc of least area it spans.
// The film is a triangulated disc whose edge is pinned to the wire. Each sweep moves every inner vertex a step down the
// exact gradient of the area (the cotangent formula), keeping only the part across the film; along the film the mesh is
// merely kept even, which changes nothing geometric but stops triangles collapsing when the wire is bent hard. At rest
// the area gradient vanishes: a discrete minimal surface. The same scheme relaxes the films on the frames.
(function () {
var root = document.getElementById('play-plateau'); if (!root) return;
var cv = root.querySelector('canvas'), read = root.querySelector('.play-read'), note = root.querySelector('.play-note');
var TAU = 2 * Math.PI;
function hex(name) { var s = getComputedStyle(document.documentElement).getPropertyValue(name).trim(), n = parseInt(s.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
var C = {}; function theme() { C.ink = hex('--ink'); C.soft = hex('--ink-soft'); C.faint = hex('--ink-faint'); C.acc = hex('--accent'); C.raised = hex('--paper-raised'); C.paper = hex('--paper'); C.dark = (C.paper[0] + C.paper[1] + C.paper[2]) / 3 < 110; }
theme(); new MutationObserver(function () { theme(); paint(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
function css(c, a) { return 'rgba(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ',' + (a === undefined ? 1 : a.toFixed(3)) + ')'; }
function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }

// ---------- the wire: radius R(t) and height h(t) through K handles, a smooth periodic interpolation ----------
var K = 12, Q = [];
var PRESETS = [
  { name: 'Saddle',        R: function (t) { return 1; },                          H: function (t) { return 0.55 * Math.cos(2 * t); } },
  { name: 'Monkey saddle', R: function (t) { return 1; },                          H: function (t) { return 0.42 * Math.cos(3 * t); } },
  { name: 'Wavy',          R: function (t) { return 1 + 0.15 * Math.cos(2 * t); }, H: function (t) { return 0.35 * Math.cos(2 * t) + 0.28 * Math.sin(3 * t); } },
  { name: 'Four-fold',     R: function (t) { return 1 - 0.12 * Math.cos(4 * t); }, H: function (t) { return 0.32 * Math.cos(4 * t); } }
];
var preset = 0;
function loadPreset(p) { Q = []; for (var i = 0; i < K; i++) { var t = TAU * i / K, r = PRESETS[p].R(t); Q.push([r * Math.cos(t), r * Math.sin(t), PRESETS[p].H(t)]); } }
// A random wire. Radius R(t) > 0 with the angle t increasing, so seen from above the wire never crosses itself
// (and so neither does the wire in space). Sometimes m-fold symmetric, sometimes not.
function randomWire() {
  var U = function (a, b) { return a + (b - a) * Math.random(); }, ph = function () { return U(0, TAU); };
  var A = [], B = [], m = Math.random() < 0.45 ? [2, 3, 4][Math.floor(Math.random() * 3)] : 0;
  if (m) {
    A.push([m, U(-0.18, 0.18), ph()]);
    B.push([m, U(0.3, 0.6) * (Math.random() < 0.5 ? -1 : 1), ph()]);
    if (2 * m <= 4) B.push([2 * m, U(-0.15, 0.15), ph()]);
  } else {
    for (var f = 1; f <= 4; f++) {
      A.push([f, U(-0.1, 0.1), ph()]);
      B.push([f, U(-1, 1) * (f === 1 ? 0.15 : 0.42 / Math.sqrt(f - 1)), ph()]);
    }
  }
  var S = function (L, t) { var v = 0; L.forEach(function (c) { v += c[1] * Math.cos(c[0] * t + c[2]); }); return v; };
  for (var tries = 0; tries < 12; tries++) {        // shrink the wobble in radius until the shadow is convex, so Rado's theorem applies
    Q = []; var hmax = 0;
    for (var i = 0; i < K; i++) { var t = TAU * i / K, r = Math.max(0.6, 1 + S(A, t)), h = S(B, t); hmax = Math.max(hmax, Math.abs(h)); Q.push([r * Math.cos(t), r * Math.sin(t), h]); }
    if (convexShadow()) break;
    A.forEach(function (c) { c[1] *= 0.75; });
  }
  if (hmax < 0.25 || hmax > 0.75) { var c = Math.min(0.75, Math.max(0.25, hmax)) / Math.max(hmax, 1e-6); Q.forEach(function (q) { q[2] *= c; }); }
}
// Seen from above (projected to the xy-plane), is the wire a convex curve, gone round once?
function convexShadow() {
  var n = 240, pts = [], turn = 0, sgn = 0;
  for (var i = 0; i < n; i++) pts.push(wire(TAU * i / n));
  for (i = 0; i < n; i++) {
    var a = pts[i], b = pts[(i + 1) % n], c = pts[(i + 2) % n];
    var ux = b[0] - a[0], uy = b[1] - a[1], vx = c[0] - b[0], vy = c[1] - b[1], cr = ux * vy - uy * vx;
    if (Math.abs(cr) > 1e-9) { var sg = cr > 0 ? 1 : -1; if (sgn && sg !== sgn) return false; sgn = sg; }
    turn += Math.atan2(cr, ux * vx + uy * vy);
  }
  return Math.abs(Math.abs(turn) - TAU) < 0.05;
}
// Does the wire come close to passing through itself? Returns the place, or null.
function nearMiss() {
  var n = 160, pts = [], best = null;
  for (var i = 0; i < n; i++) pts.push(wire(TAU * i / n));
  for (i = 0; i < n; i++) for (var j = i + 10; j < n; j++) {
    if (n - (j - i) < 10) continue;
    var d = Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1], pts[i][2] - pts[j][2]);
    if (d < 0.06 && (!best || d < best.d)) best = { d: d, p: [(pts[i][0] + pts[j][0]) / 2, (pts[i][1] + pts[j][1]) / 2, (pts[i][2] + pts[j][2]) / 2] };
  }
  return best;
}
// The wire may be bent but not kinked: handles keep apart, and it never turns more than 110 degrees at a handle.
// Sharper than that, the film would need a finer mesh than this one to follow it.
function wireOK() {
  for (var i = 0; i < K; i++) {
    var a = Q[(i + K - 1) % K], b = Q[i], c = Q[(i + 1) % K], u = sub(b, a), v = sub(c, b);
    if (dot(u, v) < Math.cos(110 * Math.PI / 180) * len(u) * len(v)) return false;
    for (var j = i + 1; j < K; j++) if (len(sub(Q[i], Q[j])) < 0.28) return false;
  }
  return true;
}
function wire(t) {              // the wire: a smooth closed curve through the handles (periodic Catmull-Rom)
  var u = ((t / TAU) * K % K + K) % K, i = Math.floor(u), f = u - i, out = [0, 0, 0];
  var p0 = Q[(i - 1 + K) % K], p1 = Q[i], p2 = Q[(i + 1) % K], p3 = Q[(i + 2) % K];
  for (var d = 0; d < 3; d++) out[d] = 0.5 * ((2 * p1[d]) + (-p0[d] + p2[d]) * f + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * f * f + (-p0[d] + 3 * p1[d] - 3 * p2[d] + p3[d]) * f * f * f);
  return out;
}

// ---------- the disc mesh: concentric rings, with more points on the outer rings ----------
var M = 15, NB = 96, X = [], ring = [], tris = [], nbr = [], bnd = [];
(function build() {
  var id = 0; ring = [];
  for (var k = 0; k <= M; k++) {
    var n = k === 0 ? 1 : Math.max(6, Math.round(NB * k / M)), r = [];
    for (var j = 0; j < n; j++) { r.push({ id: id++, rho: k / M, th: n === 1 ? 0 : TAU * j / n }); }
    ring.push(r);
  }
  var nv = id; X = new Array(nv); bnd = new Array(nv).fill(false);
  ring[M].forEach(function (v) { bnd[v.id] = true; });
  for (k = 1; k <= M; k++) {
    var A = ring[k - 1], B = ring[k];
    if (A.length === 1) { for (var j = 0; j < B.length; j++) tris.push([A[0].id, B[j].id, B[(j + 1) % B.length].id]); continue; }
    var i = 0, j2 = 0;
    while (i < A.length || j2 < B.length) {           // walk round both rings, always advancing the one that lags in angle
      var ta = (i + 1) / A.length, tb = (j2 + 1) / B.length;
      if (j2 < B.length && (i >= A.length || tb <= ta)) { tris.push([A[i % A.length].id, B[j2].id, B[(j2 + 1) % B.length].id]); j2++; }
      else { tris.push([A[i].id, B[j2 % B.length].id, A[(i + 1) % A.length].id]); i++; }
    }
  }
  nbr = []; for (var v = 0; v < nv; v++) nbr.push([]);
})();
var verts = []; ring.forEach(function (r) { r.forEach(function (v) { verts[v.id] = v; }); });
function setBoundary() { ring[M].forEach(function (v) { X[v.id] = wire(v.th); }); }
function dipFilm() {            // the film first spans the wire as a cone to its centre, then is free to relax
  setBoundary(); var c = [0, 0, 0];
  ring[M].forEach(function (v) { c[0] += X[v.id][0]; c[1] += X[v.id][1]; c[2] += X[v.id][2]; });
  c = c.map(function (s) { return s / NB; });
  verts.forEach(function (v) { if (bnd[v.id]) return; var w = wire(v.th); X[v.id] = [c[0] + v.rho * (w[0] - c[0]), c[1] + v.rho * (w[1] - c[1]), c[2] + v.rho * (w[2] - c[2])]; });
}
function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function len(a) { return Math.sqrt(dot(a, a)); }
var W = null, NR = null, TN = null, fold = null;   // cotangent weights per edge; normals per vertex and per triangle; folded vertices
function weights() {
  W = verts.map(function () { return {}; }); NR = verts.map(function () { return [0, 0, 0]; }); TN = [];
  tris.forEach(function (t) {
    var n = cross(sub(X[t[1]], X[t[0]]), sub(X[t[2]], X[t[0]])); TN.push(n);
    for (var e = 0; e < 3; e++) {
      var i = t[e], j = t[(e + 1) % 3], o = t[(e + 2) % 3];
      var u = sub(X[i], X[o]), v = sub(X[j], X[o]), cr = len(cross(u, v)), w = cr > 1e-12 ? 0.5 * dot(u, v) / cr : 0;
      W[i][j] = (W[i][j] || 0) + w; W[j][i] = (W[j][i] || 0) + w;
      var N0 = NR[t[e]]; N0[0] += n[0]; N0[1] += n[1]; N0[2] += n[2];
    }
  });
  // a vertex is folded if one of its triangles faces against the rest; there the mesh, not the film, is wrong
  fold = verts.map(function () { return false; });
  tris.forEach(function (t, k) { for (var e = 0; e < 3; e++) if (dot(TN[k], NR[t[e]]) < 0) fold[t[e]] = true; });
}
var STEP = 0.6, EVEN = 0.25;     // how far down the gradient each sweep goes; how strongly the mesh is kept even
function sweep(n) {
  for (var s = 0; s < n; s++) verts.forEach(function (v) {
    if (bnd[v.id]) return; var ws = W[v.id], x = X[v.id], g = [0, 0, 0], den = 0, avg = [0, 0, 0], nb = 0;
    for (var j in ws) { var w = ws[j], p = X[j]; g[0] += w * (p[0] - x[0]); g[1] += w * (p[1] - x[1]); g[2] += w * (p[2] - x[2]); den += Math.abs(w); avg[0] += p[0]; avg[1] += p[1]; avg[2] += p[2]; nb++; }
    if (fold[v.id]) { X[v.id] = [avg[0] / nb, avg[1] / nb, avg[2] / nb]; return; }   // unfold: back to the middle of its neighbours
    var nl = len(NR[v.id]) || 1, nu = NR[v.id].map(function (c) { return c / nl; });
    var gn = STEP * dot(g, nu) / (den || 1), u = [avg[0] / nb - x[0], avg[1] / nb - x[1], avg[2] / nb - x[2]], un = dot(u, nu);
    var mv = [nu[0] * gn + EVEN * (u[0] - un * nu[0]), nu[1] * gn + EVEN * (u[1] - un * nu[1]), nu[2] * gn + EVEN * (u[2] - un * nu[2])];
    var lm = len(mv); if (lm > 0.02) mv = mv.map(function (c) { return c * 0.02 / lm; });   // never a big jump
    X[v.id] = [x[0] + mv[0], x[1] + mv[1], x[2] + mv[2]];
  });
}
function area() { var A = 0; tris.forEach(function (t) { A += 0.5 * len(cross(sub(X[t[1]], X[t[0]]), sub(X[t[2]], X[t[0]]))); }); return A; }
var HV = [];                     // mean curvature at each vertex, for the colouring
function meanCurv() {            // average of |cotangent Laplacian| / (2 * vertex area) over the interior: zero on a minimal surface
  var va = verts.map(function () { return 0; }); HV = verts.map(function () { return 0; });
  tris.forEach(function (t) { var a = 0.5 * len(cross(sub(X[t[1]], X[t[0]]), sub(X[t[2]], X[t[0]]))) / 3; va[t[0]] += a; va[t[1]] += a; va[t[2]] += a; });
  var s = 0, c = 0;
  verts.forEach(function (v) {
    if (bnd[v.id]) return; var ws = W[v.id], L = [0, 0, 0];
    for (var j in ws) { var d = sub(X[j], X[v.id]); L[0] += ws[j] * d[0]; L[1] += ws[j] * d[1]; L[2] += ws[j] * d[2]; }
    HV[v.id] = len(L) / (2 * va[v.id]);
    if (v.rho > 0.86) return; s += HV[v.id]; c++;
  });
  return s / c;
}

// ---------- view ----------
var st = { W: 0, H: 0, g: cv.getContext('2d') }, R = null, k = 1, cx = 0, cy = 0;
function rotX(a) { var c = Math.cos(a), s = Math.sin(a); return [[1, 0, 0], [0, c, -s], [0, s, c]]; }
function rotY(a) { var c = Math.cos(a), s = Math.sin(a); return [[c, 0, s], [0, 1, 0], [-s, 0, c]]; }
function rotZ(a) { var c = Math.cos(a), s = Math.sin(a); return [[c, -s, 0], [s, c, 0], [0, 0, 1]]; }
function mm(A, B) { return A.map(function (r) { return [0, 1, 2].map(function (j) { return r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]; }); }); }
function orth(M) {               // keep the view a rotation after many small turns
  var a = M[0], b = M[1], la = len(a); a = a.map(function (x) { return x / la; });
  var d = dot(a, b); b = b.map(function (x, i) { return x - d * a[i]; }); var lb = len(b); b = b.map(function (x) { return x / lb; });
  return [a, b, cross(a, b)];
}
function home() { R = mm(rotX(-1.15), rotZ(0.62)); }
home();
function P(p) { var q = [R[0][0] * p[0] + R[0][1] * p[1] + R[0][2] * p[2], R[1][0] * p[0] + R[1][1] * p[1] + R[1][2] * p[2], R[2][0] * p[0] + R[2][1] * p[1] + R[2][2] * p[2]]; return [cx + k * q[0], cy - k * q[1], q[2]]; }
function size() {
  var d = window.devicePixelRatio || 1, r = cv.getBoundingClientRect(); if (!r.width) return;
  st.W = r.width; st.H = r.height; cv.width = Math.round(st.W * d); cv.height = Math.round(st.H * d); st.g.setTransform(d, 0, 0, d, 0, 0); paint();
}
var film = false, fresh = true, settled = false, A0 = 0, dragging = null, touched = false;
// The level sets x_d = multiples of h on the film, by marching triangles; adds them to the current path.
function contours(g, PX, d, h) {
  tris.forEach(function (t) {
    var v = [X[t[0]][d], X[t[1]][d], X[t[2]][d]], lo = Math.min(v[0], v[1], v[2]), hi = Math.max(v[0], v[1], v[2]);
    for (var L = Math.ceil(lo / h) * h; L < hi; L += h) {
      var pts = [];
      for (var e = 0; e < 3; e++) {
        var a = e, b = (e + 1) % 3;
        if ((v[a] - L) * (v[b] - L) < 0) { var s0 = (L - v[a]) / (v[b] - v[a]), A = PX[t[a]], B = PX[t[b]]; pts.push([A[0] + (B[0] - A[0]) * s0, A[1] + (B[1] - A[1]) * s0]); }
      }
      if (pts.length === 2) { g.moveTo(pts[0][0], pts[0][1]); g.lineTo(pts[1][0], pts[1][1]); }
    }
  });
}
function paint() {
  var g = st.g, Wd = st.W, Hd = st.H; if (!Wd) return; g.clearRect(0, 0, Wd, Hd);
  k = Math.min(Wd, Hd) * 0.4; cx = Wd / 2; cy = Hd / 2 + 8;
  var cvx = convexShadow(), miss = nearMiss();   // is the wire convex seen from above? does it pass through itself?
  var Hm = 0;
  if (film) {
    Hm = meanCurv();
    var PX = X.map(P), list = tris.map(function (t) { return { t: t, z: (PX[t[0]][2] + PX[t[1]][2] + PX[t[2]][2]) / 3 }; });
    list.sort(function (a, b) { return a.z - b.z; });
    list.forEach(function (o) {
      var t = o.t, n = cross(sub(X[t[1]], X[t[0]]), sub(X[t[2]], X[t[0]])), nl = len(n) || 1; n = n.map(function (x) { return x / nl; });
      var nv = [R[0][0] * n[0] + R[0][1] * n[1] + R[0][2] * n[2], R[1][0] * n[0] + R[1][1] * n[1] + R[1][2] * n[2], R[2][0] * n[0] + R[2][1] * n[1] + R[2][2] * n[2]];
      // soap, drawn as on the other soap film: clear face-on, denser where seen edge-on, with a small highlight
      var f = 1 - Math.abs(nv[2]), sp = Math.pow(Math.abs(nv[0] * -0.25 + nv[1] * 0.42 + nv[2] * 0.87), 40);
      var c = mix(C.acc, [255, 255, 255], 0.55 * sp);
      // where the film is still curved on average, it glows in the accent colour; the glow fades as it settles
      var hc = 0, nh = 0; for (var e = 0; e < 3; e++) if (verts[t[e]].rho <= 0.86) { hc += HV[t[e]]; nh++; }   // the outer rows are left out: there the mesh, not the film, is curved
      var heat = glow * Math.pow(clamp((nh ? hc / nh : 0) / 0.45, 0, 1), 0.8);
      c = c.map(function (x, i) { return x + (C.acc[i] - x) * 0.9 * heat; });
      var al = 0.06 + 0.28 * Math.pow(f, 1.6) + 0.22 * sp + 0.3 * heat;
      g.fillStyle = css(c, al); g.beginPath(); g.moveTo(PX[t[0]][0], PX[t[0]][1]); g.lineTo(PX[t[1]][0], PX[t[1]][1]); g.lineTo(PX[t[2]][0], PX[t[2]][1]); g.closePath(); g.fill();
    });
    // a square grid seen from above, draped on the film: the level sets of x and y, which are harmonic on a minimal surface
    g.strokeStyle = css(C.acc, 0.26); g.lineWidth = 0.7; g.beginPath();
    contours(g, PX, 0, 0.16); contours(g, PX, 1, 0.16); g.stroke();
  }
  // the wire, thicker where it is nearer
  var N = 200, prev = P(wire(0));
  for (var i = 1; i <= N; i++) {
    var q = P(wire(TAU * i / N)), d = clamp(((prev[2] + q[2]) / 2 / k + 1.4) / 2.8, 0, 1);
    // opaque, so the joins between segments do not show
    g.strokeStyle = css(mix(C.ink, C.raised, 0.45 * (1 - d)), 1); g.lineWidth = 1.6 + 1.8 * d; g.lineCap = 'round';
    g.beginPath(); g.moveTo(prev[0], prev[1]); g.lineTo(q[0], q[1]); g.stroke(); prev = q;
  }
  if (miss) { var mp = P(miss.p); g.beginPath(); g.arc(mp[0], mp[1], 11, 0, TAU); g.strokeStyle = css(C.acc, 0.9); g.lineWidth = 1.5; g.setLineDash([3, 3]); g.stroke(); g.setLineDash([]); }
  for (i = 0; i < K; i++) {
    var h = P(Q[i]);
    g.beginPath(); g.arc(h[0], h[1], dragging && dragging.i === i ? 6.5 : 4.5, 0, TAU); g.fillStyle = css(C.acc, 1); g.fill(); g.strokeStyle = css(C.raised, 1); g.lineWidth = 1.5; g.stroke();
  }
  if (!touched) { g.font = '500 12px Inter, -apple-system, sans-serif'; g.textAlign = 'center'; g.fillStyle = css(C.faint, 0.95); g.fillText(Wd < 560 ? 'Drag a red handle to bend the wire, anywhere else to turn.' : 'Drag a red handle to bend the wire. Drag anywhere else to turn it, or fling it to spin.', Wd / 2, Hd - 14); }
  if (film) {
    var A = area();
    read.innerHTML = 'Film area <b>' + A.toFixed(3) + '</b>' + (fresh ? ' <span>(it began at ' + A0.toFixed(3) + ')</span>' : '') + ' &nbsp;&middot;&nbsp; average mean curvature <b>' + Hm.toFixed(3) + '</b> &nbsp;<span>' + (settled ? 'settled' : 'relaxing') + '</span>';
    note.textContent = miss ? 'The wire passes through itself here. Real soap could not follow it; the film drawn passes through itself too.'
      : cvx ? 'Seen from above, the wire is a convex curve, so by Rad\u00f3\u2019s theorem the film is a graph over it and is the unique least-area disc.'
      : 'Seen from above, the wire is no longer convex, so Rad\u00f3\u2019s theorem no longer applies: the film is a minimal surface, but it need not be the least-area disc.';
  } else { read.innerHTML = '<span>No film yet.</span>'; note.textContent = ''; }
}
// ---------- running: the film relaxes, and a flung view keeps turning ----------
var glow = 1;                    // the curvature glow shows while the film moves, and fades out once it has settled
var raf = 0, lastA = 0, calm = 0, age = 0, vel = [0, 0], spinning = false, moved = 0;
function turn(ax, ay) { R = orth(mm(rotY(ax), mm(rotX(ay), R))); }
function loop() {
  if (raf) return;
  (function step() {
    raf = 0;
    // one sweep a frame to begin with, so the settling can be watched; if the film is still moving after
    // about two seconds (a complicated wire), take more sweeps a frame, up to eight, so it does not crawl
    if (film && !settled) { age++; weights(); var ns = age < 120 ? 1 : Math.min(8, 1 + Math.floor((age - 120) / 30)); sweep(ns); var A = area(); calm = Math.abs(lastA - A) < 1.5e-6 * ns ? calm + 1 : 0; lastA = A; settled = calm > 20; }
    if (spinning) { turn(vel[0], vel[1]); vel = [vel[0] * 0.985, vel[1] * 0.985]; if (Math.hypot(vel[0], vel[1]) < 0.0004) spinning = false; }
    paint();
    glow = film && !settled ? Math.min(1, glow + 0.1) : Math.max(0, glow - 0.04);
    if ((film && !settled) || spinning || glow > 0) raf = requestAnimationFrame(step);
  })();
}
function run() { loop(); }
function dip() { film = true; fresh = true; settled = false; calm = 0; age = 0; dipFilm(); weights(); A0 = area(); lastA = A0; loop(); }
// ---------- pointer: a handle moves in the plane of the screen; anywhere else turns the view, and a fling leaves it spinning ----------
function local(e) { var r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
var REACH = window.matchMedia && matchMedia('(pointer: coarse)').matches ? 22 : 14;   // a finger needs more room than a mouse
cv.addEventListener('touchstart', function (e) {   // a finger on a handle bends the wire; elsewhere a swipe up or down scrolls the page
  var p = local(e.touches[0]); for (var i = 0; i < K; i++) { var h = P(Q[i]); if (Math.hypot(h[0] - p[0], h[1] - p[1]) < REACH) { e.preventDefault(); return; } }
}, { passive: false });
cv.addEventListener('pointerdown', function (e) {
  if (e.button) return; touched = true; spinning = false; vel = [0, 0]; var p = local(e), best = null;
  for (var i = 0; i < K; i++) { var h = P(Q[i]), d = Math.hypot(h[0] - p[0], h[1] - p[1]); if (d < REACH && (!best || d < best.d)) best = { i: i, d: d }; }
  dragging = best ? { i: best.i, p: p } : { view: true, p: p }; cv.setPointerCapture(e.pointerId); cv.style.cursor = best ? 'move' : 'grabbing';
});
cv.addEventListener('pointermove', function (e) {
  if (!dragging) {             // show what a press would grab
    var p0 = local(e), over = false;
    for (var j = 0; j < K; j++) { var hh = P(Q[j]); if (Math.hypot(hh[0] - p0[0], hh[1] - p0[1]) < REACH) over = true; }
    cv.style.cursor = over ? 'move' : 'grab'; return;
  }
  var p = local(e), dx = p[0] - dragging.p[0], dy = p[1] - dragging.p[1]; dragging.p = p;
  if (dragging.view) { var ax = dx / k, ay = dy / k; turn(ax, ay); vel = [0.8 * vel[0] + 0.2 * ax, 0.8 * vel[1] + 0.2 * ay]; moved = performance.now(); paint(); return; }
  var sx = dx / k, sy = -dy / k, q = Q[dragging.i], was = q.slice();   // screen motion, carried back into space by the transpose of the view
  for (var d = 0; d < 3; d++) q[d] = clamp(q[d] + R[0][d] * sx + R[1][d] * sy, -1.6, 1.6);
  if (!wireOK()) { Q[dragging.i] = was; return; }          // the wire resists being kinked
  if (film) { fresh = false; setBoundary(); settled = false; calm = 0; age = 0; loop(); } else paint();
});
function up(e) {
  if (dragging && dragging.view && e.type === 'pointerup' && performance.now() - moved < 90 && Math.hypot(vel[0], vel[1]) > 0.004) { spinning = true; loop(); }
  dragging = null; cv.style.cursor = 'grab'; paint();
}
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('dblclick', function () { spinning = false; home(); paint(); });
root.querySelector('[data-do="dip"]').addEventListener('click', dip);
root.querySelector('[data-do="wire"]').addEventListener('click', function () { randomWire(); film = false; paint(); });
root.querySelector('[data-do="pop"]').addEventListener('click', function () { film = false; paint(); });
loadPreset(0);
if (window.ResizeObserver) new ResizeObserver(size).observe(cv); else window.addEventListener('resize', size);
size();
})();
