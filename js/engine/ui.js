/* Speech bubbles, labels and the buttons in the corner. */
'use strict';
(function () {
  const F = FIG,
    V = F.view,
    U = (F.ui = {}),
    FONT = '"Trebuchet MS", "Gill Sans", "Segoe UI", sans-serif';
  U.font = FONT;
  let bubbles = [];

  F.bubble = (a, what, secs) => {
    bubbles = bubbles.filter(b => b.a !== a);
    bubbles.push({ a, text: typeof what === 'string' ? what : null, icon: what.icon, t: 0, life: secs || 2 });
  };

  U.clear = () => {
    bubbles = [];
  };

  U.update = dt => {
    bubbles = bubbles.filter(b => (b.t += dt) < b.life);
  };

  const round = (U.round = (ctx, x, y, w, h, r) => {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  });

  function wrap(ctx, text, max) {
    const out = [];
    let l = '';
    for (const w of text.split(' ')) {
      const n = l ? l + ' ' + w : w;
      if (ctx.measureText(n).width > max && l) {
        out.push(l);
        l = w;
      } else l = n;
    }
    out.push(l);
    return out;
  }

  F.drawBubbles = function (ctx) {
    const u = 1 / V.scale,
      size = F.clamp(V.ch * 0.03, 17, 27) * u;
    for (const b of bubbles) {
      if (b.a.scene !== V.scene && !b.a.peep) continue;
      if (b.a.alpha !== undefined && b.a.alpha < 0.3 && !b.a.peep) continue;
      const k = Math.min(1, b.t * 7) * Math.min(1, (b.life - b.t) * 5);
      let [hx, hy] = b.a.peep ? [(b.a.peep[0] + b.a.peep[2]) / 2, b.a.peep[1] + 60] : b.a.headAt();
      hy -= (b.a.fh || 100) * 0.26;
      ctx.save();
      ctx.font = `600 ${size}px ${FONT}`;
      const p = size * 0.62;
      let w,
        h,
        lines = null;
      if (b.text) {
        lines = wrap(ctx, b.text, Math.min(V.w * 0.42, size * 15));
        w = Math.max(...lines.map(l => ctx.measureText(l).width)) + p * 2;
        h = lines.length * size * 1.22 + p * 1.3;
      } else {
        w = size * 3.4;
        h = size * 2.9;
      }
      const top = hy - h - size * 0.8,
        r = (b.a.fh || 100) * 0.24,
        wide = r + size * 0.9 + w + 8 * u,
        right = b.a.leftBubble ? hx - wide < V.left : hx < V.left + V.w * 0.5,
        beside = b.a.leftBubble || top < V.top + 6 * u;
      let x = F.clamp(hx - w * 0.5, V.left + 8 * u, V.left + V.w - w - 8 * u),
        y = top;
      if (beside) {
        hy += (b.a.fh || 100) * 0.26;
        x = right ? hx + r + size * 0.9 : hx - r - size * 0.9 - w;
        y = F.clamp(hy - h * 0.5, V.top + 8 * u, V.top + V.h - h - 8 * u);
      }
      const s = 0.6 + 0.4 * F.easeOut(k);
      ctx.globalAlpha *= k;
      ctx.translate(hx, hy);
      ctx.scale(s, s);
      ctx.translate(-hx, -hy);
      ctx.shadowColor = 'rgba(30,16,8,.35)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 3;
      ctx.fillStyle = '#fffaf0';
      round(ctx, x, y, w, h, size * 0.75);
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.lineWidth = 2.4 * u;
      ctx.strokeStyle = '#4b2c1a';
      ctx.stroke();
      ctx.beginPath();
      if (beside) {
        const e = right ? x : x + w,
          q = right ? 1 : -1,
          ty = F.clamp(hy, y + size * 0.9, y + h - size * 0.9);
        ctx.moveTo(e + q * u, ty - size * 0.4);
        ctx.lineTo(e - q * size * 0.75, hy);
        ctx.lineTo(e + q * u, ty + size * 0.4);
        ctx.fillStyle = '#fffaf0';
        ctx.fill();
        ctx.stroke();
        ctx.fillRect(e + (right ? -1.2 * u : -3 * u), ty - size * 0.36, 4.2 * u, size * 0.72);
      } else {
        const tx = F.clamp(hx, x + size, x + w - size);
        ctx.moveTo(tx - size * 0.42, y + h - u);
        ctx.lineTo(hx, y + h + size * 0.72);
        ctx.lineTo(tx + size * 0.42, y + h - u);
        ctx.fillStyle = '#fffaf0';
        ctx.fill();
        ctx.stroke();
        ctx.fillRect(tx - size * 0.38, y + h - 3.2 * u, size * 0.76, 4 * u);
      }
      ctx.fillStyle = '#3a2012';
      if (lines) {
        ctx.textBaseline = 'top';
        ctx.textAlign = 'center';
        lines.forEach((l, i) => ctx.fillText(l, x + w / 2, y + p * 0.78 + i * size * 1.22));
      } else if (b.icon === 'walk') {
        for (let i = 0; i < 4; i++) {
          const on = b.t * 3 > i ? 1 : 0.22;
          ctx.save();
          ctx.globalAlpha *= on;
          ctx.translate(x + w * (0.2 + i * 0.2), y + h * (i % 2 ? 0.62 : 0.36));
          ctx.fillStyle = '#7a4a26';
          ctx.beginPath();
          ctx.ellipse(0, 0, size * 0.3, size * 0.19, 0, 0, 7);
          ctx.fill();
          for (const q of [-0.17, 0, 0.17]) {
            ctx.beginPath();
            ctx.ellipse(size * 0.38, size * q, size * 0.1, size * 0.07, 0, 0, 7);
            ctx.fill();
          }
          ctx.restore();
        }
      } else if (F.art.sprites[b.icon]) {
        const q = F.art.sprites[b.icon],
          z = Math.min((w * 0.7) / q.w, (h * 0.7) / q.h);
        F.drawSprite(ctx, b.icon, x + w / 2, y + h / 2, z, { pt: [q.w / 2, q.h / 2] });
      }
      ctx.restore();
    }
  };

  /** A little label beside the hand. */
  U.tag = function (ctx, text, x, y, alpha) {
    ctx.save();
    const s = F.clamp(V.ch * 0.021, 13, 19);
    ctx.globalAlpha = alpha === undefined ? 1 : alpha;
    ctx.font = `600 ${s}px ${FONT}`;
    const w = ctx.measureText(text).width + s * 1.2,
      h = s * 1.65;
    x = F.clamp(x, 6, V.cw - w - 6);
    y = F.clamp(y, 6, V.ch - h - 6);
    ctx.fillStyle = 'rgba(58,32,18,.88)';
    round(ctx, x, y, w, h, h / 2);
    ctx.fill();
    ctx.fillStyle = '#fff3d6';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x + s * 0.6, y + h / 2 + 1);
    ctx.restore();
  };
})();
