/* What each action in the cue table looks like. Every act is a list of steps; "yield* D.something" means
   "do this step, then carry on". a = the character, c = the cue he is acting on (c.thing, c.actor or c.place). */
'use strict';
(function () {
  const F = FIG,
    D = F.do,
    E = F.effects,
    X = (F.acts = {});
  const S = (a, id) => F.scenes[a.scene].spots[id],
    place = (scene, id) => F.scenes[scene].spots[id],
    mark = id => F.scenes.inside.marks[id] || F.scenes.outside.marks[id],
    out = id => F.scenes.outside.marks[id];
  const others = a => F.cast.filter(b => b !== a),
    together = a => others(a).filter(b => b.scene === a.scene && b.onScreen()),
    sees = (b, x) => (x - b.x) * b.face > 0;
  F.sees = sees;
  F.together = together;

  const spotOf = (a, id) => {
    const s = S(a, id);
    return { x: s.look[0], y: s.look[1], scene: a.scene };
  };

  /** World position of some part of a held object, e.g. the spout of the watering can. */
  F.heldPoint = function (a, part) {
    const t = a.carry;
    if (!t) return a.handAt();
    const k = F.KIND[t.kind],
      s = F.art.sprites[k.held || k.sprite],
      g = s && s.pts && s.pts[k.at],
      p = s && s.pts && s.pts[part];
    const [hx, hy] = a.handAt();
    if (!g || !p) return [hx, hy];
    const q = (k.w / s.w) * a.fh,
      r = ((a.want.holdRot || 0) * Math.PI) / 180,
      x = (p[0] - g[0]) * q,
      y = (p[1] - g[1]) * q;
    return [hx + a.turn * (x * Math.cos(r) - y * Math.sin(r)), hy + x * Math.sin(r) + y * Math.cos(r)];
  };

  const MOUTH = { filbert: [0.22, -0.01], clyde: [0.34, -0.05], drizzle: [0.5, 0.05] };

  // ---------------------------------------------------------------------- objects flying through the air
  /** Send a thing through the air. o: time, peak (Filbert-heights), z (landing height), spin, bounces, then() */
  F.toss = (t, x, y, o) => {
    o = o || {};
    t.on = null;
    t.over = 0;
    t.fly = Object.assign(
      { x0: t.x, y0: t.y, z0: t.z || 0, x1: x, y1: y, z1: o.z || 0, k: 0, time: 0.6, peak: 0.3, spin: 0, bounces: 0 },
      o
    );
    return t.fly;
  };

  F.updateThings = function (dt) {
    for (const id in F.things) {
      const t = F.things[id],
        f = t.fly;
      if (!f || t.by) {
        if (t.by) t.fly = null;
        continue;
      }
      f.k = Math.min(1, f.k + dt / f.time);
      const k = f.k,
        fh = F.fhAt(t.scene, t.y);
      t.x = F.lerp(f.x0, f.x1, k);
      t.y = F.lerp(f.y0, f.y1, k);
      t.z = F.lerp(f.z0, f.z1, k);
      t.hop = 4 * k * (1 - k) * f.peak * fh;
      t.rot = (t.rot || 0) + f.spin * dt;
      if (k >= 1) {
        t.hop = 0;
        t.z = f.z1;
        if (f.bounces > 0 && f.peak > 0.02) {
          const v = F.view.scene === t.scene ? 0.5 : 0;
          if (f.sound !== '') F.audio.sfx(f.sound || 'bounce', { vol: v * f.peak * 4 });
          const dx = (f.x1 - f.x0) * 0.35,
            dy = (f.y1 - f.y0) * 0.35,
            [nx, ny] = F.canStand(t.scene, f.x1 + dx, f.y1 + dy) ? [f.x1 + dx, f.y1 + dy] : [f.x1, f.y1];
          t.fly = Object.assign({}, f, {
            x0: f.x1,
            y0: f.y1,
            x1: nx,
            y1: ny,
            z0: f.z1,
            k: 0,
            peak: f.peak * 0.42,
            bounces: f.bounces - 1,
            time: f.time * 0.62
          });
        } else {
          t.fly = null;
          if (!F.KIND[t.kind].centre) t.rot = 0;
          if (f.then) f.then();
        }
      }
    }
  };

  const lost = (F.lost = () => Object.values(F.things).filter(t => t.thrown));

  F.overWall = t => {
    t.thrown = true;
    t.hidden = true;
    t.fly = null;
    t.scene = 'outside';
    t.x = out('gate')[0];
    t.y = out('gate')[1];
    F.note(F.nameOf(t), 'has gone over the wall');
  };

  // ---------------------------------------------------------------------- general steps
  /** Walk up to a cue, without using it yet. */
  D.approach = function* (a, c) {
    if (c.place) {
      const p = c.place,
        s = p.spot;
      if (a.scene !== p.scene) yield* D.through(a);
      if (a.seat === s) return;
      yield* D.walk(a, s.stand[0], s.stand[1]);
      yield* D.face(a, s.look[0]);
    } else if (c.actor && c.actor.scene) yield* D.beside(a, c.actor, 0.95);
    else if (c.thing && c.thing.by) yield* D.beside(a, c.thing.by, 0.8);
    else if (c.thing) yield* D.beside(a, c.thing);
  };

  D.toBin = function* (a) {
    // everything unwanted ends up under the sink
    const act = a.act;
    if (act) act.must = true;
    if (a.scene !== 'inside') yield* D.through(a);
    const b = F.scenes.inside.marks.bin;
    yield* D.walk(a, b[0], b[1]);
    a.face = -1;
    a.reach(0.12, 0.3);
    yield* D.wait(a, 0.5);
    const t = a.carry;
    if (t) {
      a.carry = null;
      t.by = null;
      if (t.kind === 'cake') {
        t.gone = true;
        t.dribble = false;
      } else F.removeThing(t);
    }
    a.sfx('put');
    a.relax();
    yield* D.wait(a, 0.35);
    if (act) act.must = false;
  };

  D.place = function* (a, table, dx, dy) {
    const t = a.carry;
    if (!t) return;
    yield* D.beside(a, F.tableStand(table, dx));
    a.reach(0.38);
    yield* D.wait(a, 0.38);
    if (a.carry === t) {
      F.putOn(t, table, dx, dy);
      a.sfx(F.KIND[t.kind].drop || 'put');
    }
    a.relax();
    yield* D.wait(a, 0.2);
  };

  F.tableStand = (table, dx) => {
    const b = F.tables[table];
    return { scene: b.scene, x: b.x + (dx || 0), y: b.y, on: table };
  };

  /** Tip whatever is being held so that it pours at (x,y). */
  D.pour = function* (a, secs, kind, target) {
    a.set({ hand: [0.27, -0.01], far: null, holdRot: kind === 'teapot' ? 36 : 30, head: 8 });
    yield* D.wait(a, 0.35);
    a.sfx(kind === 'can' ? 'sprinkle' : 'pour');
    let t = secs,
      n = 0;
    while (t > 0) {
      const dt = yield;
      t -= dt;
      n += dt;
      if (n > 0.035) {
        n = 0;
        const [x, y] = F.heldPoint(a, 'spout');
        E.drops(
          a.scene,
          x,
          y,
          a.turn * (kind === 'can' ? 70 : 24),
          kind === 'can' ? 10 : 30,
          kind === 'can' ? 3 : 2,
          a.y + 40,
          kind === 'teapot' ? '176,98,38' : null
        );
      }
      if (target) target(t);
    }
    a.set({ holdRot: 0, hand: undefined, head: 0 });
    delete a.want.holdRot;
    yield* D.wait(a, 0.3);
  };

  const sitDown = function* (a) {
      // plonk himself on the ground
      a.set({ sit: true });
      yield* D.tween(a, 0.28, k => {
        a.hopY = F.lerp(0, (a.hip - 0.1) * a.fh, F.smooth(k));
      });
    },
    standUp = function* (a) {
      a.set({ sit: false });
      yield* D.tween(a, 0.24, k => {
        a.hopY = F.lerp((a.hip - 0.1) * a.fh, 0, F.smooth(k));
      });
      a.hopY = 0;
    };
  D.sitDown = sitDown;
  D.standUp = standUp;
  const giggle = a => a.say(a.who === 'drizzle' ? 'sigh' : a.who === 'clyde' ? 'giggle' : 'happy');

  // ====================================================================== OBJECTS
  X['Pick Up'] = function* (a, c) {
    if (!(yield* D.pickUp(a, c.thing))) return;
    a.carryLeft = F.rr(...F.settings.carrySeconds);
    a.look = null;
    yield* D.wait(a, 0.5);
  };

  X['Put Down'] = function* (a) {
    yield* D.putDown(a);
  };

  X.Play = function* (a, c) {
    if (!(yield* D.pickUp(a, c.thing))) return;
    const t = c.thing,
      sour = a.who === 'drizzle',
      name = 'accordion-' + a.who;
    a.carryLeft = 12;
    yield* D.wait(a, 0.2);
    a.playing = { sour };
    F.emit('playing', a);
    if (a.heard()) F.audio.music(name, { fade: 0.5, fadeIn: 0.05, vol: sour ? 0.75 : 0.8 });
    let n = 0,
      k = 0;
    const len = F.rr(11, 15.5);
    try {
      for (let s = 0; s < len;) {
        const dt = yield;
        s += dt;
        k += dt;
        n += dt;
        const q = Math.sin(k * (sour ? 5 + Math.sin(k * 1.7) : 6.5));
        t.sx = 1 + 0.22 * q;
        a.set({
          hand: [0.19 - 0.02 * q, 0.19 + 0.015 * q],
          far: [0.32 + 0.045 * q, 0.21],
          lean: 4 * Math.sin(k * 3.2),
          tilt: sour ? 10 * Math.sin(k * 2.2) : 5 * Math.sin(k * 3.2),
          lid: sour || Math.sin(k * 0.9) > 0.3 ? 1 : 0,
          head: sour ? -14 : -4
        });
        if (n > (sour ? 0.28 : 0.42)) {
          n = 0;
          E.note(a, sour);
        }
      }
    } finally {
      a.playing = null;
      t.sx = 1;
      if (F.audio.musicPlaying() === name) F.audio.stopMusic(0.5);
      delete a.want.lid;
    }
    a.relax();
    yield* D.lookOut(a, 0.5);
    giggle(a);
    yield* D.wait(a, 0.4);
  };

  X.Dance = function* (a, c) {
    const p = c.actor;
    try {
      if (F.paces(a.scene, a.x, a.y, p.x, p.y) > 3.2) yield* D.beside(a, p, 1.7);
      a.look = p;
      let s = 1;
      if (a.who !== 'drizzle') a.say('happy');
      while (p.playing && !p.playing.sour) {
        s = -s;
        if (F.chance(0.16)) {
          for (let i = 0; i < 4; i++) {
            a.face = -a.face;
            a.set(F.ARMS_UP);
            yield* D.jump(a, 0.05, 0.2);
          }
        } else {
          a.set({
            hand: s > 0 ? [0.02, -0.22] : [0.22, 0.1],
            far: s > 0 ? [0.26, 0.06] : [0.2, -0.18],
            lean: 7 * s,
            tilt: -8 * s,
            tail: 9 * s,
            ears: 14 * s
          });
          yield* D.jump(a, a.who === 'drizzle' ? 0.05 : 0.1, 0.26);
          yield* D.wait(a, 0.19);
        }
      }
    } finally {
      a.hopY = 0;
    }
    a.relax();
    a.look = p;
    yield* D.wait(a, 0.3);
  };

  X['Hurry Away'] = function* (a, c) {
    // Drizzle's playing is more than anybody can stand
    const p = c.actor;
    a.set({ hand: [0.02, -0.12], far: [0.16, -0.12], lid: 1, tilt: 8 });
    a.say(a.who === 'clyde' ? 'cross' : 'ow');
    yield* D.wait(a, 0.45);
    delete a.want.lid;
    let best = null,
      bd = -1;
    for (const q of F.scenes[a.scene].places) {
      const d = F.dist(q[0], q[1], p.x, p.y) - F.dist(q[0], q[1], a.x, a.y) * 0.25;
      if (d > bd) {
        bd = d;
        best = q;
      }
    }
    a.set({ hand: [0.04, -0.12], far: [0.16, -0.12] });
    yield* D.walk(a, best[0], best[1], { run: true, stop: () => !p.playing });
    a.relax();
    a.look = p;
    yield* D.until(a, () => !p.playing, 14);
    a.say('sigh');
    yield* D.wait(a, 0.5);
  };

  X.Eat = function* (a, c) {
    const cake = c.thing;
    yield* D.beside(a, cake);
    if (cake.gone || cake.by) return;
    a.look = cake;
    a.reach(0.4);
    yield* D.wait(a, 0.45);
    cake.state = 'cut';
    cake.cutAt = F.game.time;
    cake.cutBy = a;
    a.sfx('put', 0.5);
    const f = F.who('filbert');
    if (f !== a && f.scene === a.scene && !sees(f, cake.x)) F.world.cheeky = { by: a, t: F.game.time };
    const m = MOUTH[a.who],
      prop = { sprite: 'cakeslice', w: 0.19, pt: [105, 100], over: true };
    if (a.carry) a.set({ stowed: true });
    a.set({ lean: 0, crouch: 0, head: 0, hand: [0.24, 0.1], prop });
    a.look = null;
    yield* D.wait(a, 0.4);
    for (let i = 0; i < 4; i++) {
      a.set({ hand: [m[0], m[1] + 0.06], head: 8, tilt: i % 2 ? 3 : -3 });
      yield* D.wait(a, 0.28);
      a.sfx('munch', 0.7);
      prop.w = 0.19 - 0.035 * (i + 1);
      E.chips(a.scene, a.x + a.face * a.fh * 0.24, a.y - a.fh * 0.55, 3, ['#f3d28a', '#fff', '#c22']);
      for (let j = 0; j < 4; j++) {
        a.set({ mouth: j % 2 ? 0.1 : 0.45 });
        yield* D.wait(a, 0.12);
      }
    }
    a.set({ prop: null, hand: undefined, stowed: false });
    delete a.want.mouth;
    a.say('yum');
    yield* D.wait(a, 0.8);
    if (cake.cutBy === a) cake.state = '';
  };

  X['Look At'] = function* (a, c) {
    // Filbert is sure that cake was bigger a moment ago
    const cake = c.thing,
      sly = F.world.cheeky;
    F.world.cheeky = null;
    yield* D.face(a, cake.x);
    if (F.paces(a.scene, a.x, a.y, cake.x, cake.y) > 1.6) yield* D.beside(a, cake, 0.7);
    a.look = cake;
    a.set({ head: 6 });
    yield* D.wait(a, 0.9);
    a.look = null;
    a.set({ head: 0 });
    yield* D.wait(a, 0.35);
    a.look = cake;
    a.set({ head: 10, lean: 9 });
    a.say('ask');
    yield* D.wait(a, 1.2);
    a.set({ lean: 0, head: 0 });
    const list = together(a);
    if (sly && list.includes(sly.by)) list.sort((p, q) => (q === sly.by) - (p === sly.by));
    for (const b of list.slice(0, 2)) {
      yield* D.face(a, b.x);
      a.look = b;
      yield* D.wait(a, 0.9);
      if (sly && b === sly.by && !b.act) b.start('Look innocent', X.Innocent(b), { rank: 3 });
    }
    if (list.length) a.say('no');
    yield* D.wait(a, 0.6);
  };

  X.Innocent = function* (a) {
    a.look = null;
    a.set({ head: -18, far: null });
    a.face = -a.face;
    yield* D.wait(a, 0.5);
    a.say(a.who === 'clyde' ? 'hello' : 'sigh');
    yield* D.wait(a, 1.1);
  };

  X.Dribble = function* (a, c) {
    const cake = c.thing;
    yield* D.beside(a, cake);
    if (cake.gone || cake.by) return;
    a.look = null;
    a.set({ lean: 24, head: 22, tilt: 4 });
    yield* D.wait(a, 0.9);
    let drop = 0;
    a.sfx('drip2');
    const x = a.x + a.face * a.fh * 0.62;
    for (let i = 0; i < 5; i++) {
      E.drops(a.scene, x, a.y - a.fh * 0.5, 0, 10, 1, cake.y + 9, '176,204,96');
      drop++;
      yield* D.wait(a, 0.13);
    }
    cake.dribble = true;
    a.sfx('drip');
    yield* D.wait(a, 0.3);
    a.relax();
    F.world.scandal = { by: a, t: F.game.time, cake };
    a.set({ back: true });
    yield* D.wait(a, 0.8);
    a.set({ back: false });
    yield* D.wait(a, 0.6);
    delete a.want.back;
    a.say('sigh');
    a.set({ head: 14, tilt: 8 });
    yield* D.wait(a, 1.2);
  };

  X.Stare = function* (a, c) {
    a.look = c.actor;
    yield* D.face(a, c.actor.x);
    a.set({ tilt: 5 });
    yield* D.wait(a, 0.3);
    a.say(a.who === 'clyde' ? 'cross' : 'gasp');
    yield* D.wait(a, F.rr(1.8, 2.8));
  };

  X['cake:Clear Away'] = function* (a, c) {
    const cake = c.thing;
    if (F.world.scandal) {
      a.look = F.world.scandal.by;
      yield* D.face(a, a.look.x);
      a.say('gasp');
      yield* D.wait(a, 0.8);
      a.look = null;
      F.world.scandal = null;
    }
    if (!(yield* D.pickUp(a, cake))) return;
    a.say('no');
    yield* D.toBin(a);
    a.sfx('pat');
    a.say('sigh');
    yield* D.wait(a, 0.6);
  };

  // --- dustpan and brush
  const sweeps = function* (a, n, each) {
    const b = { sprite: 'handbrush', w: 0.27, at: 'grip', dy: 0.02 };
    for (let i = 0; i < n; i++) {
      a.set({ lean: 32, crouch: 0.8, head: 10, stowed: true, prop: b, hand: [0.34, 0.34] });
      yield* D.wait(a, 0.2);
      a.sfx('sweep');
      a.set({ hand: [0.18, 0.36] });
      E.puff(a.scene, a.x + a.face * a.fh * 0.42, a.y - 4, 2, each && each.dust);
      if (each) each.f(i);
      yield* D.wait(a, 0.24);
    }
    a.set({ prop: null, stowed: false });
  };

  D.sweeps = sweeps;

  X['Sweep Up'] = function* (a, c) {
    let pan = F.thing('dustpan');
    if (!pan) return;
    if (pan.scene !== 'inside' && !pan.by) F.goHome(pan);
    if (!(yield* D.pickUp(a, pan))) return;
    const h = place('inside', 'fireplace').stand;
    if (a.scene !== 'inside') yield* D.through(a);
    yield* D.walk(a, h[0] - 24, h[1] + 8);
    a.face = -1;
    const s0 = E.soot;
    let shown = false;
    yield* sweeps(a, 8, {
      dust: '40,38,42',
      f: i => {
        E.soot = s0 * (1 - (i + 1) / 8);
        if (i === 4 && s0 > 0 && F.world.keyInSoot) {
          F.world.keyInSoot = false;
          shown = true;
          F.addThing('key', 'key', 'inside', 306, 816);
          F.audio.sfx('sparkle', { vol: a.heard() });
          E.burst('inside', 306, 800, 16, 0.5);
          F.emit('key');
        }
      }
    });
    E.soot = 0;
    a.relax();
    if (shown) {
      const k = F.thing('key');
      a.look = k;
      a.say('gasp');
      a.set({ squash: 1.04 });
      yield* D.jump(a, 0.07, 0.25);
      a.set({ squash: 1 });
      yield* D.wait(a, 1.2);
      const cl = F.who('clyde');
      if (cl.scene === a.scene) {
        yield* D.face(a, cl.x);
        a.look = cl;
        a.say('ask');
        yield* D.wait(a, 1.1);
      }
    }
    a.carryLeft = 6;
  };

  X['dustpan:Clear Away'] = function* (a, c) {
    if (!(yield* D.pickUp(a, c.thing))) return;
    yield* tidyHome(a, c.thing);
  };

  X['Clear Up'] = function* (a, c) {
    const t = c.thing;
    if (!(yield* D.pickUp(a, t))) return;
    if (t.kind === 'newspaper') {
      a.set({ hand: [0.24, 0.1], far: [0.36, 0.1] });
      a.sfx('paper');
      yield* D.wait(a, 0.5);
      t.state = '';
      a.sfx('brush');
      yield* D.wait(a, 0.4);
    }
    yield* tidyHome(a, t);
  };

  const tidyHome = function* (a, t) {
    const h = t.home;
    if (a.act) a.act.must = true;
    try {
      if (a.scene !== h.scene) yield* D.through(a);
      yield* D.beside(a, { x: h.x, y: h.y, scene: h.scene }, 0.3);
      a.reach(0.04);
      yield* D.wait(a, 0.38);
      if (a.carry === t) {
        a.carry = null;
        F.goHome(t);
        a.sfx('put');
      }
      a.relax();
      a.set({ far: [0.2, 0.1], hand: [0.16, 0.1] });
      a.sfx('pat');
      yield* D.wait(a, 0.16);
      a.sfx('pat');
      yield* D.wait(a, 0.2);
      a.relax();
    } finally {
      if (a.act) a.act.must = false;
    }
  };

  D.tidyHome = tidyHome;

  X['Clean Path'] = function* (a, c) {
    // backwards, so that he never sees the footprints he is leaving
    if (!(yield* D.pickUp(a, c.thing))) return;
    const dir = F.canStand(a.scene, a.x - a.fh * 3, a.y) ? -1 : 1;
    for (let i = 0; i < 6; i++) {
      a.face = -dir;
      const x = a.x + dir * a.fh * 0.55;
      if (!F.canStand(a.scene, x, a.y)) break;
      E.track(a.scene, a.x - dir * 8, a.y + 3, dir > 0);
      yield* sweeps(a, 2, { dust: '214,190,120', f() {} });
      yield* D.walk(a, x, a.y, { backwards: true, keepFace: true, slow: true, exact: true });
      E.track(a.scene, a.x, a.y - 4, dir > 0);
    }
    a.relax();
    a.say('sigh');
    yield* D.lookOut(a, 0.8);
    a.carryLeft = 5;
  };

  // --- fishing rod
  X['Go Fishing'] = function* (a, c) {
    const rod = c.thing && c.thing.kind === 'rod' ? c.thing : F.thing('rod');
    if (!rod) return;
    if (!(yield* D.pickUp(a, rod))) return;
    if (a.scene !== 'outside') yield* D.through(a);
    a.carryLeft = 20;
    const p = place('outside', 'pond'),
      taken = others(a).some(b => b.scene === 'outside' && F.dist(b.x, b.y, p.stand[0], p.stand[1]) < 60 && !b.moving);
    yield* D.walk(a, p.stand[0] - 6, p.stand[1] + (taken ? 60 : 0));
    a.face = -1;
    yield* D.wait(a, 0.2);
    const line = { scene: 'outside', a, k: 0, x: 0, y: 0, dip: 0 },
      tx = 640 + F.rr(-40, 40),
      ty = 1074 + F.rr(-16, 24);
    try {
      a.set({ rod: { x: -0.3, y: -0.95 }, lean: -8 });
      yield* D.wait(a, 0.4);
      a.sfx('throw');
      a.sfx('reel');
      a.set({ rod: { x: 0.72, y: -0.62, b: 0.4 }, lean: 6 });
      F.line = line;
      yield* D.tween(a, 0.5, k => {
        const [x, y] = F.rodTip(a);
        line.x = F.lerp(x, tx, k);
        line.y = F.lerp(y, ty, k) - F.hump(k) * 60;
        line.k = k;
      });
      a.sfx('plop');
      E.ring('outside', tx, ty);
      a.set({ lean: 0, rod: { x: 0.7, y: -0.66, b: 0.1 } });
      a.noShadow = false;
      yield* sitDown(a);
      a.look = () => [line.x, line.y];
      let t = F.rr(6, 10),
        n = 1.6;
      while (t > 0) {
        const dt = yield;
        t -= dt;
        if ((n -= dt) < 0) {
          n = F.rr(1.4, 3);
          if (F.chance(0.5)) {
            line.dip = 1;
            a.sfx('drip');
            E.ring('outside', line.x, line.y, 12);
          } else if (F.chance(0.4)) a.say('happy');
        }
        line.dip = Math.max(0, line.dip - dt * 2);
      }
      if (a.act) a.act.must = true;
      for (let i = 0; i < 3; i++) {
        line.dip = 1.6;
        a.sfx('plop');
        E.ring('outside', line.x, line.y, 18);
        a.set({ rod: { x: 0.66, y: -0.52, b: 1.2 } });
        yield* D.wait(a, 0.22);
        a.set({ rod: { x: 0.6, y: -0.76, b: 0.9 } });
        yield* D.wait(a, 0.2);
      }
      a.say('gasp');
      yield* fishLeap(a, tx, ty);
      F.line = null;
      a.hopY = 0;
      a.set({ sit: false, rod: undefined });
      yield* D.fall(a, -1, 0.9);
      for (let i = 0; i < 6; i++) E.drops('outside', a.x + F.rr(-20, 20), a.y - a.fh * 0.6, 0, 0, 2, a.y + 30);
      a.look = null;
      a.say(a.who === 'filbert' ? 'splutter' : a.who === 'clyde' ? 'cross' : 'sigh');
      yield* D.lookOut(a, 1.1);
    } finally {
      F.line = null;
      F.fish = null;
      a.hopY = 0;
      delete a.want.rod;
      if (a.act) a.act.must = false;
    }
  };

  const fishLeap = function* (a, x, y) {
    // up it comes, slap, and back it goes
    const f = (F.fish = { scene: 'outside', x, y, rot: -0.4, s: (1.05 * a.fh) / 160, depth: 1200, flip: false }),
      hx = a.x + a.face * a.fh * 0.34,
      hy = a.y - a.fh * 0.62;
    a.sfx('bigSplash');
    E.splash('outside', x, y, 34, 1.1);
    E.ring('outside', x, y, 40);
    yield* D.tween(a, 0.55, k => {
      f.x = F.lerp(x, hx, k);
      f.y = F.lerp(y, hy, k) - F.hump(k) * a.fh * 0.75;
      f.rot = F.lerp(-0.5, 2.2, k);
    });
    a.sfx('slap');
    E.splash('outside', hx, hy, 12, 0.5);
    a.set({ lean: -16, head: -20, lid: 1 });
    yield* D.wait(a, 0.07);
    a.back = D.tween(a, 0.6, k => {
      f.x = F.lerp(hx, x - 60, k);
      f.y = F.lerp(hy, y + 10, k) - F.hump(k) * a.fh * 0.7;
      f.rot = F.lerp(2.2, 5.6, k);
    });
    yield* a.back;
    F.fish = null;
    a.sfx('bigSplash', 0.7);
    E.splash('outside', x - 60, y + 10, 26, 0.9);
    E.ring('outside', x - 60, y + 10, 40);
    delete a.want.lid;
    a.set({ lean: 0, head: 0 });
  };

  D.fishLeap = fishLeap;

  F.rodTip = function (a) {
    const r = a.want.rod || { x: 0.34, y: -1.02 },
      [hx, hy] = a.handAt();
    return [hx + a.turn * a.fh * r.x, hy + a.fh * r.y];
  };

  X.Fish = function* (a, c) {
    const rod = F.thing('rod');
    if (!rod || rod.hidden) {
      yield* D.shrug(a);
      return;
    }
    yield* X['Go Fishing'](a, { thing: rod });
  };

  // --- football: one act per player, all sharing the same ball. Boredom works as set out in the design notes.
  X['Play Football'] = function* (a, c) {
    const ball = F.thing('football');
    if (!ball) return;
    if (ball.by && ball.by !== a) {
      const h = ball.by;
      yield* D.beside(a, h, 1.4);
      if (h.carry === ball) F.letGo(h, h.x + h.face * h.fh * 0.3, h.y + 4);
    }
    if (a.carry === ball) yield* D.putDown(a);
    else if (a.carry) yield* D.putDown(a);
    if (a.scene !== 'outside') yield* D.through(a);
    const match = (F.match = F.match || { players: new Set(), last: F.game.time, kicker: null });
    match.players.add(a);
    a.fed = 0;
    const limit = 7 + F.settings.attention[a.who],
      t0 = F.game.time,
      tired = () => (F.game.time - t0) / 6;
    let idle = 0;
    try {
      while (a.fed + tired() < limit && !ball.thrown && F.things.football) {
        const mates = [...match.players].filter(b => b !== a && b.scene === a.scene);
        idle = F.game.time - match.last;
        if (ball.by && ball.by !== a) break;
        if (ball.fly) {
          a.look = ball;
          if (Math.abs(ball.x - a.x) > a.fh * 0.3) a.face = ball.x > a.x ? 1 : -1;
          yield;
          continue;
        }
        const d = F.paces(a.scene, a.x, a.y, ball.x, ball.y),
          nearest = mates.every(b => F.paces(b.scene, b.x, b.y, ball.x, ball.y) >= d - 0.01);
        if (!nearest && idle < 10) {
          a.look = ball;
          a.fed += 0;
          yield* D.wait(a, 0.2);
          if (idle > 9.7) a.fed += 3;
          continue;
        }
        // choose somewhere to kick it: another player, or a wall, a tree - or something breakable
        let goal = null,
          kind = 'mate';
        if (mates.length) {
          const m = match.kicker && mates.includes(match.kicker) && F.chance(0.6) ? match.kicker : F.pick(mates);
          goal = [m.x + (m.x > ball.x ? -1 : 1) * m.fh * 0.3, m.y + 3];
          goal.mate = m;
        } else {
          const g = F.goalFor(a, ball);
          goal = g.at;
          kind = g.kind;
        }
        const side = goal[0] > ball.x ? -1 : 1,
          kx = ball.x + side * a.fh * 0.3;
        let [sx, sy] = F.canStand(a.scene, kx, ball.y - 2) ? [kx, ball.y - 2] : F.nearestGround(a.scene, kx, ball.y - 2);
        if (F.dist(a.x, a.y, sx, sy) > 5) yield* D.walk(a, sx, sy, { run: d > 3, exact: true, stop: () => ball.fly || ball.by });
        if (ball.fly || ball.by) continue;
        a.face = -side;
        a.look = goal.mate || null;
        yield* D.wait(a, F.rr(0.2, 0.7));
        if (ball.fly || ball.by) continue;
        a.set({ lean: -9, swing: 26 });
        yield* D.wait(a, 0.16);
        a.set({ lean: 9, swing: -30 });
        a.sfx('kick');
        match.last = F.game.time;
        match.kicker = a;
        a.fed += 1;
        mates.forEach(b => {
          b.fed = (b.fed || 0) + (b === goal.mate ? -2 : 2);
        });
        F.kick(a, ball, goal, kind);
        yield* D.wait(a, 0.3);
        a.set({ lean: 0, swing: 0 });
        if (!mates.length) a.fed += 0.8;
      }
    } finally {
      match.players.delete(a);
      if (!match.players.size) F.match = null;
    }
    a.relax();
    if (!ball.thrown && F.chance(0.5)) giggle(a);
    yield* D.wait(a, 0.4);
  };

  F.goalFor = function (a, ball) {
    const W = F.scenes.outside,
      rug = F.rug,
      nearWall = F.inPoly(ball.x, ball.y, [
        [1500, 250],
        [2250, 380],
        [2250, 560],
        [1500, 520]
      ]);
    if (nearWall || a.kickAtWall) {
      if (a.who === 'clyde' && rug && !rug.off && F.dist(ball.x, ball.y, 2000, 400) < 330 && F.chance(0.5))
        return { at: [rug.x - 50, 330], kind: 'rug' };
      const x = F.clamp(ball.x + F.rr(20, 170), 1740, 2200);
      return { at: [x, F.lerp(262, 432, (x - 1700) / 500)], kind: F.chance(0.32) ? 'over' : 'wall' };
    }
    if (a.who === 'drizzle' && !E.crack && ball.x > 420 && ball.x < 1250 && ball.y < 1010 && F.chance(0.45))
      return { at: [W.marks.window[0], 846], kind: 'window' };
    return ball.x < 1150 ? { at: [662, 792], kind: 'tree' } : { at: [1330, 772], kind: 'tree' };
  };

  F.kick = function (a, ball, goal, kind) {
    const far = F.paces('outside', ball.x, ball.y, goal[0], goal[1]),
      time = F.clamp(0.34 + far * 0.085, 0.4, 1.25),
      dir = goal[0] > ball.x ? 1 : -1;
    ball.flip = false;
    const back = () => {
      const r = F.rr(0.55, 1.05),
        [x, y] = F.nearestGround(
          'outside',
          F.lerp(goal[0], a.x + a.face * a.fh * 0.3, r) + F.rr(-20, 20),
          F.lerp(goal[1], a.y + 4, r) + F.rr(-10, 14)
        );
      F.toss(ball, x, y, { time: 0.75, peak: 0.28, spin: -8 * dir, bounces: 2 });
    };
    if (kind === 'mate') F.toss(ball, goal[0], goal[1], { time, peak: F.rr(0.05, 0.42), spin: 9 * dir });
    else if (kind === 'over') {
      F.toss(ball, goal[0] + 60, goal[1] - 40, {
        time: 0.95,
        peak: 1.5,
        z: 170,
        spin: 9 * dir,
        then: () => {
          F.overWall(ball);
          F.audio.sfx('rustle', { vol: a.heard() * 0.8 });
          if (a.act) a.say(a.who === 'clyde' ? 'ow' : 'gasp');
        }
      });
    } else if (kind === 'rug')
      F.toss(ball, F.rug.x - 10, 300, {
        time: 0.7,
        peak: 0.5,
        z: 128,
        spin: 9 * dir,
        then: () => {
          F.rug.knock();
          back();
          a.say('giggle');
        }
      });
    else if (kind === 'window')
      F.toss(ball, goal[0], goal[1], {
        time: 0.6,
        peak: 0.5,
        z: 186,
        spin: 9 * dir,
        then: () => {
          E.crack = 1;
          E.crackAt = F.game.time;
          F.audio.sfx('smash', { vol: a.heard() });
          E.chips('outside', 812, 670, 26, ['#dff1ff', '#bcd8ee', '#fff'], 900);
          F.world.smash = { by: a, t: F.game.time };
          F.note(a, 'has broken the window!');
          const [x, y] = F.nearestGround('outside', goal[0] + 60, 884);
          ball.z = 0;
          ball.y = 850;
          F.toss(ball, x, y, { time: 0.5, peak: 0.4, spin: 4, bounces: 2 });
        }
      });
    else
      F.toss(ball, goal[0], goal[1], {
        time,
        peak: F.rr(0.15, 0.4),
        z: F.rr(10, 50),
        spin: 9 * dir,
        then: () => {
          F.audio.sfx('kick', { vol: a.heard() * 0.5 });
          E.puff('outside', goal[0], goal[1] - 20, 4);
          back();
        }
      });
  };

  X['Kick Football'] = function* (a, c) {
    const w = place('outside', 'wall').stand;
    yield* D.go(a, 'outside', w[0], w[1] + 60);
    a.kickAtWall = true;
    try {
      yield* X['Play Football'](a, c);
    } finally {
      a.kickAtWall = false;
    }
  };

  X.Paint = function* (a, c) {
    // daub whatever the cue is; or, starting from the paint can, go and find something
    const can = F.thing('paint');
    if (!can) return;
    if (a.carry !== can && !(yield* D.pickUp(a, can))) return;
    a.carryLeft = 14;
    let target = c.thing && c.thing !== can ? c.thing : null,
      col = F.pick(['#2f74d8', '#e0462f', '#f0b81e', '#9b4fd0', '#1fa38c']);
    if (!target && !(c.place && c.place.id === 'flowerbed')) {
      const ideas = [{ door: 1 }];
      if (a.who === 'drizzle') {
        ideas.push({ bed: 1 }, { bed: 1 });
        for (const id of ['football', 'newspaper']) {
          const t = F.thing(id);
          if (t && !t.by && !t.hidden && t.scene === a.scene && t.state !== 'crumpled') ideas.push({ thing: t });
        }
      }
      const i = F.pick(ideas);
      if (i.door) {
        yield* X['Paint Door'](a, c);
        return;
      }
      target = i.thing || null;
    }
    if (target) {
      yield* D.beside(a, target);
      a.look = target;
      yield* strokes(a, 4, col, 0.06);
      if (!target.by) target.tint = col;
      a.sfx('brush');
    } else {
      const s = place('outside', 'flowerbed');
      if (a.scene !== 'outside') yield* D.through(a);
      yield* D.walk(a, s.stand[0], s.stand[1]);
      a.face = 1;
      for (let i = 0; i < 6; i++) {
        yield* strokes(a, 1, col, 0.3);
        const n = F.pick(E.BED.map((_, k) => k));
        E.paint = E.paint || []; // somebody may have watered the flowers, which washes the paint off
        E.paint.push([n, F.chance(0.5) ? col : F.pick(['#2f74d8', '#40b0ff', '#7a4bd8', '#38b56b'])]);
      }
      if (E.paint && E.paint.length > 14) E.paint.splice(0, E.paint.length - 14);
    }
    a.relax();
    a.set({ lean: -8, tilt: 6 });
    yield* D.wait(a, 0.9);
    a.say(a.who === 'drizzle' ? 'yes' : 'happy');
    yield* D.lookOut(a, 0.8);
  };

  const strokes = function* (a, n, col, h) {
    const p = { sprite: 'paintbrush', w: 0.045, at: 'grip', rot: 60, over: true, paint: col, tipx: 0.15, tipy: -0.09 };
    for (let i = 0; i < n; i++) {
      const y = 0.16 + (0.3 - h) * 0.4;
      a.set({ hand: [0.28, y - 0.1], stowed: true, prop: p, lean: h < 0.15 ? 26 : 4, crouch: h < 0.15 ? 0.6 : 0 });
      yield* D.wait(a, 0.2);
      a.sfx('brush');
      a.set({ hand: [0.34, y + 0.08] });
      yield* D.wait(a, 0.22);
    }
    a.set({ stowed: false, prop: null });
  };

  X['Paint Door'] = function* (a, c) {
    const can = F.thing('paint');
    if (a.carry !== can && !(yield* D.pickUp(a, can))) return;
    const d = S(a, 'door');
    yield* D.walk(a, d.stand[0] - (a.scene === 'inside' ? 0 : 12), d.stand[1], { exact: true });
    a.face = 1;
    let next;
    do next = Math.floor(F.random() * F.DOOR_COLOURS.length);
    while (next === F.door.colour);
    F.door.next = next;
    const from = (F.door.mix = F.door.mix || 0);
    for (let i = 0; i < 7; i++) {
      yield* strokes(a, 1, F.DOOR_COLOURS[next][1], 0.55 - i * 0.06);
      F.door.mix = (i + 1) / 7;
    }
    F.door.colour = next;
    F.door.mix = 0;
    F.note(a, 'painted the door ' + F.DOOR_COLOURS[next][0]);
    a.relax();
    a.set({ lean: -10 });
    yield* D.wait(a, 0.8);
    giggle(a);
    yield* D.lookOut(a, 0.8);
    a.carryLeft = 5;
  };

  X.Slurp = function* (a, c) {
    if (!(yield* D.pickUp(a, c.thing))) return;
    a.look = null;
    a.set({ front: false });
    yield* D.wait(a, 0.3);
    a.set({ hand: [0.5, 0.17], head: 20, headOver: true, holdRot: -14 });
    yield* D.wait(a, 0.7);
    a.sfx('slurp');
    yield* D.wait(a, 0.8);
    a.st.splotch = 1;
    a.set({ headOver: false, hand: undefined, holdRot: undefined, head: -8 });
    yield* D.wait(a, 0.6);
    a.say('ask');
    a.set({ back: true });
    yield* D.wait(a, 0.8);
    a.set({ back: false });
    yield* D.wait(a, 0.6);
    a.set({ tilt: 10 });
    yield* D.lookOut(a, 0.8);
    yield* sneeze(a);
    a.st.splotch = 0;
    E.chips(a.scene, a.x + a.face * a.fh * 0.5, a.y - a.fh * 0.55, 18, ['#2f74d8', '#4b93f0'], 9e4);
    a.relax();
    a.say('sigh');
    yield* D.wait(a, 0.8);
  };

  const sneeze = function* (a, at) {
    a.set({ lean: -12, head: -24, lid: 1, mouth: 0.6 });
    a.say('sneeze');
    yield* D.wait(a, 0.62);
    a.set({ lean: 22, head: 20, mouth: 0.9 });
    if (at) at();
    a.set({ squash: 0.94 });
    yield* D.wait(a, 0.3);
    a.set({ lean: 0, head: 0, squash: 1, mouth: 0 });
    delete a.want.lid;
    delete a.want.mouth;
    yield* D.wait(a, 0.3);
  };

  D.sneeze = sneeze;

  X['Try To Bounce'] = function* (a, c) {
    const b = c.thing;
    if (!(yield* D.pickUp(a, b))) return;
    yield* D.toss1(a);
    yield* D.splat(a);
    a.look = b;
    yield* D.wait(a, 0.9);
    yield* D.shrug(a);
  };

  D.toss1 = function* (a) {
    const t = a.carry;
    if (!t) return;
    a.set({ hand: [0.2, 0.02], far: [0.3, 0.02] });
    a.sfx('throw', 0.7);
    t.up = 0;
    a.look = () => [a.x + a.face * a.fh * 0.3, a.y - a.fh * (0.7 + (t.up || 0))];
    yield* D.tween(a, 0.75, k => {
      t.up = 4 * k * (1 - k) * 0.75;
    });
    t.up = 0;
    a.sfx('pat');
    a.look = null;
    a.set({ hand: undefined, far: undefined });
    yield* D.wait(a, 0.35);
  };

  D.splat = function* (a) {
    const t = a.carry;
    if (!t) return;
    a.set({ hand: [0.24, 0.06], far: [0.32, 0.06] });
    yield* D.wait(a, 0.3);
    a.set({ hand: [0.26, 0.3], far: [0.34, 0.3], lean: 10 });
    const x = a.x + a.face * a.fh * 0.44,
      y = a.y + 4,
      z = a.fh * 0.3;
    a.carry = null;
    t.by = null;
    Object.assign(t, { scene: a.scene, x, y, z, fly: null });
    F.toss(t, x, y, {
      time: 0.16,
      peak: 0,
      then: () => {
        F.audio.sfx('splat', { vol: a.heard() });
        E.puff(a.scene, x, y, 6);
        t.squash = 1;
      }
    });
    yield* D.wait(a, 0.3);
    yield* D.tween(a, 0.5, k => {
      t.squash = 1 - F.easeOut(k);
    });
    t.squash = 0;
    a.relax();
  };

  // --- presents
  X.Unwrap = function* (a, c) {
    const g = c.thing;
    const seen = together(a);
    if (g.kind === 'gift2' && !g.known) {
      g.known = true;
      yield* D.face(a, g.x);
      a.look = g;
      yield* D.wait(a, 1.0);
      for (const b of seen.slice(0, 2)) {
        a.look = b;
        if (!sees(a, b.x)) a.face = -a.face;
        yield* D.wait(a, 0.7);
      }
      yield* D.face(a, g.x);
      a.look = g;
      yield* D.wait(a, 0.6);
    }
    if (!(yield* D.pickUp(a, g))) return;
    if (a.act) a.act.must = true;
    const m = F.scenes[a.scene];
    if (a.scene === 'inside') yield* D.walk(a, 1040, 800);
    if (seen[0]) yield* D.face(a, seen[0].x);
    yield* unwrapIt(a);
    if (g.kind === 'gift2') {
      if (a.act) a.act.must = false;
      F.magicBird(a);
      a.look = null;
      yield* D.surprise(a);
      a.say('gosh', 'Gosh!');
      yield* D.wait(a, 0.2);
    } else {
      const b = F.addThing('ball', 'ball', a.scene, a.x, a.y);
      F.hold(a, b);
      a.look = b;
      a.say('happy');
      yield* D.wait(a, 1);
    }
  };

  const unwrapIt = function* (a) {
    const g = a.carry;
    for (let i = 0; i < 6; i++) {
      a.set({ hand: [0.22 + (i % 2) * 0.05, 0.1], far: [0.32 + (i % 2) * 0.05, 0.1], tilt: i % 2 ? 7 : -5 });
      a.sfx('rustle');
      yield* D.wait(a, 0.13);
    }
    a.say('ask');
    yield* D.wait(a, 0.5);
    a.set({ tilt: 0 });
    a.sfx('paper');
    for (let i = 0; i < 5; i++) {
      a.set({ hand: [0.2 + (i % 2) * 0.05, 0.16], far: [0.36 - (i % 2) * 0.05, 0.16] });
      const [x, y] = a.handAt();
      E.chips(a.scene, x, y, 5, g.kind === 'gift2' ? ['#6b2fa0', '#8f4fd0', '#f0c030'] : ['#c5302f', '#f3d9a4', '#8c5a2b'], 9e4);
      yield* D.wait(a, 0.16);
    }
    F.removeThing(g);
    const n = g.kind === 'gift2' ? 'wrapping2' : 'wrapping';
    const [wx, wy] = F.nearestGround(a.scene, a.x - a.face * a.fh * 0.42, a.y + 12);
    F.addThing(n, 'wrapping', a.scene, a.x, a.y, { z: a.fh * 0.4, second: n === 'wrapping2' });
    F.toss(F.things[n], wx, wy, { time: 0.5, peak: 0.12, sound: '' });
    a.set({ hand: undefined, far: undefined });
  };

  D.unwrapIt = unwrapIt;
  X['gift2:Watch'] = X['gift:Watch'] = function* (a, c) {
    const g = c.thing;
    a.look = g.by || g;
    yield* D.face(a, g.by ? g.by.x : g.x);
    yield* D.wait(a, 1.1);
    const mates = together(a);
    if (mates.length) {
      a.look = F.pick(mates);
      yield* D.wait(a, 0.8);
    }
    let t = 0;
    while (F.things[g.id] && !g.gone) {
      a.look = g.by || g;
      const x = g.by ? g.by.x : g.x,
        f = F.who('filbert');
      if (Math.abs(x - a.x) > a.fh * 0.2 && !a.seat) a.face = x > a.x ? 1 : -1;
      const dt = yield;
      t = g.by === f || (f.act && f.act.name === 'Unwrap') ? 0 : t + dt;
      if (t > 12) {
        yield* D.shrug(a); // Filbert is not coming
        return;
      }
    }
  };

  X['wrapping:Clear Away'] = function* (a, c) {
    if (!(yield* D.pickUp(a, c.thing))) return;
    a.say('no');
    yield* D.toBin(a);
    a.sfx('pat');
    yield* D.wait(a, 0.4);
  };

  X['Take To Rug'] = function* (a, c) {
    const k = c.thing;
    if (!(yield* D.pickUp(a, k))) return;
    a.carryLeft = 60;
    const r = out('rugStand');
    yield* D.go(a, 'outside', r[0], r[1]);
    a.face = 1;
    a.look = F.rug.point;
    a.set({ hand: [0.26, -0.02] });
    yield* D.wait(a, 0.8);
    a.say('ask');
    yield* D.until(a, () => F.rug.saidIt, 7);
    yield* D.until(a, () => !F.rug.talking, 8);
    a.set({ hand: undefined });
    a.look = null;
    yield* D.lookOut(a, 0.7);
    yield* D.shrug(a);
    a.carryLeft = 12;
  };

  // --- newspaper, tea
  X.Read = function* (a, c) {
    const n = c.thing;
    if (a.seat !== place('inside', 'redchair')) {
      if (!(yield* D.pickUp(a, n))) return;
      if (!(yield* D.sit(a, 'redchair')) && !(yield* D.sit(a, 'greenchair'))) return;
    } else {
      a.set({ hand: [-0.1, 0.3], lean: -6 });
      yield* D.wait(a, 0.4);
      F.hold(a, n);
      a.sfx('paper');
      a.set({ lean: 0 });
    }
    yield* readIt(a, F.rr(7, 11));
    yield* throwPaper(a);
  };

  const paperProp = { sprite: 'newspaper_open', w: 0.6, pt: [40, 150], over: true, print: true };

  const readIt = function* (a, secs) {
    a.look = null;
    a.set({ stowed: true, prop: paperProp, hand: [0.27, 0.05], far: [0.42, 0.05], head: 10 });
    a.sfx('paper');
    let n = 2.4;
    for (let t = secs; t > 0;) {
      const dt = yield;
      t -= dt;
      if ((n -= dt) < 0) {
        n = F.rr(1.8, 3.4);
        if (F.chance(0.4)) {
          a.sfx('rustle');
          a.set({ hand: [0.3, 0.03] });
        } else if (F.chance(0.4)) a.say(F.pick(['yes', 'giggle', 'ask']));
        else a.set({ head: F.rr(4, 16) });
        a.set({ hand: [0.27, 0.05] });
      }
    }
  };

  const throwPaper = function* (a) {
    const n = a.carry;
    a.sfx('paper');
    a.set({ prop: null, stowed: false, hand: [0.24, 0.05], far: [0.3, 0.08] });
    if (n) n.state = 'crumpled';
    yield* D.wait(a, 0.4);
    if (n && a.carry === n) {
      const p = F.scenes.inside.marks.paper;
      a.set({ hand: [0.32, 0.1] });
      a.carry = null;
      n.by = null;
      Object.assign(n, { scene: a.scene, x: a.x + a.face * a.fh * 0.3, y: a.seat ? p[1] : a.y, z: a.fh * 0.45 });
      const [x, y] = a.seat ? [p[0] + 6, p[1] + 8] : F.nearestGround(a.scene, n.x + a.face * a.fh * 0.3, a.y + 6);
      F.toss(n, x, y, { time: 0.5, peak: 0.3, spin: 5, bounces: 1, sound: 'paper' });
      a.sfx('throw', 0.6);
    }
    a.relax(true);
    yield* D.wait(a, 0.4);
  };

  D.readIt = readIt;
  D.throwPaper = throwPaper;

  const lift = function* (a, cup) {
      // take the cup from the little table, sitting or standing
      if (a.seat) {
        const behind = (cup.x - a.x) * a.face < 0;
        if (behind) {
          a.set({ back: true, hand: [-0.3, 0.2], lean: -10 });
        } else a.set({ hand: [0.36, 0.26], lean: 12 });
        yield* D.wait(a, 0.5);
        if (cup.by && cup.by !== a) return false;
        F.hold(a, cup);
        a.sfx('cup');
        a.set({ back: false, hand: undefined, lean: 0 });
        delete a.want.back;
        yield* D.wait(a, 0.35);
        return true;
      }
      return yield* D.pickUp(a, cup);
    },
    setDown = function* (a, cup) {
      if (a.carry !== cup) return;
      if (a.seat) {
        const behind = (F.tables.tea.x - a.x) * a.face < 0;
        a.set(behind ? { back: true, hand: [-0.3, 0.2], lean: -10 } : { hand: [0.36, 0.26], lean: 12 });
        yield* D.wait(a, 0.4);
        F.putOn(cup, 'tea', 6);
        a.sfx('cup');
        delete a.want.back;
        a.relax(true);
        yield* D.wait(a, 0.25);
      } else yield* D.place(a, 'tea', 6);
    };
  D.liftCup = lift;
  D.setCup = setDown;

  const sip = function* (a, n) {
    const m = MOUTH[a.who];
    for (let i = 0; i < n; i++) {
      a.set({ hand: [m[0] + 0.02, m[1] + 0.02], head: -6, holdRot: -20 });
      yield* D.wait(a, 0.34);
      a.sfx('sip');
      yield* D.wait(a, 0.35);
      a.set({ hand: [0.2, 0.14], head: 0, holdRot: 0 });
      yield* D.wait(a, 0.45);
    }
    delete a.want.holdRot;
  };

  D.sip = sip;

  X.Drink = function* (a, c) {
    const cup = c.thing;
    if (a.who === 'clyde' && !a.seat && a.scene === 'inside') yield* D.sit(a, 'redchair');
    if (!(yield* lift(a, cup))) return;
    if (a.act) a.act.must = true;
    yield* sip(a, 3);
    cup.state = '';
    a.say('yum');
    yield* D.wait(a, 0.6);
    yield* setDown(a, cup);
  };

  X.Splutter = function* (a, c) {
    const cup = c.thing;
    if (a.who === 'clyde' && !a.seat && a.scene === 'inside') yield* D.sit(a, 'redchair');
    if (!(yield* lift(a, cup))) return;
    if (a.act) a.act.must = true;
    yield* sip(a, 1);
    a.set({ lid: 0, squash: 1.05 });
    yield* D.wait(a, 0.45);
    a.set({ lean: 14, mouth: 0.9, squash: 0.96 });
    a.say('splutter');
    const [x, y] = [a.x + a.face * a.fh * 0.36, a.y + a.hopY - a.fh * (a.seat ? 0.5 : 0.62)];
    for (let i = 0; i < 5; i++) {
      E.drops(a.scene, x, y, a.face * F.rr(120, 260), F.rr(-120, 20), 6, 9e4);
      yield* D.wait(a, 0.07);
    }
    cup.state = '';
    a.set({ lean: 0, squash: 1 });
    delete a.want.mouth;
    delete a.want.lid;
    a.look = cup;
    yield* D.wait(a, 0.8);
    a.say('cross');
    yield* setDown(a, cup);
  };

  X.Pour = function* (a, c) {
    const pot = c.thing,
      cup = F.thing('teacup');
    if (!cup) return;
    if (!(yield* D.pickUp(a, pot))) return;
    if (a.scene !== 'inside') yield* D.through(a);
    const s = F.tables.tea.standAt;
    yield* D.walk(a, s[0], s[1]);
    a.face = -1;
    a.look = cup;
    yield* D.pour(a, 1.3, 'teapot');
    if (!cup.by) {
      cup.state = 'full';
      E.steam('inside', cup.x, cup.y - cup.z - 24, 3, cup.y + 9);
    }
    a.relax();
    a.say('happy');
    yield* D.wait(a, 0.3);
    yield* D.place(a, 'round', 96);
  };

  X['can:Pour in Teacup'] = function* (a, c) {
    const can = c.thing,
      cup = F.thing('teacup');
    if (!cup) return;
    if (!(yield* D.pickUp(a, can))) return;
    const s = F.tables.tea.standAt;
    yield* D.walk(a, s[0] + 14, s[1]);
    a.face = -1;
    a.look = cup;
    yield* D.pour(a, 1.4, 'can');
    if (!cup.by) cup.state = 'tapwater';
    a.relax();
    a.say('yes');
    yield* D.lookOut(a, 0.8);
    a.carryLeft = 5;
  };

  X['Water Flowers'] = function* (a, c) {
    let t = c.thing && (c.thing.kind === 'can' || c.thing.kind === 'teapot') ? c.thing : a.carry;
    if (!t) return;
    if (a.carry !== t && !(yield* D.pickUp(a, t))) return;
    if (a.scene !== 'outside') yield* D.through(a);
    a.carryLeft = 8;
    const s = place('outside', 'flowerbed');
    yield* D.walk(a, s.stand[0], s.stand[1]);
    a.face = 1;
    a.look = () => [1190, 700];
    if (t.kind === 'teapot') {
      yield* D.pour(a, 1.8, 'teapot', () => {
        if (Math.random() < 0.4) E.steam('outside', 1130 + Math.random() * 130, 720, 1, 900);
      });
      const from = E.wilt;
      E.bloom = 0;
      yield* D.tween(a, 1.2, k => {
        E.wilt = Math.max(from, k);
      });
      a.look = null;
      yield* D.lookOut(a, 0.8);
      a.say('sigh');
    } else {
      yield* D.pour(a, 2.0, 'can');
      const from = E.bloom;
      E.wilt = 0;
      E.paint = null;
      F.audio.sfx('sparkle', { vol: a.heard() * 0.7 });
      yield* D.tween(a, 1.1, k => {
        E.bloom = Math.max(from, k);
      });
      a.say(a.who === 'drizzle' ? 'yes' : 'happy');
    }
    yield* D.wait(a, 0.5);
  };

  X.Fill = function* (a, c) {
    if (!(yield* D.pickUp(a, c.thing))) return;
    const s = place('inside', 'sink').stand;
    if (a.scene !== 'inside') yield* D.through(a);
    yield* D.walk(a, s[0], s[1]);
    a.face = -1;
    a.set({ hand: [0.34, 0.04] });
    yield* D.wait(a, 0.4);
    a.sfx('tap');
    E.taps = true;
    try {
      yield* D.wait(a, 2.4);
    } finally {
      E.taps = false;
    }
    a.relax();
    yield* D.wait(a, 0.3);
  };

  // --- wheelbarrow
  X.Sit = function* (a, c) {
    const b = c.thing;
    yield* D.beside(a, b, 0.3);
    if (b.rider || b.pusher) return;
    a.sfx('puff', 0.5);
    yield* D.tween(a, 0.3, k => {
      a.hopY = -F.hump(k) * a.fh * 0.3;
    });
    a.hopY = 0;
    b.rider = a;
    a.riding = b;
    a.noShadow = true;
    a.set({ sit: true, noLegs: true });
    a.face = b.flip ? -1 : 1;
    F.seatRider(b);
    const stay = F.rr(9, 15);
    a.tipped = false;
    try {
      for (let t = 0; t < stay && !a.tipped && b.rider === a;) {
        t += yield;
        F.seatRider(b);
        if (b.pusher && !a.cheered) {
          a.cheered = true;
          a.say(a.who === 'drizzle' ? 'gasp' : 'hooray');
          a.set(F.ARMS_UP);
          t = 0;
        }
      }
    } finally {
      a.cheered = false;
      if (b.rider === a) b.rider = null;
      a.riding = null;
      a.noShadow = false;
      a.want.sit = a.want.noLegs = false;
      const [x, y] = F.nearestGround(
        b.scene,
        b.x + (b.flip ? -1 : 1) * a.fh * (a.tipped ? 0.95 : 0.1),
        b.y + (a.tipped ? 6 : 16)
      );
      a.x = x;
      a.y = y;
    }
    if (a.tipped) {
      a.tipped = false;
      a.set({ hand: undefined });
      yield* D.fall(a, 1, 0.7);
      a.say('ow');
      a.look = b.pusher || null;
      yield* D.wait(a, 0.7);
    } else {
      yield* D.jump(a, 0.12);
    }
  };

  X.Push = function* (a, c) {
    const b = c.thing,
      s = b.flip ? -1 : 1;
    if (b.pusher) return;
    const at = () => [b.x - s * 0.64 * F.fhAt(b.scene, b.y), b.y + 2];
    let p = at();
    if (!F.canStand(b.scene, p[0], p[1])) {
      b.flip = !b.flip;
      yield* X.Push(a, c);
      return;
    }
    yield* D.walk(a, p[0], p[1], { exact: true });
    if (b.pusher) return;
    a.face = s;
    b.pusher = a;
    const dirs = F.scenes[b.scene].places.filter(q => (q[0] - b.x) * s > a.fh * 1.6 && Math.abs(q[1] - b.y) < 260),
      goal = F.pick(dirs.length ? dirs : [[b.x + s * a.fh * 2.4, b.y]]),
      path = F.route(b.scene, b.x, b.y, goal[0], goal[1]);
    try {
      a.set({ hand: [0.3, 0.22], far: [0.38, 0.22], lean: 9 });
      yield* D.tween(a, 0.25, k => {
        b.lift = k;
      });
      let sq = 0,
        gone = 0;
      for (const [qx, qy] of path) {
        for (;;) {
          const dt = yield,
            fh = a.fh,
            v = a.speed * fh * 1.15,
            dx = qx - b.x,
            dy = qy - b.y,
            d = Math.hypot(dx, dy / F.SQUASH);
          if (d < v * dt + 1) break;
          if (dx * s < -2) {
            gone = 99;
            break;
          }
          b.x += (dx / d) * v * dt;
          b.y += (dy / d) * v * dt;
          [a.x, a.y] = at();
          a.vx = (dx / d) * v;
          a.vy = (dy / d) * v;
          gone += (v * dt) / fh;
          b.roll = (b.roll || 0) + v * dt;
          if ((sq += dt) > 0.5) {
            sq = 0;
            a.sfx('squeak');
          }
          if (gone > 7) break;
        }
        if (gone > 7) break;
      }
      a.vx = a.vy = 0;
      yield* D.wait(a, 0.15);
      a.set({ hand: [0.3, -0.06], far: [0.38, -0.06], lean: 14 });
      a.sfx('boing', 0.7);
      yield* D.tween(a, 0.28, k => {
        b.tip = F.easeOut(k);
      });
      if (b.rider) {
        b.rider.tipped = true;
        a.say('giggle');
      }
      yield* D.wait(a, 0.5);
      yield* D.tween(a, 0.3, k => {
        b.tip = 1 - k;
      });
      a.sfx('put');
    } finally {
      a.vx = a.vy = 0;
      b.pusher = null;
      b.lift = 0;
      b.tip = 0;
      const [x, y] = F.nearestGround(b.scene, b.x, b.y);
      b.x = x;
      b.y = y;
    }
    a.relax();
    yield* D.wait(a, 0.5);
  };

  // ====================================================================== OTHER CHARACTERS
  /** A place to stroll to that is at least `far` from x, y; if there is none, the farthest there is. */
  const placeAway = (scene, x, y, far) => {
    const l = F.scenes[scene].places,
      d = q => F.dist(q[0], q[1], x, y),
      ok = l.filter(q => d(q) > far);
    return ok.length ? F.pick(ok) : l.reduce((m, q) => (d(q) > d(m) ? q : m));
  };

  X.Greet = function* (a, c) {
    const b = c.actor;
    if (F.paces(a.scene, a.x, a.y, b.x, b.y) > 2.2) yield* D.beside(a, b, 1.5);
    yield* D.face(a, b.x);
    a.look = b;
    a.say('hello');
    F.reply(b, a);
    yield* D.wave(a, 3);
    yield* D.wait(a, 0.7);
  };

  /** How somebody answers a wave. Filbert always waves back; Clyde only to Filbert; Drizzle sighs. */
  F.reply = function (b, a) {
    if (b.act && (b.act.must || b.act.rank > 3)) return;
    b.start('Answer ' + a.name, X.Reply(b, a), { rank: 3, quiet: true });
  };

  X.Reply = function* (b, a) {
    yield* D.wait(b, 0.45);
    if (!b.seat) yield* D.face(b, a.x);
    b.look = a;
    if (b.who === 'drizzle') {
      b.set({ head: 12, tilt: 8, ears: -14 });
      yield* D.wait(b, 0.8);
      b.say('sigh');
      yield* D.wait(b, 1.2);
    } else if (b.who === 'filbert' || a.who === 'filbert') {
      b.say('hello');
      yield* D.wave(b, 3);
      yield* D.wait(b, 0.3);
    } else {
      b.set({ head: -12 });
      yield* D.wait(b, 0.9);
    }
  };

  X.Watch = function* (a, c) {
    const b = c.actor;
    if (F.paces(a.scene, a.x, a.y, b.x, b.y) > 3) yield* D.beside(a, b, 1.9);
    let t = F.rr(4, 8),
      n = 1.5;
    while (t > 0 && b.scene === a.scene) {
      const dt = yield;
      t -= dt;
      a.look = b;
      if (Math.abs(b.x - a.x) > a.fh * 0.3 && !a.seat) a.face = b.x > a.x ? 1 : -1;
      if ((n -= dt) < 0) {
        n = F.rr(1.5, 3.5);
        a.set({ tilt: F.rr(-8, 8) });
        if (F.chance(0.25)) a.say(F.pick(['ask', 'yes']));
      }
    }
  };

  X.Accompany = function* (a, c) {
    // "Shall we go for a walk?"
    const b = c.actor;
    yield* D.beside(a, b, 1.0);
    yield* D.face(a, b.x);
    a.look = b;
    a.say('ask');
    F.bubble(a, { icon: 'walk' }, 3.4);
    a.set({ hand: [0.26, -0.02] });
    yield* D.wait(a, 0.5);
    a.set({ hand: [-0.1, 0.02] });
    yield* D.wait(a, 0.5);
    a.set({ hand: undefined });
    a.asking = { to: b, yes: null };
    try {
      yield* D.until(a, () => a.asking.yes !== null, 5);
    } finally {
      if (a.asking) {
        const y = a.asking.yes;
        a.asking = null;
        a.answer = y;
      }
    }
    if (!a.answer) {
      a.say('sigh');
      a.look = null;
      yield* D.wait(a, 0.6);
      return;
    }
    a.say('happy');
    const q = placeAway(a.scene, a.x, a.y, a.fh * 2.2);
    a.walking = q;
    yield* D.walk(a, q[0], q[1], { slow: true });
    a.look = b;
    yield* D.wait(a, 1);
    if (F.chance(0.4)) a.say('happy');
  };

  X.Accept = function* (a, c) {
    const b = c.actor;
    yield* D.face(a, b.x);
    a.look = b;
    yield* D.wait(a, 0.5);
    const yes = !b.asking
      ? false
      : (a.who === 'filbert' || a.who === 'clyde') && (b.who === 'filbert' || b.who === 'clyde')
        ? F.chance(0.92)
        : F.chance(0.65);
    if (b.asking && b.asking.to === a) b.asking.yes = yes;
    if (!yes) {
      a.say(a.who === 'drizzle' ? 'sigh' : 'no');
      yield* D.wait(a, 0.9);
      return;
    }
    a.say(a.who === 'drizzle' ? 'yes' : 'happy');
    yield* D.nod(a, 2);
    yield* D.wait(a, 0.4);
    let t = 14;
    while (t > 0 && b.act && b.act.name === 'Accompany' && b.scene === a.scene) {
      if (F.paces(a.scene, a.x, a.y, b.x, b.y) > 1.1) {
        const [x, y] = F.nearestGround(a.scene, b.x - b.face * b.fh * 0.8, b.y + 10);
        yield* D.walk(a, x, y, { stop: () => F.paces(a.scene, a.x, a.y, b.x, b.y) < 0.85 });
      }
      a.look = b;
      t -= 0.15;
      yield* D.wait(a, 0.15);
    }
  };

  X.Follow = function* (a, c) {
    const b = c.actor;
    let t = F.rr(11, 18);
    while (t > 0 && b.scene === a.scene) {
      const d = F.paces(a.scene, a.x, a.y, b.x, b.y);
      if (d > 1.5) {
        const [x, y] = F.nearestGround(a.scene, b.x - Math.sign(b.x - a.x) * b.fh * 1.1, b.y + 6);
        const t0 = F.game.time;
        yield* D.walk(a, x, y, { stop: () => F.paces(a.scene, a.x, a.y, b.x, b.y) < 1.2 || F.game.time - t0 > 1.2 });
        t -= F.game.time - t0;
      } else {
        a.look = b;
        const dt = yield* D.wait(a, 0.3);
        t -= 0.3;
      }
    }
    a.say('sigh');
  };

  X.Ignore = function* (a, c) {
    const b = c.actor;
    a.face = b.x > a.x ? -1 : 1;
    a.look = null;
    a.set({ head: -20, lid: 0.8, tilt: 0 });
    a.say('no');
    let t = F.rr(5, 8);
    while (t > 0 && b.scene === a.scene) {
      t -= yield;
      if (F.paces(a.scene, a.x, a.y, b.x, b.y) < 1.0 && b.moving) {
        a.relax();
        a.say('cross');
        const q = placeAway(a.scene, b.x, b.y, 200);
        yield* D.walk(a, q[0], q[1], { stop: () => F.paces(a.scene, a.x, a.y, b.x, b.y) > 3.2 });
        a.face = b.x > a.x ? -1 : 1;
        a.set({ head: -20, lid: 0.8 });
      }
    }
    delete a.want.lid;
  };

  X['Take It'] = function* (a, c) {
    const b = c.actor;
    yield* D.beside(a, b, 0.62);
    yield* D.face(a, b.x);
    a.look = b;
    yield* D.wait(a, 0.25);
    if (!b.carry) return;
    if (!b.seat && !(b.act && b.act.must)) b.face = a.x > b.x ? 1 : -1;
    yield* D.take(a, b);
    a.carryLeft = F.rr(...F.settings.carrySeconds);
    a.say('happy');
    if (!b.act) {
      b.look = a;
      b.say(b.who === 'filbert' ? 'yes' : b.who === 'clyde' ? 'cross' : 'sigh');
    }
    yield* D.wait(a, 0.6);
  };

  X.Give = function* (a, c) {
    const b = c.actor,
      t = a.carry;
    if (!t) return;
    yield* D.beside(a, b, 0.62);
    yield* D.face(a, b.x);
    a.look = b;
    a.say('hello');
    a.set({ hand: [0.32, 0.08] });
    yield* D.wait(a, 0.4);
    if (b.act && !b.act.must) b.stop();
    if (!b.act && !b.carry && a.carry === t) {
      b.face = a.x > b.x ? 1 : -1;
      F.hold(b, t);
      b.sfx('pat');
      b.carryLeft = 10;
      b.look = a;
      b.say(b.who === 'drizzle' ? 'sigh' : 'happy');
    }
    a.relax();
    yield* D.wait(a, 0.8);
  };

  X['Tea For Two'] = function* (a, c) {
    // a holds the teapot; b ends up with the tea
    const b = c.actor,
      cup = F.thing('teacup');
    if (!cup || !a.carry) return;
    if (b.scene === 'inside' && a.scene === 'inside') {
      if (!cup.state) yield* X.Pour(a, { thing: a.carry });
      else yield* D.place(a, 'round', 96);
      a.look = cup;
      yield* D.wait(a, 0.2);
      if (cup.state === 'full' && (!b.act || (!b.act.must && b.act.rank < 6)))
        b.start('Drink', X.Drink(b, { thing: cup }), { rank: 5, cue: 'Teapot' });
      a.look = b;
      yield* D.wait(a, 1.5);
    } else yield* X.Greet(a, c);
  };

  // ====================================================================== HIMSELF
  X['Tap Foot'] = function* (a) {
    const n = F.rr(3, 5.5);
    let t = 0,
      k = 0;
    while (t < n) {
      const dt = yield;
      t += dt;
      k += dt;
      a.set({ lift: Math.max(0, Math.sin(k * 11)) * 0.008, tilt: 2 * Math.sin(k * 5.5) });
      if (Math.floor((k - dt) * 1.75) !== Math.floor(k * 1.75)) a.sfx('step', 0.8);
      if (Math.floor((t - dt) / 1.2) !== Math.floor(t / 1.2)) {
        const r = F.random();
        a.set({ back: r < 0.35, head: F.rr(-16, 10) });
      }
    }
    delete a.want.back;
  };

  X.Pace = function* (a) {
    const x0 = a.x,
      y0 = a.y,
      d = a.fh * F.rr(1.1, 1.8);
    a.fast = 1.25;
    try {
      let side = F.canStand(a.scene, x0 + d, y0) ? 1 : -1;
      for (let i = 0; i < 4; i++) {
        if (i % 2 === 0) a.say(F.pick(['yes', 'hello', 'mumble']));
        if (F.chance(0.5)) E.note(a);
        const x = i % 2 ? x0 : x0 + side * d;
        if (F.canStand(a.scene, x, y0)) yield* D.walk(a, x, y0, { exact: true });
        yield* D.wait(a, 0.25);
      }
    } finally {
      a.fast = 1;
    }
  };

  X['Fall Over'] = function* (a) {
    a.set({ tail: 12, lean: -8, ...F.ARMS_UP });
    a.say('gasp');
    yield* D.wait(a, 0.4);
    a.set({ lean: 6 });
    yield* D.wait(a, 0.25);
    a.set({ lean: 0 });
    yield* D.fall(a, -1, 0.8);
    a.say(a.who === 'drizzle' ? 'sigh' : 'ow');
    yield* D.lookOut(a, 0.9);
  };

  X.Stroll = function* (a) {
    const list = F.scenes[a.scene].places.filter(q => {
        const d = F.dist(q[0], q[1], a.x, a.y);
        return d > a.fh * 1.5 && d < 900;
      }),
      q = F.pick(list.length ? list : F.scenes[a.scene].places);
    if (F.chance(0.5)) {
      a.say('happy');
      E.note(a);
    }
    yield* D.walk(a, q[0] + F.rr(-20, 20), q[1], { slow: F.chance(0.4) });
    yield* D.wait(a, 0.5);
  };

  X.Doze = function* (a) {
    try {
      a.say('yawn');
      a.set({ mouth: 0.9, hand: [0.06, -0.16], head: -16 });
      yield* D.wait(a, 1.1);
      delete a.want.mouth;
      a.set({ hand: undefined, head: 0, lid: 1 });
      yield* D.tween(a, 0.7, k => a.set({ roll: -80 * F.smooth(k) }));
      a.set({ asleep: true, lid: 1 });
      let t = F.rr(8, 14),
        n = 0.5;
      while (t > 0) {
        const dt = yield;
        t -= dt;
        if ((n -= dt) < 0) {
          n = 2.2;
          a.say('snore');
          a.talk = 0;
          E.zed(a);
        }
      }
      a.set({ asleep: false });
      delete a.want.lid;
      yield* D.wait(a, 0.4);
      yield* D.tween(a, 0.4, k => a.set({ roll: -80 * (1 - F.smooth(k)) }));
    } finally {
      a.set({ roll: 0 });
      delete a.want.lid;
    }
    yield* D.lookOut(a, 0.6);
  };

  X['Find Others'] = function* (a) {
    const list = others(a)
        .filter(b => !b.onScreen())
        .sort((p, q) => (p.scene !== a.scene) - (q.scene !== a.scene) || F.dist(a.x, a.y, p.x, p.y) - F.dist(a.x, a.y, q.x, q.y)),
      b = list[0];
    if (!b) return;
    a.set({ hand: [0.18, -0.12], back: false });
    a.say('ask');
    yield* D.wait(a, 0.6);
    a.set({ back: true });
    yield* D.wait(a, 0.6);
    a.set({ back: false, hand: undefined });
    delete a.want.back;
    if (b.scene !== a.scene) {
      yield* X[a.scene === 'inside' ? 'Go Outside' : 'Go Inside'](a, {});
    }
    if (b.scene === a.scene) {
      yield* D.beside(a, b, 1.2);
      a.look = b;
      a.say('hello');
      yield* D.wait(a, 0.8);
    }
  };

  /** The player has gone off and left everybody behind: he comes along to see what is so interesting. */
  X['Come And See'] = function* (a) {
    const V = F.view;
    if (a.scene !== V.scene) yield* X[a.scene === 'inside' ? 'Go Outside' : 'Go Inside'](a, {});
    if (a.scene !== V.scene) return;
    for (let i = 0; i < 3 && !a.onScreen(-a.fh); i++) {
      const [x, y] = F.nearestGround(a.scene, V.x + F.rr(-150, 150), V.y + F.rr(60, 200)),
        t0 = F.game.time;
      yield* D.walk(a, x, y, { run: true, stop: () => a.onScreen(-a.fh * 1.6) || F.game.time - t0 > 4 });
    }
    a.say('hello');
    yield* D.lookOut(a, 0.9);
  };

  X.Wave = function* (a) {
    a.look = null;
    a.set({ front: true });
    yield* D.wait(a, 0.25);
    a.say('cooee', 'Coo-ee!', 1.9);
    yield* D.wave(a, 4);
    yield* D.wait(a, 0.4);
  };

  X.Pratfall = function* (a) {
    let d = F.chance(0.5) ? 1 : -1;
    if (!F.canStand(a.scene, a.x + d * a.fh * 1.8, a.y)) d = -d;
    const [x, y] = F.nearestGround(a.scene, a.x + d * a.fh * 1.7, a.y);
    a.set({ tilt: -12, head: -4, ears: 10 });
    yield* D.walk(a, x, y, { exact: true, slow: true });
    a.say('gasp');
    yield* D.fall(a, 1, 1.0);
    a.say('sigh');
    yield* D.lookOut(a, 0.9);
  };

  // ====================================================================== SPECIAL PLACES
  X['Fall In'] = function* (a) {
    const p = place('outside', 'pond'),
      L = 1098;
    if (a.scene !== 'outside') yield* D.through(a);
    yield* D.freeHands(a);
    yield* D.walk(a, p.stand[0], p.stand[1]);
    a.face = -1;
    a.set({ lean: 12, head: 14 });
    yield* D.wait(a, 1);
    if (a.act) a.act.must = true;
    a.set({ lean: 26, ...F.ARMS_UP });
    a.say('gasp');
    yield* D.wait(a, 0.3);
    const x0 = a.x,
      y0 = a.y,
      fh = a.fh,
      x1 = 680;
    try {
      yield* D.tween(a, 0.5, k => {
        a.x = F.lerp(x0, x1, k);
        a.hopY = -F.hump(k * 0.9) * fh * 0.5;
        a.y = F.lerp(y0, L + 8, k);
        a.want.roll = 70 * k;
      });
      a.alpha = 0;
      a.want.roll = 0;
      a.hopY = 0;
      a.sfx('bigSplash');
      E.splash('outside', x1, L, 70, 1.5);
      E.ring('outside', x1, L, 50);
      E.ring('outside', x1, L, 90);
      yield* D.wait(a, 1.0);
      for (let i = 0; i < 4; i++) {
        a.sfx('plop', 0.6);
        E.ring('outside', x1 + F.rr(-14, 14), L, 12);
        yield* D.wait(a, 0.25);
      }
      a.relax();
      a.alpha = 1;
      a.noShadow = true;
      a.st.wet = 1;
      a.set({ ears: -22, lid: 0.5 });
      const deep = 0.62 * fh;
      a.x = x1;
      a.y = L;
      yield* D.tween(a, 0.6, k => {
        a.hopY = F.lerp(a.tall, deep, F.easeOut(k));
        a.clip = [0, 0, 2400, L];
      });
      a.say('splutter');
      yield* D.wait(a, 0.8);
      a.face = 1;
      a.say('sigh');
      yield* D.wait(a, 0.5);
      const x2 = p.stand[0] - 34;
      a.vx = 40;
      yield* D.tween(a, 2.4, k => {
        a.x = F.lerp(x1, x2, k);
        a.vx = 50;
        a.hopY = F.lerp(deep, fh * 0.05, Math.pow(k, 1.6));
        a.y = F.lerp(L, p.stand[1], k);
        a.clip = [0, 0, 2400, F.lerp(L, p.stand[1] + 6, k)];
        if (Math.random() < 0.2) E.ring('outside', a.x, a.clip[3], 14);
      });
    } finally {
      a.clip = null;
      a.hopY = 0;
      a.alpha = 1;
      a.noShadow = false;
      a.vx = a.vy = 0;
      a.want.roll = 0;
      if (!F.canStand('outside', a.x, a.y)) {
        const q = F.nearestGround('outside', a.x + 40, a.y);
        a.x = q[0];
        a.y = q[1];
      }
    }
    yield* D.walk(a, p.stand[0] + 70, p.stand[1] - 10);
    a.set({ ears: 0 });
    for (let i = 0; i < 8; i++) {
      a.set({ tilt: i % 2 ? 14 : -14, ears: i % 2 ? 30 : -30, lean: i % 2 ? 5 : -5 });
      E.drops('outside', a.x + F.rr(-24, 24), a.y - a.fh * F.rr(0.3, 0.8), i % 2 ? 160 : -160, -60, 4, a.y + 50);
      yield* D.wait(a, 0.09);
    }
    a.relax();
    a.st.wet = 0;
    a.set({ lid: 0.5, head: 12 });
    a.say('sigh');
    yield* D.lookOut(a, 1);
    delete a.want.lid;
    if (a.act) a.act.must = false;
  };

  const stoop = function* (a) {
    const s = place('outside', 'flowerbed');
    if (a.scene !== 'outside') yield* D.through(a);
    yield* D.walk(a, s.stand[0] + F.rr(-6, 14), s.stand[1]);
    a.face = 1;
    a.look = null;
    a.set({ lean: 24, crouch: 0.4, head: 14 });
    yield* D.wait(a, 0.45);
  };

  X['Pick Flowers'] = function* (a) {
    yield* D.freeHands(a);
    yield* stoop(a);
    for (let i = 0; i < 4; i++) {
      a.set({ hand: [0.34, 0.2 + (i % 2) * 0.07] });
      a.sfx('rustle');
      E.petalBurst('outside', a.x + a.fh * 0.4, a.y - 50, 3);
      yield* D.wait(a, 0.24);
    }
    const old = Object.values(F.things).filter(t => t.kind === 'flowers' && !t.by && !t.sill);
    if (old.length > 2) F.removeThing(old.sort((p, q) => p.born - q.born)[0]);
    const t = F.addThing('flowers' + Math.floor(F.game.time * 10), 'flowers', 'outside', a.x, a.y);
    F.hold(a, t);
    a.carryLeft = F.rr(...F.settings.carrySeconds);
    a.relax();
    a.set({ hand: [0.24, 0.04], head: 8 });
    yield* D.wait(a, 0.6);
    a.say(a.who === 'drizzle' ? 'sigh' : 'yum');
    yield* D.wait(a, 0.7);
  };

  X.Sniff = function* (a) {
    yield* stoop(a);
    a.set({ lid: 1 });
    a.sfx('brush', 0.6);
    yield* D.wait(a, 0.9);
    delete a.want.lid;
    a.relax();
    a.set({ head: -14, lid: 0.8 });
    a.say('yum');
    yield* D.wait(a, 1);
    delete a.want.lid;
  };

  X.Sneeze = function* (a) {
    yield* stoop(a);
    a.sfx('brush', 0.7);
    yield* D.wait(a, 0.8);
    a.relax();
    a.set({ tilt: 8 });
    yield* D.wait(a, 0.4);
    yield* sneeze(a, () => {
      E.petalBurst('outside', 1190, 700, 70, 1);
      E.bloom = 0;
      a.sfx('whoosh');
    });
    yield* D.lookOut(a, 0.8);
    a.say('sigh');
    yield* D.wait(a, 0.4);
  };

  const HUMS = [
    // notes: [beat, length, semitones from middle C]
    [
      [0, 0.8, 0],
      [1, 0.8, 4],
      [2, 0.4, 7],
      [2.5, 0.4, 5],
      [3, 1.4, 4]
    ],
    [
      [0, 0.4, 7],
      [0.5, 0.4, 5],
      [1, 0.8, 4],
      [2, 0.8, 2],
      [3, 1.4, 0]
    ]
  ];

  X['Throw Away'] = function* (a) {
    const w = place('outside', 'wall'),
      t = a.carry;
    if (!t) return;
    if (a.act.rank < 9) {
      // his own idea: a look at it, a look round, a look at you, and off he goes
      a.look = t;
      yield* D.wait(a, 0.7);
      a.look = null;
      a.face = -a.face;
      yield* D.wait(a, 0.55);
      a.face = -a.face;
      yield* D.lookOut(a, 0.6);
      a.say('ask');
    }
    yield* D.walk(a, w.stand[0], w.stand[1]);
    const peek = function* () {
      a.look = null;
      a.set({ back: true });
      yield* D.wait(a, 0.75);
      a.set({ back: false });
      yield* D.wait(a, 0.5);
      a.set({ back: true });
      yield* D.wait(a, 0.5);
      a.set({ back: false });
      delete a.want.back;
    };
    yield* peek();
    // if the hand sent him here with the others about, he waits, all innocence, until nobody is looking his way
    const watching = () => together(a).find(b => !b.want.asleep && sees(b, a.x));
    for (let i = 0; watching() && i < 5; i++) {
      const b = watching();
      a.look = b;
      a.face = b.x > a.x ? 1 : -1;
      yield* D.wait(a, 0.5);
      a.look = null;
      a.set({ head: -20, tilt: -4, front: true });
      F.audio.sing('clyde', F.pick(HUMS), 170, { vol: 0.45, pan: a.pan });
      for (let t = 0; t < 1.7; t += 0.34) {
        E.note(a);
        a.set({ lean: a.want.lean > 0 ? -3 : 3 });
        yield* D.wait(a, 0.34);
      }
      a.set({ head: 0, tilt: 0, lean: 0, front: false });
      if (!watching()) yield* D.wait(a, 0.2);
    }
    if (watching()) {
      yield* D.shrug(a); // no luck: he keeps it
      return;
    }
    a.face = 1;
    yield* D.wait(a, 0.3);
    if (a.carry !== t) return;
    a.set({ lean: -12, hand: [-0.04, 0.1] });
    yield* D.wait(a, 0.3);
    a.set({ lean: 12, hand: [0.22, -0.24] });
    a.sfx('throw');
    const [hx, hy] = a.handAt();
    a.carry = null;
    t.by = null;
    Object.assign(t, { scene: 'outside', x: hx, y: a.y, z: a.y - hy });
    F.toss(t, a.x + 150, a.y - 70, {
      time: 0.85,
      peak: 1.3,
      z: 120,
      spin: 6,
      then: () => {
        F.overWall(t);
        F.audio.sfx(F.KIND[t.kind].drop || 'put', { vol: 0.4 });
      }
    });
    yield* D.wait(a, 1);
    a.relax();
    a.say('giggle');
    yield* D.lookOut(a, 0.8);
  };

  X.Retrieve = function* (a) {
    const w = place('outside', 'wall');
    if (!lost().length || !a.carry) return;
    yield* D.walk(a, w.stand[0], w.stand[1]);
    a.face = 1;
    try {
      a.set({ rod: { x: -0.2, y: -0.98 } });
      yield* D.wait(a, 0.4);
      a.sfx('throw');
      a.set({ rod: { x: 0.82, y: -0.6, b: 0.4 } });
      F.line = { scene: 'outside', a, hang: 60, k: 1 };
      a.sfx('reel');
      yield* D.wait(a, 2.2);
      a.set({ rod: { x: 0.74, y: -0.66, b: 1.3 } });
      a.say('gasp');
      a.sfx('reel');
      yield* D.wait(a, 0.8);
      const t = lost()[0];
      if (t) {
        t.thrown = false;
        t.hidden = false;
        Object.assign(t, { scene: 'outside', x: a.x + a.fh * 0.9, y: a.y - 50, z: a.fh });
        const [x, y] = F.nearestGround('outside', a.x - a.fh * 0.55, a.y + 26);
        F.toss(t, x, y, { time: 0.9, peak: 0.7, spin: -4, bounces: 1, sound: F.KIND[t.kind].drop });
      }
      F.line = null;
      a.set({ rod: { x: -0.1, y: -0.95 } });
      yield* D.wait(a, 0.9);
      a.face = -1;
      a.look = t || null;
      a.say('happy');
      yield* D.wait(a, 0.8);
    } finally {
      F.line = null;
      delete a.want.rod;
    }
  };

  X['Light Fire'] = function* (a) {
    const s = place('inside', 'fireplace').stand;
    if (a.scene !== 'inside') yield* D.through(a);
    yield* D.freeHands(a);
    yield* D.walk(a, s[0] - 30, s[1] - 6);
    a.face = -1;
    for (let i = 0; i < 3; i++) {
      a.set({ hand: [0.18, -0.1] });
      yield* D.wait(a, 0.24);
      a.set({ hand: [0.34, -0.16] });
      a.sfx('strike');
      E.burst('inside', a.x - a.fh * 0.42, a.y - a.fh * 0.78, 9, 0.45);
      yield* D.wait(a, 0.3);
    }
    a.reach(0.1, 0.36);
    yield* D.wait(a, 0.5);
    a.sfx('puff');
    yield* D.wait(a, 0.35);
    E.fireLit = true;
    a.sfx('whumph');
    E.burst('inside', 226, 640, 18, 0.7);
    a.set({ lean: -8, crouch: 0, hand: undefined });
    yield* D.wait(a, 0.5);
    a.relax();
    a.set({ hand: [0.26, 0.06], far: [0.34, 0.08] });
    a.say('happy');
    yield* D.wait(a, 1.3);
  };

  const knock = (D.knock = function* (a) {
    const d = place('outside', 'door').stand;
    yield* D.walk(a, d[0], d[1]);
    a.face = 1;
    a.set({ hand: [0.24, -0.04] });
    yield* D.wait(a, 0.25);
    F.audio.sfx('knock', { vol: 1 });
    F.emit('knock', a);
    for (let i = 0; i < 3; i++) {
      a.set({ hand: [0.3, -0.04] });
      yield* D.wait(a, 0.09);
      a.set({ hand: [0.22, -0.04] });
      yield* D.wait(a, 0.1);
    }
    a.set({ hand: undefined });
    yield* D.wait(a, 0.7);
  });

  X['Go Outside'] = function* (a) {
    if (a.scene === 'inside') yield* D.through(a);
    yield* D.walk(a, a.x + F.rr(-60, 150), a.y + F.rr(50, 110));
  };

  X['Go Inside'] = function* (a) {
    if (a.scene !== 'outside') return;
    const f = F.who('filbert');
    if (a !== f) {
      const with_ = f.act && f.scene === 'outside' && F.paces('outside', a.x, a.y, f.x, f.y) < 3 && F.game.lead === f;
      if (!with_) yield* knock(a);
      if (f.scene !== 'inside') {
        F.door.hold(a);
        a.set({ lean: 12, hand: [0.24, 0.04] });
        a.sfx('step');
        yield* D.wait(a, 0.5);
        a.set({ head: -6 });
        yield* D.wait(a, 1);
        F.door.release(a);
        a.relax();
        a.say('ask');
        yield* D.wait(a, 0.4);
        yield* D.shrug(a);
        const q = F.pick(F.scenes.outside.places.slice(1, 7));
        yield* D.walk(a, q[0], q[1]);
        return;
      }
    }
    yield* D.through(a);
    const q = F.pick(F.scenes.inside.places.slice(3));
    yield* D.walk(a, q[0], q[1]);
  };

  X['Sit Down'] = function* (a, c) {
    const id = c.place ? c.place.id : 'redchair';
    if (!(yield* D.sit(a, id))) {
      yield* D.shrug(a);
      return;
    }
    a.say(a.who === 'drizzle' ? 'sigh' : 'yum');
    let t = F.rr(8, 15),
      n = 1.5;
    while (t > 0) {
      const dt = yield;
      t -= dt;
      if ((n -= dt) < 0) {
        n = F.rr(1.5, 3);
        a.set({ head: F.rr(-10, 8), tilt: F.rr(-5, 5) });
        if (F.chance(0.25)) {
          const m = together(a);
          a.look = m.length ? F.pick(m) : null;
        } else a.look = null;
      }
    }
    yield* D.getUp(a);
  };

  X['Wash Up'] = function* (a) {
    const s = place('inside', 'sink').stand;
    if (a.scene !== 'inside') yield* D.through(a);
    yield* D.freeHands(a);
    yield* D.walk(a, s[0], s[1], { exact: true });
    a.face = -1;
    try {
      a.set({ hand: [0.32, 0.02], far: [0.38, 0.02] });
      yield* D.wait(a, 0.3);
      E.taps = E.washing = true;
      a.sfx('tap');
      for (let i = 0; i < 12; i++) {
        a.set({ hand: i % 2 ? [0.3, 0.1] : [0.36, 0.06], far: i % 2 ? [0.4, 0.04] : [0.34, 0.1], tilt: i % 2 ? 3 : -3 });
        if (i % 3 === 0) a.sfx('bubbles');
        if (i % 4 === 1) a.sfx('clink');
        if (i === 5) a.sfx('tap');
        if (i % 4 === 2) E.note(a);
        yield* D.wait(a, 0.45);
      }
      E.clean = 1;
      E.shine = 1;
    } finally {
      E.taps = E.washing = false;
    }
    a.relax();
    F.audio.sfx('sparkle', { vol: a.heard() * 0.6 });
    a.say('happy');
    a.sfx('pat');
    yield* D.wait(a, 1);
  };

  // ====================================================================== WHEN THE PLAYER POINTS AT SOMETHING NOBODY HERE CAN USE
  X['Point It Out'] = function* (a, c) {
    yield* D.lookOut(a, 0.6);
    const b = c.actor;
    yield* D.point(a, b);
    a.say('point', '“A!”', 1.4);
    yield* D.wait(a, 0.9);
    if (!b.act || (!b.act.must && b.act.rank < 5)) F.director.act(b, c.cue, 5, 'pointed out by ' + a.name);
    yield* D.wait(a, 0.5);
  };

  X['Look And Shrug'] = function* (a, c) {
    yield* D.approach(a, c);
    a.look =
      c.thing ||
      c.actor ||
      (c.place ? { x: c.place.spot.look[0], y: c.place.spot.look[1], headAt: () => c.place.spot.look } : null);
    yield* D.wait(a, 0.8);
    yield* D.shrug(a);
  };

  // Filbert comes out to see who broke his window
  X['Who Did That?'] = function* (a, c) {
    a.say('gasp');
    yield* D.surprise(a);
    a.relax();
    if (a.scene === 'inside') yield* D.through(a, { run: true });
    const b = c.actor;
    yield* D.face(a, 800);
    a.look = () => [812, 660];
    yield* D.wait(a, 1);
    yield* D.face(a, b.x);
    a.look = b;
    a.set({ lean: 5 });
    a.say('cross');
    yield* D.wait(a, 2.4);
  };

  X['Slink Off'] = function* (a) {
    a.set({ head: 16, ears: -16, lid: 0.5 });
    yield* D.wait(a, 0.9);
    a.say('sigh');
    const b = F.thing('football');
    if (b && !b.thrown && !b.by) yield* D.pickUp(a, b);
    a.set({ head: 16, ears: -16 });
    a.carryLeft = 8;
    const q = F.scenes.outside.places[4];
    yield* D.walk(a, q[0], q[1], { slow: true });
    delete a.want.lid;
  };

  // the magic bird and the soot
  X['Watch The Bird'] = function* (a, c) {
    a.say(a.who === 'drizzle' ? 'wow' : 'gosh', a.who === 'drizzle' ? 'Wow!' : a.who === 'clyde' ? 'Gosh!' : null);
    if (!a.seat) yield* D.jump(a, 0.06, 0.24);
    while (F.bird) {
      const b = F.bird;
      a.look = () => [b.x, b.y];
      if (!a.seat && Math.abs(b.x - a.x) > a.fh * 0.35) a.face = b.x > a.x ? 1 : -1;
      yield;
    }
    const ch = F.scenes.inside.marks.chimney;
    a.look = () => [ch[0], ch[1] - 60];
    if (!a.seat) a.face = -1;
    yield* D.until(a, () => F.world.boomfDone, 6);
    yield* D.surprise(a);
    a.relax(true);
    a.look = () => [262, 740];
    if (!a.seat) a.face = -1;
    yield* D.wait(a, 1.6);
  };
})();
