// Figures on the Misc page. Each <figure class="fig" data-k="name"> in #figs gets the figure of that name,
// drawn once; it moves only while the pointer is on it, and can be dragged round. To add one, add a card to
// misc.html and a line to DATA below (fit = size, a = starting angle, p = starting phase).
(function () {
  var DATA = {"geodesic": {"fit": 0.6, "a": 1.9, "p": 1.0}, "costa": {"fit": 0.5, "a": 0.6, "p": 0.5}, "hopf": {"fit": 0.42, "a": 0.3, "p": 0.5}, "enneper": {"fit": 0.64, "a": 1.2, "p": 0.62}, "helicoid": {"fit": 0.64, "a": 0.9, "p": 0.55}, "csf": {"fit": 0.52, "a": 1.9, "p": 1.0}};
  var ctx = null, dYaw = 0, dTilt = 0, GAIN = 1.7;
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
      ctx.strokeStyle = 'rgba(' + col + ',' + Math.min(1, GAIN * base * (floor + (1 - floor) * t)).toFixed(3) + ')';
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

  // ---- Helicoid <-> catenoid: the associate family of minimal surfaces, an isometric deformation ----
  // p runs from 0 (a helicoid) to 1 (exactly a catenoid). One full turn (u from -pi to pi), so that the catenoid closes up.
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
      ctx.strokeStyle = 'rgba(' + col + ',' + Math.min(1, GAIN * base * (floor + (1 - floor) * (b + 0.5) / NB)).toFixed(3) + ')';
      ctx.beginPath();
      for (i = 0; i < bands[b].length; i++) {
        s = bands[b][i];
        ctx.moveTo(G.cx + G.k * s[0][0], G.cy - G.k * s[0][1]); ctx.lineTo(G.cx + G.k * s[1][0], G.cy - G.k * s[1][1]);
      }
      ctx.stroke();
    }
  }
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
      var n = Math.floor(D.P.length * (0.04 + 0.96 * p * p)), segs = [], prev = view(D.P[0], yaw, tilt), i, q;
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

  // ---- Curve shortening flow: a curve moving by its curvature, time drawn as height (its space-time track) ----
  function buildCSF() {
    var N = 220, P = [], i, k, t = 0, slices = [], th;
    for (i = 0; i < N; i++) {
      th = TAU * i / N; var r = 1 + 0.34 * Math.cos(3 * th + 0.4) + 0.22 * Math.sin(5 * th) + 0.12 * Math.cos(2 * th + 1);
      P.push([r * Math.cos(th), r * Math.sin(th)]);
    }
    function area(Q) { var s = 0; for (var c = 0; c < Q.length; c++) { var d = Q[(c + 1) % Q.length]; s += Q[c][0] * d[1] - d[0] * Q[c][1]; } return Math.abs(s) / 2; }
    function resample(Q) {                 // equal arclength spacing, same number of points
      var len = [0], n = Q.length, c, out = [], tot, s, j = 0;
      for (c = 0; c < n; c++) { var d = Q[(c + 1) % n]; len.push(len[c] + Math.hypot(d[0] - Q[c][0], d[1] - Q[c][1])); }
      tot = len[n];
      for (c = 0; c < n; c++) {
        s = tot * c / n; while (len[j + 1] < s) j++;
        var f = (s - len[j]) / (len[j + 1] - len[j]), A = Q[j], B = Q[(j + 1) % n];
        out.push([A[0] + f * (B[0] - A[0]), A[1] + f * (B[1] - A[1])]);
      }
      return out;
    }
    var A0 = area(P), T = A0 / TAU, NSL = 46, next = 0, steps = 0;
    P = resample(P);
    while (steps < 60000) {
      if (t >= next) { slices.push({ t: t, pts: P.map(function (q) { return q.slice(); }) }); next += T * 0.97 / NSL; if (slices.length > NSL) break; }
      var h = Math.hypot(P[1][0] - P[0][0], P[1][1] - P[0][1]), dt = 0.2 * h * h, Q = [];
      for (i = 0; i < N; i++) { var a = P[(i + N - 1) % N], b = P[i], c = P[(i + 1) % N]; Q.push([b[0] + dt * (a[0] - 2 * b[0] + c[0]) / (h * h), b[1] + dt * (a[1] - 2 * b[1] + c[1]) / (h * h)]); }
      P = Q; t += dt; steps++;
      if (steps % 8 === 0) P = resample(P);
    }
    var cx = 0, cy = 0, last = slices[slices.length - 1].pts; last.forEach(function (q) { cx += q[0] / N; cy += q[1] / N; });
    return { slices: slices, T: T, c: [cx, cy], A0: A0 };
  }
  FIG.csf = function (a, m, ink, acc, p) {
    var D = FIG.csf.data || (FIG.csf.data = buildCSF());
    var G = { k: m * 0.5, depth: 1.5, off: 0.55 }, yaw = 0.4 * a + 0.3, tilt = 0.5, Hh = 1.9;
    return [G, function () {
      var n = Math.max(1, Math.round(D.slices.length * (0.25 + 0.75 * p))), s, i, poly;
      for (s = 0; s < n; s++) {
        var S = D.slices[s], z = Hh * (S.t / D.T) - 0.75; poly = [];
        for (i = 0; i <= S.pts.length; i++) { var q = S.pts[i % S.pts.length]; poly.push(view([q[0] - D.c[0], z, q[1] - D.c[1]], yaw, tilt)); }
        stroke(poly, G, s === 0 ? acc : ink, s === 0 ? 0.5 : 0.24, s === 0 ? 1.3 : 1, s === 0 ? 0.6 : undefined);
      }
    }];
  };

  var still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var cards = [].slice.call(document.querySelectorAll('#figs .fig')).map(function (el) {
    var k = el.dataset.k, d = DATA[k];
    return { el: el, cv: el.querySelector('canvas'), k: k, fit: d.fit, a0: d.a, ph: Math.acos(1 - 2 * d.p), t: 0, yaw: 0, tilt: 0, on: false, W: 0, H: 0 };
  });
  function draw(c) {
    ctx = c.cx; dYaw = c.yaw; dTilt = c.tilt;
    ctx.clearRect(0, 0, c.W, c.H);
    var a = c.a0 + 0.35 * c.t, p = 0.5 - 0.5 * Math.cos(c.ph + 0.6 * c.t);
    var f = FIG[c.k](a, Math.min(c.W, c.H) * c.fit, rgb('--ink-soft'), rgb('--accent'), p);
    f[0].cx = c.W / 2; f[0].cy = c.H / 2; f[1]();
  }
  function size(c) {
    var d = window.devicePixelRatio || 1, r = c.cv.getBoundingClientRect(); c.W = r.width; c.H = r.height;
    c.cv.width = Math.round(c.W * d); c.cv.height = Math.round(c.H * d); c.cx = c.cv.getContext('2d'); c.cx.setTransform(d, 0, 0, d, 0, 0); draw(c);
  }
  var raf = null, last = 0;
  function loop(now) {
    var dt = Math.min(0.05, (now - last) / 1000); last = now; var any = false;
    cards.forEach(function (c) { if (c.on) { c.t += dt; draw(c); any = true; } });
    raf = any ? requestAnimationFrame(loop) : null;
  }
  cards.forEach(function (c) {
    c.el.addEventListener('pointerenter', function () { if (still) return; c.on = true; if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); } });
    c.el.addEventListener('pointerleave', function () { c.on = false; });
    var dr = null;
    c.cv.addEventListener('pointerdown', function (e) { dr = [e.clientX, e.clientY]; c.cv.setPointerCapture(e.pointerId); c.cv.style.cursor = 'grabbing'; });
    c.cv.addEventListener('pointermove', function (e) { if (!dr) return; c.yaw += (e.clientX - dr[0]) * 0.008; c.tilt = Math.max(-1.4, Math.min(1.4, c.tilt + (e.clientY - dr[1]) * 0.008)); dr = [e.clientX, e.clientY]; draw(c); });
    function up() { dr = null; c.cv.style.cursor = 'grab'; }
    c.cv.addEventListener('pointerup', up); c.cv.addEventListener('pointercancel', up);
    c.cv.addEventListener('dblclick', function () { c.yaw = 0; c.tilt = 0; c.t = 0; draw(c); });
  });
  function all() { cards.forEach(size); }
  window.addEventListener('resize', all);
  new MutationObserver(function () { cards.forEach(draw); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  all();
})();
