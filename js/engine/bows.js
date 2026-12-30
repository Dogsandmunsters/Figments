/* The curtain call. When the birthday story is over, each of the friends turns about in the lamplight to his own tune.
   Last of all comes Rug, lying on his wall, who does nothing whatever except watch the hand.
   Who comes on, and in what order, is the CURTAIN CALL line at the end of js/data/birthday.js.

   Click a friend and he twirls; click anywhere else and the next one comes on. Esc goes straight back to the game. */
'use strict';
(function () {
  const F = FIG,
    TAU = Math.PI * 2,
    B = (F.bows = { on: false, closing: false, list: [], n: 0, t: 0, clock: 0, glow: 0, movedAt: -99, s: {} });

  /* turns  the pictures seen as he turns round: L and R are side views (the jointed puppet), the others are whole pictures
            from the original artwork. There is no picture of anybody's back, so he turns to and fro.
     step   seconds for each of them        bow   after how many of them he stops and takes his bow
     secs   when the light goes out */
  const CAST = {
    filbert: {
      name: 'Filbert',
      is: 'A squirrel',
      turns: ['R', 'filbert_front', 'L', 'filbert_front'],
      step: 1.15,
      bow: 6,
      secs: 11
    },
    clyde: {
      name: 'Clyde',
      is: 'A fox',
      turns: ['L', 'clyde_proud', 'clyde_front', 'R', 'clyde_front', 'clyde_proud'],
      step: 1.05,
      bow: 6,
      secs: 13.2,
      again: 9.4 // his light goes out, but he has not finished
    },
    drizzle: { name: 'Drizzle', is: 'No one knows quite what Drizzle is', turns: ['R', 'L'], step: 1.7, bow: 3, secs: 11.5 },
    rug: { name: 'Rug', is: 'A cat', secs: 36 }
  };

  const me = () => CAST[B.list[B.n]];
  const isRug = () => B.list[B.n] === 'rug';

  // ---- coming on and going off --------------------------------------------------------------------------------------
  /** Fade the scene out and begin. list: who comes on, in order. */
  B.start = function (list) {
    const G = F.game;
    list = (list || []).filter(w => CAST[w]);
    if (B.on || !list.length) return;
    F.player.release();
    G.watch = null;
    G.holdCurtain = true;
    Object.assign(B, { on: true, closing: true, list, n: 0, t: 0, clock: 0, glow: 0, movedAt: -99, over: false });
    if (list[0] !== 'rug') F.audio.music(list[0], { fade: 1.2, fadeIn: 1.4, vol: 0.6 });
    F.note('The curtain call', '');
    F.panels.chip();
  };

  function comeOn(n) {
    if (n >= B.list.length) {
      finish();
      return;
    }
    Object.assign(B, {
      n,
      t: 0,
      glow: 0,
      spin: 9,
      s: { face: 'sleep', was: 'sleep', k: 1, tap: -1, gx: 0, gy: 0, ghost: 0, end: me().secs }
    });
    if (isRug()) F.audio.ambience('outside');
    else {
      F.audio.ambience(null);
      if (F.audio.musicPlaying() !== B.list[n]) F.audio.music(B.list[n], { fade: 0.6, fadeIn: 0.5, vol: 0.6 });
    }
  }

  /** Back to the game, which has been waiting just as it was. */
  function finish() {
    const G = F.game;
    B.on = false;
    G.state = 'play';
    G.curtain = 1;
    G.holdCurtain = false;
    F.audio.stopMusic(0.8);
    F.audio.ambience(F.view.scene);
    F.player.reset();
    F.player.movedAt = F.director.themeAt = G.time;
    F.panels.chip();
  }

  /** The player has seen enough. */
  B.leave = function () {
    if (!B.on) return;
    F.audio.stopMusic(0.6);
    if (B.closing) {
      B.on = B.closing = false;
      F.game.holdCurtain = false;
      F.panels.chip();
    } else B.over = true;
  };

  /** Something else is starting: just stop. */
  B.stop = function () {
    if (!B.on) return;
    B.on = B.closing = false;
    F.game.holdCurtain = false;
    F.game.curtain = 0;
    F.audio.stopMusic(0.5);
    if (F.game.state === 'bows') F.game.state = 'play';
    F.panels.chip();
  };

  F.on('storyOver', () => {
    if (!F.story.fast) B.start(F.story.scenes.bows);
  });

  // ---- where things are on the screen ---------------------------------------------------------------------------------
  const place = () => {
    const W = F.view.cw,
      H = F.view.ch,
      u = Math.min(H, W * 1.15);
    return { W, H, u, x: W / 2, foot: H / 2 + u * 0.17, fh: u * 0.5 };
  };

  /** Rug's picture: a close view of the garden wall. */
  const close = () => {
    const W = F.view.cw,
      H = F.view.ch,
      z = Math.min(W / 290, Math.max(W / 520, H / 300)),
      w = W / z,
      h = H / z,
      s = F.scenes.outside,
      left = F.clamp(2032 - w / 2, 0, s.w - w),
      top = F.clamp(Math.max(h / 2, 188) - h / 2, 0, s.h - h),
      [hx, hy] = F.rug.headAt();
    return { W, H, z, left, top, hx: (hx - left) * z, hy: (hy - top) * z };
  };

  function overHim(x, y) {
    if (isRug()) {
      const c = close(),
        rx = (F.rug.x - c.left) * c.z,
        ry = (F.rug.y - c.top) * c.z;
      return Math.abs(x - rx) < 135 * c.z && y > ry - 66 * c.z && y < ry + 45 * c.z;
    }
    const p = place();
    return Math.abs(x - p.x) < p.fh * 0.45 && y < p.foot + 10 && y > p.foot - p.fh * 1.2;
  }

  // ---- the hand -------------------------------------------------------------------------------------------------------------
  B.click = function (x, y) {
    if (B.closing || B.over) return;
    F.player.press = 1;
    F.audio.sfx('pat', { vol: 0.5 });
    if (overHim(x, y)) {
      if (isRug()) tapRug();
      else if (B.spin > 1.4 && B.t > 1) {
        B.spin = 0;
        F.audio.voice(B.list[B.n], 'giggle', { vol: 0.8 });
        F.audio.sfx('whoosh', { vol: 0.35 });
      }
    } else if (!isRug()) nextPlease();
  };

  function nextPlease() {
    const end = me().secs - 0.5;
    if (B.t > end) return;
    B.t = end;
    B.hurry = true;
    F.audio.stopMusic(0.5);
  }

  function tapRug() {
    const s = B.s;
    if (s.tap < 0) {
      s.tap = B.t;
      F.audio.voice('rug', 'grumble', { vol: 0.9 });
      F.audio.music('rug', { fade: 0.4, fadeIn: 0.3, vol: 0.66 });
    } else if (B.t - s.tap > 1.5 && !(s.blinkAt > B.t - 2)) {
      s.blinkAt = B.t;
      F.audio.voice('rug', 'purr', { vol: 0.7 });
    }
  }

  // Where the hand goes when nobody is holding the mouse: seconds after the tap, then right and down from Rug's nose.
  const WANDER = [
    [0, 8, -10],
    [1.4, 70, -84],
    [3.2, -120, -58],
    [5.6, -136, 60],
    [8, 24, 88],
    [10.4, 220, 62],
    [12, 206, -52],
    [13.6, 206, -52],
    [15.4, 470, 240]
  ];

  function wander(t) {
    let i = 0;
    while (i < WANDER.length - 2 && t > WANDER[i + 1][0]) i++;
    const a = WANDER[i],
      b = WANDER[i + 1],
      k = F.smooth((t - a[0]) / (b[0] - a[0]));
    return [F.lerp(a[1], b[1], k), F.lerp(a[2], b[2], k)];
  }

  // ---- Rug's head: he goes from one position to the next one along, never straight across -------------------------------------
  const LINE = ['left', 'left1', 'look', 'right1', 'right'];

  function nextFace(now, want) {
    const i = LINE.indexOf(now),
      j = LINE.indexOf(want);
    if (i < 0) return /^sleep/.test(now) ? 'down' : 'look';
    if (j >= 0) return LINE[i + Math.sign(j - i)];
    return i === 2 ? want : LINE[i + Math.sign(2 - i)];
  }

  const gaze = (dx, dy) =>
    Math.abs(dx) < 62
      ? dy < -56
        ? 'up'
        : dy > 56
          ? 'down'
          : 'look'
      : dx < 0
        ? dx < -112
          ? 'left'
          : 'left1'
        : dx > 118
          ? 'right'
          : 'right1';

  function watchTheHand(dt) {
    const s = B.s,
      t = B.t,
      P = F.player,
      c = close(),
      theirs = P.seen && B.clock - B.movedAt < 5; // the player's own hand
    let want = 'sleep';
    if (s.tap < 0) {
      // nobody has woken him: after a while a hand comes in and does it
      s.wait = theirs ? 0 : (s.wait || 0) + dt;
      if (s.coming === undefined && t > 2.6 && (s.wait > 2 || t > 9)) s.coming = 0;
      if (s.coming !== undefined) {
        s.coming += dt;
        const k = F.easeOut(s.coming / 1.5);
        s.hand = [F.lerp(470, 8, k), F.lerp(240, -10, k)];
        s.ghost = Math.min(1, s.ghost + dt * 4);
        if (s.coming > 1.9) {
          s.press = 1;
          F.audio.sfx('pat', { vol: 0.5 });
          tapRug();
        }
      }
      want = Math.sin(t * 1.5) > 0 ? 'sleep' : 'sleep2';
      if (Math.floor(t / 3.2) !== Math.floor((t - dt) / 3.2)) F.audio.voice('rug', 'snore', { vol: 0.5 });
    } else {
      const q = t - s.tap;
      if (s.coming !== undefined) {
        s.hand = wander(q);
        s.ghost = F.clamp(s.ghost + (theirs || q > 15.4 ? -dt * 4 : dt * 4), 0, 1);
      }
      // his head is a little way behind whatever it is following
      const to = theirs ? [(P.x - c.hx) / c.z, (P.y - c.hy) / c.z] : s.ghost > 0 ? s.hand : null,
        lazy = Math.min(1, dt * 2.4);
      if (to) {
        s.gx += (to[0] - s.gx) * lazy;
        s.gy += (to[1] - s.gy) * lazy;
      } else {
        s.gx *= 1 - lazy;
        s.gy *= 1 - lazy;
      }
      s.end = theirs || q < 16 ? s.end : Math.min(s.end, s.tap + 23); // nobody about: no need to play the whole tune
      s.end = Math.max(s.end, s.tap + 23);
      const left = s.end - t;
      want = q < 1.1 ? 'look' : left < 5.4 ? 'look' : gaze(s.gx, s.gy);
      if (s.blinkAt > t - 0.9 || (left < 4.4 && left > 3.3)) want = 'blink'; // a slow blink, which is how a cat says thank you
      if (q > 1.2 && q < 2) want = 'cross';
    }
    s.press = Math.max(0, (s.press || 0) - dt * 4);
    s.k = Math.min(1, s.k + dt / 0.15);
    if (s.k >= 1 && want !== s.face) {
      s.was = s.face;
      s.face = /^sleep/.test(want) ? want : nextFace(s.face, want);
      s.k = 0;
    }
  }

  // ---- every frame ----------------------------------------------------------------------------------------------------------------
  B.update = function (dt) {
    const G = F.game,
      P = F.player;
    B.clock += dt;
    if (B.closing) {
      G.curtain = Math.min(1, (G.curtain || 0) + dt / 1.7);
      if (G.curtain >= 1) {
        B.closing = false;
        G.state = 'bows';
        F.ui.clear();
        comeOn(0);
      }
      return;
    }
    if (P.x !== B.px || P.y !== B.py || P.down) B.movedAt = B.clock;
    B.px = P.x;
    B.py = P.y;
    P.idle(dt);
    const c = me(),
      was = B.t,
      at = q => was < q && B.t >= q;
    B.t += dt;
    B.spin += dt;
    if (isRug()) watchTheHand(dt);
    else {
      const bow = c.step * c.bow;
      if (c.name === 'Filbert' && at(bow + 2.3)) F.audio.voice('filbert', 'happy', { vol: 0.8 });
      if (c.name === 'Clyde' && at(c.again + 0.5)) F.audio.voice('clyde', 'hello', { vol: 0.8 });
      if (c.name === 'Drizzle') {
        if (at(bow + 0.5)) F.audio.sfx('drip', { vol: 0.9 });
        if (at(bow + 1.2)) F.audio.sfx('drip2', { vol: 0.8 });
        if (at(bow + 2.6)) F.audio.voice('drizzle', 'sigh', { vol: 0.9 });
      }
    }
    const end = isRug() ? B.s.end : c.secs;
    if (at(end - 1.2)) F.audio.stopMusic(1.2);
    let glow = F.smooth((B.t - 0.2) / 0.9) * F.smooth((end - B.t) / 0.8);
    if (c.again && !B.hurry) glow *= 1 - F.smooth((B.t - c.again + 1) / 0.6) * (1 - F.smooth((B.t - c.again - 0.25) / 0.3));
    if (B.over) glow = 0;
    B.glow += F.clamp(glow - B.glow, -dt * 3.4, dt * 3.4);
    if (B.over && B.glow <= 0.01) finish();
    else if (B.t >= end && B.glow <= 0.01) {
      B.hurry = false;
      comeOn(B.n + 1);
    }
  };

  // ---- a friend in the lamplight ---------------------------------------------------------------------------------------------------
  /** How he stands t seconds after coming on; q is the time since he stopped turning, and negative before that. */
  function pose(who, t, q) {
    const p = {
      breath: Math.sin(t * 2.2),
      lid: t % 3.1 < 0.13 ? 1 : 0,
      lean: Math.sin(t * 1.1) * 1.2,
      tail: Math.sin(t * 1.7) * 5,
      head: 0
    };
    if (q < 0) return p;
    const bowed = (at, down) => F.smooth((q - at) / 0.5) * (1 - F.smooth((q - at - down) / 0.55)),
      waving = { front: true, hand: null, far: null, lean: -2.5, ...F.waving(who, Math.sin(t * 9)) };
    if (who === 'filbert') {
      const b = bowed(0.35, 1.1);
      Object.assign(p, { lean: 27 * b, head: 22 * b, tail: p.tail + 14 * b, hand: [0.13, 0.13], lid: b > 0.6 ? 1 : p.lid });
      if (q > 2.1) Object.assign(p, waving);
    } else if (who === 'clyde') {
      const more = q - (CAST.clyde.again - CAST.clyde.step * CAST.clyde.bow),
        b = Math.max(bowed(0.3, 0.7), F.smooth((more - 0.9) / 0.35) * (1 - F.smooth((more - 1.9) / 0.5)) * 1.25);
      Object.assign(p, {
        lean: 26 * b,
        head: 12 * b,
        tail: p.tail - 26 * b,
        hand: [0.12 + 0.16 * b, 0.16 - 0.1 * b],
        far: [0.34 * b, 0.3 - 0.3 * b]
      });
      if ((q > 1.7 && more < 0.9) || more > 2.5) Object.assign(p, waving);
    } else {
      const down = F.smooth((q - 0.4) / 0.5) * (1 - F.smooth((q - 2.4) / 0.4));
      Object.assign(p, { head: 26 * down, lean: 7 * down, lid: q > 2.4 ? 0.5 : p.lid });
      if (q > 2.6) Object.assign(p, { hand: [0.2, 0.2 + 0.035 * Math.sin((q - 2.6) * 6) * (q < 4 ? 1 : 0)], lean: -3, head: -5 });
    }
    return p;
  }

  function friend(ctx, p) {
    const who = B.list[B.n],
      c = me(),
      t = B.t,
      q = t - c.step * c.bow,
      hold = 0.55, // the part of each step for which he stands still
      i = Math.floor(t / c.step),
      at =
        (q >= 0 ? c.bow : i + F.smooth((t / c.step - i - hold) / (1 - hold))) +
        (B.spin < 0.9 ? c.turns.length * F.smooth(B.spin / 0.9) : 0),
      n = Math.round(at),
      view = c.turns[n % c.turns.length],
      thin = Math.max(0.16, Math.cos((at - n) * Math.PI)), // he narrows as he turns, and the picture changes at the narrowest
      hop = B.spin < 0.9 ? F.hump(B.spin / 0.9) * 0.13 : 0,
      side = view === 'L' || view === 'R',
      fh = p.fh;
    // his shadow, and in Drizzle's case what he has left on the floor
    if (who === 'drizzle' && q > 0.5) {
      const k = F.easeOut((q - 0.5) / 2.4);
      ctx.fillStyle = 'rgba(96,156,190,.42)';
      ctx.beginPath();
      ctx.ellipse(p.x - fh * 0.04, p.foot + fh * 0.035, fh * 0.46 * k, fh * 0.085 * k, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(226,246,255,.5)';
      ctx.lineWidth = Math.max(1.5, fh * 0.008);
      ctx.beginPath();
      ctx.ellipse(p.x - fh * 0.04, p.foot + fh * 0.035, fh * 0.4 * k, fh * 0.065 * k, 0, Math.PI * 1.1, Math.PI * 1.55);
      ctx.stroke();
    }
    ctx.fillStyle = `rgba(20,10,4,${0.5 - hop * 1.4})`;
    ctx.beginPath();
    ctx.ellipse(p.x, p.foot + 2, fh * (0.17 + 0.12 * thin), fh * 0.06, 0, 0, TAU);
    ctx.fill();
    ctx.save();
    ctx.translate(p.x, p.foot - hop * fh);
    if (side) F.drawPuppet(ctx, who, 0, 0, fh, (view === 'R' ? 1 : -1) * thin, pose(who, t, q), B.s);
    else {
      ctx.scale(thin, 1);
      F.drawPuppet(ctx, who, 0, 0, fh, 1, { still: view, stillFixed: true, squash: 1 + 0.006 * Math.sin(t * 2.2) }, B.s);
    }
    ctx.restore();
  }

  function caption(ctx, p, name, is, y, alpha) {
    ctx.save();
    ctx.globalAlpha *= F.clamp(alpha, 0, 1);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.shadowColor = 'rgba(20,10,4,.8)';
    ctx.shadowBlur = p.u * 0.02;
    ctx.fillStyle = '#fff3d6';
    ctx.font = `700 ${Math.round(F.clamp(p.u * 0.066, 24, 64))}px ${F.ui.font}`;
    ctx.fillText(name, p.x, y);
    if (is) {
      ctx.fillStyle = '#e6cfa6';
      ctx.font = `500 ${Math.round(F.clamp(p.u * 0.031, 15, 30))}px ${F.ui.font}`;
      ctx.fillText(is, p.x, y + p.u * 0.052);
    }
    ctx.restore();
  }

  function lamplight(ctx) {
    const p = place(),
      t = B.clock;
    F.title.willows(ctx, p.W, p.H, t, 0.46, 0);
    // the leaves are only just caught by the light
    const dark = ctx.createRadialGradient(
      p.x,
      p.foot - p.fh * 0.5,
      p.fh * 0.5,
      p.x,
      p.foot - p.fh * 0.5,
      Math.max(p.W * 0.62, p.fh * 1.5)
    );
    dark.addColorStop(0, 'rgba(16,12,6,.5)');
    dark.addColorStop(1, 'rgba(12,8,5,.93)');
    ctx.fillStyle = dark;
    ctx.fillRect(0, 0, p.W, p.H);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const beam = ctx.createLinearGradient(0, 0, 0, p.foot);
    beam.addColorStop(0, 'rgba(255,226,160,.068)');
    beam.addColorStop(1, 'rgba(255,214,140,.024)');
    ctx.fillStyle = beam;
    for (let i = 0; i < 5; i++) {
      // several beams one inside another, which softens the edge
      const w = p.fh * (0.84 - i * 0.035);
      ctx.beginPath();
      ctx.moveTo(p.x - w * 0.13, -10);
      ctx.lineTo(p.x + w * 0.13, -10);
      ctx.lineTo(p.x + w, p.foot);
      ctx.ellipse(p.x, p.foot, w, w * 0.21, 0, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
    }
    ctx.translate(p.x, p.foot);
    ctx.scale(1, 0.21);
    const pool = ctx.createRadialGradient(0, 0, 0, 0, 0, p.fh * 0.84);
    pool.addColorStop(0, 'rgba(255,216,140,.62)');
    pool.addColorStop(0.75, 'rgba(255,196,110,.36)');
    pool.addColorStop(1, 'rgba(255,190,100,0)');
    ctx.fillStyle = pool;
    ctx.beginPath();
    ctx.arc(0, 0, p.fh * 0.84, 0, TAU);
    ctx.fill();
    ctx.restore();
    friend(ctx, p);
    // motes drifting in the beam
    ctx.fillStyle = '#ffeebb';
    for (let i = 0; i < 26; i++) {
      const k = (i * 0.381 + t * (0.018 + (i % 5) * 0.004)) % 1,
        y = p.foot * (1 - k),
        half = p.fh * F.lerp(0.72, 0.12, k),
        x = p.x + Math.sin(i * 2.4 + t * 0.35) * half;
      ctx.globalAlpha = B.glow * 0.5 * Math.sin(k * Math.PI) * (0.5 + 0.5 * Math.sin(t * 1.3 + i));
      ctx.beginPath();
      ctx.arc(x, y, p.u * (0.0016 + (i % 3) * 0.0009), 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    caption(ctx, p, me().name, me().is, p.foot + p.u * 0.135, (B.t - 1) / 0.6);
  }

  // ---- Rug on his wall --------------------------------------------------------------------------------------------------------------------
  function onTheWall(ctx) {
    const c = close(),
      s = B.s,
      p = place(),
      im = F.art.sprites.outside.img,
      r = F.art.sprites.rug_look,
      k = F.rug.k,
      breath = 1 + 0.012 * Math.sin(B.t * 1.5),
      cat = (face, alpha) => {
        ctx.save();
        ctx.globalAlpha *= alpha;
        F.drawSprite(ctx, 'rug_' + face, F.rug.x, F.rug.y, k, { pt: [r.w * 0.5, r.h * 0.7], sy: breath });
        ctx.restore();
      };
    ctx.save();
    ctx.scale(c.z, c.z);
    ctx.translate(-c.left, -c.top);
    if (im) ctx.drawImage(im, 0, 0);
    cat(s.was, 1);
    if (s.k < 1) cat(s.face, F.smooth(s.k));
    else if (s.face !== s.was) cat(s.face, 1);
    if (s.tap < 0) {
      const [hx, hy] = F.rug.headAt();
      ctx.fillStyle = '#fff6d8';
      ctx.strokeStyle = 'rgba(40,30,30,.6)';
      ctx.lineWidth = 2.5;
      for (let i = 0; i < 3; i++) {
        const q = (B.t * 0.32 + i / 3) % 1;
        ctx.globalAlpha = Math.sin(q * Math.PI);
        ctx.font = `700 ${9 + 11 * q}px ${F.ui.font}`;
        const x = hx - 6 - q * 26 + Math.sin(q * 7) * 5,
          y = hy - 46 - q * 44;
        ctx.strokeText('z', x, y);
        ctx.fillText('z', x, y);
      }
    }
    ctx.restore();
    const low = ctx.createLinearGradient(0, c.H * 0.6, 0, c.H);
    low.addColorStop(0, 'rgba(24,14,6,0)');
    low.addColorStop(0.55, 'rgba(24,14,6,.62)');
    low.addColorStop(1, 'rgba(24,14,6,.8)');
    ctx.fillStyle = low;
    ctx.fillRect(0, c.H * 0.6, c.W, c.H * 0.4);
    const v = ctx.createRadialGradient(
      c.W / 2,
      c.H * 0.42,
      Math.min(c.W, c.H) * 0.35,
      c.W / 2,
      c.H * 0.5,
      Math.max(c.W, c.H) * 0.66
    );
    v.addColorStop(0, 'rgba(20,12,4,0)');
    v.addColorStop(1, 'rgba(18,10,4,.72)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, c.W, c.H);
    const left = s.end - B.t,
      y = Math.min(c.H - p.u * 0.17, p.foot + p.u * 0.2);
    if (left > 5) caption(ctx, p, me().name, me().is, y, Math.min((B.t - 1) / 0.6, (left - 5.2) / 0.5));
    else if (s.tap >= 0) caption(ctx, p, 'The end', '', y + p.u * 0.02, (4.4 - left) / 0.8);
    if (s.ghost > 0.01 && s.hand) {
      const size = F.clamp(Math.min(c.W, c.H) / 8, 56, 120),
        q = B.t - s.tap,
        form = s.tap < 0 && s.coming > 1.3 ? 'tap' : 'open';
      F.hand.draw(ctx, form, c.hx + s.hand[0] * c.z, c.hy + s.hand[1] * c.z, size, s.tap < 0 ? 0.23 : B.clock, {
        press: s.press,
        alpha: s.ghost,
        shadow: true,
        wave: s.tap >= 0 && q > 11.6 && q < 14
      });
    }
  }

  B.draw = function (ctx) {
    const V = F.view,
      P = F.player;
    ctx.save();
    if (isRug()) onTheWall(ctx);
    else lamplight(ctx);
    ctx.restore();
    if (B.glow < 1) {
      ctx.fillStyle = `rgba(10,6,4,${1 - B.glow})`;
      ctx.fillRect(0, 0, V.cw, V.ch);
    }
    const idle = B.clock - B.movedAt; // the player's hand slips away if it is left alone
    if (P.alpha > 0.02 && P.seen && idle < 6)
      F.hand.draw(ctx, overHim(P.x, P.y) ? 'tap' : 'open', P.x, P.y, F.clamp(Math.min(V.cw, V.ch) / 11, 52, 96), B.clock, {
        press: P.press,
        alpha: P.alpha * F.clamp(6 - idle, 0, 1),
        shadow: true
      });
  };
})();
