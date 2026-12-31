/* The start-up screen: "the view from a boat nosing through curtains of willows to enter a little enchanted
   world of fields and hedgerows". Choose the birthday story or free play and the boat glides in. */
'use strict';
(function () {
  const F = FIG,
    TAU = Math.PI * 2,
    T = (F.title = { open: null, going: null, t: 0 });
  let strands = null,
    bank = null,
    mirror = null,
    dice = 7;

  const rnd = () => {
      dice = (dice * 16807) % 2147483647;
      return dice / 2147483647;
    },
    r = (a, b) => a + (b - a) * rnd(),
    pick = l => l[Math.floor(rnd() * l.length)];

  const sheet = (w, h, f) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    f(c.getContext('2d'), w, h);
    return c;
  };

  // ---- painting the willows: each strand is painted once and then swung about its top -------------------------------------
  function leaf(g, x, y, len, wide, ang, colour, edge) {
    g.save();
    g.translate(x, y);
    g.rotate(ang);
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(wide, len * 0.35, 0, len);
    g.quadraticCurveTo(-wide, len * 0.35, 0, 0);
    g.fillStyle = colour;
    g.fill();
    g.strokeStyle = edge;
    g.lineWidth = 1;
    g.stroke();
    g.strokeStyle = 'rgba(255,255,220,.28)';
    g.beginPath();
    g.moveTo(0, len * 0.1);
    g.lineTo(0, len * 0.8);
    g.stroke();
    g.restore();
  }

  const GREENS = [
    ['#c9dc62', '#b4cc4a', '#dbe67c', '#9fbe3c'],
    ['#7ea62c', '#93b838', '#6a9426', '#a9c948', '#5d8622'],
    ['#35591a', '#446c20', '#29480f', '#54802a', '#1f390d']
  ];
  const EDGE = ['rgba(90,120,20,.45)', 'rgba(40,66,12,.55)', 'rgba(12,26,6,.7)'];

  function paintStrand(layer, len) {
    const W = 120;
    return sheet(W, len + 40, g => {
      const bend = r(-16, 16),
        wob = r(4, 9),
        f = r(0.006, 0.011),
        at = y => W / 2 + bend * (y / len) * (y / len) + Math.sin(y * f + layer) * wob * (y / len);
      g.strokeStyle = ['#a7a44a', '#6b6a22', '#2b2c10'][layer];
      g.lineWidth = [1.6, 2.4, 3.2][layer];
      g.beginPath();
      g.moveTo(at(0), 0);
      for (let y = 20; y <= len; y += 20) g.lineTo(at(y), y);
      g.stroke();
      const size = [24, 36, 50][layer];
      for (let y = r(0, 20); y < len; y += r(6, 13) * [0.9, 1.1, 1.4][layer]) {
        const side = rnd() < 0.5 ? -1 : 1,
          k = 0.7 + 0.3 * Math.min(1, (len - y) / 120);
        leaf(g, at(y), y, size * r(0.75, 1.25) * k, size * 0.13, -side * r(0.12, 0.75), pick(GREENS[layer]), EDGE[layer]);
      }
      leaf(g, at(len), len - 6, size * 0.8, size * 0.12, r(-0.2, 0.2), pick(GREENS[layer]), EDGE[layer]);
    });
  }

  function paintBank() {
    return sheet(1500, 190, (g, w, h) => {
      const top = x => 74 + 16 * Math.sin(x * 0.0084) + 9 * Math.sin(x * 0.021 + 1);
      g.fillStyle = '#54791c';
      g.beginPath();
      g.moveTo(0, h - 30);
      for (let x = 0; x <= w; x += 10) g.lineTo(x, top(x));
      g.lineTo(w, h - 30);
      g.closePath();
      g.fill();
      const mud = g.createLinearGradient(0, 100, 0, h - 24);
      mud.addColorStop(0, 'rgba(64,72,20,0)');
      mud.addColorStop(0.6, 'rgba(66,52,22,.9)');
      mud.addColorStop(1, 'rgba(38,34,20,1)');
      g.fillStyle = mud;
      g.beginPath();
      g.moveTo(0, h - 30);
      for (let x = 0; x <= w; x += 10) g.lineTo(x, top(x) + 20);
      g.lineTo(w, h - 30);
      for (let x = w; x >= 0; x -= 30) g.lineTo(x, h - 30 + 7 * Math.sin(x * 0.05));
      g.fill();
      for (let i = 0; i < 1500; i++) {
        const x = r(-10, w + 10),
          y = top(x) + r(-6, 74),
          l = r(16, 44) * (y > 120 ? 0.8 : 1),
          a = r(-0.45, 0.45);
        g.strokeStyle = pick(['#a9d23a', '#7fb52a', '#5d8f1f', '#c9e050', '#3f6a18', '#86b833']);
        g.globalAlpha = r(0.6, 1);
        g.lineWidth = r(1.4, 3.4);
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(x, y);
        g.quadraticCurveTo(x + a * l * 0.4, y - l * 0.6, x + a * l, y - l);
        g.stroke();
      }
      g.globalAlpha = 1;
      for (let i = 0; i < 46; i++) {
        const x = r(0, w),
          y = top(x) + r(-4, 40),
          c = pick(['#fff', '#fff', '#ffe04a', '#f59ac0']);
        for (let k = 0; k < 5; k++) {
          g.fillStyle = c;
          g.beginPath();
          g.ellipse(x + Math.cos(k * 1.257) * 4, y + Math.sin(k * 1.257) * 3, 3, 2.4, 0, 0, TAU);
          g.fill();
        }
        g.fillStyle = '#e8a01c';
        g.beginPath();
        g.arc(x, y, 2, 0, TAU);
        g.fill();
      }
    });
  }

  function prepare() {
    if (strands) return;
    bank = paintBank();
    const kinds = [0, 1, 2].map(l => Array.from({ length: 5 }, () => paintStrand(l, [620, 820, 980][l] * r(0.9, 1.1))));
    strands = [];
    [
      [30, 0],
      [30, 1],
      [18, 2]
    ].forEach(([n, l]) => {
      for (let i = 0; i < n; i++)
        strands.push({
          l,
          x: ((i + r(0.1, 0.9)) / n) * 2 - 1,
          k: pick(kinds[l]),
          s: r(0.85, 1.15),
          p: r(0, TAU),
          up: r(-0.16, 0.02)
        });
    });
  }

  // ---- the friends on the bank ----------------------------------------------------------------------------------------------
  const FRIENDS = [
    { who: 'filbert', x: 1068, y: 832, face: -1, p: 0 },
    { who: 'clyde', x: 1270, y: 890, face: -1, p: 2.1 },
    { who: 'drizzle', x: 560, y: 884, face: 1, p: 4.0 }
  ];

  function friend(ctx, q, t) {
    const c = (t + q.p) % 9,
      waving = c > 2 && c < 4.4,
      blink = (t * 0.9 + q.p) % 3.4 < 0.13,
      wave = F.waving(q.who, Math.sin(t * 9)),
      pose = {
        walk: 0,
        phase: 0,
        breath: Math.sin(t * 2 + q.p),
        lid: blink ? 1 : 0,
        lean: Math.sin(t * 0.8 + q.p) * 1.5,
        tail: Math.sin(t * 1.3 + q.p) * 4,
        head: q.who === 'filbert' ? -4 : 0
      };
    if (waving) {
      Object.assign(pose, wave);
      pose.lean = -3;
    }
    if (T.going && T.t > 1) {
      Object.assign(pose, wave);
      pose.squash = 1 + 0.04 * Math.sin(t * 9);
    }
    const fh = F.fhAt('outside', q.y);
    ctx.save();
    ctx.globalAlpha *= 0.25;
    ctx.fillStyle = '#1d2a08';
    ctx.beginPath();
    ctx.ellipse(q.x, q.y + 2, fh * 0.34, fh * 0.08, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
    F.drawPuppet(ctx, q.who, q.x, q.y, fh, q.face, pose, q);
  }

  /** The willow curtains. part: how far they are drawn apart. go: 0..1 as the boat pushes through them. */
  T.willows = function (ctx, W, H, t, part, go) {
    prepare();
    const tall = H / 820;
    for (const s of strands) {
      const near = [0.8, 1, 1.35][s.l],
        x = s.x * (0.78 + 0.25 * near),
        side = x < 0 ? -1 : 1,
        shift = part * (0.75 + 0.55 * near) * (1.05 - Math.abs(x) * 0.45),
        X = W / 2 + (x + side * shift) * W * 0.56,
        sway =
          Math.sin(t * (0.9 - s.l * 0.12) + s.p) * 0.022 +
          Math.sin(t * 0.37 + s.p * 2) * 0.016 -
          side * (0.03 + 0.1 * Math.min(1, go * 3)) * near,
        z = s.s * tall * near * F.lerp(1, 1.25, go),
        w = s.k.width * z;
      if (X < -w * 2 || X > W + w * 2) continue;
      ctx.save();
      ctx.translate(X, H * s.up - 10);
      ctx.rotate(sway);
      ctx.drawImage(s.k, -w / 2, 0, w, s.k.height * z);
      ctx.restore();
    }
  };

  T.draw = function (ctx) {
    const V = F.view,
      W = V.cw,
      H = V.ch,
      t = F.game.time,
      go = T.going ? F.smooth(T.t / T.going.secs) : 0,
      arrive = F.easeOut(Math.min(1, t / 3.5)),
      im = F.art.sprites.outside.img,
      bob = Math.sin(t * 1.3);
    const line = Math.round(H * F.lerp(0.6, 0.72, go)),
      k = Math.max(W / 1900, line / 1010) * F.lerp(1, 1.34, go),
      cx = F.lerp(930, 905, go),
      left = W / 2 - cx * k,
      top = line - 1030 * k + bob * 2;
    // the enchanted world
    ctx.save();
    ctx.translate(F.clamp(left, W - 2400 * k, 0), Math.min(0, top));
    ctx.scale(k, k);
    if (im) ctx.drawImage(im, 0, 0);
    FRIENDS.slice()
      .sort((a, b) => a.y - b.y)
      .forEach(q => friend(ctx, q, t));
    for (let i = 0; i < 2; i++) {
      const a = t * (0.31 + i * 0.1) + i * 3,
        fl = Math.abs(Math.sin(t * 13 + i));
      F.drawSprite(ctx, 'butterfly', 830 + Math.sin(a) * 330 + i * 160, 640 + Math.sin(a * 2.3) * 110 - i * 70, 0.55, {
        sx: 0.25 + 0.75 * fl,
        rot: Math.sin(a * 1.7) * 0.4,
        pt: [F.art.sprites.butterfly.w / 2, F.art.sprites.butterfly.h / 2]
      });
    }
    ctx.restore();
    // the river
    const water = ctx.createLinearGradient(0, line, 0, H);
    water.addColorStop(0, '#8fae6a');
    water.addColorStop(0.12, '#7fb0a6');
    water.addColorStop(0.45, '#5b93b4');
    water.addColorStop(1, '#2d5f86');
    ctx.fillStyle = water;
    ctx.fillRect(0, line, W, H - line + 1);
    if (im) {
      // the bank reflected, broken up by ripples: painted small, then laid over the water in one go
      mirror = mirror || sheet(480, 180, () => {});
      const g = mirror.getContext('2d'),
        n = 30,
        sw = Math.min(2400, W / k);
      for (let i = 0; i < n; i++)
        g.drawImage(
          im,
          F.clamp(-left / k, 0, 2400 - sw),
          Math.max(0, 990 - i * 30),
          sw,
          32,
          Math.sin(t * 2.1 + i * 0.8) * (1 + i * 0.22) - 9,
          i * 6,
          498,
          7
        );
      ctx.save();
      ctx.globalAlpha = 0.34;
      ctx.drawImage(mirror, 0, line, W, H - line);
      ctx.restore();
    }
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,.55)';
    ctx.lineCap = 'round';
    for (let i = 0; i < 26; i++) {
      const q = (i * 0.137 + t * (0.045 + go * 0.1)) % 1,
        y = line + 14 + q * q * (H - line),
        x = ((i * 0.618 + 0.02 * Math.sin(t + i)) % 1) * W,
        w = (12 + 60 * q) * (0.6 + 0.4 * Math.sin(t * 1.7 + i));
      ctx.globalAlpha = 0.55 * Math.sin(q * Math.PI);
      ctx.lineWidth = 1 + 2.4 * q;
      ctx.beginPath();
      ctx.moveTo(x - w, y);
      ctx.quadraticCurveTo(x, y + 4 * q + 2, x + w, y);
      ctx.stroke();
    }
    ctx.restore();
    const bs = Math.max(1, W / 1400) * F.lerp(1, 1.3, go) * 0.9;
    for (let x = -((cx * 0.5) % 1) * 200 - 40; x < W; x += bank.width * bs - 2)
      ctx.drawImage(bank, x, line - 118 * bs, bank.width * bs, bank.height * bs);
    // sunlight slanting in
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 4; i++) {
      const x = W * (0.3 + i * 0.15),
        g = ctx.createLinearGradient(x, 0, x - H * 0.25, H * 0.8),
        a = 0.07 + 0.03 * Math.sin(t * 0.7 + i * 2);
      g.addColorStop(0, `rgba(255,240,170,${a})`);
      g.addColorStop(1, 'rgba(255,240,170,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x, -10);
      ctx.lineTo(x + W * 0.06, -10);
      ctx.lineTo(x - H * 0.16, H * 0.85);
      ctx.lineTo(x - H * 0.34 - W * 0.04, H * 0.85);
      ctx.fill();
    }
    ctx.restore();
    // the boat
    const b = F.art.sprites.boat,
      bw = Math.min(W * 0.62, H * 0.76),
      q = bw / b.w,
      bx = W / 2 + Math.sin(t * 0.5) * 6,
      by = line - H * 0.035 + bob * 5;
    if (b.img) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, line + 46 * bs, W, H);
      ctx.clip();
      ctx.globalAlpha = 0.3;
      ctx.fillStyle = '#0c2836';
      ctx.beginPath();
      ctx.ellipse(bx, by + b.h * q * 0.62, bw * 0.56, b.h * q * 0.6, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.8)';
      ctx.lineWidth = 3;
      ctx.globalAlpha = 0.35 + 0.3 * go;
      for (let i = 0; i < 3; i++) {
        const e = (t * 0.5 + i / 3) % 1;
        ctx.beginPath();
        ctx.ellipse(
          bx,
          by + b.h * q * 0.66,
          bw * (0.54 + e * 0.16),
          b.h * q * (0.6 + e * 0.1),
          0,
          Math.PI * 1.08,
          Math.PI * 1.92
        );
        ctx.globalAlpha = (0.4 + 0.3 * go) * (1 - e);
        ctx.stroke();
      }
      ctx.restore();
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(Math.sin(t * 0.9) * 0.012);
      F.drawSprite(ctx, 'boat', 0, 0, q, { pt: [b.w / 2, 0] });
      ctx.restore();
    }
    T.willows(ctx, W, H, t, 0.3 * arrive + 1.25 * go * go, go); // they draw apart a little to begin with, then right away
    const v = ctx.createRadialGradient(W / 2, H * 0.45, H * 0.35, W / 2, H * 0.5, Math.max(W, H) * 0.72);
    v.addColorStop(0, 'rgba(20,26,6,0)');
    v.addColorStop(1, 'rgba(14,20,4,.55)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, W, H);
    const fade = T.going ? F.clamp((T.t - T.going.secs + 1.1) / 1.1, 0, 1) : 1 - F.clamp(t / 1.2, 0, 1);
    if (fade > 0) {
      ctx.fillStyle = `rgba(10,6,4,${fade})`;
      ctx.fillRect(0, 0, W, H);
    }
    F.player.draw(ctx);
  };

  T.update = function (dt) {
    F.player.idle(dt);
    if (!T.going) return;
    T.t += dt;
    if (T.t >= T.going.secs) {
      const m = T.going.mode;
      T.going = null;
      T.begin(m);
    }
  };

  /** Straight into the game: 'story' or 'free'. */
  T.begin = function (mode) {
    F.game.curtain = 1;
    F.view.scene = 'inside';
    if (mode === 'story') {
      F.audio.stopMusic(5);
      F.story.start();
    } else F.freePlay();
    document.body.classList.remove('at-title');
    if (F.panels) F.panels.playing(true);
  };

  T.go = function (mode) {
    if (T.going) {
      T.t = T.going.secs - 1.1;
      return;
    }
    F.audio.unlock();
    F.audio.sfx('sparkle', { vol: 0.5 });
    F.audio.music('overture', { vol: 0.7, fadeIn: 0.2 });
    T.going = { mode, secs: 8 };
    T.t = 0;
    document.getElementById('title').classList.add('leaving');
  };

  T.open = function () {
    prepare();
    F.story.on = false;
    F.bows.stop();
    F.audio.stopMusic(1.2);
    F.audio.ambience(null);
    Object.assign(F.game, { state: 'title', time: 0, lead: null, watch: null, curtain: 0, paused: false });
    F.player.reset();
    T.going = null;
    const el = document.getElementById('title');
    el.classList.remove('leaving');
    document.body.classList.add('at-title');
    if (F.panels) F.panels.playing(false);
  };
})();
