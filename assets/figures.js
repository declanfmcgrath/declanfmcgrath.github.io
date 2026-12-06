// A geometric figure in the right margin of the home page.
//
//  - A different figure is chosen on each visit (never the same one twice
//    running). The list is POOL below; remove a name to retire a figure.
//    STRENGTH, RATE and MIN_WIDTH below set how quiet it is.
//  - It turns as the page scrolls and can be dragged; double-click resets it.
//  - It only draws when the window is wide enough to have a margin, and it
//    stays still for visitors who have asked for reduced motion.
//  - To switch the whole thing off, delete the figures.js line in index.html.
//
// No dependencies. Colours come from the variables in style.css.

(function () {
  var POOL = ["hopf", "trefoil", "calabi", "helicoid", "geodesic", "lawson", "costa", "enneper"];   // also available: "clifford"
  var MIN_WIDTH = 1280;                // below this the margin is too narrow for a figure
  var COL = 704;                       // width of the text column (44rem)
  var RATE = 0.0015;                   // radians of turn per pixel scrolled
  var STRENGTH = 0.67;                 // overall line strength: lower is quieter

  var cv = document.createElement("canvas");
  cv.id = "bg"; cv.setAttribute("aria-hidden", "true");
  var grip = document.createElement("div");
  grip.id = "bg-grip"; grip.setAttribute("aria-hidden", "true");
  document.body.prepend(cv, grip);

  var ctx = cv.getContext("2d");
  var W = 0, H = 0, cur = 0, target = 0, raf = null;
  var dYaw = 0, dTilt = 0;             // extra rotation from dragging
  var reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------- which figure this visit ----------
  var mode, last = null, asked = /[?&]figure=(\w+)/.exec(location.search);
  try { last = localStorage.getItem("figure"); } catch (e) {}
  var choices = POOL.filter(function (n) { return n !== last; });
  if (!choices.length) choices = POOL;
  mode = asked ? asked[1] : choices[Math.floor(Math.random() * choices.length)];
  if (!asked) { try { localStorage.setItem("figure", mode); } catch (e) {} }

  // ---------- drawing helpers ----------
  var TAU = 2 * Math.PI;

  function rgb(name) {
    var s = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    var n = parseInt(s.slice(1), 16);
    return ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255);
  }
  function view(p, yaw, tilt) {        // yaw about the vertical axis, then tilt towards the viewer
    var c = Math.cos(yaw + dYaw), s = Math.sin(yaw + dYaw);
    var x = p[0] * c + p[2] * s, z = -p[0] * s + p[2] * c, y = p[1];
    var ct = Math.cos(tilt + dTilt), st = Math.sin(tilt + dTilt);
    return [x, y * ct - z * st, y * st + z * ct];
  }
  // G = {cx, cy, k, depth}; strokes a polyline segment by segment, fainter towards the back
  // (floor = how much of the line's strength survives at the very back)
  function stroke(poly, G, col, base, lw, floor) {
    ctx.lineWidth = lw || 1; if (floor === undefined) floor = 0.28;
    for (var i = 1; i < poly.length; i++) {
      var a = poly[i - 1], b = poly[i];
      if (!a || !b) continue;
      var t = Math.max(0, Math.min(1, ((a[2] + b[2]) / 2 / G.depth + 1) / 2));   // 0 back, 1 front
      ctx.strokeStyle = 'rgba(' + col + ',' + (STRENGTH * base * (floor + (1 - floor) * t)).toFixed(3) + ')';
      ctx.beginPath(); ctx.moveTo(G.cx + G.k * a[0], G.cy - G.k * a[1]); ctx.lineTo(G.cx + G.k * b[0], G.cy - G.k * b[1]); ctx.stroke();
    }
  }
  // stereographic projection S^3 -> R^3 from (0,0,0,1); the x3-axis is drawn vertical
  function stereo(x1, x2, x3, x4) { var d = 1 - x4; return d < 0.02 ? null : [x1 / d, x3 / d, x2 / d]; }

  var FIG = {};

  // ---- Hopf fibration: fibres over three latitude circles of S^2 ----
  FIG.hopf = function (a, m, ink, acc) {
    var G = { k: (m * 1.05) / 2.5, depth: 2.5, off: 0.6 }, yaw = 0.35 * a + 0.4, tilt = 1.08, flow = 0.55 * a;
    return [G, function () {
      [0.75, 1.2, 1.65].forEach(function (th, ti) {
        var A = Math.cos(th / 2), B = Math.sin(th / 2);
        for (var j = 0; j < 10; j++) {
          var ph = TAU * j / 10 + flow, poly = [];
          for (var i = 0; i <= 80; i++) {
            var t = TAU * i / 80, p = stereo(A * Math.cos(t), A * Math.sin(t), B * Math.cos(t + ph), B * Math.sin(t + ph));
            poly.push(p && view(p, yaw, tilt));
          }
          stroke(poly, G, ti === 1 ? acc : ink, ti === 1 ? 0.30 : 0.24);
        }
      });
    }];
  };

  // ---- Trefoil fibration: orbits of the circle action (e^{3it} z1, e^{2it} z2) on one torus; each is a trefoil ----
  FIG.trefoil = function (a, m, ink, acc) {
    var G = { k: (m * 0.9) / 1.9, depth: 1.9, off: 0.58 }, yaw = 0.3 * a + 0.2, tilt = 0.78, flow = 0.5 * a;
    var A = Math.cos(0.5), B = Math.sin(0.5), NF = 7;
    return [G, function () {
      for (var j = 0; j < NF; j++) {
        var ph = (TAU / 3) * j / NF + flow, poly = [];
        for (var i = 0; i <= 260; i++) {
          var t = TAU * i / 260, p = stereo(A * Math.cos(3 * t), A * Math.sin(3 * t), B * Math.cos(2 * t + ph), B * Math.sin(2 * t + ph));
          poly.push(p && view(p, yaw, tilt));
        }
        stroke(poly, G, j === 0 ? acc : ink, j === 0 ? 0.5 : 0.24, j === 0 ? 1.3 : 1);
      }
    }];
  };

  // ---- Clifford torus, rotated inside S^3 before projecting: it swells into a Dupin cyclide and back ----
  FIG.clifford = function (a, m, ink, acc) {
    var G = { k: (m * 0.78) / 2.5, depth: 3, off: 0.6 }, yaw = 0.3 * a + 0.5, tilt = 0.62;
    var be = 0.46 * Math.sin(0.85 * a), cb = Math.cos(be), sb = Math.sin(be), r = Math.SQRT1_2;
    function pt(s, t) {
      var x1 = r * Math.cos(s), x2 = r * Math.sin(s), x3 = r * Math.cos(t), x4 = r * Math.sin(t);
      var p = stereo(x1 * cb - x4 * sb, x2, x3, x1 * sb + x4 * cb);
      return p && view(p, yaw, tilt);
    }
    return [G, function () {
      var i, j, poly, N = 72, L = 18;
      for (j = 0; j < L; j++) { poly = []; for (i = 0; i <= N; i++) poly.push(pt(TAU * j / L, TAU * i / N)); stroke(poly, G, ink, 0.24); }
      for (j = 0; j < L; j++) { poly = []; for (i = 0; i <= N; i++) poly.push(pt(TAU * i / N, TAU * j / L)); stroke(poly, G, j % 6 === 0 ? acc : ink, j % 6 === 0 ? 0.36 : 0.2); }
    }];
  };

  // ---- Calabi-Yau slice: the complex curve z1^5 + z2^5 = 1 in C^2, projected to R^3 (after Hanson) ----
  function cpow(re, im, e) { var r = Math.pow(Math.hypot(re, im), e), th = Math.atan2(im, re) * e; return [r * Math.cos(th), r * Math.sin(th)]; }
  FIG.calabi = function (a, m, ink, acc) {
    var n = 5, G = { k: m * 0.45, depth: 1.3, off: 0.55 }, yaw = 0.55 * a + 0.6, tilt = 0.5, al = Math.PI / 4 + 0.45 * a;
    var ca = Math.cos(al), sa = Math.sin(al);
    function pt(x, y, k1, k2) {
      var u = cpow(Math.cos(x) * Math.cosh(y), -Math.sin(x) * Math.sinh(y), 2 / n);
      var v = cpow(Math.sin(x) * Math.cosh(y), Math.cos(x) * Math.sinh(y), 2 / n);
      var c1 = Math.cos(TAU * k1 / n), s1 = Math.sin(TAU * k1 / n), c2 = Math.cos(TAU * k2 / n), s2 = Math.sin(TAU * k2 / n);
      var z1r = u[0] * c1 - u[1] * s1, z1i = u[0] * s1 + u[1] * c1, z2r = v[0] * c2 - v[1] * s2, z2i = v[0] * s2 + v[1] * c2;
      return view([z1r, z2r, ca * z1i + sa * z2i], yaw, tilt);
    }
    return [G, function () {
      var k1, k2, i, j, poly, NX = 5, NY = 6, S = 12;
      for (k1 = 0; k1 < n; k1++) for (k2 = 0; k2 < n; k2++) {
        for (j = 0; j <= NX; j++) { poly = []; for (i = 0; i <= S; i++) poly.push(pt(Math.PI / 2 * j / NX, -1 + 2 * i / S, k1, k2)); stroke(poly, G, ink, 0.17); }
        for (j = 0; j <= NY; j++) {
          poly = []; for (i = 0; i <= S; i++) poly.push(pt(Math.PI / 2 * i / S, -1 + 2 * j / NY, k1, k2));
          var edge = j === 0 || j === NY; stroke(poly, G, edge ? acc : ink, edge ? 0.34 : 0.15);
        }
      }
    }];
  };

  // ---- Helicoid <-> catenoid: the associate family of minimal surfaces, an isometric deformation ----
  // p runs from 0 at the top of the page to 1 at the bottom: a helicoid at the top, and exactly a
  // catenoid at the bottom. One full turn (u from -pi to pi), so that the catenoid closes up.
  FIG.helicoid = function (a, m, ink, acc, p) {
    var G = { k: m * 0.2, depth: 2.2, off: 0.55 }, yaw = 0.25 * a + 0.5, tilt = 0.62, U = Math.PI;
    var th = Math.PI / 2 * (p * p * (3 - 2 * p)), c = Math.cos(th), s = Math.sin(th), V = 1.25;
    function pt(u, v) {
      var x = c * Math.sinh(v) * Math.sin(u) + s * Math.cosh(v) * Math.cos(u);
      var y = -c * Math.sinh(v) * Math.cos(u) + s * Math.cosh(v) * Math.sin(u);
      return view([x, u * c + v * s, y], yaw, tilt);
    }
    return [G, function () {
      var i, j, poly, NU = 32, NV = 8, S = 96;
      // (the last ruling coincides with the first once the catenoid closes, so it fades out)
      for (j = 0; j <= NU; j++) { poly = []; for (i = 0; i <= 14; i++) poly.push(pt(-U + 2 * U * j / NU, -V + 2 * V * i / 14)); stroke(poly, G, ink, j === NU ? 0.2 * (1 - s * s) : 0.2); }
      for (j = 0; j <= NV; j++) {
        poly = []; for (i = 0; i <= S; i++) poly.push(pt(-U + 2 * U * i / S, -V + 2 * V * j / NV));
        var mid = j === NV / 2;          // the waist: kept strong all the way round so the loop reads as closed
        stroke(poly, G, mid ? acc : ink, mid ? 0.42 : 0.2, mid ? 1.2 : 1, mid ? 0.8 : undefined);
      }
    }];
  };

  // strokes many short segments at once, grouped into a few depth bands (much faster than one path each)
  function strokeSegs(segs, G, col, base, lw, floor) {
    var NB = 6, b, i, s, t; if (floor === undefined) floor = 0.25;
    var bands = []; for (b = 0; b < NB; b++) bands.push([]);
    for (i = 0; i < segs.length; i++) {
      s = segs[i]; t = Math.max(0, Math.min(0.999, ((s[0][2] + s[1][2]) / 2 / G.depth + 1) / 2));
      bands[Math.floor(t * NB)].push(s);
    }
    ctx.lineWidth = lw || 1;
    for (b = 0; b < NB; b++) {
      if (!bands[b].length) continue;
      ctx.strokeStyle = 'rgba(' + col + ',' + Math.min(1, STRENGTH * base * (floor + (1 - floor) * (b + 0.5) / NB)).toFixed(3) + ')';
      ctx.beginPath();
      for (i = 0; i < bands[b].length; i++) {
        s = bands[b][i];
        ctx.moveTo(G.cx + G.k * s[0][0], G.cy - G.k * s[0][1]); ctx.lineTo(G.cx + G.k * s[1][0], G.cy - G.k * s[1][1]);
      }
      ctx.stroke();
    }
  }
  function rot4(q, al, be) {            // rotate S^3: the (x1,x4)-plane by al and the (x2,x3)-plane by be
    var ca = Math.cos(al), sa = Math.sin(al), cb = Math.cos(be), sb = Math.sin(be);
    return [q[0] * ca - q[3] * sa, q[1] * cb - q[2] * sb, q[1] * sb + q[2] * cb, q[0] * sa + q[3] * ca];
  }

  // ---- Lawson's ruled minimal surface tau_{3,1} in S^3: a one-parameter family of great circles ----
  FIG.lawson = function (a, m, ink, acc) {
    var G = { k: (m * 1.0) / 2.5, depth: 2.6, off: 0.6 }, yaw = 0.3 * a + 0.9, tilt = 0.6;
    var al = Math.PI / 4 + 0.25 * Math.sin(0.7 * a), be = 0.3 * a, flow = 0.12 * a, NR = 54, NS = 140;
    function pt(x, y) {
      var q = rot4([Math.cos(3 * x) * Math.cos(y), Math.sin(3 * x) * Math.cos(y), Math.cos(x) * Math.sin(y), Math.sin(x) * Math.sin(y)], al, be);
      var p = stereo(q[0], q[1], q[2], q[3]); return p && view(p, yaw, tilt);
    }
    return [G, function () {
      var j, i, poly;
      var segs = [], prev, q;
      for (j = 0; j < NR; j++) { prev = null; for (i = 0; i <= NS; i++) { q = pt(Math.PI * j / NR + flow, TAU * i / NS); if (q && prev && Math.abs(q[0]) < 9 && Math.abs(q[1]) < 9) segs.push([prev, q]); prev = q; } }
      strokeSegs(segs, G, ink, 0.2);
      [0, Math.PI / 2].forEach(function (y) {      // the two linked great circles that every ruling joins
        poly = []; for (i = 0; i <= 480; i++) poly.push(pt(TAU * i / 480, y)); stroke(poly, G, acc, 0.4, 1.2, 0.5);
      });
    }];
  };

  // ---- A geodesic on a triaxial ellipsoid: it weaves a belt between two lines of curvature ----
  function buildGeodesic() {
    var ax = [1.55, 1.05, 0.72], A = [1 / (ax[0] * ax[0]), 1 / (ax[1] * ax[1]), 1 / (ax[2] * ax[2])];
    var u = 0, v = 0, x = [ax[0] * Math.cos(u) * Math.cos(v), ax[1] * Math.cos(u) * Math.sin(v), ax[2] * Math.sin(u)];
    var d = [0, 1, 0.75], P = [], h = 0.02, N = 18000, i, c;
    function fix() {
      var s = Math.sqrt(A[0]*x[0]*x[0] + A[1]*x[1]*x[1] + A[2]*x[2]*x[2]); for (c = 0; c < 3; c++) x[c] /= s;
      var n = [A[0]*x[0], A[1]*x[1], A[2]*x[2]], nn = n[0]*n[0] + n[1]*n[1] + n[2]*n[2], dn = (d[0]*n[0] + d[1]*n[1] + d[2]*n[2]) / nn;
      for (c = 0; c < 3; c++) d[c] -= dn * n[c];
      var l = Math.hypot(d[0], d[1], d[2]); for (c = 0; c < 3; c++) d[c] /= l;
    }
    fix();
    function acc(xx, dd) {              // geodesic equation on x.Ax = 1:  x'' = -(x'.Ax') / |Ax|^2  Ax
      var n = [A[0]*xx[0], A[1]*xx[1], A[2]*xx[2]], kq = -(A[0]*dd[0]*dd[0] + A[1]*dd[1]*dd[1] + A[2]*dd[2]*dd[2]) / (n[0]*n[0] + n[1]*n[1] + n[2]*n[2]);
      return [kq * n[0], kq * n[1], kq * n[2]];
    }
    function ax3(p, q, f) { return [p[0] + f * q[0], p[1] + f * q[1], p[2] + f * q[2]]; }
    for (i = 0; i < N; i++) {           // classical Runge-Kutta, then back onto the surface
      P.push([x[0], x[2], x[1]]);
      var k1x = d, k1v = acc(x, d), k2x = ax3(d, k1v, h / 2), k2v = acc(ax3(x, k1x, h / 2), k2x);
      var k3x = ax3(d, k2v, h / 2), k3v = acc(ax3(x, k2x, h / 2), k3x), k4x = ax3(d, k3v, h), k4v = acc(ax3(x, k3x, h), k4x);
      for (c = 0; c < 3; c++) {
        x[c] += h / 6 * (k1x[c] + 2 * k2x[c] + 2 * k3x[c] + k4x[c]);
        d[c] += h / 6 * (k1v[c] + 2 * k2v[c] + 2 * k3v[c] + k4v[c]);
      }
      x = x.slice(); d = d.slice(); fix();
    }
    var O = [], t;
    [[0, 1], [0, 2], [1, 2]].forEach(function (pl) {
      var poly = []; for (i = 0; i <= 96; i++) { t = TAU * i / 96; var q = [0, 0, 0]; q[pl[0]] = ax[pl[0]] * Math.cos(t); q[pl[1]] = ax[pl[1]] * Math.sin(t); poly.push([q[0], q[2], q[1]]); }
      O.push(poly);
    });
    return { P: P, O: O };
  }
  FIG.geodesic = function (a, m, ink, acc, p) {
    var D = FIG.geodesic.data || (FIG.geodesic.data = buildGeodesic());
    var G = { k: m * 0.47, depth: 1.6, off: 0.55 }, yaw = 0.35 * a + 0.5, tilt = 0.42;
    return [G, function () {
      D.O.forEach(function (o) { stroke(o.map(function (q) { return view(q, yaw, tilt); }), G, ink, 0.26); });
      var n = Math.floor(D.P.length * (0.25 + 0.75 * p)), segs = [], prev = view(D.P[0], yaw, tilt), i, q;
      for (i = 1; i < n; i++) { q = view(D.P[i], yaw, tilt); segs.push([prev, q]); prev = q; }
      strokeSegs(segs, G, acc, 0.24, 1, 0.2);
    }];
  };

  // ---- Costa's minimal surface (genus one, three ends), from Gray's formulas on the square torus ----
  // Weierstrass zeta and p for the lattice Z + iZ, through the theta function theta_1 with nome exp(-pi).
  function costaXYZ(u, v) {
    var Q = Math.exp(-Math.PI), PI = Math.PI;
    function th(z) {                       // [theta1'/theta1, theta1''/theta1] at the complex point pi*z
      var a = PI * z[0], b = PI * z[1], t = [0, 0], t1 = [0, 0], t2 = [0, 0], n;
      for (n = 0; n < 5; n++) {
        var k = 2 * n + 1, c = 2 * (n % 2 ? -1 : 1) * Math.pow(Q, (n + 0.5) * (n + 0.5));
        var sr = Math.sin(k * a) * Math.cosh(k * b), si = Math.cos(k * a) * Math.sinh(k * b);
        var cr = Math.cos(k * a) * Math.cosh(k * b), ci = -Math.sin(k * a) * Math.sinh(k * b);
        t[0] += c * sr; t[1] += c * si; t1[0] += c * k * cr; t1[1] += c * k * ci; t2[0] -= c * k * k * sr; t2[1] -= c * k * k * si;
      }
      var d = t[0] * t[0] + t[1] * t[1];
      return [[(t1[0] * t[0] + t1[1] * t[1]) / d, (t1[1] * t[0] - t1[0] * t[1]) / d], [(t2[0] * t[0] + t2[1] * t[1]) / d, (t2[1] * t[0] - t2[0] * t[1]) / d]];
    }
    function zeta(z) { var r = th(z)[0]; return [PI * z[0] + PI * r[0], PI * z[1] + PI * r[1]]; }
    function wp(z) { var r = th(z), l = r[0], m = r[1]; return [-PI - PI * PI * (m[0] - (l[0] * l[0] - l[1] * l[1])), -PI * PI * (m[1] - 2 * l[0] * l[1])]; }
    var e1 = costaXYZ.e1 || (costaXYZ.e1 = wp([0.5, 0])[0]);
    var z = [u, v], Z = zeta(z), Z1 = zeta([u - 0.5, v]), Z2 = zeta([u, v - 0.5]), P = wp(z), c = PI / (2 * e1), k = PI * PI / (4 * e1);
    var x = 0.5 * (-Z[0] + PI * u + k + c * (Z1[0] - Z2[0]));
    var y = 0.5 * (Z[1] + PI * v + k - c * (-Z1[1] + Z2[1]));       // Re(-i w) = Im w
    var n1 = (P[0] - e1) * (P[0] - e1) + P[1] * P[1], n2 = (P[0] + e1) * (P[0] + e1) + P[1] * P[1];
    return [x, 0.25 * Math.sqrt(2 * PI) * 0.5 * Math.log(n1 / n2), y];   // height second, as the other figures have it
  }
  function buildCosta() {
    var lines = [], N = 36, S = 220, R = 3.1, j, i, cur, p, eps = 0.004;
    function run(f) {
      cur = [];
      for (i = 0; i <= S; i++) {
        p = f(eps + (1 - 2 * eps) * i / S);
        if (p && isFinite(p[0]) && Math.hypot(p[0] - 0.6, p[2] - 0.6) < R && Math.abs(p[1]) < 2.4)
          cur.push([p[0] - 0.6, p[1], p[2] - 0.6, Math.max(Math.hypot(p[0] - 0.6, p[2] - 0.6) / R, Math.abs(p[1]) / 2.4)]);   // 4th entry: how near the cut-off
        else { if (cur.length > 1) lines.push(cur); cur = []; }
      }
      if (cur.length > 1) lines.push(cur);
    }
    for (j = 0; j <= N; j++) {
      (function (w) { run(function (t) { return costaXYZ(w, t); }); run(function (t) { return costaXYZ(t, w); }); })(eps + (1 - 2 * eps) * j / N);
    }
    return lines;
  }
  FIG.costa = function (a, m, ink, acc) {
    var L = FIG.costa.data || (FIG.costa.data = buildCosta());
    var G = { k: m * 0.27, depth: 3.2, off: 0.55 }, yaw = 0.5 * a + 0.5, tilt = 0.42 + 0.15 * Math.sin(0.5 * a), segs = [[], [], [], []], l, i, prev, q, f;
    return [G, function () {
      // the ends run off to infinity, so the lines dissolve towards the cut-off instead of stopping dead
      for (l = 0; l < L.length; l++) {
        prev = view(L[l][0], yaw, tilt);
        for (i = 1; i < L[l].length; i++) { q = view(L[l][i], yaw, tilt); f = L[l][i][3]; segs[f < 0.62 ? 0 : f < 0.76 ? 1 : f < 0.89 ? 2 : 3].push([prev, q]); prev = q; }
      }
      [0.26, 0.17, 0.09, 0.04].forEach(function (al, c) { strokeSegs(segs[c], G, ink, al, 1, 0.3); });
    }];
  };

  // ---- Enneper's surface, unfurling: the disc of radius R in the parameter plane, R growing down the page ----
  FIG.enneper = function (a, m, ink, acc, p) {
    var R = 1.0 + 1.25 * p, G = { k: m * 0.62 / (R + R * R * R / 3), depth: 2.2 * (R + R * R * R / 3) / 3, off: 0.55 }, yaw = 0.45 * a + 0.6, tilt = 0.5;
    function pt(r, t) { var u = r * Math.cos(t), v = r * Math.sin(t); return view([u - u * u * u / 3 + u * v * v, u * u - v * v, -v + v * v * v / 3 - v * u * u], yaw, tilt); }
    return [G, function () {
      var j, i, poly;
      for (j = 1; j <= 9; j++) { poly = []; for (i = 0; i <= 144; i++) poly.push(pt(R * j / 9, TAU * i / 144)); stroke(poly, G, j === 9 ? acc : ink, j === 9 ? 0.5 : 0.2, j === 9 ? 1.3 : 1, j === 9 ? 0.55 : undefined); }
      for (j = 0; j < 32; j++) { poly = []; for (i = 0; i <= 30; i++) poly.push(pt(R * i / 30, TAU * j / 32)); stroke(poly, G, ink, 0.2); }
    }];
  };

  // ---------- drawing, scrolling, dragging ----------
  function draw() {
    ctx.clearRect(0, 0, W, H);
    if (W < MIN_WIDTH || !FIG[mode]) return;
    var m = (W - COL) / 2;
    var max = document.documentElement.scrollHeight - H;          // how far the page can scroll
    var p = max > 0 ? Math.max(0, Math.min(1, cur / (max * RATE))) : 0;
    var f = FIG[mode](cur, Math.min(m, 420), rgb("--ink-faint"), rgb("--accent"), p);
    f[0].cx = (W + COL) / 2 + m * f[0].off; f[0].cy = H * 0.54;
    f[1]();
  }
  function size() {
    var dpr = window.devicePixelRatio || 1; W = innerWidth; H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw();
  }
  function tick() {
    cur += (target - cur) * 0.12;
    if (Math.abs(target - cur) < 0.0005) { cur = target; raf = null; draw(); return; }
    draw(); raf = requestAnimationFrame(tick);
  }
  window.addEventListener("scroll", function () {
    if (reduced || W < MIN_WIDTH) return;
    target = window.scrollY * RATE;
    if (!raf) raf = requestAnimationFrame(tick);
  }, { passive: true });
  window.addEventListener("resize", size);

  // redraw in the right colours when the theme changes
  new MutationObserver(draw).observe(document.documentElement,
    { attributes: true, attributeFilter: ["data-theme"] });
  try { matchMedia("(prefers-color-scheme: dark)").addEventListener("change", draw); } catch (e) {}

  var drag = null;
  grip.addEventListener("pointerdown", function (e) {
    drag = [e.clientX, e.clientY]; grip.setPointerCapture(e.pointerId); grip.classList.add("dragging");
  });
  grip.addEventListener("pointermove", function (e) {
    if (!drag) return;
    dYaw += (e.clientX - drag[0]) * 0.008;
    dTilt = Math.max(-1.5, Math.min(1.5, dTilt + (e.clientY - drag[1]) * 0.008));
    drag = [e.clientX, e.clientY]; draw();
  });
  function release() { drag = null; grip.classList.remove("dragging"); }
  grip.addEventListener("pointerup", release);
  grip.addEventListener("pointercancel", release);
  grip.addEventListener("dblclick", function () { dYaw = 0; dTilt = 0; draw(); });

  target = cur = reduced ? 0 : window.scrollY * RATE;
  size();
})();
