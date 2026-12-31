/* Everything around the stage: the start-up choices, the buttons in the corner, help, the keyboard, and the
   designer's view, which shows what each character is thinking about and why he does what he does. */
'use strict';
(function () {
  const F = FIG,
    V = F.view,
    D = (F.designer = { on: false, ground: true, cues: true }),
    P = (F.panels = {}),
    $ = s => document.querySelector(s),
    $$ = s => Array.from(document.querySelectorAll(s));
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  const remember = (k, v) => {
    try {
      if (v === undefined) return localStorage.getItem('figments.' + k);
      localStorage.setItem('figments.' + k, v);
    } catch (_) {}
    return null;
  };

  let pausedByHelp = false;

  const live = () => F.game.state === 'play' || F.game.state === 'bows';

  // ---- sound, pause, watching ---------------------------------------------------------------------------------------------
  function sound(on) {
    F.audio.setOn(on);
    remember('sound', on ? 'on' : 'off');
    const b = $('[data-do=sound]');
    b.setAttribute('aria-pressed', String(on));
    b.title = b.ariaLabel = on ? 'Turn the sound off (M)' : 'Turn the sound on (M)';
    b.classList.toggle('off', !on);
  }

  function pause(on) {
    F.game.paused = on;
    chip();
  }

  function watch(i) {
    const a = F.cast[i],
      G = F.game;
    if (!a || G.state !== 'play') return;
    F.player.release();
    if (F.story.on) F.note('Watching ' + a.name, '');
    G.watch = a;
    if (!F.story.on) G.lead = a;
    if (a.scene !== V.scene) F.switchView(a.scene, a.x, a.y);
    chip();
  }

  function unwatch() {
    F.game.watch = null;
    chip();
  }

  function chip() {
    const G = F.game,
      c = $('#chip'),
      text = !live()
        ? ''
        : G.paused && !pausedByHelp
          ? 'Paused'
          : F.bows.on
            ? 'Curtain call'
            : G.watch
              ? 'Watching ' + G.watch.name
              : '';
    c.hidden = !text;
    document.body.classList.toggle('bowing', F.bows.on); // the button moves out of the way of the names
    if (text) $('#chip span').textContent = text;
    $('#chip button').textContent = G.paused ? 'Carry on' : F.bows.on ? 'Skip' : 'Stop watching';
  }

  P.chip = chip;

  // ---- help -------------------------------------------------------------------------------------------------------------------
  function help(open) {
    const h = $('#help');
    if (open === !h.hidden) return;
    h.hidden = !open;
    if (open) {
      F.player.putAway(); // there are four pictures of the hand on the card already
      if (live() && !F.game.paused) {
        pausedByHelp = true;
        F.game.paused = true;
      }
      $$('#help canvas').forEach(c => {
        const d = Math.min(2, window.devicePixelRatio || 1),
          g = c.getContext('2d'),
          f = c.dataset.hand;
        c.width = 76 * d;
        c.height = 76 * d;
        g.scale(d, d);
        const at = { open: [38, 34], tap: [30, 62], beckon: [38, 34], point: [14, 14] }[f];
        F.hand.draw(g, f, at[0], at[1], 58, 1, {});
      });
      $('#help .done').focus({ preventScroll: true });
      h.scrollTop = 0;
    } else if (pausedByHelp) {
      pausedByHelp = false;
      F.game.paused = false;
    }
    chip();
  }

  // ---- the designer's view -----------------------------------------------------------------------------------------------------
  const RANK = {
    1: 'introspective',
    2: 'his own choice',
    3: 'priority',
    4: 'priority',
    5: 'override',
    6: 'override',
    7: 'override',
    8: 'the story',
    9: 'the player'
  };

  function designer(on) {
    D.on = on;
    $('#designer').hidden = !on;
    document.body.classList.toggle('designing', on);
    $('[data-do=designer]').setAttribute('aria-pressed', String(on));
    if (on) scenes();
    due = 0;
    F.fit();
  }

  let due = 0,
    shownLog = null;

  function scenes() {
    const s = $('#jump');
    s.innerHTML =
      '<option value="">Jump to a scene of the story…</option>' +
      F.story
        .read(F.storyScript)
        .map((q, i) => `<option value="${i + 1}">${i + 1}. ${esc(q.title)}</option>`)
        .join('') +
      '<option value="bows">The curtain call</option>';
  }

  function mind(a) {
    const act = a.act,
      secs = act ? Math.round(act.time || a.boredom || 0) : 0,
      doing = act ? act.name : a.scene !== V.scene ? 'off screen' : 'looking about',
      why = act
        ? `${RANK[act.rank] || ''}${act.why && act.rank !== 8 ? ': ' + act.why.replace(/^(priority|override): /, '') : ''}`
        : '';
    const all = a.considered || [],
      pick = all.findIndex(q => q.chosen),
      list = pick > 5 ? all.slice(0, 5).concat(all[pick]) : all.slice(0, 6),
      top = Math.max(0.01, ...list.map(q => q.w));
    const bored = act && act.rank <= 2 && a.limit ? Math.min(1, a.boredom / a.limit) : 0;
    return `<article><h3><i class="${a.who}"></i>${esc(a.name)} <b>${esc(doing)}</b></h3><p>${esc(why)}${a.carry ? ` · carrying ${esc(F.nameOf(a.carry).toLowerCase())}` : ''}${act && act.must ? ' · must finish' : ''}</p>${bored ? `<div class="meter" title="How bored he is getting with this"><u style="width:${Math.round(bored * 100)}%"></u></div>` : ''}${list.length && !F.story.on ? `<ol>${list.map(q => `<li class="${q.chosen ? 'chosen' : ''}"><u style="width:${Math.round((q.w / top) * 100)}%"></u><span>${esc(q.name)}</span></li>`).join('')}</ol>` : ''}</article>`;
  }

  D.refresh = function (dt) {
    if (!D.on || (due -= dt) > 0) return;
    due = 0.25;
    $('#minds').innerHTML = F.game.state === 'play' ? F.cast.map(mind).join('') : '';
    const last = F.log[F.log.length - 1];
    if (last !== shownLog || !F.log.length) {
      shownLog = last;
      $('#log').innerHTML = F.log
        .slice(-60)
        .reverse()
        .map(
          l =>
            `<li><time>${Math.floor(l.t / 60)}:${String(Math.floor(l.t % 60)).padStart(2, '0')}</time> <b>${esc(l.who)}</b> ${esc(l.text)}</li>`
        )
        .join('');
    }
  };

  const EVENTS = {
    present() {
      if (F.story.on) return 'The story has its own presents.';
      F.world.present = false;
      return F.mysteryPresent() ? '' : 'There is already one about.';
    },
    gate() {
      if (!F.lost().length) {
        const t = F.thing('football');
        if (!t || t.by) return 'Nothing is over the wall just now.';
        Object.assign(t, { thrown: true, hidden: true });
      }
      F.returnObjects();
      return '';
    },
    mess() {
      const c = F.thing('teacup');
      if (c && !c.by) c.state = 'tapwater';
      F.effects.clean = 0;
      const n = F.thing('newspaper');
      if (n && !n.by) n.state = 'crumpled';
      for (let i = 0; i < 9; i++) F.effects.track('inside', 1330 - i * 44, 800 + (i % 2) * 14 + i * 4, true, '66,44,22', 1.4);
      F.effects.soot = Math.max(F.effects.soot, 1);
      F.world.boomfDone = true;
      F.effects.fireLit = false;
      return '';
    },
    fire() {
      F.effects.fireLit = !F.effects.fireLit;
      return '';
    },
    bloom() {
      F.effects.wilt = 0;
      F.effects.bloom = 1;
      return '';
    },
    wilt() {
      F.effects.bloom = 0;
      F.effects.wilt = 1;
      return '';
    }
  };

  const cells = {};

  function ground(s) {
    if (cells[s.id]) return cells[s.id];
    const c = document.createElement('canvas');
    c.width = s.gw;
    c.height = s.gh;
    const g = c.getContext('2d');
    g.fillStyle = '#19d3ff';
    for (let j = 0; j < s.gh; j++) for (let i = 0; i < s.gw; i++) if (s.grid[j * s.gw + i]) g.fillRect(i, j, 1, 1);
    return (cells[s.id] = c);
  }

  D.drawGround = function (ctx) {
    if (!D.ground) return;
    const s = F.scenes[V.scene];
    ctx.save();
    ctx.globalAlpha = 0.3;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(ground(s), 0, 0, s.gw * F.CELL, s.gh * F.CELL);
    ctx.restore();
  };

  D.drawWorld = function (ctx) {
    const s = F.scenes[V.scene],
      u = 1 / V.scale,
      label = (text, x, y, c) => {
        ctx.font = `600 ${12 * u}px ${F.ui.font}`;
        const w = ctx.measureText(text).width + 10 * u;
        ctx.fillStyle = c;
        ctx.globalAlpha = 0.86;
        F.ui.round(ctx, x - w / 2, y - 17 * u, w, 17 * u, 5 * u);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#fff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, x, y - 8 * u);
      };
    ctx.save();
    if (D.cues) {
      for (const id in s.spots) {
        const q = s.spots[id];
        F.polyPath(ctx, q.poly);
        ctx.strokeStyle = '#ff6ad5';
        ctx.lineWidth = 2 * u;
        ctx.setLineDash([7 * u, 5 * u]);
        ctx.stroke();
        ctx.setLineDash([]);
        label(q.name, q.look[0], q.look[1], '#a3257e');
      }
      for (const id in F.things) {
        const t = F.things[id];
        if (t.scene === V.scene && !t.by && !t.hidden && !t.gone && t.box)
          label(F.nameOf(t), (t.box[0] + t.box[2]) / 2, t.box[1] - 3 * u, '#1f5fae');
      }
      F.cast.forEach(a => {
        if (a.scene !== V.scene || a.alpha < 0.5) return;
        if (a.goal && a.moving) {
          ctx.strokeStyle = '#ffd400';
          ctx.lineWidth = 3 * u;
          ctx.setLineDash([4 * u, 6 * u]);
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(a.goal[0], a.goal[1]);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.beginPath();
          ctx.arc(a.goal[0], a.goal[1], 6 * u, 0, 7);
          ctx.fillStyle = '#ffd400';
          ctx.fill();
        }
        label((F.game.lead === a ? '★ ' : '') + a.name + (a.act ? ': ' + a.act.name : ''), a.x, a.y + 24 * u, '#7a4310');
      });
    }
    ctx.restore();
  };

  // ---- wiring ---------------------------------------------------------------------------------------------------------------------
  P.playing = on => {
    $('#corner').classList.toggle('playing', on);
    $('#title').hidden = on;
    due = 0;
    pausedByHelp = false;
    help(false);
    chip();
  };

  const DO = {
    help: () => help($('#help').hidden),
    sound: () => {
      F.audio.unlock();
      sound(!F.audio.on);
    },
    designer: () => designer(!D.on),
    home: () => {
      F.game.speed = 1;
      $('#speed').value = '1';
      F.title.open();
    },
    close: () => help(false),
    chip: () => {
      if (F.game.paused) pause(false);
      else if (F.bows.on) F.bows.leave();
      else unwatch();
    },
    ground: () => {
      D.ground = $('#showground').checked;
    },
    cues: () => {
      D.cues = $('#showcues').checked;
    }
  };

  P.start = function () {
    $$('[data-play]').forEach(b => b.addEventListener('click', () => F.title.go(b.dataset.play)));
    $$('[data-do]').forEach(b =>
      b.addEventListener('click', e => {
        if (e.detail) b.blur();
        DO[b.dataset.do]();
      })
    );
    $$('[data-event]').forEach(b =>
      b.addEventListener('click', e => {
        if (e.detail) b.blur();
        if (F.game.state !== 'play') return;
        const say = EVENTS[b.dataset.event]();
        if (say) F.note('Not now:', say);
        due = 0;
      })
    );
    $('#speed').addEventListener('change', e => {
      F.game.speed = +e.target.value;
    });
    $('#jump').addEventListener('change', e => {
      const n = e.target.value;
      e.target.value = '';
      if (!n) return;
      if (F.game.state === 'title') {
        F.title.going = null;
        F.title.begin(n === 'bows' ? 'free' : 'story');
      }
      F.game.curtain = 0;
      if (n === 'bows') F.bows.start(F.story.read(F.storyScript).bows);
      else F.story.skipTo(+n);
    });
    sound(remember('sound') !== 'off');
    // the help speaks of clicking or of tapping: a guess to begin with, then whichever the player really does
    const byFinger = yes => document.body.classList.toggle('by-finger', yes);
    byFinger(matchMedia('(hover: none)').matches);
    for (const kind of ['pointerdown', 'pointermove']) addEventListener(kind, e => byFinger(e.pointerType === 'touch'), true);
    addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey || /^(SELECT|INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
      const k = e.key.toLowerCase(),
        on = F.game.state === 'play';
      if (k === 'escape') {
        if (!$('#help').hidden) help(false);
        else if (F.bows.on) F.bows.leave();
        else if (on) {
          F.player.release();
          unwatch();
        }
      } else if (k === 'h' || k === '?') help($('#help').hidden);
      else if (k === 'm') DO.sound();
      else if (k === 'd') designer(!D.on);
      else if (live() && k === ' ' && e.target.tagName !== 'BUTTON') {
        e.preventDefault();
        if ($('#help').hidden) pause(!F.game.paused);
      } else if (on && '123'.includes(k)) watch(+k - 1);
      else if (on && k === '0') unwatch();
    });
  };
})();
