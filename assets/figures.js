// A geometric figure in the right margin of the home page.
//
//  - A different figure is chosen on each visit (never the same one twice
//    running). The list is POOL below; remove a name to retire a figure.
//  - It turns as the page scrolls and can be dragged; double-click resets it.
//  - It only draws when the window is wide enough to have a margin, and it
//    stays still for visitors who have asked for reduced motion.
//  - To switch the whole thing off, delete the figures.js line in index.html.
//
// No dependencies. Colours come from the variables in style.css.

(function () {
  var POOL = ["hopf", "trefoil", "calabi", "helicoid"];   // also available: "clifford"
  var MIN_WIDTH = 1040;                // below this there is no margin to draw in
  var COL = 704;                       // width of the text column (44rem)
  var RATE = 0.0022;                   // radians of turn per pixel scrolled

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
      ctx.strokeStyle = 'rgba(' + col + ',' + (base * (floor + (1 - floor) * t)).toFixed(3) + ')';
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
