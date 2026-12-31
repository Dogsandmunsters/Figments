/* A character: where he is, how he is standing, what he is doing.
   What he is doing is always one "act": a little script (a JavaScript generator) made of steps such as
   walk here, pick that up, wait. An act can be interrupted between any two steps; its "finally" part tidies up. */
'use strict';
(function () {
  const F = FIG;
  F.TRAITS = {
    // speed ratios come from the design notes: 0.81 : 0.9 : 1
    filbert: {
      name: 'Filbert',
      letter: 'F',
      speed: 0.9,
      stride: 1.02,
      hip: 232 / 745,
      rest: [-0.097, 0.306],
      head: 0.72,
      sh: [-0.134, 0.593]
    },
    clyde: {
      name: 'Clyde',
      letter: 'C',
      speed: 1.0,
      stride: 1.18,
      hip: 197 / 575,
      rest: [0.052, 0.282],
      head: 0.95,
      sh: [-0.066, 0.696]
    },
    drizzle: {
      name: 'Drizzle',
      letter: 'D',
      speed: 0.81,
      stride: 0.62,
      hip: 64 / 540,
      rest: [-0.055, 0.311],
      head: 0.74,
      sh: [-0.233, 0.637]
    }
  };

  const WALK = 1.25; // Filbert-heights per second
  const NUM = ['lean', 'head', 'tilt', 'crouch', 'lift', 'tail', 'swing', 'ears'],
    QUICK = { head: 9, lean: 8, crouch: 9, tilt: 9, lift: 14, tail: 6, swing: 9, ears: 9 };

  class Actor {
    constructor(who, scene, x, y) {
      Object.assign(this, F.TRAITS[who], {
        who,
        scene,
        x,
        y,
        face: 1,
        turn: 1,
        alpha: 1,
        depth: null,
        carry: null,
        act: null,
        queue: null,
        st: {},
        hopY: 0
      });
      this.pose = {
        lean: 0,
        head: 0,
        tilt: 0,
        crouch: 0,
        lift: 0,
        tail: 0,
        swing: 0,
        ears: 0,
        lid: 0,
        mouth: 0,
        walk: 0,
        phase: 0,
        hand: null,
        far: null,
        breath: 0
      };
      this.want = {};
      this.look = null;
      this.headDir = 1;
      this.headClock = 0;
      this.blink = F.rr(1, 4);
      this.clock = F.rr(0, 9);
      this.talk = 0;
      this.vx = 0;
      this.vy = 0;
      this.earV = 0;
      this.leftFor = 0;
      this.history = [];
      this.boredom = 0;
      this.stepClock = 0;
      this.box = null;
      this.idleFor = 0;
    }
    get fh() {
      return F.fhAt(this.scene, this.y);
    }
    get tall() {
      return this.fh * F.PROPORTION[this.who];
    }
    headAt() {
      return [
        this.x + this.turn * this.fh * 0.06,
        this.y +
          this.hopY -
          this.fh * (this.head * (this.pose.sit ? 0.84 : 1) - 0.16 * this.pose.crouch - (0.1 * Math.abs(this.pose.lean)) / 34)
      ];
    }
    handAt() {
      // where the hand is in the world, allowing for leaning and crouching
      const h = this.pose.hand || this.rest,
        l = (this.pose.lean * Math.PI) / 180,
        x = this.sh[0] + h[0],
        y = this.sh[1] - h[1] - this.hip,
        c = Math.cos(l),
        s = Math.sin(l);
      return [
        this.x + this.turn * this.fh * (x * c + y * s),
        this.y + this.hopY - this.fh * (this.hip + y * c - x * s - 0.16 * this.pose.crouch)
      ];
    }
    onScreen(m) {
      return F.inView(this.scene, this.x, this.y - this.tall / 2, m === undefined ? this.fh * 0.4 : m);
    }
    get pan() {
      return F.clamp(((this.x - F.view.x) / F.view.w) * 1.4, -1, 1);
    }
    heard() {
      if (this.peep) return 0.85;
      return this.scene === F.view.scene ? (this.onScreen(200) ? 1 : 0.35) : 0;
    }

    // ---- poses ------------------------------------------------------------------------------------
    set(p) {
      Object.assign(this.want, p);
      return this;
    }
    relax(keepSeat) {
      const s = this.want.sit;
      this.want = keepSeat && s ? { sit: true } : {};
      this.look = null;
      return this;
    }
    /** Reach towards something h Filbert-heights off the ground (0 = the floor, .4 = a table). */
    reach(h, far) {
      const t = F.clamp((0.4 - h) / 0.4, 0, 1);
      return this.set({
        lean: 34 * t,
        crouch: 0.85 * t,
        hand: [far || 0.24, F.lerp(0.1 - Math.max(0, h - 0.4) * 0.8, 0.37, t)],
        head: 12 * t
      });
    }
    say(mood, text, secs) {
      const v = this.heard();
      let d = F.TRAITS[this.who] ? 0.7 : 0;
      if (v) d = F.audio.voice(this.who, mood, { vol: v, pan: this.peep ? 0.4 : this.pan });
      else d = 0.6;
      this.talk = Math.max(this.talk, d);
      this.moodNow = mood;
      if (text) F.bubble(this, text, secs || Math.max(1.6, 0.9 + text.length * 0.07));
      return d;
    }
    sfx(name, vol) {
      const v = this.heard() * (vol === undefined ? 1 : vol);
      if (v) F.audio.sfx(name, { vol: v, pan: this.pan });
    }

    // ---- acts ---------------------------------------------------------------------------------------
    /** Start doing something. rank decides who may interrupt: see director.js. */
    start(name, gen, o) {
      this.stop();
      this.act = Object.assign({ name, gen, rank: 1, must: false, t: 0, cue: '', travel: false }, o);
      this.leftFor = 0;
      this.idleFor = 0;
      this.boredom = 0;
      this.lastStep = null;
      if (!(o && o.quiet)) F.note(this, (o && o.why ? o.why + ' → ' : '') + name);
      return this.act;
    }
    stop() {
      const a = this.act;
      if (!a) return;
      this.act = null;
      try {
        a.gen.return();
      } catch (e) {
        F.oops(e, this, a);
      }
      this.vx = this.vy = 0;
      if (!this.act) {
        if (!this.seat) this.hopY = 0;
        this.relax(this.seat);
      }
    }
    get busy() {
      return !!this.act;
    }

    update(dt) {
      const P = this.pose,
        W = this.want;
      this.clock += dt;
      // characters left behind in the middle of something freeze until we come back (or until the time set in data/settings.js runs out)
      const act = this.act,
        seen = this.onScreen(this.fh * 1.5);
      if (act) {
        let go = true;
        if (seen || act.stage) this.leftFor = 0;
        else {
          this.leftFor += dt;
          if (!act.travel && !act.must && this.leftFor < F.settings.leftBehindSeconds) go = false;
        }
        this.frozen = !go;
        if (go) {
          act.t += dt;
          this.boredom += dt;
          try {
            const r = act.gen.next(dt);
            if (r.done && this.act === act) {
              this.act = null;
              this.vx = this.vy = 0;
              this.relax(this.seat);
            }
          } catch (e) {
            F.oops(e, this, act);
            if (this.act === act) this.act = null;
            this.vx = this.vy = 0;
            this.relax(this.seat);
          }
        }
      } else {
        this.frozen = false;
        this.idleFor += dt;
      }

      // ease the pose towards what is wanted
      if (this.frozen) return;
      const carry = this.carry && !W.stowed ? F.holdPose(this) : null,
        hand = W.hand !== undefined ? W.hand : carry ? carry.hand : null,
        far = W.far !== undefined ? W.far : carry ? carry.far || null : null;
      for (const n of NUM) {
        let v = W[n] || 0;
        if (n === 'head') v += this.lookAngle();
        P[n] += (v - P[n]) * (1 - Math.exp(-dt * QUICK[n]));
      }
      const k = 1 - Math.exp(-dt * (W.quick || 11));
      for (const [n, t, r] of [
        ['hand', hand, this.rest],
        ['far', far, [0.12, 0.28]]
      ]) {
        const to = t || r;
        let h = P['_' + n] || r;
        h = [h[0] + (to[0] - h[0]) * k, h[1] + (to[1] - h[1]) * k];
        P['_' + n] = h;
        P[n] = t || F.dist(h[0], h[1], r[0], r[1]) > 0.035 ? h : null;
      }
      P.still = W.still || null;
      P.stillFixed = !!W.stillFixed;
      P.squash = this.squashNow(dt);
      P.sit = !!W.sit;
      P.noLegs = !!W.noLegs;
      P.headOver = !!W.headOver;
      P.roll = W.roll === undefined ? 0 : W.roll;
      P.bend = W.bend;
      P.breath = Math.sin(this.clock * (W.asleep ? 1.3 : 2.1)) * (W.asleep ? 2.4 : 1);
      // blinking
      this.blink -= dt;
      if (this.blink < -0.13) this.blink = F.rr(1.6, 5.2);
      P.lid = W.lid !== undefined ? W.lid : this.blink < 0 ? 1 : 0;
      // mouth
      this.talk = Math.max(0, this.talk - dt);
      const m = W.mouth !== undefined ? W.mouth : this.talk > 0 ? 0.25 + 0.65 * Math.abs(Math.sin(this.clock * 13)) : 0;
      P.mouth += (m - P.mouth) * (1 - Math.exp(-dt * 26));
      // turning: the paper figure swings round, with the face passing through "front"
      const goal = this.face;
      if (this.turn !== goal) this.turn = F.clamp(this.turn + Math.sign(goal - this.turn) * dt * 13, -1, 1);
      let hd = 1;
      if (W.front) hd = 0;
      else if (this.look && W.back === undefined) {
        const [lx] = this.lookPoint();
        if (!this.moving && (lx - this.x) * this.face < -this.fh * 0.16) hd = -1;
        else if (this.moving && (lx - this.x) * this.face < -this.fh * 0.5 && this.lookHard) hd = -1;
      } else if (W.back) hd = -1;
      this.headClock -= dt;
      if (this.headDir !== hd && this.headClock <= 0) {
        this.headDir += Math.sign(hd - this.headDir);
        this.headClock = 0.075;
      }
      P.front = this.headDir === 0;
      P.back = this.headDir < 0;
      // legs
      const sp = Math.hypot(this.vx, this.vy / F.SQUASH),
        moving = sp > 2;
      this.moving = moving;
      P.walk += ((moving ? 1 : 0) - P.walk) * (1 - Math.exp(-dt * 14));
      if (moving) {
        const before = P.phase;
        P.phase = (P.phase + ((sp * dt) / (this.fh * F.PROPORTION[this.who] * this.stride)) * 8) % 8;
        if (Math.floor(before / 4) !== Math.floor(P.phase / 4)) {
          this.sfx('step', 0.8);
          if (this.onStep) this.onStep();
        }
      } else if (P.walk < 0.05) P.phase = 0;
      // Drizzle's ears swing on a spring
      const drag = ((-this.vx * this.turn) / this.fh) * 13 + ((P.head - (this.lastHead || 0)) / Math.max(dt, 0.001)) * 0.02;
      this.lastHead = P.head;
      const e = this.st.ear || 0;
      this.earV += (-(e - F.clamp(drag, -26, 26)) * 60 - this.earV * 6) * dt;
      this.st.ear = F.clamp(e + this.earV * dt, -45, 45);
    }
    squashNow(dt) {
      const s = this.want.still || 'x';
      if (s !== this.lastStill) {
        this.lastStill = s;
        this.pop = 0;
      }
      this.pop = Math.min(1, (this.pop === undefined ? 1 : this.pop) + dt * 5);
      return (this.want.squash || 1) * (1 - 0.1 * F.hump(this.pop));
    }
    lookPoint() {
      const l = this.look;
      if (!l) return [this.x + this.face, this.headAt()[1]];
      if (typeof l === 'function') return l();
      if (l.headAt) return l.headAt();
      if (l.kind) return F.thingPoint(l);
      return l;
    }
    lookAngle() {
      if (!this.look || this.want.front) return 0;
      const [lx, ly] = this.lookPoint(),
        [hx, hy] = this.headAt();
      return F.clamp(Math.atan2(ly - hy, Math.max(Math.abs(lx - hx), this.fh * 0.35)) * 57.3 * 0.85, -32, 30);
    }

    draw(ctx) {
      const fh = this.fh,
        y = this.y + this.hopY;
      ctx.globalAlpha *= this.alpha;
      if (this.clip) {
        ctx.beginPath();
        ctx.rect(...this.clip);
        ctx.clip();
      }
      if (!this.noShadow) {
        ctx.save();
        ctx.globalAlpha *= 0.26 * F.clamp(1 + (this.hopY / fh) * 1.2 - this.pose.lift * 0.8, 0.2, 1);
        ctx.fillStyle = '#1a1420';
        ctx.beginPath();
        ctx.ellipse(
          this.x + (this.who === 'clyde' ? -this.turn * fh * 0.03 : 0),
          this.y + 1,
          fh * (this.pose.roll ? 0.42 : 0.25),
          fh * 0.055,
          0,
          0,
          7
        );
        ctx.fill();
        ctx.restore();
      }
      const face = Math.abs(this.turn) < 0.22 ? 0.22 * (this.turn < 0 ? -1 : 1) : this.turn,
        hold =
          this.carry && !this.want.stowed
            ? (g, mode) => F.drawHeld(g, this, mode)
            : this.want.prop
              ? (g, mode) => F.drawProp(g, this, mode)
              : null;
      F.drawPuppet(ctx, this.who, this.x, y, fh, face, this.pose, this.st, hold);
      const w = fh * 0.3,
        h = this.tall * (this.pose.sit ? 0.8 : 1);
      this.box = [this.x - w, y - h, this.x + w, y];
    }
  }

  F.Actor = Actor;
  F.cast = [];
  F.who = n => F.cast.find(a => a.who === n || a.letter === n || a.name === n);

  F.oops = function (e, who, act) {
    F.errors = F.errors || [];
    F.errors.push((who ? who.who + ' / ' + (act ? act.name : '') + ': ' : '') + ((e && e.stack) || e));
    if (F.errors.length < 30) console.error('FIGMENTS', who ? who.who : '', act ? act.name : '', e);
  };

  // ================================================ the steps that acts are made of ================================================
  const D = (F.do = {});

  D.wait = function* (a, t) {
    t = Array.isArray(t) ? F.rr(t[0], t[1]) : t;
    while (t > 0) t -= yield;
  };

  /** Run until test() is true, or for at most t seconds. */
  D.until = function* (a, test, t) {
    t = t || 30;
    while (!test() && t > 0) t -= yield;
  };

  D.tween = function* (a, t, f) {
    let k = 0;
    f(0);
    while (k < 1) {
      k = Math.min(1, k + (yield) / t);
      f(k);
    }
  };

  D.face = function* (a, x) {
    const f = typeof x === 'number' ? (x > a.x ? 1 : -1) : x.x > a.x ? 1 : -1;
    if (Math.abs((typeof x === 'number' ? x : x.x) - a.x) > 3 && f !== a.face) {
      a.face = f;
      yield* D.wait(a, 0.17);
    }
  };

  D.lookOut = function* (a, t) {
    const l = a.look;
    a.look = null;
    a.set({ front: true, tilt: a.who === 'drizzle' ? -9 : 0, ears: a.who === 'drizzle' ? 10 : 0 });
    yield* D.wait(a, t || 0.8);
    a.set({ front: false, tilt: 0, ears: 0 });
    a.look = l;
  };

  D.lookAt = function* (a, what, t) {
    a.look = what;
    yield* D.wait(a, t || 1);
  };

  /** Nobody should stand on top of anybody else: if (x,y) is taken, or somebody is on his way there, find somewhere close by. */
  F.clearSpot = function (a, x, y) {
    const fh = F.fhAt(a.scene, y),
      rest = F.cast.filter(b => b !== a && b.scene === a.scene && !b.riding).map(b => b.goal || [b.x, b.y]),
      ok = (px, py) => !rest.some(q => Math.abs(q[0] - px) < fh * 0.5 && Math.abs(q[1] - py) < fh * 0.2);
    if (ok(x, y)) return [x, y];
    const side = a.x < x ? -1 : 1;
    for (const [dx, dy] of [
      [0.6, 0],
      [-0.6, 0],
      [0.4, 0.24],
      [-0.4, 0.24],
      [0.4, -0.24],
      [-0.4, -0.24],
      [1, 0],
      [-1, 0],
      [0, 0.3],
      [0, -0.3],
      [1.2, 0.2],
      [-1.2, 0.2]
    ]) {
      const px = x + dx * side * fh,
        py = y + dy * fh;
      if (ok(px, py) && F.canStand(a.scene, px, py)) return [px, py];
    }
    return [x, y];
  };

  /** Walk to a point in the same place. o: run, slow, stop(): give up when true */
  D.walk = function* (a, x, y, o) {
    o = o || {};
    const act = a.act;
    if (a.seat) yield* D.getUp(a);
    if (!o.exact) [x, y] = F.clearSpot(a, x, y);
    a.goal = [x, y];
    const path = F.route(a.scene, a.x, a.y, x, y),
      was = act && act.travel;
    if (act) act.travel = true;
    let i = 0,
      stuck = 0;
    try {
      while (i < path.length) {
        const [px, py] = path[i],
          dt = yield,
          fh = a.fh,
          v = WALK * a.speed * fh * (o.run ? 1.75 : o.slow ? 0.6 : 1) * (a.fast || 1),
          dx = px - a.x,
          dy = py - a.y,
          d = Math.hypot(dx, dy / F.SQUASH);
        if (o.stop && o.stop()) return false;
        const step = v * dt;
        if (d <= step || d < 1.5) {
          a.x = px;
          a.y = py;
          i++;
          stuck = 0;
          continue;
        }
        a.vx = (dx / d) * v;
        a.vy = (dy / d) * v;
        a.x += a.vx * dt;
        a.y += a.vy * dt;
        if (Math.abs(dx) > fh * 0.06 && !o.keepFace) a.face = dx > 0 ? 1 : -1;
        else if (o.backwards) a.face = dx > 0 ? -1 : 1;
        if ((stuck += dt) > 40) return false;
      }
      return true;
    } finally {
      a.vx = a.vy = 0;
      a.goal = null;
      if (act) act.travel = was;
    }
  };

  /** Go to a point anywhere, through the front door if need be. */
  D.go = function* (a, scene, x, y, o) {
    if (a.scene !== scene) yield* D.through(a);
    return yield* D.walk(a, x, y, o);
  };

  /** Go and stand at arm's length from something, facing it. */
  D.beside = function* (a, what, gap, o) {
    if (what.scene && a.scene !== what.scene) yield* D.through(a);
    if (what.on) {
      // on a table: use the nearest place that nobody is standing in
      const T = F.tables[what.on],
        free = T.stands.filter(
          q => !F.cast.some(b => b !== a && b.scene === a.scene && !b.seat && F.dist(b.x, b.y, q[0], q[1]) < 60)
        ),
        list = (free.length ? free : T.stands)
          .slice()
          .sort(
            (p, q) =>
              F.dist(p[0], p[1], a.x, a.y) +
              Math.abs(p[0] - what.x) * 0.8 -
              F.dist(q[0], q[1], a.x, a.y) -
              Math.abs(q[0] - what.x) * 0.8
          );
      yield* D.walk(a, list[0][0], list[0][1], Object.assign({ exact: true }, o));
      yield* D.face(a, what.x);
      return;
    }
    if (what.standAt) {
      const s = what.standAt;
      yield* D.walk(a, s[0], s[1], o);
      yield* D.face(a, what.x);
      return;
    }
    const g = (gap || 0.36) * F.fhAt(a.scene, what.y),
      side = what.side || (a.x < what.x ? -1 : 1),
      y = what.y + (what.dy === undefined ? 3 : what.dy);
    let best = null;
    for (const s of [side, -side])
      for (const k of [1, 1.3, 0.8]) {
        const x = what.x + s * g * k;
        if (F.canStand(a.scene, x, y) && !best) best = [x, y];
      }
    if (!best) best = F.nearestGround(a.scene, what.x + side * g, y);
    if (F.dist(a.x, a.y, best[0], best[1]) > a.fh * 0.08 || a.seat) yield* D.walk(a, best[0], best[1], o);
    yield* D.face(a, what.x);
  };

  /** Through Filbert's front door, from whichever side he is on. */
  D.through = function* (a, o) {
    o = o || {};
    const act = a.act,
      from = a.scene,
      to = from === 'inside' ? 'outside' : 'inside',
      here = F.scenes[from],
      there = F.scenes[to],
      was = act && act.travel;
    if (act) act.travel = true;
    if (a.seat) yield* D.getUp(a);
    yield* D.walk(a, here.spots.door.stand[0], here.spots.door.stand[1], { run: o.run, exact: true });
    a.face = 1;
    F.door.hold(a);
    a.set({ hand: [0.24, 0.04] });
    yield* D.wait(a, 0.34);
    a.set({ hand: undefined });
    const lead = F.game.lead === a,
      [dx, dy] = here.marks.doorway,
      x0 = a.x,
      y0 = a.y;
    a.noClip = true;
    try {
      yield* D.tween(a, 0.5, k => {
        a.x = F.lerp(x0, dx, k);
        a.y = F.lerp(y0, dy, k);
        a.alpha = 1 - F.smooth((k - 0.45) / 0.5);
        a.vx = (dx - x0) / 0.5;
        a.vy = (dy - y0) / 0.5;
      });
      a.vx = a.vy = 0;
      const s = there.marks.doorway,
        e = there.spots.door.stand;
      a.scene = to;
      a.x = s[0];
      a.y = s[1];
      if (a.carry) a.carry.scene = to;
      a.face = to === 'inside' ? -1 : F.chance(0.5) ? 1 : -1;
      F.emit('door', { who: a, to, lead });
      yield* D.tween(a, 0.5, k => {
        a.x = F.lerp(s[0], e[0], k);
        a.y = F.lerp(s[1], e[1], k);
        a.alpha = F.smooth(k / 0.5);
        a.vx = (e[0] - s[0]) / 0.5;
        a.vy = (e[1] - s[1]) / 0.5;
      });
    } finally {
      a.alpha = 1;
      a.vx = a.vy = 0;
      F.door.release(a);
      if (act) act.travel = was;
      if (!F.canStand(a.scene, a.x, a.y)) {
        const e = F.scenes[a.scene].spots.door.stand;
        a.x = e[0];
        a.y = e[1];
      }
    }
  };

  // ---- handling things ---------------------------------------------------------------------------------
  const height = (a, t) => (t.z || 0) / F.fhAt(t.scene, t.y);

  D.pickUp = function* (a, t) {
    if (a.carry === t) return true;
    if (a.carry) yield* D.putDown(a);
    if (t.by) {
      const b = t.by;
      yield* D.beside(a, b, 0.5);
      a.look = b;
      yield* D.take(a, b);
      return a.carry === t;
    }
    yield* D.beside(a, t, F.KIND[t.kind].reach || 0.34);
    if (t.by || t.gone || t.hidden) return a.carry === t;
    a.look = t;
    a.reach(height(a, t));
    yield* D.wait(a, 0.42);
    if (t.by || t.gone) {
      a.relax();
      return false;
    }
    F.hold(a, t);
    a.sfx(F.KIND[t.kind].sound || 'pick');
    a.relax();
    yield* D.wait(a, 0.3);
    return true;
  };

  /** Put down whatever he is holding: here, or at a point he can reach. */
  D.putDown = function* (a, x, y, o) {
    const t = a.carry;
    if (!t) return;
    o = o || {};
    if (x !== undefined && !o.here) yield* D.beside(a, { x, y, scene: o.scene || a.scene, dy: o.dy }, o.gap || 0.34);
    const z = o.z || 0;
    a.look = null;
    a.reach(z / a.fh);
    yield* D.wait(a, 0.36);
    if (a.carry !== t) return;
    let px = x === undefined ? a.x + a.face * a.fh * 0.34 : x,
      py = y === undefined ? a.y + 2 : y;
    if (x === undefined) [px, py] = F.nearestGround(a.scene, px, py);
    F.letGo(a, px, py, z, o);
    a.sfx(F.KIND[t.kind].drop || 'put');
    a.relax();
    yield* D.wait(a, 0.25);
  };

  D.freeHands = function* (a) {
    if (a.carry) yield* D.putDown(a);
  };

  /** Take what somebody else is holding. */
  D.take = function* (a, b) {
    const t = b.carry;
    if (!t) return false;
    a.set({ hand: [0.3, 0.12] });
    b.set({ hand: [0.3, 0.12] });
    yield* D.wait(a, 0.4);
    if (b.carry !== t) {
      a.relax();
      return false;
    }
    F.hold(a, t);
    a.sfx('pat');
    b.set({ hand: undefined });
    a.relax();
    yield* D.wait(a, 0.25);
    return true;
  };

  // ---- sitting ---------------------------------------------------------------------------------------------
  D.sit = function* (a, id) {
    const s = F.scenes[a.scene].spots[id],
      other = F.cast.find(b => b !== a && b.seat === s);
    if (a.seat === s) return true;
    if (other) return false;
    yield* D.walk(a, s.stand[0], s.stand[1], { exact: true });
    if (F.cast.find(b => b !== a && b.seat === s)) return false;
    a.face = s.face;
    yield* D.wait(a, 0.15);
    const fy = s.seat[1] + a.hip * F.fhAt(a.scene, s.depth),
      x0 = a.x,
      y0 = a.y;
    a.seat = s;
    a.noShadow = true;
    a.set({ crouch: 0.5, lean: -4 });
    yield* D.wait(a, 0.12);
    yield* D.tween(a, 0.34, k => {
      a.x = F.lerp(x0, s.seat[0], F.smooth(k));
      a.y = F.lerp(y0, fy, F.smooth(k));
      a.hopY = -F.hump(k) * a.fh * 0.16;
      if (k > 0.3) a.depth = s.depth + 0.5;
    });
    a.hopY = 0;
    a.want.crouch = a.want.lean = 0;
    a.set({ sit: true });
    a.sfx('puff', 0.5);
    return true;
  };

  D.getUp = function* (a) {
    const s = a.seat;
    if (!s) return;
    a.want.sit = false;
    const x0 = a.x,
      y0 = a.y;
    try {
      yield* D.tween(a, 0.3, k => {
        a.x = F.lerp(x0, s.stand[0], F.smooth(k));
        a.y = F.lerp(y0, s.stand[1], F.smooth(k));
        a.hopY = -F.hump(k) * a.fh * 0.1;
        if (k > 0.7) a.depth = null;
      });
    } finally {
      F.unseat(a);
    }
  };

  F.unseat = function (a) {
    const s = a.seat;
    if (!s) return;
    a.x = s.stand[0];
    a.y = s.stand[1];
    a.seat = null;
    a.depth = null;
    a.hopY = 0;
    a.noShadow = false;
    a.want.sit = false;
  };

  // ---- gestures ----------------------------------------------------------------------------------------------
  D.wave = function* (a, n) {
    for (let i = 0; i < (n || 3); i++) {
      a.set({ ...F.waving(a.who, -1), tilt: 4 });
      yield* D.wait(a, 0.16);
      a.set({ ...F.waving(a.who, 1), tilt: -3 });
      yield* D.wait(a, 0.16);
    }
    a.set({ [a.who === 'drizzle' ? 'hand' : 'far']: undefined, tilt: 0 });
  };

  D.shrug = function* (a) {
    a.look = null;
    a.say('shrug');
    a.set({
      front: true,
      hand: a.who === 'drizzle' ? [0.2, 0.2] : [0.2, 0.06],
      far: [0.24, 0.06],
      tilt: 9,
      lift: 0,
      squash: 1.03
    });
    yield* D.wait(a, 0.75);
    a.set({ front: false, hand: undefined, far: undefined, tilt: 0, squash: 1 });
    yield* D.wait(a, 0.2);
  };

  D.point = function* (a, what) {
    yield* D.face(a, what);
    a.look = what.headAt ? what : null;
    a.set({ hand: a.who === 'drizzle' ? [0.26, 0.14] : [0.3, 0.02] });
  };

  D.nod = function* (a, n) {
    for (let i = 0; i < (n || 2); i++) {
      a.set({ head: 16 });
      yield* D.wait(a, 0.16);
      a.set({ head: -5 });
      yield* D.wait(a, 0.16);
    }
    a.set({ head: 0 });
  };

  D.jump = function* (a, h, t) {
    yield* D.tween(a, t || 0.34, k => {
      a.hopY = -F.hump(k) * a.fh * (h || 0.12);
    });
    a.hopY = 0;
  };

  D.surprise = function* (a) {
    a.set({ hand: [0.1, -0.16], far: [0.2, -0.16], squash: 1.05, head: -10 });
    yield* D.jump(a, 0.1, 0.3);
  };

  /** Over he goes: backwards (dir -1) or on to his face (1). */
  D.fall = function* (a, dir, lie) {
    dir = dir || -1;
    a.set({ hand: [0.18, -0.18], far: [0.24, -0.14], lid: 0 });
    a.relaxFrom = null;
    try {
      yield* D.tween(a, 0.48, k => a.set({ roll: dir * 84 * F.bounce(k) }));
      a.sfx('thud', 0.8);
      F.effects.puff(a.scene, a.x + dir * a.face * a.fh * 0.3, a.y, 7);
      a.set({ hand: undefined, far: undefined, lid: 1 });
      yield* D.wait(a, 0.35);
      a.set({ lid: 0 });
      yield* D.wait(a, lie || 0.7);
      yield* D.tween(a, 0.4, k => a.set({ roll: dir * 84 * (1 - F.smooth(k)) }));
    } finally {
      a.set({ roll: 0 });
      delete a.want.lid;
    }
  };

  F.hasSpace = (a, d) => F.canStand(a.scene, a.x + d * a.fh, a.y);
  // small message board, so that parts of the game can react to one another
  const ears = {};
  F.on = (n, f) => (ears[n] = ears[n] || []).push(f);

  F.emit = (n, d) =>
    (ears[n] || []).forEach(f => {
      try {
        f(d);
      } catch (e) {
        F.oops(e);
      }
    });
})();
