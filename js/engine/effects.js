/* Sparks, splashes, petals, steam, soot, music notes; the fire, the pond and the washing-up. All drawn in code. */
'use strict';
(function () {
  const F = FIG,
    TAU = Math.PI * 2,
    P = [],
    r = (a, b) => a + (b - a) * Math.random(); // decoration uses its own dice

  const E = (F.effects = {
    list: P,
    decals: [],
    foam: 0,
    taps: false,
    clean: 0,
    wet: 0,
    fire: 0,
    fireLit: false,
    bloom: 0,
    wilt: 0,
    petals: 0,
    paint: null,
    crack: 0,
    soot: 0,
    flash: 0,
    tracks: []
  });

  const add = o => {
    if (P.length < 700)
      P.push(Object.assign({ t: 0, life: 1, vx: 0, vy: 0, g: 0, size: 6, spin: 0, a: r(0, TAU), fade: 1, grow: 0, drag: 0 }, o));
  };

  const many = (n, f) => {
    for (let i = 0; i < n; i++) f(i);
  };

  E.spark = (scene, x, y, n, s) =>
    many(n || 1, () =>
      add({
        scene,
        kind: 'spark',
        x: x + r(-3, 3),
        y: y + r(-3, 3),
        vx: r(-26, 26),
        vy: r(-20, 34),
        g: 46,
        life: r(0.5, 1.3),
        size: r(2.5, 7) * (s || 1),
        hue: r(36, 54)
      })
    );

  E.burst = (scene, x, y, n, s) =>
    many(n || 26, () => {
      const a = r(0, TAU),
        v = r(40, 260) * (s || 1);
      add({
        scene,
        kind: 'spark',
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        g: 120,
        drag: 2,
        life: r(0.4, 1.1),
        size: r(4, 11) * (s || 1),
        hue: r(36, 56)
      });
    });

  E.puff = (scene, x, y, n, c) =>
    many(n || 5, () =>
      add({
        scene,
        kind: 'puff',
        x: x + r(-10, 10),
        y,
        depth: y + 2,
        vx: r(-46, 46),
        vy: r(-34, -6),
        drag: 2.4,
        life: r(0.4, 0.9),
        size: r(6, 13),
        grow: 18,
        colour: c || '222,206,170',
        fade: 0.5
      })
    );

  E.steam = (scene, x, y, n, depth) =>
    many(n || 1, () =>
      add({
        scene,
        kind: 'puff',
        x: x + r(-4, 4),
        y,
        depth: depth || y + 90,
        vx: r(-6, 6),
        vy: r(-34, -20),
        life: r(1, 1.8),
        size: r(4, 7),
        grow: 9,
        colour: '255,255,255',
        fade: 0.42
      })
    );

  E.drops = (scene, x, y, vx, vy, n, depth, c, floor) =>
    many(n || 3, () =>
      add({
        scene,
        kind: 'drop',
        x: x + r(-3, 3),
        y: y + r(-3, 3),
        depth,
        vx: vx + r(-16, 16),
        vy: vy + r(-14, 14),
        g: 420,
        life: r(0.35, 0.6),
        size: r(2, 4),
        colour: c || '150,205,240',
        floor
      })
    );

  E.splash = (scene, x, y, n, s) =>
    many(n || 26, () => {
      const a = r(-2.6, -0.5),
        v = r(90, 330) * (s || 1);
      add({
        scene,
        kind: 'drop',
        x: x + r(-18, 18),
        y,
        depth: y + 40,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        g: 620,
        life: r(0.6, 1.15),
        size: r(3, 8) * (s || 1),
        colour: '196,228,250'
      });
    });
  E.ring = (scene, x, y, s) => add({ scene, kind: 'ring', x, y, life: 1.3, size: s || 26, grow: 60, flat: true });

  E.petalBurst = (scene, x, y, n, dir) =>
    many(n || 40, () =>
      add({
        scene,
        kind: 'petal',
        x: x + r(-50, 50),
        y: y + r(-40, 20),
        depth: y + 60,
        vx: r(40, 300) * (dir || 1) + r(-60, 60),
        vy: r(-190, 10),
        g: 90,
        drag: 1.7,
        life: r(1.4, 3),
        size: r(4, 8),
        spin: r(-6, 6),
        colour: F.pickAny(['#f06aa0', '#ffd4e4', '#fff', '#d83a78', '#f7c948'])
      })
    );

  E.note = (a, sour) => {
    const [x, y] = a.headAt();
    add({
      scene: a.scene,
      kind: 'note',
      x: x + r(-8, 8) + a.face * a.fh * 0.2,
      y: y - a.fh * 0.1,
      depth: 9e4,
      vx: r(-20, 20) + a.face * 14,
      vy: r(-52, -34),
      life: r(1.1, 1.8),
      size: a.fh * r(0.1, 0.15),
      text: sour ? F.pickAny(['♯', '♭', '♩', '𝄪', '!']) : F.pickAny(['♪', '♫', '♩']),
      colour: sour ? '#5b4a22' : F.pickAny(['#7a1f4d', '#1d4f7a', '#8a4a00', '#2c6b2f']),
      wob: r(2, 4),
      spin: sour ? r(-2, 2) : 0
    });
  };

  E.zed = a => {
    const [x, y] = a.headAt();
    add({
      scene: a.scene,
      kind: 'note',
      x,
      y: y - a.fh * 0.05,
      depth: 9e4,
      vx: 12,
      vy: -24,
      life: 2,
      size: a.fh * 0.13,
      grow: a.fh * 0.05,
      text: 'z',
      colour: '#33425e',
      wob: 2,
      spin: 0
    });
  };

  E.chips = (scene, x, y, n, colours, depth) =>
    many(n || 20, () =>
      add({
        scene,
        kind: 'petal',
        x,
        y,
        depth: depth || y + 90,
        vx: r(-150, 150),
        vy: r(-210, -20),
        g: 460,
        life: r(0.6, 1.2),
        size: r(3, 7),
        spin: r(-9, 9),
        colour: F.pickAny(colours)
      })
    );
  F.pickAny = l => l[Math.floor(Math.random() * l.length)];

  E.glint = (ctx, x, y, w, fh) => {
    const t = F.game.time,
      k = Math.pow(Math.max(0, Math.sin(t * 2.6)), 12),
      q = Math.pow(Math.max(0, Math.sin(t * 2.6 + 2)), 12);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const [dx, v] of [
      [-0.28, k],
      [0.3, q]
    ])
      if (v > 0.02) star(ctx, x + dx * w, y - w * 0.05, fh * 0.1 * v, 'rgba(255,250,200,' + v + ')');
    ctx.restore();
  };

  function star(ctx, x, y, s, c) {
    ctx.fillStyle = c;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 8,
        q = i % 2 ? s * 0.16 : s;
      ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
    }
    ctx.fill();
  }

  E.star = star;

  E.update = function (dt) {
    for (let i = P.length - 1; i >= 0; i--) {
      const p = P[i];
      p.t += dt;
      if (p.t >= p.life || (p.floor && p.y > p.floor)) {
        P[i] = P[P.length - 1];
        P.pop();
        continue;
      }
      p.vy += p.g * dt;
      if (p.drag) {
        const k = Math.exp(-p.drag * dt);
        p.vx *= k;
        p.vy *= k;
      }
      p.x += p.vx * dt + (p.wob ? Math.sin(p.t * 5) * p.wob * dt * 9 : 0);
      p.y += p.vy * dt;
      p.a += p.spin * dt;
      p.size += p.grow * dt;
    }
    const ease = (n, to, s) => {
      E[n] += F.clamp(to - E[n], -dt * s, dt * s);
    };
    ease('fire', E.fireLit ? 1 : 0, 0.8);
    ease('foam', E.washing ? 1 : 0, E.washing ? 0.28 : 0.35);
    ease('flash', 0, 2.2);
    if (E.bloom > 0) E.bloom = Math.max(0, E.bloom - dt / 90);
    if (E.wilt > 0) E.wilt = Math.max(0, E.wilt - dt / 60);
    for (let i = E.tracks.length - 1; i >= 0; i--)
      if (E.tracks[i].fade !== undefined && (E.tracks[i].fade -= dt) <= 0) E.tracks.splice(i, 1);
    if (Math.random() < dt * 5 && E.washing) {
      const q = F.scenes.inside.marks.sinkTop;
      add({
        scene: 'inside',
        kind: 'bubble',
        x: q[0] + r(-60, 70),
        y: q[1] - 20,
        depth: 300,
        vx: r(-10, 10),
        vy: r(-30, -12),
        life: r(1, 2.4),
        size: r(3, 9)
      });
    }
    if (E.fireLit && E.fire > 0.5 && Math.random() < dt * 3)
      add({
        scene: 'inside',
        kind: 'spark',
        x: r(190, 260),
        y: 600,
        depth: 700,
        vx: r(-10, 14),
        vy: r(-90, -50),
        g: -10,
        life: r(0.5, 1.1),
        size: r(2, 4),
        hue: r(20, 40)
      });
    F.audio.fire = E.fireLit;
  };

  function drawBit(ctx, p) {
    const k = p.t / p.life,
      f = (k < 0.1 ? k * 10 : 1 - (k - 0.1) / 0.9) * p.fade;
    ctx.save();
    if (p.kind === 'spark') {
      ctx.globalCompositeOperation = 'lighter';
      const s = p.size * (1 - k * 0.6);
      ctx.globalAlpha *= f;
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, s * 1.9);
      g.addColorStop(0, `hsla(${p.hue},100%,86%,1)`);
      g.addColorStop(0.35, `hsla(${p.hue},100%,60%,.7)`);
      g.addColorStop(1, `hsla(${p.hue},100%,50%,0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, s * 1.9, 0, TAU);
      ctx.fill();
    } else if (p.kind === 'puff') {
      ctx.globalAlpha *= f;
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size);
      g.addColorStop(0, `rgba(${p.colour},.95)`);
      g.addColorStop(1, `rgba(${p.colour},0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, TAU);
      ctx.fill();
    } else if (p.kind === 'drop') {
      ctx.globalAlpha *= Math.min(1, f * 1.6);
      ctx.fillStyle = `rgba(${p.colour},.95)`;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.size * 0.55, p.size, Math.atan2(p.vy, p.vx) - Math.PI / 2, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.8)';
      ctx.beginPath();
      ctx.arc(p.x - p.size * 0.15, p.y - p.size * 0.3, p.size * 0.22, 0, TAU);
      ctx.fill();
    } else if (p.kind === 'ring') {
      ctx.globalAlpha *= f * 0.8;
      ctx.strokeStyle = 'rgba(255,255,255,.9)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.size, p.size * 0.36, 0, 0, TAU);
      ctx.stroke();
    } else if (p.kind === 'petal') {
      ctx.globalAlpha *= Math.min(1, f * 2.2);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.a);
      ctx.scale(1, Math.abs(Math.cos(p.a * 1.7)) * 0.7 + 0.3);
      ctx.fillStyle = p.colour;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size, p.size * 0.62, 0, 0, TAU);
      ctx.fill();
    } else if (p.kind === 'bubble') {
      ctx.globalAlpha *= f;
      ctx.strokeStyle = 'rgba(255,255,255,.9)';
      ctx.fillStyle = 'rgba(210,235,255,.25)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.9)';
      ctx.beginPath();
      ctx.arc(p.x - p.size * 0.35, p.y - p.size * 0.35, p.size * 0.2, 0, TAU);
      ctx.fill();
    } else if (p.kind === 'note') {
      ctx.globalAlpha *= Math.min(1, f * 1.8);
      ctx.translate(p.x, p.y);
      if (p.spin) ctx.rotate(Math.sin(p.t * 6) * 0.5);
      ctx.font = `700 ${p.size}px "Trebuchet MS", "Segoe UI Symbol", sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = p.size * 0.16;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(255,255,255,.85)';
      ctx.strokeText(p.text, 0, 0);
      ctx.fillStyle = p.colour;
      ctx.fillText(p.text, 0, 0);
    }
    ctx.restore();
  }

  E.items = scene =>
    P.filter(p => p.scene === scene && !p.flat)
      .map(p => ({ y: p.depth === undefined ? (p.kind === 'spark' ? 8e4 : p.y) : p.depth, draw: c => drawBit(c, p) }))
      .concat(scene === 'outside' ? [{ y: 783, draw: c => beds(c, F.game.time) }] : []);

  E.over = function (ctx, scene) {
    if (E.flash > 0 && scene === E.flashScene) {
      const v = F.view;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(E.fx, E.fy, 0, E.fx, E.fy, 1100);
      g.addColorStop(0, `rgba(255,246,210,${E.flash})`);
      g.addColorStop(0.4, `rgba(255,190,90,${E.flash * 0.6})`);
      g.addColorStop(1, 'rgba(255,120,40,0)');
      ctx.fillStyle = g;
      ctx.fillRect(v.left, v.top, v.w, v.h);
      ctx.restore();
    }
  };

  E.doFlash = (scene, x, y) => {
    E.flash = 1;
    E.flashScene = scene;
    E.fx = x;
    E.fy = y;
  };

  /** A muddy footprint, or a scrap of paint, left on the floor. */
  E.track = (scene, x, y, flip, colour, size) => {
    if (E.tracks.length < 90)
      E.tracks.push({
        scene,
        x,
        y,
        flip,
        size: size || 1,
        colour: colour || '74,52,28',
        a: size > 1 ? r(0.7, 0.9) : r(0.45, 0.7)
      });
  };

  E.wipeTracks = test =>
    E.tracks.forEach(t => {
      if (t.fade === undefined && (!test || test(t))) t.fade = 0.5;
    });

  // ---- things painted straight on to the scenery ------------------------------------------------------------------
  const ell = (c, x, y, a, b, rot) => {
    c.beginPath();
    c.ellipse(x, y, a, b, rot || 0, 0, TAU);
  };

  F.paintScenery = function (ctx, scene) {
    const t = F.game.time;
    if (scene === 'inside') {
      F.door.draw(ctx, 'inside');
      const un = F.art.sprites.fire_out;
      if (E.fire < 1 && un.img) {
        ctx.save();
        ctx.globalAlpha = 1 - E.fire;
        ctx.drawImage(un.img, 80, 380);
        ctx.restore();
      }
      if (E.fire > 0.02) flames(ctx, t);
      sink(ctx, t);
      if (F.windowPeep) F.windowPeep(ctx);
      if (E.soot > 0) {
        const s = F.art.sprites.soot,
          k = 0.62 * Math.sqrt(E.soot);
        ctx.save();
        ctx.globalAlpha = Math.min(1, E.soot * 3);
        F.drawSprite(ctx, 'soot', 262, 762, k);
        ctx.restore();
      }
    } else {
      F.door.draw(ctx, 'outside');
      water(ctx, t);
      if (E.crack) {
        ctx.save();
        ctx.translate(780, 664);
        ctx.scale(1.3, 1.25);
        ctx.translate(-812, -661);
        ctx.lineJoin = 'round';
        ctx.strokeStyle = 'rgba(240,248,255,.95)';
        ctx.fillStyle = '#0d0a12';
        ctx.lineWidth = 2;
        ctx.beginPath();
        [
          [798, 640],
          [812, 648],
          [828, 638],
          [823, 656],
          [838, 668],
          [820, 672],
          [816, 688],
          [806, 674],
          [790, 680],
          [798, 662],
          [784, 652]
        ].forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p)));
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.lineWidth = 1.3;
        for (const [a, b, c, d] of [
          [828, 638, 846, 622],
          [838, 668, 858, 674],
          [784, 652, 768, 640],
          [790, 680, 776, 694],
          [816, 688, 820, 702]
        ]) {
          ctx.beginPath();
          ctx.moveTo(a, b);
          ctx.lineTo(c, d);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
    for (const k of E.tracks)
      if (k.scene === scene) {
        ctx.save();
        ctx.globalAlpha = k.a * (k.fade === undefined ? 1 : k.fade * 2);
        const s = (F.fhAt(scene, k.y) / 260) * (k.size || 1);
        ctx.translate(k.x, k.y);
        ctx.scale(s * (k.flip ? -1 : 1), s);
        ctx.fillStyle = `rgba(${k.colour},1)`;
        ell(ctx, 0, 0, 13, 7);
        ctx.fill();
        for (const [a, b] of [
          [14, -6],
          [17, 0],
          [14, 6]
        ]) {
          ell(ctx, a, b, 5, 2.6, b * 0.06);
          ctx.fill();
        }
        ctx.restore();
      }
    for (const p of P) if (p.flat && p.scene === scene) drawBit(ctx, p);
  };

  // Tongues of flame over the painted coals, each one drawn as layers from red-orange outside to pale yellow within
  const LICKS = [
    ['232,72,18', 1, 0.62],
    ['250,140,30', 0.74, 0.8],
    ['255,206,72', 0.5, 0.88],
    ['255,246,196', 0.28, 0.9]
  ];

  function flames(ctx, t) {
    ctx.save();
    ctx.globalAlpha = E.fire;
    ctx.save();
    F.polyPath(ctx, [
      [153, 548],
      [163, 522],
      [230, 474],
      [292, 428],
      [312, 424],
      [311, 590],
      [262, 640],
      [205, 676],
      [155, 676]
    ]);
    ctx.clip();
    for (let i = 0; i < 6; i++) {
      const n = Math.sin(t * (5.3 + i * 0.9) + i * 2.1) * 0.6 + Math.sin(t * (9.1 + i * 0.7) + i * 4.2) * 0.4,
        x = 188 + i * 12.5,
        y = 662 - i * 6.5,
        h = (74 + 34 * Math.sin(i * 2.4 + 0.5)) * (1 + 0.26 * n),
        w = 15 + 4 * Math.sin(i * 1.7 + 1),
        sway = 9 * Math.sin(t * 3.1 + i * 1.9) + n * 5;
      for (const [c, k, a] of LICKS) {
        const W = w * (0.35 + 0.65 * k),
          H = h * k,
          g = ctx.createLinearGradient(0, y + 6, 0, y - H);
        g.addColorStop(0, `rgba(${c},${a * 0.5})`);
        g.addColorStop(0.3, `rgba(${c},${a})`);
        g.addColorStop(0.75, `rgba(${c},${a * 0.8})`);
        g.addColorStop(1, `rgba(${c},0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(x, y + 8);
        ctx.bezierCurveTo(x - W * 1.5, y + 4, x - W * 1.1, y - H * 0.42, x + sway * k * 0.5 - W * 0.2, y - H * 0.62);
        ctx.quadraticCurveTo(x + sway * k * 0.8, y - H * 0.82, x + sway * k, y - H);
        ctx.quadraticCurveTo(x + sway * k + W * 0.3, y - H * 0.7, x + W * 0.8, y - H * 0.44);
        ctx.bezierCurveTo(x + W * 1.4, y - H * 0.2, x + W * 1.4, y + 4, x, y + 8);
        ctx.fill();
      }
    }
    ctx.restore();
    ctx.globalCompositeOperation = 'screen';
    const f = 1 + 0.05 * Math.sin(t * 9) + 0.04 * Math.sin(t * 14.3),
      g = ctx.createRadialGradient(250, 680, 20, 300, 720, 480 * f);
    g.addColorStop(0, 'rgba(255,140,50,.16)');
    g.addColorStop(0.5, 'rgba(255,130,40,.10)');
    g.addColorStop(1, 'rgba(255,100,20,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-300, 100, 1200, 1200);
    ctx.restore();
  }

  function sink(ctx, t) {
    const s = F.scenes.inside.marks.sinkTop,
      D = F.art.sprites.plates;
    ctx.save();
    if (!E.clean || E.foam > 0.1) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(424, 90);
      ctx.lineTo(574, 90);
      ctx.lineTo(574, 218);
      ctx.lineTo(420, 246);
      ctx.closePath();
      ctx.clip();
      if (!E.clean)
        for (let i = 0; i < 4; i++) {
          ctx.save();
          ctx.translate(470 + i * 21, 226 - i * 6 - (i % 2) * 5);
          ctx.rotate(-0.35 + i * 0.28);
          ctx.fillStyle = i % 2 ? '#dfe3ea' : '#c9d3e2';
          ctx.strokeStyle = '#4b5873';
          ctx.lineWidth = 2;
          ell(ctx, 0, 0, 25, 17);
          ctx.fill();
          ctx.stroke();
          ctx.strokeStyle = 'rgba(70,96,160,.8)';
          ell(ctx, 0, 0, 17, 11);
          ctx.stroke();
          ctx.fillStyle = 'rgba(120,76,34,.75)';
          ell(ctx, -6, 2, 7, 4, 0.4);
          ctx.fill();
          ell(ctx, 8, -3, 4, 3);
          ctx.fill();
          ctx.restore();
        }
      ctx.restore();
    }
    if (E.taps) {
      ctx.strokeStyle = 'rgba(200,232,250,.85)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(541, 146);
      ctx.quadraticCurveTo(537, 170, 536 + Math.sin(t * 30), 226);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.7)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    if (E.foam > 0.02) {
      const n = 34;
      for (let i = 0; i < n; i++) {
        const q = i / n,
          k = F.clamp(E.foam * 1.6 - Math.abs(q - 0.45) * 0.9, 0, 1);
        if (k <= 0) continue;
        const x = 420 + q * 226,
          y = 236 - q * 34 - k * 26 * Math.abs(Math.sin(i * 2.3)) - k * 6,
          R = k * (12 + 9 * Math.abs(Math.sin(i * 5.1))) * (1 + 0.05 * Math.sin(t * 5 + i));
        ctx.fillStyle = i % 3 ? 'rgba(255,255,255,.94)' : 'rgba(226,240,255,.94)';
        ctx.beginPath();
        ctx.arc(x, y, R, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = 'rgba(150,180,215,.5)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
    if (E.clean && D && D.img) {
      ctx.globalAlpha = E.clean;
      F.drawSprite(ctx, 'plates', 624, 200, 0.74, { pt: [D.w / 2, D.h * 0.9] });
      if (E.shine > 0) star(ctx, 640, 156, 16 * E.shine, 'rgba(255,255,255,.95)');
    }
    ctx.restore();
    if (E.shine > 0) E.shine = Math.max(0, E.shine - 0.012);
  }

  function water(ctx, t) {
    // the light moving on the pond, the stream and the waterfall
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 16; i++) {
      const x = 330 + ((i * 137) % 400),
        y = 1010 + ((i * 53) % 130),
        k = Math.max(0, Math.sin(t * 0.8 + i * 2.1));
      if (k < 0.05 || !F.inPoly(x, y, F.scenes.outside.spots.pond.poly) || (x < 420 && y < 1066)) continue;
      ctx.fillStyle = `rgba(255,255,255,${k * 0.3})`;
      ell(ctx, x + Math.sin(t * 0.4 + i) * 12, y, 26 * k + 6, 2.2);
      ctx.fill();
    }
    for (let i = 0; i < 10; i++) {
      const k = Math.max(0, Math.sin(t * 1.1 + i * 1.7));
      ctx.fillStyle = `rgba(255,255,255,${k * 0.24})`;
      ell(ctx, 760 + ((i * 97) % 470) + Math.sin(t * 0.5 + i) * 10, 1470 + ((i * 31) % 110), 24 * k + 5, 2);
      ctx.fill();
    }
    for (let i = 0; i < 9; i++) {
      const q = (t * 0.9 + i / 9) % 1;
      ctx.fillStyle = `rgba(255,255,255,${0.34 * Math.sin(q * Math.PI)})`;
      ell(ctx, 2340 + (i % 4) * 14 - q * 14, 890 + q * 190, 3.5, 17);
      ctx.fill();
    }
    ctx.restore();
  }

  // flower-bed: blooms, wilts, loses its petals, gets painted
  const BED = [
    [1118, 668],
    [1140, 652],
    [1162, 676],
    [1183, 656],
    [1202, 690],
    [1226, 668],
    [1250, 684],
    [1272, 706],
    [1150, 704],
    [1178, 724],
    [1214, 726],
    [1240, 738],
    [1130, 734],
    [1262, 742]
  ];
  E.BED = BED;

  function beds(ctx, t) {
    if (E.wilt > 0.02) {
      // the colour drains out of the bed, and the heads droop
      ctx.save();
      const wash = (mode, r, g, b, k) => {
        ctx.globalCompositeOperation = mode;
        for (const [x, y, R] of [
          [1160, 690, 86],
          [1235, 712, 84]
        ]) {
          const q = ctx.createRadialGradient(x, y, R * 0.45, x, y, R);
          q.addColorStop(0, `rgba(${r},${g},${b},${k * E.wilt})`);
          q.addColorStop(1, `rgba(${r},${g},${b},0)`);
          ctx.fillStyle = q;
          ctx.fillRect(x - R, y - R, R * 2, R * 2);
        }
      };
      wash('saturation', 120, 116, 108, 0.92);
      wash('multiply', 168, 142, 96, 0.75);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = E.wilt;
      ctx.lineCap = 'round';
      BED.forEach(([x, y], i) => {
        const d = i % 2 ? 1 : -1,
          l = 11 + (i % 3) * 3;
        ctx.strokeStyle = '#59602c';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(x, y + 22);
        ctx.quadraticCurveTo(x - d * 2, y - 12, x + d * l, y - 2 + E.wilt * 4);
        ctx.stroke();
        ctx.save();
        ctx.translate(x + d * l, y + E.wilt * 4);
        ctx.rotate(d * 0.25);
        ctx.fillStyle = ['#8d5366', '#a08a6a', '#7c4a58'][i % 3];
        for (const q of [-0.45, 0, 0.45]) {
          ell(ctx, q * 9, 7, 3.4, 8, -q * 0.8);
          ctx.fill();
        }
        ctx.fillStyle = '#59602c';
        ell(ctx, 0, 0, 4.4, 3);
        ctx.fill();
        ctx.restore();
      });
      ctx.restore();
    }
    if (E.bloom > 0.02) {
      const k = Math.min(1, E.bloom * 1.4);
      BED.forEach(([x, y], i) =>
        bloomAt(
          ctx,
          x + Math.sin(t * 1.2 + i) * 1.5,
          y,
          13 * k * (1 + 0.12 * Math.sin(i * 3)),
          ['#ff4f98', '#ffd83a', '#ff7ab8', '#fff4fb', '#e8327c'][i % 5]
        )
      );
    }
    if (E.paint) E.paint.forEach(([i, c]) => bloomAt(ctx, BED[i][0], BED[i][1], 13, c));
  }

  function bloomAt(ctx, x, y, s, c) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = c;
    ctx.strokeStyle = 'rgba(70,10,40,.45)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 5; i++) {
      ctx.save();
      ctx.rotate((i * TAU) / 5);
      ell(ctx, 0, -s * 0.55, s * 0.38, s * 0.55);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = '#ffce2e';
    ell(ctx, 0, 0, s * 0.28, s * 0.28);
    ctx.fill();
    ctx.restore();
  }

  E.reset = () => {
    P.length = 0;
    Object.assign(E, {
      tracks: [],
      foam: 0,
      taps: false,
      washing: false,
      clean: 0,
      fire: 0,
      fireLit: false,
      bloom: 0,
      wilt: 0,
      paint: null,
      crack: 0,
      soot: 0,
      flash: 0,
      shine: 0
    });
  };
})();
