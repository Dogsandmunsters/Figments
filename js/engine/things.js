/* Objects: how big they are, how they are held, and where they belong. Sizes are in Filbert-heights. */
'use strict';
(function () {
  const F = FIG,
    TAU = Math.PI * 2;

  // w: width   pt: the point that sits in the hand, as fractions of the picture   hand: where the hands go [forward, down from the shoulder]   rot: tilt in the hand
  const K = (F.KIND = {
    accordion: {
      name: 'Accordion',
      sprite: 'accordion',
      w: 0.44,
      pt: [0.52, 0.56],
      hand: [0.21, 0.2],
      far: [0.3, 0.22],
      over: true,
      drop: 'squeak'
    },
    cake: { name: 'Cake', sprite: 'cake', w: 0.62, pt: [0.5, 0.95], hand: [0.26, 0.24], far: [0.36, 0.24], still: true },
    dustpan: { name: 'Dustpan and brush', sprite: 'dustpan', w: 0.3, at: 'grip', hand: [0.17, 0.2], extra: 'handbrush' },
    rod: { name: 'Fishing rod', w: 0.2, hand: [0.17, 0.16], draw: 'rod' },
    flowers: {
      name: 'Bunch of flowers',
      sprite: 'flowers',
      w: 0.3,
      at: 'grip',
      hand: [0.19, 0.16],
      sound: 'rustle',
      drop: 'rustle'
    },
    football: {
      name: 'Football',
      sprite: 'football',
      w: 0.23,
      at: 'grip',
      hand: [0.21, 0.17],
      far: [0.3, 0.18],
      drop: 'bounce',
      centre: true
    },
    ball: {
      name: 'Drizzle’s ball',
      sprite: 'ball',
      w: 0.22,
      at: 'grip',
      hand: [0.21, 0.17],
      far: [0.3, 0.18],
      drop: 'splat',
      centre: true
    },
    gift: {
      name: 'Present',
      sprite: 'gift',
      w: 0.3,
      pt: [0.5, 0.72],
      hand: [0.22, 0.2],
      far: [0.32, 0.2],
      sound: 'rustle',
      drop: 'thunk'
    },
    gift2: {
      name: 'Mysterious present',
      sprite: 'gift2',
      w: 0.34,
      pt: [0.5, 0.72],
      hand: [0.22, 0.2],
      far: [0.32, 0.2],
      sound: 'rustle',
      drop: 'thunk'
    },
    key: {
      name: 'Golden key',
      sprite: 'goldkey',
      w: 0.46,
      at: 'grip',
      held: 'goldkey_held',
      heldW: 0.62,
      heldPt: [0.34, 0.5],
      hand: [0.2, 0.16],
      rot: -48,
      sound: 'clink',
      drop: 'clink',
      glitter: true
    },
    newspaper: {
      name: 'Newspaper',
      sprite: 'newspaper',
      w: 0.3,
      pt: [0.5, 0.5],
      hand: [0.18, 0.17],
      sound: 'paper',
      drop: 'paper'
    },
    paint: { name: 'Paint', sprite: 'paintcan', w: 0.19, at: 'grip', hand: [0.16, 0.25], extra: 'paintbrush', drop: 'clink' },
    teacup: { name: 'Teacup', sprite: 'teacup', w: 0.19, at: 'grip', hand: [0.2, 0.14], sound: 'cup', drop: 'cup' },
    teapot: { name: 'Teapot', sprite: 'teapot', w: 0.36, at: 'grip', hand: [0.16, 0.17], sound: 'cup', drop: 'cup' },
    can: { name: 'Watering can', sprite: 'wateringcan', w: 0.44, at: 'grip', hand: [0.14, 0.22], drop: 'clink' },
    barrow: { name: 'Wheelbarrow', w: 1.18, draw: 'barrow', still: true, reach: 0.62 },
    wrapping: {
      name: 'Wrapping paper',
      sprite: 'wrapping',
      w: 0.3,
      pt: [0.5, 0.5],
      hand: [0.2, 0.16],
      sound: 'paper',
      drop: 'paper'
    },
    cup2: { name: 'Teacup', sprite: 'teacup', w: 0.19, at: 'grip', hand: [0.2, 0.14] },
    slice: { name: 'Slice of cake', sprite: 'cakeslice', w: 0.19, pt: [0.5, 0.62], hand: [0.18, 0.1], drop: 'put' },
    candle: { name: 'Candle', sprite: 'candle', w: 0.045, pt: [0.5, 0.9], hand: [0.2, 0.1] },
    brush: { name: 'Brush', sprite: 'handbrush', w: 0.26, at: 'grip', hand: [0.22, 0.28] }
  });

  F.things = {};

  F.addThing = function (id, kind, scene, x, y, o) {
    return (F.things[id] = Object.assign(
      { id, kind, scene, x, y, z: 0, by: null, state: '', tint: null, home: null, born: F.game ? F.game.time : 0 },
      o
    ));
  };

  F.removeThing = function (t) {
    if (!t) return;
    if (t.by) {
      t.by.carry = null;
      t.by = null;
    }
    delete F.things[t.id];
  };

  F.thing = id => F.things[id] || null;
  F.nameOf = t => K[t.kind].name;

  F.thingPoint = t => {
    if (t.by) return t.by.handAt();
    const h = F.fhAt(t.scene, t.y);
    return [t.x, t.y - (t.z || 0) - h * K[t.kind].w * 0.35];
  };

  // ---- holding -----------------------------------------------------------------------------------------
  F.hold = function (a, t) {
    if (a.carry && a.carry !== t) F.letGo(a);
    if (t.by && t.by !== a) t.by.carry = null;
    t.by = a;
    t.scene = a.scene;
    t.z = 0;
    t.on = null;
    t.over = 0;
    a.carry = t;
    t.thrown = false;
    F.emit('taken', { who: a, thing: t });
  };

  F.letGo = function (a, x, y, z, o) {
    const t = a.carry;
    if (!t) return;
    a.carry = null;
    t.by = null;
    t.scene = a.scene;
    if (x === undefined) [x, y] = F.nearestGround(a.scene, a.x + a.face * a.fh * 0.3, a.y + 2);
    t.x = x;
    t.y = y;
    t.z = z || 0;
    t.on = (o && o.on) || null;
    t.over = (o && o.over) || 0;
    t.flip = a.face < 0;
    t.dropped = F.game.time;
    F.emit('dropped', { who: a, thing: t });
  };

  F.holdPose = function (a) {
    const k = K[a.carry.kind];
    return { hand: k.hand, far: k.far || null };
  };

  F.goHome = function (t) {
    const h = t.home;
    if (t.by) {
      t.by.carry = null;
      t.by = null;
    }
    Object.assign(t, { z: 0, on: null, over: 0, gone: false, thrown: false, hidden: false }, h);
  };

  F.isHome = t => t.home && !t.by && t.scene === t.home.scene && F.dist(t.x, t.y, t.home.x, t.home.y) < 24;

  // ---- drawing on the ground, or on a table ---------------------------------------------------------------
  const spriteOf = t => {
    const k = K[t.kind];
    if (t.kind === 'teacup') return t.state === 'full' ? 'teacup_full' : t.state === 'tapwater' ? 'teacup_tap' : 'teacup';
    if (t.kind === 'newspaper' && t.state === 'crumpled') return 'newspaper_crumpled';
    if (t.kind === 'cake' && t.state === 'cut') return 'cake_cut';
    return k.sprite;
  };

  function shadow(ctx, x, y, w, a) {
    ctx.save();
    ctx.globalAlpha *= a || 0.25;
    ctx.fillStyle = '#1a1420';
    ctx.beginPath();
    ctx.ellipse(x, y, w * 0.5, w * 0.13, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  const splodge = (ctx, x, y, r, c) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    for (let i = 0; i <= 12; i++) {
      const a = (i / 12) * TAU,
        q = r * (1 + 0.28 * Math.sin(i * 2.4));
      ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q * 0.8);
    }
    ctx.fill();
  };

  F.drawThing = function (ctx, t) {
    const k = K[t.kind],
      fh = F.fhAt(t.scene, t.y) * (t.size || 1),
      y = t.y - (t.z || 0) - (t.hop || 0);
    t.box = null;
    if (k.draw === 'rod') {
      drawRod(ctx, t, fh);
      return;
    }
    if (k.draw === 'barrow') {
      F.drawBarrow(ctx, t, fh);
      return;
    }
    const name = spriteOf(t),
      s = F.art.sprites[name];
    if (!s) return;
    let w = k.w * fh;
    if (t.state === 'crumpled') w *= 0.92;
    if (name === 'teacup_full') w *= 1;
    const q = w / s.w;
    if (!t.on && !t.sill)
      shadow(ctx, t.x, t.y + 1, w * (k.centre ? 0.62 : 0.95), 0.24 * F.clamp(1 - (t.z + (t.hop || 0)) / fh, 0.15, 1));
    const p = k.centre ? [s.w / 2, s.h / 2] : (s.pts && s.pts.base) || [s.w / 2, s.h],
      yy = k.centre ? y - w * 0.47 : y;
    const sq = t.squash ? 1 - 0.34 * t.squash : 1;
    F.drawSprite(ctx, name, t.x, yy + (k.centre ? w * 0.47 * (1 - sq) : 0), q, {
      pt: p,
      rot: t.rot || 0,
      flip: !k.centre && t.flip,
      sx: 1 / sq,
      sy: sq
    });
    if (t.tint) {
      ctx.save();
      ctx.globalAlpha *= 0.85;
      for (let i = 0; i < 3; i++)
        splodge(ctx, t.x + (i - 1) * w * 0.22, yy - (k.centre ? 0 : w * 0.12) + (i % 2) * w * 0.1, w * 0.1, t.tint);
      ctx.restore();
    }
    if (k.extra) {
      const e = F.art.sprites[k.extra];
      if (k.extra === 'handbrush')
        F.drawSprite(ctx, 'handbrush', t.x + (t.flip ? -1 : 1) * w * 0.15, y - w * 0.1, (fh * 0.25) / e.w, {
          at: 'base',
          rot: t.flip ? 0.25 : -0.25,
          flip: t.flip
        });
      else F.drawSprite(ctx, 'paintbrush', t.x + w * 0.12, y - w * 0.72, (fh * 0.2) / e.h, { at: 'grip', rot: 0.55 });
    }
    if (t.kind === 'cake') F.drawCakeBits(ctx, t, t.x, y, q);
    if (k.glitter) F.effects.glint(ctx, t.x, y - w * 0.1, w, fh);
    t.box = [t.x - w / 2, yy - s.h * q * (k.centre ? 0.5 : 1), t.x + w / 2, yy + (k.centre ? w / 2 : fh * 0.04)];
  };

  F.drawCakeBits = function (ctx, t, x, y, q) {
    // candle and, regrettably, a dribble
    const s = F.art.sprites.cake,
      b = (s.pts && s.pts.base) || [s.w / 2, s.h];
    if (t.candle) {
      const c = F.art.sprites.cakecandle,
        cx = x + (170 - b[0]) * q * (t.flip ? -1 : 1),
        cy = y + (32 - b[1]) * q;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(q, q);
      const f = t.candle === 'lit' ? 0 : 22;
      ctx.drawImage(c.img, 0, f, c.w, c.h - f, -c.w / 2, -c.h + f, c.w, c.h - f);
      ctx.restore();
      if (t.candle === 'lit') {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(cx, cy - 74 * q, 0, cx, cy - 74 * q, 60 * q);
        g.addColorStop(0, 'rgba(255,220,120,.75)');
        g.addColorStop(1, 'rgba(255,160,40,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy - 74 * q, 60 * q * (1 + 0.1 * Math.sin(F.game.time * 17)), 0, TAU);
        ctx.fill();
        ctx.restore();
      }
    }
    if (t.dribble) {
      ctx.save();
      ctx.translate(x - 40 * q, y + (40 - b[1]) * q);
      ctx.scale(q, q);
      ctx.fillStyle = 'rgba(168,196,92,.86)';
      ctx.strokeStyle = 'rgba(96,120,40,.6)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-26, 0);
      ctx.bezierCurveTo(-20, -16, 30, -16, 34, 2);
      ctx.bezierCurveTo(36, 20, 26, 22, 24, 48);
      ctx.bezierCurveTo(22, 66, 10, 64, 10, 46);
      ctx.bezierCurveTo(8, 24, 0, 24, -4, 34);
      ctx.bezierCurveTo(-8, 44, -18, 40, -17, 26);
      ctx.bezierCurveTo(-18, 14, -30, 10, -26, 0);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.7)';
      ctx.beginPath();
      ctx.ellipse(-6, -4, 8, 3, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  };

  // ---- drawing in the hand: here one unit is Filbert's height, +x is forward, 0,0 is the palm -------------------
  F.drawHeld = function (g, a, mode) {
    const t = a.carry;
    if (!t || a.want.stowed) return;
    const k = K[t.kind],
      front = k.over ? 'over' : 'under';
    if (k.draw === 'rod') {
      if (mode !== (a.pose.hand ? 'under' : 'hang')) return;
      rodInHand(g, a, t);
      return;
    }
    if (mode !== front && mode !== 'hang') return;
    const name = k.held || spriteOf(t),
      s = F.art.sprites[name];
    if (!s) return;
    const w = k.heldW || k.w,
      q = w / s.w,
      r = ((a.want.holdRot === undefined ? k.rot || 0 : a.want.holdRot) * Math.PI) / 180;
    const f = k.heldPt || k.pt,
      at = k.centre ? [s.w / 2, s.h / 2] : f ? [f[0] * s.w, f[1] * s.h] : s.pts && s.pts[k.at];
    F.drawSprite(g, name, 0.01, (k.centre ? -0.01 : 0) - (t.up || 0), q, { pt: at, rot: r, sx: t.sx || 1 });
    if (t.tint) for (let i = 0; i < 2; i++) splodge(g, (i - 0.5) * w * 0.4, -w * 0.05 + i * w * 0.16, w * 0.11, t.tint);
    if (k.extra === 'handbrush')
      F.drawSprite(g, 'handbrush', 0.06, -0.02, 0.24 / F.art.sprites.handbrush.w, { at: 'grip', rot: -0.5 });
    if (k.extra === 'paintbrush' && !a.want.brushOut)
      F.drawSprite(g, 'paintbrush', 0.03, 0.06, 0.18 / F.art.sprites.paintbrush.h, { at: 'grip', rot: 0.5 });
    if (t.kind === 'cake') {
      const b = (s.pts && s.pts.base) || [s.w / 2, s.h],
        p = [k.pt[0] * s.w, k.pt[1] * s.h];
      F.drawCakeBits(g, t, (b[0] - p[0]) * q, (b[1] - p[1]) * q, q);
    }
    if (k.glitter) F.effects.glint(g, 0.1, -0.1, 0.5, 1);
  };

  /** Something used for a moment and not really carried: a slice of cake, an open newspaper, a paintbrush. want.prop = {sprite, w, pt or at, rot, over} */
  F.drawProp = function (g, a, mode) {
    const p = a.want.prop;
    if (mode !== (p.over ? 'over' : 'under') && mode !== 'hang') return;
    const s = F.art.sprites[p.sprite];
    if (!s) return;
    let pt = p.pt || (s.pts && s.pts[p.at || 'grip']),
      flip = p.flip;
    if (p.print && a.turn < 0) {
      pt = [s.w - pt[0], pt[1]];
      flip = !flip;
    }
    F.drawSprite(g, p.sprite, p.dx || 0, p.dy || 0, p.w / s.w, { pt, rot: ((p.rot || 0) * Math.PI) / 180, flip });
    if (p.paint) {
      g.fillStyle = p.paint;
      g.beginPath();
      g.ellipse(p.tipx || 0.04, p.tipy || -0.16, 0.02, 0.03, 0, 0, TAU);
      g.fill();
    }
  };

  // ---- the fishing rod: a bamboo pole that bends -------------------------------------------------------------------
  function pole(ctx, x0, y0, x1, y1, bend, w) {
    const mx = (x0 + x1) / 2 + bend[0],
      my = (y0 + y1) / 2 + bend[1];
    ctx.lineCap = 'round';
    for (const [c, k] of [
      ['#3a2412', 1.9],
      ['#b98d4b', 1.15],
      ['#e7c98a', 0.4]
    ]) {
      ctx.strokeStyle = c;
      ctx.lineWidth = w * k;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(mx, my, x1, y1);
      ctx.stroke();
    }
    ctx.strokeStyle = '#7a2f1c';
    ctx.lineWidth = w * 1.5;
    for (const t of [0.22, 0.5, 0.76]) {
      const px = (1 - t) * (1 - t) * x0 + 2 * t * (1 - t) * mx + t * t * x1,
        py = (1 - t) * (1 - t) * y0 + 2 * t * (1 - t) * my + t * t * y1;
      ctx.beginPath();
      ctx.arc(px, py, w * 0.22, 0, TAU);
      ctx.stroke();
    }
    ctx.fillStyle = '#c9a12c';
    ctx.strokeStyle = '#4a3308';
    ctx.lineWidth = w * 0.4;
    const t = 0.13,
      rx = F.lerp(x0, x1, t),
      ry = F.lerp(y0, y1, t);
    ctx.beginPath();
    ctx.arc(rx, ry + w * 1.3, w * 1.7, 0, TAU);
    ctx.fill();
    ctx.stroke();
  }

  function drawRod(ctx, t, fh) {
    const up = F.isHome(t) || t.lean;
    if (up) {
      pole(ctx, t.x, t.y, t.x + fh * 0.22, t.y - fh * 1.3, [fh * 0.05, 0], fh * 0.02);
      t.box = [t.x - fh * 0.14, t.y - fh * 1.32, t.x + fh * 0.3, t.y];
    } else {
      shadow(ctx, t.x + fh * 0.1, t.y + 2, fh * 1.3, 0.16);
      pole(ctx, t.x - fh * 0.5, t.y, t.x + fh * 0.72, t.y - fh * 0.14, [0, -fh * 0.03], fh * 0.02);
      t.box = [t.x - fh * 0.54, t.y - fh * 0.26, t.x + fh * 0.76, t.y + fh * 0.06];
    }
  }

  function rodInHand(g, a, t) {
    const p = a.want.rod || { x: 0.34, y: -1.02, b: 0 };
    pole(g, -0.05, 0.16, p.x, p.y, [p.x * 0.14 - (p.b || 0) * 0.1, -0.05 - (p.b || 0) * 0.16], 0.018);
  }

  // ---- the wheelbarrow ------------------------------------------------------------------------------------------------
  F.drawBarrow = function (ctx, t, fh) {
    const s = F.art.sprites.wheelbarrow,
      w = K.barrow.w * fh,
      q = w / s.w,
      p = s.pts.base,
      tip = t.tip || 0;
    shadow(ctx, t.x, t.y + 1, w * 0.8, 0.25);
    const pivot = [s.w * 0.8, p[1]];
    const at = f => {
      ctx.save();
      ctx.translate(t.x, t.y);
      if (t.flip) ctx.scale(-1, 1);
      ctx.scale(q, q);
      ctx.translate(pivot[0] - p[0], 0);
      ctx.rotate((t.lift || 0) * 0.1 + tip * 1.05);
      ctx.translate(-(pivot[0] - p[0]), 0);
      ctx.translate(-p[0], -p[1]);
      f();
      ctx.restore();
    };
    at(() => ctx.drawImage(s.img, 0, 0));
    const r = t.rider;
    if (r) {
      F.seatRider(t);
      r.draw(ctx);
    }
    const f = F.art.sprites.wheelbarrow_front;
    if (f) at(() => ctx.drawImage(f.img, 0, 0));
    t.box = [t.x - w / 2, t.y - s.h * q * 1.02, t.x + w / 2, t.y + 4];
  };

  /** Whoever sits in the barrow goes where the barrow goes. */
  F.seatRider = function (t) {
    const r = t.rider,
      s = F.art.sprites.wheelbarrow,
      fh = F.fhAt(t.scene, t.y),
      q = (K.barrow.w * fh) / s.w,
      p = s.pts.base;
    r.x = t.x + (s.pts.seat[0] - p[0]) * q * (t.flip ? -1 : 1);
    r.y = t.y + (s.pts.seat[1] - p[1]) * q - (t.lift || 0) * fh * 0.05 + r.hip * fh + fh * 0.05;
  };

  // ---- furniture (always there) -------------------------------------------------------------------------------------------
  const chairs = [
    ['chair_red', 475, 368, 'redchair', 0.72],
    ['chair_green', 858, 347, 'greenchair', 0.72]
  ];

  F.furniture = function (scene) {
    if (scene !== 'inside') return [];
    const out = [],
      S = F.art.sprites,
      spots = F.scenes.inside.spots;
    for (const [n, x, y, spot, k] of chairs) {
      const d = spots[spot].depth,
        put = q => c => {
          const s = S[q];
          c.drawImage(s.img, x, y, s.w * k, s.h * k);
        };
      out.push(
        {
          y: d - 0.5,
          draw: c => {
            shadow(c, x + 150, y + 306, 270, 0.3);
            put(n)(c);
          }
        },
        { y: d + 1, draw: put(n + '_front') }
      );
    }
    out.push({
      y: 304,
      draw: c => {
        shadow(c, 992, 306, 70, 0.28);
        F.drawSprite(c, 'stool', 992, 304, 0.42);
      }
    });
    out.push({
      y: 726,
      draw: c => {
        shadow(c, 766, 728, 126, 0.3);
        F.drawSprite(c, 'sidetable', 764, 726, 0.43);
      }
    });
    out.push({
      y: 1092,
      draw: c => {
        shadow(c, 846, 1092, 330, 0.32);
        F.drawSprite(c, 'roundtable', 845, 1092, 0.85);
      }
    });
    return out;
  };

  F.tables = {
    tea: {
      scene: 'inside',
      x: 764,
      y: 726,
      z: 68,
      standAt: [858, 744],
      stands: [
        [858, 744],
        [672, 748]
      ]
    },
    round: {
      scene: 'inside',
      x: 845,
      y: 1092,
      z: 126,
      stands: [
        [652, 1046],
        [1036, 1046],
        [700, 1008],
        [985, 1008]
      ]
    }
  };

  F.putOn = function (t, table, dx, dy) {
    const b = F.tables[table];
    if (t.by) {
      t.by.carry = null;
      t.by = null;
    }
    Object.assign(t, {
      scene: b.scene,
      x: b.x + dx,
      y: b.y,
      z: b.z + (dy || 0),
      on: table,
      over: 0.3 + (dy || 0) * -0.002,
      gone: false,
      hidden: false,
      flip: false
    });
  };

  // ---- Filbert's front door -----------------------------------------------------------------------------------------------------
  F.DOOR_COLOURS = [
    ['green', 'rgb(150,212,140)'],
    ['blue', 'rgb(120,176,236)'],
    ['red', 'rgb(236,104,92)'],
    ['yellow', 'rgb(250,214,96)'],
    ['purple', 'rgb(186,136,226)'],
    ['orange', 'rgb(250,162,82)'],
    ['pink', 'rgb(250,164,196)'],
    ['turquoise', 'rgb(104,214,206)']
  ];
  F.door = {
    open: 0,
    colour: 0,
    next: 0,
    mix: 0,
    users: new Set(),
    hold(a) {
      if (!this.users.size && this.open < 0.1)
        F.audio.sfx('doorOpen', { vol: F.view.scene === a.scene ? 1 : 0.8, pan: F.view.scene === 'inside' ? 0.7 : 0 });
      this.users.add(a);
    },
    release(a) {
      this.users.delete(a);
    },
    update(dt) {
      const was = this.open;
      this.open = F.clamp(this.open + (this.users.size ? 1 : -1) * dt * 3.2, 0, 1);
      if (was > 0 && this.open === 0) F.audio.sfx('doorClose', { pan: F.view.scene === 'inside' ? 0.7 : 0 });
    },
    draw(ctx, scene) {
      const inside = scene === 'inside',
        n = inside ? 'door_in' : 'door_out',
        s = F.art.sprites[n],
        [x, y, w, h] = inside ? [1310, 320, 190, 465] : [980, 585, 100, 135],
        im = F.tinted(n, F.DOOR_COLOURS[this.colour][1]),
        tr = F.art.sprites[n + '_trim'],
        o = F.smooth(this.open),
        sx = 1 - o * (inside ? 0.8 : 0.74);
      if (!im) return;
      if (!inside && o > 0.02) {
        ctx.fillStyle = '#1b0f0a';
        ctx.beginPath();
        ctx.ellipse(1030, 640, 44, 54, 0, Math.PI, 0);
        ctx.lineTo(1074, 718);
        ctx.lineTo(986, 718);
        ctx.fill();
        const g = ctx.createRadialGradient(1030, 690, 4, 1030, 680, 60);
        g.addColorStop(0, 'rgba(255,190,90,.75)');
        g.addColorStop(1, 'rgba(255,150,40,0)');
        ctx.fillStyle = g;
        ctx.fillRect(980, 590, 100, 130);
      }
      ctx.save();
      if (inside) {
        ctx.translate(x, y);
        ctx.transform(sx, -o * 0.1, 0, 1, 0, 0);
      } else {
        ctx.translate(x + w, y);
        ctx.transform(sx, o * 0.06, 0, 1, 0, 0);
        ctx.translate(-w, 0);
      }
      ctx.drawImage(im, 0, 0, w, h);
      if (this.mix > 0) {
        const im2 = F.tinted(n, F.DOOR_COLOURS[this.next][1]),
          m = this.mix;
        ctx.drawImage(im2, 0, s.h * (1 - m), s.w, s.h * m, 0, h * (1 - m), w, h * m);
      }
      if (tr && tr.img) ctx.drawImage(tr.img, 0, 0, w, h);
      if (o > 0.01) {
        ctx.globalCompositeOperation = 'source-atop';
      }
      ctx.restore();
    }
  };
})();
