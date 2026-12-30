/* Rug the cat, the magic bird, and things that simply happen. */
'use strict';
(function () {
  const F = FIG,
    E = F.effects,
    TAU = Math.PI * 2,
    out = F.scenes.outside.marks,
    ins = F.scenes.inside.marks;

  // events are little scripts that belong to nobody in particular
  const running = [];

  F.run = g => {
    running.push(g);
    return g;
  };

  F.updateEvents = function (dt) {
    for (let i = running.length - 1; i >= 0; i--) {
      try {
        if (running[i].next(dt).done) running.splice(i, 1);
      } catch (e) {
        F.oops(e);
        running.splice(i, 1);
      }
    }
  };

  F.clearEvents = () => {
    running.length = 0;
  };

  const wait = function* (t) {
    while (t > 0) t -= yield;
  };

  // ------------------------------------------------------------------------------------------ Rug
  const WORDS = 'That’s the Golden Key. You should take it to the well.';

  const rug = (F.rug = {
    who: 'rug',
    name: 'Rug',
    scene: 'outside',
    leftBubble: true /* his body is to the right of his head */,
    x: out.rug[0],
    y: out.rug[1],
    base: 236,
    state: 'sleep',
    t: 0,
    off: false,
    saidIt: false,
    talking: false,
    visited: false,
    box: null,
    k: 0.42,
    act: null,
    point: () => [rug.x - 88, rug.y - 14],
    headAt: () => [rug.x - 88, rug.y - 14],
    onScreen: () => F.inView('outside', rug.x, rug.y, 40),
    /** Which way to turn his head to see a place in the garden. */
    lookTo(x, y) {
      const [hx, hy] = rug.headAt(),
        dx = x - hx,
        dy = y - hy;
      if (Math.abs(dx) < 62) return dy < -56 ? 'up' : dy > 56 ? 'down' : 'look';
      return dx < 0 ? (dx < -112 ? 'left' : 'left1') : dx > 118 ? 'right' : 'right1';
    },
    get fh() {
      return 118;
    },
    reset() {
      Object.assign(rug, { state: 'sleep', t: 0, off: false, saidIt: false, talking: false, visited: false, fall: 0, busy: 0 });
    },
    /** The player tapped him: a grumpy noise and a scratch. */
    click() {
      if (rug.off || rug.busy > 0) return;
      rug.busy = 3;
      rug.state = 'cross';
      F.audio.voice('rug', 'grumble', { vol: 1, pan: 0.3 });
      F.note('Rug', 'is not amused');
      F.run(
        (function* () {
          yield* wait(1.0);
          for (let i = 0; i < 5; i++) {
            rug.state = i % 2 ? 'look' : 'scratch';
            F.audio.sfx('scratch', { vol: 0.7 });
            yield* wait(0.24);
          }
          rug.state = 'sleep';
          rug.busy = 0;
        })()
      );
    },
    knock() {
      if (rug.off) return;
      rug.off = true;
      rug.fall = 0;
      F.audio.sfx('meow', { vol: 1 });
      F.bubble(rug, 'Meow!', 1.6);
      F.note('Rug', 'has been knocked off the wall');
    },
    comment() {
      rug.saidIt = false;
      rug.talking = true;
      rug.busy = 9;
      rug.state = 'awake';
      F.run(
        (function* () {
          yield* wait(0.8);
          const d = F.audio.speak(WORDS);
          F.bubble(rug, WORDS, d + 0.6);
          F.note('Rug', 'says: ' + WORDS);
          rug.saidIt = true;
          for (let t = 0; t < d;) {
            const s = 0.12 + 0.1 * Math.random();
            rug.state = rug.state === 'talk' ? 'awake' : 'talk';
            yield* wait(s);
            t += s;
          }
          rug.state = 'look';
          yield* wait(1.4);
          rug.talking = false;
          rug.busy = 0;
          rug.state = 'sleep';
        })()
      );
    },
    update(dt) {
      rug.t += dt;
      const seen = F.view.scene === 'outside' && rug.onScreen();
      if (rug.off) {
        rug.fall = Math.min(1, rug.fall + dt * 1.6);
        if (rug.fall >= 1 && !seen) {
          rug.reset();
          F.note('Rug', 'is back on his wall');
        }
        return;
      }
      if (rug.busy > 0) {
        rug.busy -= dt;
        return;
      }
      const half = F.view.w * 0.5,
        k = F.thing('key'),
        h = k && k.by;
      if (h && h.scene === 'outside' && F.dist(h.x, h.y, rug.x, rug.y) < Math.min(620, half) && seen) {
        if (!rug.told) {
          rug.told = true;
          rug.comment();
          return;
        }
      } else if (!h || F.dist(h.x, h.y, rug.x, rug.y) > 800) rug.told = false;
      const near = F.cast.find(a => a.scene === 'outside' && F.dist(a.x, a.y, out.rugStand[0], out.rugStand[1]) < 95);
      if (near && !rug.visited) {
        rug.visited = true;
        rug.busy = 3.4;
        rug.state = 'look';
        F.audio.voice('rug', 'purr', { vol: 0.6 });
        F.run(
          (function* () {
            yield* wait(0.5);
            for (let t = 0; t < 1.8; t += 0.3) {
              rug.state = rug.lookTo(...near.headAt()); // he turns his head to whoever it is, and that is all
              yield* wait(0.3);
            }
            rug.state = 'look';
            yield* wait(0.8);
            rug.state = 'sleep';
            rug.busy = 0;
          })()
        );
      } else if (!near) rug.visited = false;
      else if (rug.state !== 'sleep2') rug.state = 'sleep';
      if (rug.busy <= 0) rug.state = Math.sin(rug.t * 1.5) > 0 ? 'sleep' : 'sleep2';
      if (seen && Math.floor(rug.t / 5) !== Math.floor((rug.t - dt) / 5)) {
        E.zed(rug);
        if (Math.random() < 0.4) F.audio.voice('rug', 'snore', { vol: 0.35, pan: 0.4 });
      }
    },
    draw(ctx) {
      rug.box = null;
      if (rug.off && rug.fall >= 1) return;
      const s = F.art.sprites['rug_' + rug.state] || F.art.sprites.rug_sleep,
        f = rug.off ? rug.fall : 0,
        b = 1 + 0.012 * Math.sin(rug.t * 1.5),
        y = rug.y - (f ? F.hump(Math.min(1, f * 1.6)) * 34 : 0) + f * f * 210;
      ctx.save();
      if (f) {
        ctx.beginPath();
        ctx.rect(rug.x - 400, 0, 800, rug.y + 36);
        ctx.clip();
      }
      F.drawSprite(ctx, 'rug_' + (f ? 'awake' : rug.state), rug.x, y, rug.k, { pt: [s.w * 0.5, s.h * 0.7], rot: f * 1.8, sy: b });
      ctx.restore();
      if (!f)
        rug.box = [rug.x - s.w * rug.k * 0.5, rug.y - s.h * rug.k * 0.6, rug.x + s.w * rug.k * 0.5, rug.y + s.h * rug.k * 0.32];
    }
  });

  // ---------------------------------------------------------------------------------------- the magic bird
  F.bird = null;

  /** Out of the wrapping, round the room, up the chimney - and a moment later, BOOMF. o.tidy: clear up any mess on the way (the story does this) */
  F.magicBird = function (from, o) {
    o = o || {};
    const [hx, hy] = from.handAt(),
      b = (F.bird = { scene: 'inside', x: hx, y: hy - 20, vx: 60, vy: -260, k: 0.3, wing: 0, alpha: 1, face: 1 });
    F.world.boomfDone = false;
    F.note('The magic bird', 'flies out!');
    F.emit('bird');
    E.burst('inside', hx, hy, 40, 1);
    F.audio.sfx('sparkle');
    F.audio.sfx('bird');
    F.run(
      (function* () {
        const fly = function* (x, y, near, speed) {
          let t = 0;
          while (F.dist(b.x, b.y, x, y) > (near || 70) && t < 4) {
            const dt = yield,
              d = F.dist(b.x, b.y, x, y) || 1,
              v = speed || 560;
            t += dt;
            b.vx += (((x - b.x) / d) * v - b.vx) * Math.min(1, dt * 3.6);
            b.vy += (((y - b.y) / d) * v - b.vy) * Math.min(1, dt * 3.6);
            b.x += b.vx * dt;
            b.y += b.vy * dt + Math.sin(F.game.time * 9) * 0.6;
            b.k += (1 - b.k) * Math.min(1, dt * 2);
            b.face = b.vx > 0 ? 1 : -1;
            b.wing += dt * 15;
            if ((b.sp = (b.sp || 0) + dt) > 0.022) {
              b.sp = 0;
              E.spark('inside', b.x - b.vx * 0.03, b.y, 2);
            }
            if (Math.random() < dt * 1.2) F.audio.sfx('bird', { vol: 0.55, pan: (b.x - 768) / 768 });
          }
        };
        yield* fly(b.x + 40, 300);
        const ring = [
          [1180, 330],
          [1000, 180],
          [640, 220],
          [440, 420],
          [640, 640],
          [1000, 620]
        ];
        if (o.tidy) {
          yield* fly(1000, 220);
          for (const m of messes()) {
            yield* fly(m.x, m.y - 40, 46, 640);
            E.burst('inside', m.x, m.y, 30, 0.8);
            E.flash = 0.35;
            E.flashScene = 'inside';
            E.fx = m.x;
            E.fy = m.y;
            F.audio.sfx('tidy', { pan: (m.x - 768) / 768 });
            m.fix();
            F.note('The magic bird', 'tidies up ' + m.what);
            yield* wait(0.12);
            yield* fly(m.x + (m.x < 768 ? 200 : -200), m.y - 260, 90);
          }
        }
        for (let r = 0; r < (o.tidy ? 1 : 2); r++) for (const p of ring) yield* fly(p[0], p[1], 100, 600);
        yield* fly(420, 560, 60, 700);
        b.k = 1;
        const x0 = b.x,
          y0 = b.y;
        F.audio.sfx('whoosh');
        for (let t = 0; t < 1;) {
          const dt = yield;
          t += dt * 2.4;
          const k = Math.min(1, t);
          b.x = F.lerp(x0, 246, F.smooth(k));
          b.y = F.lerp(y0, k < 0.6 ? 560 : 470, F.smooth(k));
          b.k = 1 - 0.72 * k;
          b.wing += dt * 26;
          b.alpha = k > 0.75 ? (1 - k) * 4 : 1;
          E.spark('inside', b.x, b.y, 2);
        }
        F.bird = null;
        F.emit('birdGone');
        yield* wait(1.5);
        F.boomf();
      })()
    );
  };

  F.boomf = function () {
    E.doFlash('inside', 240, 640);
    F.audio.sfx('boomf');
    E.fireLit = false;
    F.shake = 1;
    E.puff('inside', 262, 740, 30, '40,38,44');
    for (let i = 0; i < 26; i++) E.chips('inside', 235 + Math.random() * 60, 640, 2, ['#1c1a1f', '#2b2830', '#000'], 900);
    E.soot = 1;
    F.world.keyInSoot = !F.thing('key');
    F.world.boomfDone = true;
    F.note('BOOMF!', 'soot everywhere');
    F.emit('boomf');
  };

  function messes() {
    const m = [],
      T = Object.values(F.things).filter(t => t.scene === 'inside' && !t.by && !t.gone);
    const n = T.find(t => t.kind === 'newspaper' && t.state === 'crumpled');
    if (n)
      m.push({
        x: n.x,
        y: n.y,
        what: 'the crumpled newspaper',
        fix() {
          n.state = '';
          F.goHome(n);
        }
      });
    for (const w of T.filter(t => t.kind === 'wrapping'))
      m.push({
        x: w.x,
        y: w.y,
        what: 'the wrapping paper',
        fix() {
          F.removeThing(w);
        }
      });
    if (!E.clean)
      m.push({
        x: 510,
        y: 240,
        what: 'the washing-up',
        fix() {
          E.clean = 1;
          E.shine = 1;
        }
      });
    if (E.tracks.some(t => t.scene === 'inside' && t.fade === undefined)) {
      const t = E.tracks.filter(q => q.scene === 'inside'),
        q = t[t.length >> 1];
      m.push({
        x: q.x,
        y: q.y,
        what: 'the muddy footprints',
        fix() {
          E.wipeTracks(p => p.scene === 'inside');
        }
      });
    }
    return m;
  }

  F.drawBird = function (ctx, b) {
    const s = F.art.sprites['bird' + (Math.floor(b.wing) % 8)];
    ctx.save();
    ctx.globalAlpha *= b.alpha;
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, 150 * b.k);
    g.addColorStop(0, 'rgba(255,224,120,.62)');
    g.addColorStop(1, 'rgba(255,190,60,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(b.x, b.y, 150 * b.k, 0, TAU);
    ctx.fill();
    ctx.restore();
    if (s)
      F.drawSprite(ctx, 'bird' + (Math.floor(b.wing) % 8), b.x, b.y, 0.62 * b.k, {
        at: 'body',
        flip: b.face < 0,
        rot: F.clamp(b.vy / 900, -0.5, 0.5) * b.face,
        alpha: b.alpha
      });
  };

  // --------------------------------------------------------------------------------------- the mystery present
  F.mysteryPresent = function () {
    if (F.thing('gift2') || F.bird) return false;
    const m = ins.mat;
    F.world.present = true;
    F.audio.sfx('squeak');
    F.audio.sfx('rustle');
    const g = F.addThing('gift2', 'gift2', 'inside', 1400, m[1] - 4, { z: 232, size: 0.3 });
    F.run(
      (function* () {
        for (let t = 0; t < 1;) {
          t += (yield) * 3;
          g.size = F.lerp(0.3, 1, Math.min(1, t));
        }
      })()
    );
    F.toss(g, m[0], m[1], { time: 0.55, peak: 0.12, bounces: 1, sound: 'thunk', then() {} });
    F.run(
      (function* () {
        yield* wait(0.56);
        F.audio.sfx('thunk', { pan: 0.7 });
        E.puff('inside', m[0], m[1], 6);
        F.emit('present', g);
      })()
    );
    F.note('A mysterious present', 'drops on to the mat');
    return true;
  };

  // ------------------------------------------------------------------------------------------ returned objects
  F.returnObjects = function () {
    const l = F.lost();
    if (!l.length) return false;
    F.audio.sfx('gate', { vol: F.view.scene === 'outside' ? 0.7 : 0.3, pan: F.clamp((out.gate[0] - F.view.x) / 900, -1, 1) });
    l.forEach((t, i) => {
      const [x, y] = F.nearestGround('outside', out.gate[0] - 20 + i * 46, out.gate[1] + 12 + (i % 2) * 26);
      Object.assign(t, { thrown: false, hidden: false, by: null, fly: null, scene: 'outside', x, y, z: 0, on: null });
    });
    F.note('The garden gate creaks', 'and back come: ' + l.map(F.nameOf).join(', '));
    return true;
  };

  // ------------------------------------------------------------------- house-keeping that depends on who goes where
  F.world = {};

  F.resetWorld = () => {
    F.world = { gateIn: F.rr(...F.settings.returnedObjectsEvery), presentIn: F.settings.mysteryPresentAfter };
  };

  F.on('door', ({ who, to }) => {
    if (to === 'inside') {
      const c = F.thing('cake');
      if (c && !F.story.on && (c.gone || c.dribble) && !c.by) {
        c.dribble = false;
        c.state = '';
        F.putOn(c, 'round', -70);
      }
      if (who.who === 'filbert' && !F.story.on) E.fireLit = false;
    } else if (who.who === 'filbert' && !F.story.on) {
      E.clean = 0;
    }
  });

  F.updateWorld = function (dt) {
    const W = F.world,
      all = F.cast.every(a => a.scene === 'inside' && a.alpha === 1);
    if (!F.story.on && !W.present && !F.thing('key') && !E.soot) {
      if (all) {
        W.presentIn -= dt;
        if (W.presentIn < 0 && !F.cast.some(a => a.act && (a.act.must || a.act.rank > 6))) F.mysteryPresent();
      }
    }
    if (F.lost().length && !F.inView('outside', out.gate[0], out.gate[1], 60)) {
      W.gateIn -= dt;
      if (W.gateIn < 0) {
        W.gateIn = F.rr(...F.settings.returnedObjectsEvery);
        F.returnObjects();
      }
    }
    if (E.crack && F.game.time - (E.crackAt || 0) > 75 && !F.inView('outside', out.window[0], out.window[1], 80)) {
      E.crack = 0;
      F.note('The window', 'has been mended');
    }
    if (W.cheeky && F.game.time - W.cheeky.t > 14) W.cheeky = null;
    if (W.scandal && F.game.time - W.scandal.t > 12) W.scandal = null;
    if (W.smash && F.game.time - W.smash.t > 14) W.smash = null;
    F.shake = Math.max(0, (F.shake || 0) - dt * 1.6);
  };

  // ------------------------------------------------------------------------- drawn with everything else, in depth order
  const base = E.items;

  E.items = function (scene, ctx) {
    const l = base(scene, ctx);
    if (scene === 'outside') l.push({ y: rug.base, draw: c => rug.draw(c) });
    if (F.bird && scene === 'inside') l.push({ y: 7e4, draw: c => F.drawBird(c, F.bird) });
    if (F.fish && F.fish.scene === scene)
      l.push({
        y: 5e4,
        draw: c => {
          const f = F.fish;
          F.drawSprite(c, 'fish', f.x, f.y, f.s, { pt: [F.art.sprites.fish.w * 0.5, F.art.sprites.fish.h * 0.5], rot: f.rot });
        }
      });
    if (F.line && F.line.scene === scene) l.push({ y: 4e4, draw: c => fishingLine(c, F.line) });
    if (scene === 'outside') butterflies(l);
    return l;
  };

  function fishingLine(ctx, l) {
    const [x, y] = F.rodTip(l.a);
    ctx.strokeStyle = 'rgba(255,255,255,.85)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    if (l.hang) {
      ctx.quadraticCurveTo(x + 30, y + 10, x + 46, y + l.hang);
      ctx.stroke();
      return;
    }
    const by = l.y + Math.sin(F.game.time * 2.2) * 1.6 + l.dip * 7;
    ctx.quadraticCurveTo((x + l.x) / 2, Math.max(y, by) - 6, l.x, by - 8);
    ctx.stroke();
    ctx.save();
    if (l.k >= 1) {
      ctx.beginPath();
      ctx.rect(l.x - 20, l.y - 40, 40, 44);
      ctx.clip();
    }
    ctx.fillStyle = '#e23b2e';
    ctx.beginPath();
    ctx.ellipse(l.x, by - 5, 4.2, 6, 0, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.ellipse(l.x, by - 5, 4.2, 6, 0, 0, Math.PI);
    ctx.fill();
    ctx.restore();
  }

  // a couple of butterflies, for the look of the thing
  const flies = [0, 1, 2].map(i => ({ s: i * 2.1, x: 700 + i * 520, y: 860 - i * 70 }));

  function butterflies(list) {
    const t = F.game.time;
    flies.forEach((b, i) => {
      const x = b.x + Math.sin(t * 0.21 + b.s) * 300 + Math.sin(t * 0.9 + b.s) * 46,
        y = b.y + Math.sin(t * 0.33 + b.s * 2) * 110 + Math.sin(t * 2.3 + b.s) * 16,
        dx = Math.cos(t * 0.21 + b.s);
      if (!F.inView('outside', x, y, 40)) return;
      list.push({
        y: y + 60,
        draw: c =>
          F.drawSprite(c, 'butterfly', x, y, 0.21 + 0.025 * i, {
            pt: [65, 42],
            sx: 0.25 + 0.75 * Math.abs(Math.sin(t * 11 + i)),
            rot: 0.35 * dx
          })
      });
    });
  }
})();
