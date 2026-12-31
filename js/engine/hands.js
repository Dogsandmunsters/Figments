/* The player's hand. Four forms, drawn as outlines so they stay sharp at any size. The pointing hand is
   traced from the glove in the original "player directs Drizzle / Filbert" illustrations; the other three
   are drawn to match it.   FIG.hand.draw(ctx, form, x, y, size, time) - (x,y) is the hot spot. */
'use strict';
(function () {
  const F = FIG;

  // smooth closed curve through points (a third number of 1 marks a sharp corner)
  function blob(pts, open) {
    const p = new Path2D(),
      n = pts.length,
      P = i => pts[(i + n) % n];
    p.moveTo(pts[0][0], pts[0][1]);
    for (let i = 0; i < (open ? n - 1 : n); i++) {
      const a = open && i === 0 ? P(0) : P(i - 1),
        b = P(i),
        c = P(i + 1),
        d = open && i === n - 2 ? P(n - 1) : P(i + 2),
        k = 1 / 6;
      const b1 = b[2] ? [b[0], b[1]] : [b[0] + (c[0] - a[0]) * k, b[1] + (c[1] - a[1]) * k];
      const c1 = c[2] ? [c[0], c[1]] : [c[0] - (d[0] - b[0]) * k, c[1] - (d[1] - b[1]) * k];
      p.bezierCurveTo(b1[0], b1[1], c1[0], c1[1], c[0], c[1]);
    }
    if (!open) p.closePath();
    return p;
  }

  const cuff = (cx, cy, rx, ry, rot) => {
    const p = new Path2D();
    p.ellipse(cx, cy, rx, ry, rot, 0, 7);
    return p;
  };

  // units: about 400 across, y down
  const POINT = {
    hot: [56, 24],
    cuffs: [cuff(326, 292, 100, 72, -0.88)],
    cuffLine: blob(
      [
        [300, 350],
        [318, 316],
        [345, 290],
        [376, 268]
      ],
      true
    ),
    shapes: [
      {
        d: blob([
          [100, 178],
          [122, 184],
          [134, 212],
          [122, 244],
          [100, 252],
          [92, 226],
          [92, 200]
        ]),
        fill: '#c9ccd6'
      },
      {
        d: blob([
          [56, 24],
          [74, 27],
          [92, 48],
          [120, 92],
          [150, 128],
          [166, 134],
          [172, 112],
          [196, 100],
          [226, 104],
          [236, 108],
          [256, 94],
          [286, 100],
          [316, 134],
          [342, 178],
          [356, 214],
          [300, 330],
          [236, 332],
          [166, 324],
          [112, 322],
          [72, 344],
          [44, 350],
          [26, 336],
          [26, 306],
          [50, 282],
          [92, 268],
          [128, 254],
          [140, 224],
          [128, 192],
          [104, 166],
          [76, 118],
          [50, 74],
          [42, 42]
        ])
      }
    ],
    lines: [
      blob(
        [
          [218, 164],
          [238, 188],
          [262, 214]
        ],
        true
      ),
      blob(
        [
          [242, 148],
          [262, 170],
          [284, 198]
        ],
        true
      )
    ]
  };

  const OPEN = {
    hot: [196, 200],
    cuffs: [cuff(204, 372, 92, 40, 0.06)],
    cuffLine: blob(
      [
        [150, 374],
        [190, 384],
        [232, 382],
        [262, 372]
      ],
      true
    ),
    shapes: [
      {
        d: blob([
          [118, 356],
          [106, 306],
          [84, 270],
          [48, 236],
          [20, 202],
          [18, 178],
          [38, 168],
          [64, 182],
          [94, 208],
          [106, 204],
          [100, 160],
          [84, 104],
          [78, 58],
          [90, 34],
          [112, 34],
          [128, 62],
          [142, 118],
          [156, 158],
          [166, 154],
          [166, 104],
          [170, 48],
          [184, 20],
          [206, 20],
          [218, 48],
          [216, 104],
          [214, 156],
          [224, 160],
          [242, 118],
          [262, 68],
          [282, 46],
          [302, 54],
          [306, 80],
          [290, 132],
          [272, 184],
          [278, 196],
          [306, 176],
          [338, 154],
          [360, 156],
          [366, 178],
          [344, 206],
          [312, 240],
          [296, 282],
          [292, 322],
          [292, 356]
        ])
      }
    ],
    lines: [
      blob(
        [
          [140, 238],
          [170, 226],
          [206, 226]
        ],
        true
      ),
      blob(
        [
          [150, 266],
          [196, 250],
          [246, 252]
        ],
        true
      )
    ]
  };

  // tapping: the finger points down at somebody's shoulder
  const TAP = {
    hot: [92, 372],
    cuffs: [cuff(300, 92, 92, 66, 0.72)],
    cuffLine: blob(
      [
        [262, 62],
        [292, 76],
        [322, 100],
        [340, 128]
      ],
      true
    ),
    shapes: [
      {
        d: blob([
          [92, 372],
          [74, 366],
          [70, 342],
          [84, 296],
          [102, 250],
          [106, 232],
          [84, 236],
          [58, 228],
          [50, 206],
          [66, 188],
          [104, 180],
          [140, 168],
          [176, 128],
          [226, 82],
          [330, 168],
          [306, 214],
          [292, 250],
          [276, 276],
          [248, 284],
          [238, 278],
          [226, 300],
          [198, 306],
          [182, 292],
          [172, 290],
          [152, 324],
          [122, 362]
        ])
      }
    ],
    lines: [
      blob(
        [
          [222, 150],
          [206, 180],
          [196, 206]
        ],
        true
      ),
      blob(
        [
          [250, 168],
          [234, 196],
          [224, 222]
        ],
        true
      )
    ]
  };

  // beckoning: palm up, the first finger curls in and out
  const BECK_BODY = [
    [262, 150],
    [296, 164],
    [306, 196],
    [330, 214],
    [334, 244],
    [318, 262],
    [330, 286],
    [318, 312],
    [288, 320],
    [240, 330],
    [186, 352],
    [150, 356],
    [104, 270],
    [118, 236],
    [142, 210]
  ];

  const BECK = bend => {
    const t = bend,
      L = F.lerp,
      tip = [L(178, 262, t), L(18, 74, t)],
      mid = [L(206, 254, t), L(76, 60, t)];
    return {
      hot: [200, 150],
      cuffs: [cuff(112, 318, 88, 58, 0.96)],
      cuffLine: blob(
        [
          [96, 270],
          [100, 306],
          [118, 340],
          [142, 362]
        ],
        true
      ),
      shapes: [
        {
          d: blob([
            [150, 214],
            [140, 170],
            [L(136, 160, t), L(110, 104, t)],
            [L(140, 176, t), L(56, 48, t)],
            [L(154, 212, t), L(18, 26, t)],
            [tip[0], tip[1] - 6],
            [L(198, 282, t), L(28, 92, t)],
            [L(204, 270, t), L(60, 112, t)],
            [L(204, 240, t), L(104, 100, t)],
            [L(208, 214, t), L(140, 120, t)],
            [236, 176],
            [210, 220]
          ])
        },
        { d: blob(BECK_BODY) },
        {
          d: blob([
            [132, 222],
            [116, 186],
            [92, 158],
            [84, 134],
            [98, 118],
            [122, 126],
            [148, 154],
            [172, 190],
            [184, 220],
            [160, 238]
          ])
        }
      ],
      lines: [
        blob(
          [
            [300, 200],
            [276, 206],
            [250, 204]
          ],
          true
        ),
        blob(
          [
            [318, 262],
            [288, 262],
            [258, 254]
          ],
          true
        ),
        blob(
          [
            [214, 262],
            [206, 236],
            [212, 214]
          ],
          true
        )
      ]
    };
  };

  function paint(ctx, h) {
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.strokeStyle = '#15131a';
    const fill = (d, c) => {
      ctx.fillStyle = c || '#ffffff';
      ctx.lineWidth = 15;
      ctx.stroke(d);
      ctx.fill(d);
    };
    h.shapes.forEach(s => fill(s.d, s.fill));
    h.cuffs.forEach(d => {
      ctx.lineWidth = 26;
      ctx.stroke(d);
      ctx.fillStyle = '#ffffff';
      ctx.fill(d);
    });
    ctx.lineWidth = 13;
    ctx.stroke(h.cuffLine);
    ctx.lineWidth = 7;
    h.lines.forEach(d => ctx.stroke(d));
  }

  F.hand = {
    /** form: open | tap | beckon | point.  press 0..1 pushes the hand forward as it clicks.  up: tap from below, not from above. */
    draw(ctx, form, x, y, size, time, opt) {
      opt = opt || {};
      let h,
        rot = 0,
        dx = 0,
        dy = 0;
      const press = opt.press || 0;
      if (form === 'tap') {
        h = TAP;
        const k = Math.pow(Math.max(0, Math.sin(time * 7)), 3);
        dy = -26 + k * 26 + press * 14;
        rot = -0.1 * (1 - k);
      } else if (form === 'beckon') {
        h = BECK(F.smooth(0.5 + 0.55 * Math.sin(time * 5.2)));
        dy = Math.sin(time * 5.2) * 3;
      } else if (form === 'point') {
        h = POINT;
        const k = 0.5 + 0.5 * Math.sin(time * 5);
        dx = 10 * k - press * 16;
        dy = 10 * k - press * 16;
      } else {
        h = OPEN;
        rot = Math.sin(time * 1.7) * 0.035 + (opt.wave ? Math.sin(time * 9) * 0.22 : 0);
      }
      const s = size / 400;
      ctx.save();
      ctx.globalAlpha *= opt.alpha === undefined ? 1 : opt.alpha;
      ctx.translate(x, y);
      ctx.scale(s, opt.up ? -s : s);
      ctx.translate(dx, dy);
      ctx.rotate(rot);
      if (opt.shadow !== false) {
        ctx.save();
        ctx.shadowColor = 'rgba(20,14,30,.38)';
        ctx.shadowBlur = 16 * s * (window.devicePixelRatio || 1);
        ctx.shadowOffsetX = 7 * s;
        ctx.shadowOffsetY = 11 * s;
        ctx.translate(-h.hot[0], -h.hot[1]);
        ctx.fillStyle = '#fff';
        h.shapes.forEach(q => ctx.fill(q.d));
        h.cuffs.forEach(q => ctx.fill(q));
        ctx.restore();
      }
      ctx.translate(-h.hot[0], -h.hot[1]);
      paint(ctx, h);
      ctx.restore();
    }
  };
})();
