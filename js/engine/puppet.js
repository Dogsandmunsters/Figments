/* Draws the characters. Each one is a paper puppet cut from the original renders: tail, legs, body, head and
   arms are separate pictures that turn about their joints. The original walk-cycle frames supply the legs.

   A pose is a plain list of numbers. Distances are in "Filberts" (1 = Filbert's height), angles in degrees:
     lean   body tips forward (+) or back (-)       crouch  0..1 sinks down
     head   head nods down (+) or up (-)            back    true = head turned to look behind
     front  true = face turned to look straight out of the screen at the player
     hand   [forward, down] from the shoulder, or null to let the arm hang
     far    the other arm: null hangs, or [forward, down]
     lid    0 eyes open, 0.5 drooping, 1 shut       mouth   0..1 open
     lift   feet leave the ground                   still   name of a whole-figure picture to use instead     */
'use strict';
(function () {
  const F = FIG,
    D = Math.PI / 180;
  F.PROPORTION = { filbert: 1, clyde: 1.2, drizzle: 1.0 }; // heights compared with Filbert

  const layer = (ctx, P, n) => {
    const L = P.layers[n];
    if (L && L.img) ctx.drawImage(L.img, L.x, L.y, L.w, L.h);
  };

  const turn = (ctx, deg, x, y) => {
    if (deg) {
      ctx.translate(x, y);
      ctx.rotate(deg * D);
      ctx.translate(-x, -y);
    }
  };

  const within = (ctx, f) => {
    ctx.save();
    f();
    ctx.restore();
  };

  const wave = (arr, p) => {
    const n = arr.length,
      i = Math.floor(p) % n,
      j = (i + 1) % n,
      t = p - Math.floor(p);
    return F.lerp(arr[i], arr[j], F.smooth(t));
  };

  // two-bone arm: where the elbow goes so that the hand reaches (tx,ty)
  function elbow(sx, sy, tx, ty, l1, l2, bend) {
    let dx = tx - sx,
      dy = ty - sy,
      d = Math.hypot(dx, dy) || 1;
    const max = (l1 + l2) * 0.995,
      min = Math.abs(l1 - l2) * 1.05 + 1;
    const k = F.clamp(d, min, max);
    tx = sx + (dx / d) * k;
    ty = sy + (dy / d) * k;
    d = k;
    const a = Math.acos(F.clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)),
      b = Math.atan2(ty - sy, tx - sx) + a * bend;
    return { ex: sx + Math.cos(b) * l1, ey: sy + Math.sin(b) * l1, tx, ty };
  }

  function openMouth(ctx, x, y, rx, ry, rot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((rot || 0) * D);
    ctx.fillStyle = '#3b1016';
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, 7);
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#d4606a';
    ctx.beginPath();
    ctx.ellipse(0, ry * 0.75, rx * 0.75, ry * 0.7, 0, 0, 7);
    ctx.fill();
    ctx.restore();
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(50,20,20,.7)';
    ctx.stroke();
    ctx.restore();
  }

  const RIG = {
    filbert: {
      neck: [420, 330],
      hip: [410, 560],
      shoulder: [300, 350],
      farShoulder: [515, 345],
      tail: [250, 590],
      seat: 560,
      // hand position of each drawn arm, measured from the shoulder
      arms: { arm0: [-72, 228], arm2: [52, 240], arm1: [98, 196], arm3: [118, 92], arm4: [108, 44] },
      fars: { far4: [100, 212], far5: [132, 172], far1: [76, 196] },
      mouths: { head0: [449, 386], head1: [459, 352], head2: [460, 328], head3: [462, 311], head5: [462, 250] },
      headFor(p) {
        return p < -26 ? 'head5' : p < -8 ? 'head3' : p < 9 ? 'head2' : p < 22 ? 'head1' : 'head0';
      },
      headAt: { head5: -30, head3: -14, head2: 0, head1: 14, head0: 28 }
    },
    clyde: {
      neck: [346, 250],
      hip: [322, 515],
      shoulder: [360, 312],
      elbow: [352, 394],
      wrist: [330, 474],
      tail: [386, 458],
      farShoulder: [306, 318],
      bend: 1,
      mouth: [184, 276],
      seat: 520
    },
    drizzle: {
      neck: [342, 250],
      hip: [340, 530],
      shoulder: [444, 258],
      elbow: [474, 356],
      wrist: [474, 426],
      tail: [455, 500],
      ear: [391, 152],
      farEar: [238, 244],
      bend: 1,
      mouth: [262, 252],
      seat: 545
    }
  };

  F.RIG = RIG;

  /** Arms for a wave; w swings between -1 and 1. The arm goes up beside the face, never across it. */
  F.waving = (who, w) =>
    who === 'drizzle' ? { hand: [-0.16 - 0.05 * w, -0.23 - 0.03 * w] } : { far: [0.27 + 0.06 * w, -0.24 + 0.06 * w] };

  F.ARMS_UP = { hand: [-0.12, -0.26], far: [0.27, -0.24] };

  /** Works out where the hand is, in picture coordinates, so that held things can be drawn there. */
  function handPoint(who, pose, unit) {
    const R = RIG[who],
      f = who === 'filbert' ? 1 : -1,
      h = pose.hand;
    if (!h) return null;
    return [R.shoulder[0] + f * h[0] * unit, R.shoulder[1] + h[1] * unit];
  }

  function filbertArm(ctx, P, pose, unit, st) {
    const R = RIG.filbert,
      S = R.shoulder;
    if (!pose.hand) {
      within(ctx, () => {
        turn(ctx, pose.swing || 0, S[0], S[1]);
        layer(ctx, P, 'arm0');
      });
      const a = (pose.swing || 0) * D,
        h = R.arms.arm0;
      return [S[0] + h[0] * Math.cos(a) - h[1] * Math.sin(a), S[1] + h[0] * Math.sin(a) + h[1] * Math.cos(a)];
    }
    const tx = pose.hand[0] * unit,
      ty = pose.hand[1] * unit,
      len = Math.hypot(tx, ty),
      ang = Math.atan2(ty, tx);
    let best = null;
    for (const k in R.arms) {
      const h = R.arms[k];
      let r = (ang - Math.atan2(h[1], h[0])) / D;
      while (r > 180) r -= 360;
      while (r < -180) r += 360;
      const cost = Math.abs(Math.hypot(h[0], h[1]) - len) + Math.abs(r) * 1.5 - (st.arm === k ? 18 : 0);
      if (!best || cost < best.cost) best = { k, r, h, cost };
    }
    st.arm = best.k;
    within(ctx, () => {
      turn(ctx, best.r, S[0], S[1]);
      layer(ctx, P, best.k);
    });
    const a = best.r * D,
      h = best.h;
    return [S[0] + h[0] * Math.cos(a) - h[1] * Math.sin(a), S[1] + h[0] * Math.sin(a) + h[1] * Math.cos(a)];
  }

  function boneArm(ctx, P, R, S, target, up, fo, part, bend) {
    const l1 = F.dist(R.shoulder[0], R.shoulder[1], R.elbow[0], R.elbow[1]),
      l2 = F.dist(R.elbow[0], R.elbow[1], R.wrist[0], R.wrist[1]);
    const e = elbow(S[0], S[1], target[0], target[1], l1, l2, bend === undefined ? R.bend : bend),
      ox = S[0] - R.shoulder[0],
      oy = S[1] - R.shoulder[1];
    const a1 = (Math.atan2(e.ey - S[1], e.ex - S[0]) - Math.atan2(R.elbow[1] - R.shoulder[1], R.elbow[0] - R.shoulder[0])) / D;
    const a2 = (Math.atan2(e.ty - e.ey, e.tx - e.ex) - Math.atan2(R.wrist[1] - R.elbow[1], R.wrist[0] - R.elbow[0])) / D;
    const upper = () =>
      within(ctx, () => {
        turn(ctx, a1, S[0], S[1]);
        ctx.translate(ox, oy);
        layer(ctx, P, up);
      });
    const fore = () =>
      within(ctx, () => {
        ctx.translate(e.ex - R.elbow[0], e.ey - R.elbow[1]);
        turn(ctx, a2, R.elbow[0], R.elbow[1]);
        layer(ctx, P, fo);
      });
    if (part !== 'fore') upper();
    if (part !== 'upper') fore();
    return [e.tx, e.ty];
  }

  /** Draw a character with his feet at (x,y).  fh = height of Filbert, in world pixels, at that spot.
      held(ctx, mode) is called at the right depth to draw whatever he is holding, with the hand at 0,0, forward
      along +x and one unit equal to Filbert's height. mode is 'under' (behind the hand), 'over', or 'hang'. */

  F.drawPuppet = function (ctx, who, x, y, fh, face, pose, st, held) {
    st = st || {};
    const P = F.art.puppets[who],
      R = RIG[who],
      H = fh * F.PROPORTION[who],
      k = H / P.height,
      unit = P.height / F.PROPORTION[who],
      dir = face * P.faces;
    if (pose.still) {
      const s = F.art.sprites[pose.still];
      if (s && s.img) {
        const q = (fh * F.PROPORTION[who]) / s.fh,
          sq = pose.squash || 1;
        ctx.save();
        ctx.translate(x, y - (pose.lift || 0) * fh);
        ctx.rotate((pose.lean || 0) * D * face);
        ctx.scale((q * (s.faces === (face < 0 ? -1 : 1) || pose.stillFixed ? 1 : -1)) / Math.sqrt(sq), q * sq);
        ctx.drawImage(s.img, -s.pts.ground[0], -s.pts.ground[1]);
        ctx.restore();
        return null;
      }
    }
    const lean = (pose.lean || 0) * P.faces,
      nod = (pose.head || 0) * P.faces,
      sq = pose.squash || 1,
      crouch = pose.crouch || 0,
      walk = pose.walk,
      ph = pose.phase || 0; // phase 0..8
    let hand = null;
    const grip = held;
    held =
      grip &&
      ((g, p, u, mode) => {
        if (!p) return;
        g.save();
        g.translate(p[0], p[1]);
        g.scale(u * P.faces, u);
        grip(g, mode);
        g.restore();
      });
    ctx.save();
    ctx.translate(x, y - (pose.lift || 0) * fh);
    if (pose.roll) {
      ctx.translate(0, -H * 0.28);
      ctx.rotate(pose.roll * D * face);
      ctx.translate(0, H * 0.28);
    }
    ctx.scale((k * dir) / Math.sqrt(sq), k * sq);
    ctx.translate(-P.ground[0], -P.ground[1]);
    const breathe = pose.breath || 0,
      sink = crouch * unit * 0.16;

    if (who === 'filbert') {
      const bob = walk ? wave(P.walk.bob, ph) * walk : 0,
        swing = walk ? Math.cos((ph / 8) * 6.283) * 11 * walk : 0,
        up = () => {
          ctx.translate(0, bob + sink);
          turn(ctx, lean, R.hip[0], R.hip[1]);
        };
      const hk = R.headFor(pose.head || 0),
        hr = ((pose.head || 0) - R.headAt[hk]) * 0.8 + (pose.tilt || 0);
      within(ctx, () => {
        ctx.translate(0, bob + sink);
        turn(ctx, lean * 0.35 + (pose.tail || 0), R.tail[0], R.tail[1]);
        layer(ctx, P, 'tail');
      });
      within(ctx, () => {
        up();
        if (pose.far) {
          const S = R.farShoulder,
            h = R.fars.far5,
            a = Math.atan2(pose.far[1], pose.far[0]) - Math.atan2(h[1], h[0]);
          turn(ctx, a / D, S[0], S[1]);
          layer(ctx, P, 'far5');
        } else {
          turn(ctx, -swing, R.farShoulder[0], R.farShoulder[1]);
          layer(ctx, P, 'far4');
        }
      });
      if (!pose.noLegs)
        within(ctx, () => {
          if (pose.sit) {
            ctx.translate(R.hip[0], R.seat + 30);
            ctx.transform(1, 0, 0.1, 0.62, 0, 0);
            ctx.translate(-R.hip[0] + 26, -R.seat - 20);
            layer(ctx, P, 'legs');
          } else if (crouch) {
            ctx.translate(0, P.ground[1]);
            ctx.scale(1 + crouch * 0.06, 1 - crouch * 0.3);
            ctx.translate(0, -P.ground[1]);
            layer(ctx, P, 'legs');
          } else if (walk > 0.5) {
            const i = Math.floor(ph) % 8,
              L = P.walk.legs[i];
            ctx.translate(L[0], L[1]);
            layer(ctx, P, 'legs' + i);
          } else layer(ctx, P, 'legs');
        });
      within(ctx, () => {
        up();
        within(ctx, () => {
          ctx.translate(R.hip[0], R.hip[1]);
          ctx.scale(1, 1 + breathe * 0.008);
          ctx.translate(-R.hip[0], -R.hip[1]);
          layer(ctx, P, 'torso');
        });
        const drawHead = () =>
          within(ctx, () => {
            ctx.translate(0, -breathe * 2.2);
            turn(ctx, hr, R.neck[0], R.neck[1]);
            if (pose.front) {
              layer(ctx, P, 'headF');
              if ((pose.lid || 0) > 0.55) layer(ctx, P, 'blinkF');
              if (pose.mouth > 0.04) openMouth(ctx, 424, 343, 15 + 8 * pose.mouth, 3 + 16 * pose.mouth);
              return;
            }
            if (pose.back) {
              ctx.translate(R.neck[0], 0);
              ctx.scale(-1, 1);
              ctx.translate(-R.neck[0], 0);
            }
            layer(ctx, P, hk);
            if ((pose.lid || 0) > 0.55 && P.layers['blink' + hk.slice(4)]) layer(ctx, P, 'blink' + hk.slice(4));
            if (pose.mouth > 0.04) {
              const m = R.mouths[hk];
              openMouth(ctx, m[0], m[1] + 3, 13 + 7 * pose.mouth, 3 + 15 * pose.mouth);
            }
          });
        if (pose.headOver) {
          /* head bends in front of whatever is held */ if (held && pose.hand)
            held(ctx, handPoint(who, pose, unit), unit, 'under');
          drawHead();
        } else {
          drawHead();
          if (held && pose.hand) held(ctx, handPoint(who, pose, unit), unit, 'under');
        }
        hand = filbertArm(ctx, P, Object.assign({}, pose, { swing: swing + (pose.swing || 0) }), unit, st);
        if (held) held(ctx, pose.hand ? handPoint(who, pose, unit) : hand, unit, pose.hand ? 'over' : 'hang');
      });
    } else if (who === 'clyde') {
      const W = P.walk,
        bob = walk ? wave(W.bob, ph) * walk : 0,
        swing = walk ? Math.cos((ph / 8) * 6.283) * 9 * walk : 0,
        up = () => {
          ctx.translate(0, bob + sink);
          turn(ctx, lean, R.hip[0], R.hip[1]);
        };
      const tgt = pose.hand ? handPoint(who, pose, unit) : null,
        L = pose.sit ? 5 : walk > 0.5 ? Math.floor(ph) % 8 : 5;
      within(ctx, () => {
        up();
        turn(ctx, lean * -0.5 + (pose.tail || 0) + (pose.sit ? -24 : 0), R.tail[0], R.tail[1]);
        layer(ctx, P, 'tail');
      });
      if (pose.far)
        within(ctx, () => {
          up();
          boneArm(
            ctx,
            P,
            R,
            R.farShoulder,
            [R.farShoulder[0] - pose.far[0] * unit, R.farShoulder[1] + pose.far[1] * unit],
            'uparm_far',
            'foarm_far'
          );
        });
      if (!pose.noLegs)
        within(ctx, () => {
          if (pose.sit) {
            ctx.translate(R.hip[0] - 34, R.hip[1] + 6);
            ctx.transform(1, 0.1, -0.3, 0.8, 0, 0);
            ctx.translate(-R.hip[0], -R.hip[1]);
            layer(ctx, P, 'legs5');
          } else if (crouch) {
            ctx.translate(0, P.ground[1]);
            ctx.scale(1 + crouch * 0.1, 1 - crouch * 0.46);
            ctx.translate(0, -P.ground[1]);
            layer(ctx, P, 'legs5');
          } else {
            ctx.translate(W.legs[L][0], W.legs[L][1]);
            layer(ctx, P, 'legs' + L);
          }
        });
      within(ctx, () => {
        up();
        within(ctx, () => {
          ctx.translate(R.hip[0], R.hip[1]);
          ctx.scale(1, 1 + breathe * 0.007);
          ctx.translate(-R.hip[0], -R.hip[1]);
          layer(ctx, P, 'torso');
          if (!pose.far) layer(ctx, P, 'farhand');
        });
        const drawHead = () =>
          within(ctx, () => {
            ctx.translate(0, -breathe * 2);
            turn(ctx, nod + (pose.tilt || 0), R.neck[0], R.neck[1]);
            if (pose.front) {
              layer(ctx, P, 'headF');
              if ((pose.lid || 0) > 0.55) layer(ctx, P, 'blinkF');
              if (pose.mouth > 0.04) openMouth(ctx, 246, 276, 13 + 7 * pose.mouth, 3 + 10 * pose.mouth);
              return;
            }
            if (pose.back) {
              ctx.translate(R.neck[0] - 4, 0);
              ctx.scale(-1, 1);
              ctx.translate(-R.neck[0] + 4, 0);
            }
            if (pose.mouth > 0.04) {
              ctx.fillStyle = '#b9713a';
              ctx.beginPath();
              ctx.ellipse(R.mouth[0] + 6, R.mouth[1] + 2 + 9 * pose.mouth, 44, 9 + 5 * pose.mouth, 0.07, 0, 7);
              ctx.fill();
              openMouth(ctx, R.mouth[0] + 2, R.mouth[1] + 1 + 3 * pose.mouth, 34, 4 + 8 * pose.mouth, 4);
            }
            layer(ctx, P, 'head');
            if ((pose.lid || 0) > 0.55) layer(ctx, P, 'blink');
          });
        const under = () => {
          if (held && tgt) held(ctx, tgt, unit, 'under');
        };
        if (pose.headOver) {
          under();
          drawHead();
        } else {
          drawHead();
          under();
        }
        if (tgt) hand = boneArm(ctx, P, R, R.shoulder, tgt, 'uparm', 'foarm', null, pose.bend);
        else {
          within(ctx, () => {
            turn(ctx, swing + (pose.swing || 0), R.shoulder[0], R.shoulder[1]);
            within(ctx, () => {
              turn(ctx, swing * 0.5, R.elbow[0], R.elbow[1]);
              layer(ctx, P, 'foarm');
            });
            layer(ctx, P, 'uparm');
          });
          const a = (swing + (pose.swing || 0)) * D,
            h = [R.wrist[0] - R.shoulder[0], R.wrist[1] - R.shoulder[1]];
          hand = [
            R.shoulder[0] + h[0] * Math.cos(a) - h[1] * Math.sin(a),
            R.shoulder[1] + h[0] * Math.sin(a) + h[1] * Math.cos(a)
          ];
        }
        if (held) held(ctx, tgt || hand, unit, tgt ? 'over' : 'hang');
      });
    } else {
      const c = (ph / 8) * 6.283,
        w = walk || 0,
        rock = Math.sin(c) * 3.0 * w,
        bob = -Math.abs(Math.sin(c)) * 7 * w,
        up = () => {
          ctx.translate(0, bob + sink * 0.8);
          turn(ctx, lean + rock, R.hip[0], R.hip[1]);
        };
      const tgt = pose.hand ? handPoint(who, pose, unit) : null,
        ear = st.ear || 0;
      const HM = () => {
        ctx.translate(0, -breathe * 1.6);
        turn(ctx, nod - rock * 0.8 + (pose.tilt || 0), R.neck[0], R.neck[1]);
        if (pose.back) {
          ctx.translate(R.neck[0] - 26, 0);
          ctx.scale(-1, 1);
          ctx.translate(-R.neck[0] + 26, 0);
        }
      };
      within(ctx, () => {
        up();
        turn(ctx, (pose.tail || 0) - rock * 1.4 - lean * 0.7, R.tail[0], R.tail[1]);
        layer(ctx, P, 'tail');
      });
      within(ctx, () => {
        up();
        HM();
        turn(ctx, ear * 0.8 + (pose.ears || 0) * 0.6, R.farEar[0], R.farEar[1]);
        layer(ctx, P, 'farear');
      });
      if (!pose.noLegs) {
        const fx = pose.sit ? -14 : 0,
          fy = pose.sit ? -6 : 0;
        within(ctx, () => {
          ctx.translate(Math.cos(c + Math.PI) * -26 * w + fx, -Math.max(0, Math.sin(c + Math.PI)) * 16 * w + fy);
          layer(ctx, P, 'footR');
        });
        within(ctx, () => {
          ctx.translate(Math.cos(c) * -24 * w + fx, -Math.max(0, Math.sin(c)) * 15 * w + fy);
          layer(ctx, P, 'footL');
        });
      }
      within(ctx, () => {
        up();
        within(ctx, () => {
          const b = 1 + breathe * 0.007,
            cr = 1 - crouch * 0.1;
          ctx.translate(R.hip[0], R.hip[1]);
          ctx.scale((1 / b) * (1 + crouch * 0.05), b * cr);
          ctx.translate(-R.hip[0], -R.hip[1]);
          layer(ctx, P, 'body');
        });
        const S = R.shoulder,
          sw = (pose.swing || 0) - Math.cos(c) * 6 * w;
        if (tgt) boneArm(ctx, P, R, S, tgt, 'uparm', 'foarm', 'upper', pose.bend);
        else
          within(ctx, () => {
            turn(ctx, sw, S[0], S[1]);
            layer(ctx, P, 'uparm');
          });
        const drawHead = () => {
          within(ctx, () => {
            HM();
            if (pose.mouth > 0.04) openMouth(ctx, R.mouth[0], R.mouth[1] - 2 + 5 * pose.mouth, 20, 4 + 10 * pose.mouth, -20);
            layer(ctx, P, 'head');
            const l = pose.lid === undefined ? 0 : pose.lid;
            if (l > 0.72) layer(ctx, P, 'blink');
            else if (l > 0.22) layer(ctx, P, 'lid');
            if (st.splotch) {
              ctx.fillStyle = '#2f74d8';
              ctx.beginPath();
              ctx.ellipse(140, 274, 22, 16, -0.9, 0, 7);
              ctx.fill();
              ctx.fillStyle = '#5b9bf0';
              ctx.beginPath();
              ctx.ellipse(136, 268, 8, 5, -0.9, 0, 7);
              ctx.fill();
            }
          });
          within(ctx, () => {
            HM();
            turn(ctx, ear + (pose.ears || 0), R.ear[0], R.ear[1]);
            layer(ctx, P, 'ear');
          });
        };
        const under = () => {
          if (held && tgt) held(ctx, tgt, unit, 'under');
        };
        if (pose.headOver) {
          under();
          drawHead();
        } else {
          drawHead();
          under();
        }
        if (tgt) hand = boneArm(ctx, P, R, S, tgt, 'uparm', 'foarm', 'fore', pose.bend);
        else {
          within(ctx, () => {
            turn(ctx, sw, S[0], S[1]);
            layer(ctx, P, 'foarm');
          });
          hand = [R.wrist[0], R.wrist[1]];
        }
        if (held) held(ctx, tgt || hand, unit, tgt ? 'over' : 'hang');
      });
    }
    ctx.restore();
    return hand;
  };
})();
