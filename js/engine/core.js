/* FIGMENTS prototype - core helpers.
   Everything hangs off one global called FIG, so the game runs by simply opening index.html
   (no build step, no web server). */
'use strict';
var FIG = (window.FIG = window.FIG || {});

(function () {
  // ---- numbers -------------------------------------------------------------
  FIG.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  FIG.lerp = (a, b, t) => a + (b - a) * t;
  FIG.dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);

  FIG.smooth = t => {
    t = FIG.clamp(t, 0, 1);
    return t * t * (3 - 2 * t);
  };

  FIG.easeOut = t => 1 - Math.pow(1 - FIG.clamp(t, 0, 1), 3);
  FIG.easeIn = t => Math.pow(FIG.clamp(t, 0, 1), 3);

  FIG.bounce = t => {
    // 0 -> 1 with a couple of bounces
    t = FIG.clamp(t, 0, 1);
    const n = 7.5625,
      d = 2.75;
    if (t < 1 / d) return n * t * t;
    if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
    if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375;
    return n * (t -= 2.625 / d) * t + 0.984375;
  };

  FIG.hump = t => Math.sin(FIG.clamp(t, 0, 1) * Math.PI); // 0 -> 1 -> 0

  // ---- chance (seedable, so a test run can be repeated exactly) --------------
  let seed = (Date.now() ^ 0x5f3759df) >>> 0;

  FIG.seed = s => {
    seed = s >>> 0;
  };

  FIG.random = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  FIG.rr = (a, b) => a + (b - a) * FIG.random();
  FIG.chance = p => FIG.random() < p;
  FIG.pick = list => list[Math.floor(FIG.random() * list.length)];

  FIG.pickWeighted = (list, weight) => {
    let sum = 0;
    const w = list.map(x => {
      const v = Math.max(0, weight(x));
      sum += v;
      return v;
    });
    if (!list.length) return null;
    if (sum <= 0) return FIG.pick(list);
    let r = FIG.random() * sum;
    for (let i = 0; i < list.length; i++) {
      r -= w[i];
      if (r <= 0) return list[i];
    }
    return list[list.length - 1];
  };

  // ---- polygons ---------------------------------------------------------------
  FIG.inPoly = (x, y, p) => {
    let c = false;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      const [xi, yi] = p[i],
        [xj, yj] = p[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  };

  FIG.polyPath = (ctx, p) => {
    ctx.beginPath();
    p.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])));
    ctx.closePath();
  };

  // ---- a tiny event log, shown in the designer's view --------------------------
  FIG.log = [];

  FIG.note = (who, text) => {
    const t = FIG.game ? FIG.game.time : 0;
    FIG.log.push({ t, who: who ? who.name || who : '', text });
    if (FIG.log.length > 400) FIG.log.splice(0, 100);
  };
})();
