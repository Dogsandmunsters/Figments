/* The player's hand. Its four forms, as in the design notes:
     OPEN       moves freely; the screen scrolls with it, or with the lead character when it is left alone
     TAPPING    over a character; click to make him the lead
     BECKONING  the lead follows the hand
     POINTING   beckoning, and over an object, place or other character; click and the lead does something about it

   There is only ever one hand on the screen. While the player is not using it, the story and the curtain call may borrow it
   to show what to do, and then it moves by itself, a little ghostly. The moment the player moves, they have it back. */
'use strict';
(function () {
  const F = FIG,
    D = F.do,
    X = F.acts,
    E = F.effects;

  const P = (F.player = {
    x: 0,
    y: 0,
    mode: 'open',
    form: 'open',
    movedAt: -99,
    still: 99, // seconds since the player last moved it
    ledAt: -99,
    seen: false,
    touch: false,
    down: false,
    press: 0,
    over: null,
    world: [0, 0],
    pings: [],
    hintAt: -99,
    alpha: 0,
    guide: null // the hand while it is borrowed: x, y, form, press, alpha; for the curtain call also size, time, wave
  });

  const V = F.view;

  // ---- whose hand is it? ------------------------------------------------------------------------------------
  const GHOSTLY = 0.8;
  const showing = () => P.seen && (!P.touch || P.down || P.still < 1.4 || P.mode === 'beckon');

  /** Has the player left the hand alone for this many seconds? */
  P.resting = secs => !P.down && (!P.seen || P.still > secs);

  /** Borrow the hand. Ask again every tick for as long as it is needed; after that it goes back by itself. */
  P.borrow = function () {
    if (!P.guide) {
      const [x, y] = home();
      P.guide = { x, y, form: 'open', press: 0, alpha: showing() ? 1 : GHOSTLY };
      P.alpha = 0;
    }
    P.guide.held = true;
    return P.guide;
  };

  /** Where the player left it, or just off the screen if it was not showing. */
  const home = () => (showing() ? [P.x, P.y] : [V.cw * 0.8, V.ch + 60]);

  function lent(dt) {
    const g = P.guide;
    g.press = Math.max(0, g.press - dt * 4);
    if (g.held) g.alpha = Math.max(GHOSTLY, g.alpha - dt * 0.5);
    else {
      const [x, y] = home(),
        q = 1 - Math.exp(-dt * 5);
      g.x += (x - g.x) * q;
      g.y += (y - g.y) * q;
      g.form = 'open';
      if (F.dist(g.x, g.y, x, y) < 5) P.putAway(showing());
    }
    g.held = false;
  }

  /** The borrowed hand is gone; the player's own is there again, or not. */
  P.putAway = function (back) {
    P.guide = null;
    P.alpha = back ? 1 : 0;
  };

  /** The player has moved it: they have it back, wherever it was and whatever it was doing. */
  function moved() {
    P.seen = true;
    P.still = 0;
    P.movedAt = F.game.time;
    if (P.guide || (F.game.paused && !P.touch)) P.putAway(true); // at once: nothing fades in while the game is paused
  }

  /** Where the hand is in the picture, whoever is moving it. */
  P.at = () => (P.guide ? F.toWorld(P.guide.x, P.guide.y) : P.world);

  // ---- what is under the hand? -----------------------------------------------------------------------------
  const inBox = (b, x, y, m) => b && x > b[0] - m && x < b[2] + m && y > b[1] - m && y < b[3] + m;

  function under(x, y) {
    const m = (P.touch ? 22 : 9) / V.scale,
      lead = F.game.lead,
      open = P.mode === 'open',
      found = [];
    F.cast.forEach(a => {
      if (a.scene === V.scene && a.alpha > 0.4 && !(a === lead && !open) && inBox(a.box, x, y, 2))
        found.push({ d: a.depth || a.y, s: 0, cue: F.cueOf.actor(a) });
      if (a === lead && !open && inBox(a.box, x, y, -4)) found.push({ d: -1, s: 9, self: true, cue: F.cueOf.self(a) });
    });
    if (F.rug && V.scene === 'outside' && !F.rug.off && inBox(F.rug.box, x, y, 4))
      found.push({ d: 236, s: 0, cue: F.cueOf.actor(F.rug) });
    if (V.scene === 'inside')
      F.cast.forEach(a => {
        if (a.peep && inBox(a.peep, x, y, 6)) found.push({ d: 5000, s: 0, cue: F.cueOf.actor(a) });
      });
    if (!open) {
      for (const id in F.things) {
        const t = F.things[id];
        if (t.scene !== V.scene || t.by || t.hidden || t.gone || !t.box) continue;
        if (inBox(t.box, x, y, m)) {
          const w = (t.box[2] - t.box[0]) * (t.box[3] - t.box[1]);
          found.push({ d: t.y + (t.over || 0) + 3000 - Math.min(2000, w / 40), s: 1, cue: F.cueOf.thing(t) });
        }
      }
      const spots = F.scenes[V.scene].spots;
      for (const id in spots) if (F.inPoly(x, y, spots[id].poly)) found.push({ d: 0, s: 5, cue: F.cueOf.place(V.scene, id) });
    } else {
      const d = F.scenes[V.scene].spots.door;
      if (F.inPoly(x, y, d.poly)) found.push({ d: 0, s: 5, cue: F.cueOf.place(V.scene, 'door') });
    }
    if (!found.length) return null;
    const small = found.filter(f => f.s === 1);
    if (small.length) return small.sort((a, b) => b.d - a.d)[0];
    return found.sort((a, b) => a.s - b.s || b.d - a.d)[0];
  }

  P.ground = () => {
    const [x, y] = P.world;
    return F.nearestGround(V.scene, x, y);
  };

  // ---- the lead follows the hand ----------------------------------------------------------------------------------
  X['Follow The Hand'] = function* (a) {
    a.face = P.at()[0] > a.x ? 1 : -1;
    yield* D.lookOut(a, 0.65);
    a.say('hello');
    while (F.game.lead === a && P.mode === 'beckon') {
      a.look = P.at;
      if (a.scene !== V.scene) {
        yield;
        continue;
      }
      const [gx, gy] = P.ground(),
        d = F.paces(a.scene, a.x, a.y, gx, gy);
      if (d > 1.05 && !(a.seat && d < 3)) {
        const s = gx > a.x ? -1 : 1,
          [tx, ty] = F.nearestGround(a.scene, gx + s * a.fh * 0.55, gy);
        if (F.dist(a.x, a.y, tx, ty) < 8) {
          yield;
          continue;
        }
        yield* D.walk(a, tx, ty, {
          run: d > 4.2,
          stop: () => {
            const [nx, ny] = P.ground();
            return P.mode !== 'beckon' || F.dist(nx, ny, gx, gy) > 46;
          }
        });
      } else {
        const [hx] = P.at();
        if (!a.seat && Math.abs(hx - a.x) > a.fh * 0.25) a.face = hx > a.x ? 1 : -1;
        yield;
      }
    }
  };

  P.lead = function (a, quiet) {
    F.game.lead = a;
    F.game.watch = null;
    P.mode = 'beckon';
    P.ledAt = F.game.time;
    F.note('The hand', 'taps ' + a.name);
    F.story.tapped(a);
    if (a.act && a.act.must) a.after = true;
    else a.start('Follow The Hand', X['Follow The Hand'](a), { rank: 9, why: 'tapped' });
    if (!quiet && F.audio.musicPlaying() !== a.who) {
      F.audio.music(a.who, { fade: 0.5, vol: 0.55 });
      a.themeAt = F.director.themeAt = F.game.time;
    }
  };

  P.release = function () {
    P.mode = 'open';
    const a = F.game.lead;
    if (a && a.act && a.act.name === 'Follow The Hand') a.stop();
  };

  P.ping = (x, y, big) => P.pings.push({ x, y, t: 0, big });

  /** A click, from the mouse or a finger. */
  P.click = function () {
    P.press = 1;
    const o = under(...P.world),
      c = o && o.cue,
      lead = F.game.lead;
    F.audio.sfx('pat', { vol: 0.5 });
    if (P.mode === 'open') {
      if (c && c.type === 'rug') {
        F.rug.click();
        return;
      }
      if (c && c.type === 'actor') {
        P.ping(c.x, c.actor.y - c.actor.tall * 0.6);
        P.lead(c.actor);
        return;
      }
      if (c && c.type === 'place') {
        P.ping(...P.world);
        F.story.playerLeft();
        F.game.wentAlone = true;
        F.switchView(V.scene === 'inside' ? 'outside' : 'inside');
        return;
      }
      P.hintAt = F.game.time;
      F.cast.forEach(a => {
        if (a.scene === V.scene && !a.act) a.look = () => P.world;
      });
      return;
    }
    if (o && o.self) {
      P.release();
      lead.say('hello');
      return;
    }
    if (!c) {
      P.ping(...P.ground());
      return;
    }
    P.ping(c.x, c.actor ? c.actor.y - 60 : c.thing ? c.y - (c.thing.z || 0) - 10 : P.world[1], true);
    P.mode = 'open';
    if (lead.act && lead.act.name === 'Follow The Hand') lead.stop();
    F.director.order(lead, c);
  };

  // ---- every frame ----------------------------------------------------------------------------------------------------------
  P.update = function (dt) {
    const now = F.game.time,
      lead = F.game.lead,
      G = F.game;
    P.world = F.toWorld(P.x, P.y);
    P.still += dt;
    if (P.guide) lent(dt);
    P.press = Math.max(0, P.press - dt * 5);
    if (P.down) P.press = Math.max(P.press, 0.8);
    P.pings = P.pings.filter(p => (p.t += dt) < 0.7);
    if (lead && lead.after && !(lead.act && lead.act.must)) {
      lead.after = false;
      if (P.mode === 'beckon') lead.start('Follow The Hand', X['Follow The Hand'](lead), { rank: 9, why: 'tapped' });
    }
    if (P.mode === 'beckon' && lead && !lead.act && !lead.after)
      lead.start('Follow The Hand', X['Follow The Hand'](lead), { rank: 9, quiet: true });
    const waiting = P.mode === 'beckon' && lead && lead.act && lead.act.name === 'Follow The Hand';
    if (waiting && now - Math.max(P.movedAt, P.ledAt) > F.settings.handPatience) {
      P.release();
      lead.start('Shrug', D.shrug(lead), { rank: 3, why: 'the hand has stopped moving' });
    }
    const o = (P.over = P.seen && !P.guide && (!P.touch || P.down) ? under(...P.world) : null); // a finger only points while it is down
    P.form = P.mode === 'open' ? (o ? (o.cue.type === 'place' ? 'point' : 'tap') : 'open') : o && !o.self ? 'point' : 'beckon';
    P.alpha += ((showing() && !P.guide ? 1 : 0) - P.alpha) * Math.min(1, dt * 10);
    if (V.scene !== 'outside' || G.fading) return;
    const idle = now - P.movedAt;
    if (G.watch) {
      if (G.watch.scene === 'outside') F.scrollTo(dt, G.watch.x, G.watch.y - 60, true);
      return;
    }
    const ex = (P.x / V.cw - 0.5) * 2,
      ey = (P.y / V.ch - 0.5) * 2,
      sp = q => {
        const k = F.clamp((Math.abs(q) - 0.5) / 0.5, 0, 1);
        return Math.sign(q) * k * k * 820;
      }; // the outer quarter of the screen
    if (P.seen && !(P.touch && !P.down) && (P.mode === 'beckon' ? idle < 9 : idle < 2.6)) F.scrollBy(dt, sp(ex), sp(ey));
    else if (lead && lead.scene === 'outside') F.scrollTo(dt, lead.x, lead.y - 50);
    else F.scrollBy(dt, 0, 0);
  };

  /** On the start-up screen and in the curtain call the hand just moves about. */
  P.idle = dt => {
    P.still += dt;
    P.guide = null;
    P.press = Math.max(0, P.press - dt * 5);
    P.form = 'open';
    P.over = null;
    P.pings.length = 0;
    P.alpha += ((P.seen && !P.touch && !F.title.going ? 1 : 0) - P.alpha) * Math.min(1, dt * 10);
  };

  const size = () => F.clamp(Math.min(V.cw, V.ch) / 11, 52, 96);

  /** The hand itself, the player's or borrowed. This is the only place that draws it, so there can never be two. */
  P.drawHand = function (ctx, form, alpha, time) {
    const g = P.guide || { form, x: P.x, y: P.y, press: P.press, alpha: P.seen ? alpha : 0 },
      s = g.size || size();
    if (g.alpha < 0.02) return;
    F.hand.draw(ctx, g.form, g.x, g.y, s, g.time === undefined ? time : g.time, {
      press: g.press,
      alpha: g.alpha,
      wave: g.wave,
      up: g.y < s * 0.6 && g.form === 'tap', // at the top of the screen there is no room for it above
      shadow: true
    });
  };

  P.draw = function (ctx) {
    // in screen pixels, on top of everything
    const s = size(),
      t = F.game.time;
    for (const p of P.pings) {
      const [x, y] = F.toScreen(p.x, p.y),
        k = p.t / 0.7;
      ctx.save();
      ctx.globalAlpha = (1 - k) * 0.9;
      ctx.strokeStyle = '#fff6c8';
      ctx.lineWidth = 4 * (1 - k) + 1;
      ctx.beginPath();
      ctx.arc(x, y, (p.big ? 14 : 8) + k * 46, 0, 7);
      ctx.stroke();
      ctx.restore();
    }
    P.drawHand(ctx, P.form, P.alpha, t);
    if (P.alpha > 0.02 && P.seen && !P.guide) {
      const c = P.over && P.over.cue;
      if (P.form === 'point' && c && F.ui)
        F.ui.tag(
          ctx,
          c.name === 'Front door' ? (V.scene === 'inside' ? 'Go outside' : 'Filbert’s house') : c.name,
          P.x + s * 0.35,
          P.y + s * 1.05,
          P.alpha
        );
      else if (P.form === 'tap' && F.ui) F.ui.tag(ctx, c.name, P.x + s * 0.2, P.y + s * 0.55, P.alpha);
    }
  };

  P.drawWorld = function (ctx) {
    // glow round whatever is being pointed at, and round the lead's feet while he is being led
    const lead = F.game.lead,
      t = F.game.time;
    if (P.mode === 'beckon' && lead && lead.scene === V.scene && !lead.seat) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255,248,190,.8)';
      ctx.lineWidth = 2.5 / Math.max(0.6, V.scale);
      ctx.setLineDash([9, 8]);
      ctx.lineDashOffset = -t * 22;
      ctx.beginPath();
      ctx.ellipse(lead.x, lead.y + 2, lead.fh * 0.33, lead.fh * 0.095, 0, 0, 7);
      ctx.stroke();
      ctx.restore();
    }
    const c = P.over && P.over.cue;
    if (P.form === 'point' && c && P.alpha > 0.1) {
      let x = c.x,
        y = c.y,
        r = 60;
      if (c.thing && c.thing.box) {
        const b = c.thing.box;
        x = (b[0] + b[2]) / 2;
        y = (b[1] + b[3]) / 2;
        r = Math.max(b[2] - b[0], b[3] - b[1]) * 0.75;
      } else if (c.actor && c.actor.box) {
        const b = c.actor.box;
        x = (b[0] + b[2]) / 2;
        y = (b[1] + b[3]) / 2;
        r = (b[3] - b[1]) * 0.62;
      } else if (c.place) {
        const p = c.place.spot.poly;
        let a = 1e9,
          b = 1e9,
          q = -1e9,
          d = -1e9;
        p.forEach(([u, v]) => {
          a = Math.min(a, u);
          q = Math.max(q, u);
          b = Math.min(b, v);
          d = Math.max(d, v);
        });
        x = (a + q) / 2;
        y = (b + d) / 2;
        r = Math.max(q - a, d - b) * 0.55;
      }
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const k = 0.3 + 0.08 * Math.sin(t * 6),
        g = ctx.createRadialGradient(x, y, r * 0.15, x, y, r);
      g.addColorStop(0, `rgba(255,240,160,${k})`);
      g.addColorStop(1, 'rgba(255,230,120,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, 7);
      ctx.fill();
      ctx.restore();
    }
  };

  // ---- mouse and fingers -------------------------------------------------------------------------------------------------------
  P.listen = function (el) {
    const at = e => {
      const r = el.getBoundingClientRect();
      P.x = e.clientX - r.left;
      P.y = e.clientY - r.top;
      P.world = F.toWorld(P.x, P.y);
    };
    const hold = on => {
      P.down = on;
      document.body.classList.toggle('holding', on); // the computer's own pointer stays hidden, even over a button
    };
    let sx = 0,
      sy = 0;
    el.addEventListener('pointermove', e => {
      const ox = P.x,
        oy = P.y;
      P.touch = e.pointerType === 'touch';
      if (P.down && e.pointerType === 'mouse' && !e.buttons) hold(false); // let go where we could not see it
      at(e);
      if (Math.abs(P.x - ox) + Math.abs(P.y - oy) > 0.5) moved();
    });
    el.addEventListener('pointerdown', e => {
      P.touch = e.pointerType === 'touch';
      at(e);
      moved();
      hold(true);
      sx = P.x;
      sy = P.y;
      F.audio.unlock();
      try {
        el.setPointerCapture(e.pointerId);
      } catch (_) {}
    });
    el.addEventListener('pointerup', e => {
      at(e);
      const was = P.down;
      hold(false);
      P.still = 0;
      P.movedAt = F.game.time;
      if (!was) return;
      if (F.game.state === 'title') {
        if (F.title.going) F.title.go();
        return;
      }
      if (F.game.paused) return;
      if (F.bows.on) {
        F.bows.click(P.x, P.y);
        return;
      }
      if (e.button === 2) {
        P.release();
        return;
      }
      if (P.touch && F.dist(sx, sy, P.x, P.y) > 26) return;
      P.click();
    });
    el.addEventListener('pointercancel', () => hold(false));
    el.addEventListener('contextmenu', e => e.preventDefault());
    el.addEventListener('pointerleave', e => {
      if (e.pointerType === 'mouse' && !P.down) P.seen = false;
    });
  };

  P.reset = () => {
    Object.assign(P, { mode: 'open', form: 'open', over: null, pings: [], hintAt: -99, guide: null });
  };
})();
