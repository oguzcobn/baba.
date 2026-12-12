import { rules, step } from "./physics.js";

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// Coordinates are fractions of a team's half, measured from the centre.
const fullSide = [
  ["attack", 0.13, 0],
  ["keeper", 0.93, 0],
  ["defence", 0.71, -0.72],
  ["defence", 0.75, -0.24],
  ["defence", 0.75, 0.24],
  ["defence", 0.71, 0.72],
  ["middle", 0.44, -0.53],
  ["middle", 0.49, 0],
  ["middle", 0.44, 0.53],
  ["attack", 0.2, -0.72],
  ["attack", 0.2, 0.72],
];
export function formation(field, size) {
  if (size === 11) return fullSide;
  return [
    ["attack", field.spawn, 0],
    ["keeper", 0.84, 0],
    ["defence", 0.56, -0.49],
    ["middle", 0.47, 0.54],
    ["attack", 0.18, -0.25],
  ].slice(0, size);
}

// Run a single shared forecast through the actual boards and posts.
export function forecast(m) {
  const b = { ...m.ball };
  const points = [{ x: b.x, y: b.y }];
  for (let t = 1; t <= 12 + m.level * 6; t++) {
    const goal = step(m.field, [], b);
    if (t % 3 === 0 || goal >= 0) points.push({ x: b.x, y: b.y });
    if (goal >= 0 || Math.hypot(b.vx, b.vy) < 0.05) break;
  }
  return points;
}

function clearance(from, to, rivals) {
  const dx = to.x - from.x,
    dy = to.y - from.y;
  const len2 = dx * dx + dy * dy || 1;
  let gap = 72;
  for (const r of rivals) {
    const t = clamp(((r.x - from.x) * dx + (r.y - from.y) * dy) / len2, 0, 1);
    const lead = Math.min(15, (t * Math.sqrt(len2)) / 5);
    gap = Math.min(
      gap,
      Math.hypot(
        r.x + r.vx * lead - from.x - dx * t,
        r.y + r.vy * lead - from.y - dy * t,
      ),
    );
  }
  return gap;
}

export function choosePlay(m, p, friends, rivals) {
  const b = m.ball,
    { w, h, goal } = m.field,
    dir = p.team ? -1 : 1;
  const range = w - b.x * dir;
  let best = { score: -Infinity };
  function consider(state, target, score) {
    if (score > best.score) best = { state, target, score };
  }
  for (const y of [goal * 0.64, -goal * 0.64, 0]) {
    const target = { x: w * dir, y };
    consider(
      "shoot",
      target,
      clearance(b, target, rivals) + 100 - range * 0.32,
    );
  }
  if (m.level >= 2)
    for (const mate of friends) {
      if (mate === p || mate.role === "keeper") continue;
      const target = { x: mate.x + mate.vx * 10, y: mate.y + mate.vy * 10 };
      const length = distance(b, target),
        gain = (target.x - b.x) * dir;
      if (length < 52 || length > 385 || gain < -65) continue;
      const space = clearance(b, target, rivals);
      consider("pass", target, space + gain * 0.25 - length * 0.1 + 15);
      if (space < 28 && m.level >= 4) {
        const wall = Math.sign(target.y + b.y || 1) * (h - b.r);
        // Compensate for lost normal velocity on the bounce.
        const mirror = wall + (wall - target.y) / rules.ballBounce;
        if (Math.abs(mirror - b.y) < 1) continue;
        const hit = {
          x: b.x + ((target.x - b.x) * (wall - b.y)) / (mirror - b.y),
          y: wall,
        };
        if (distance(b, hit) + distance(hit, target) < 360)
          consider(
            "bank",
            hit,
            Math.min(
              clearance(b, hit, rivals),
              clearance(hit, target, rivals),
            ) +
              gain * 0.2,
          );
      }
    }
  return best;
}

function press(m, p, point, friends, rivals) {
  const dir = p.team ? -1 : 1,
    b = m.ball;
  // A direct path behind a stationary ball can lie beyond the boards.
  // After a short stand-off, bounce out and leave the rebound lane free.
  if (
    p.stalled >= 30 &&
    p.team === (b.last?.team ?? (b.x > 0 ? 0 : 1)) &&
    rivals.some((q) => distance(q, b) < 40)
  )
    p.withdrawUntil = m.frame + 48;
  if (m.frame < p.withdrawUntil) {
    return {
      state: "withdraw",
      x: b.x - Math.sign(b.x) * 70,
      y: b.y - Math.sign(b.y) * 80,
    };
  }
  if (p.stalled >= 45) {
    p.stalled = 0;
    return {
      state: "clear",
      x: p.x - dir * 34,
      y: p.y - Math.sign(b.y) * 32,
      kick: true,
    };
  }
  const play = choosePlay(m, p, friends, rivals);
  const dx = play.target.x - b.x,
    dy = play.target.y - b.y;
  const length = Math.hypot(dx, dy) || 1;
  const reach = p.r + b.r;
  const behind = (b.x - p.x) * dir;
  const near = distance(p, b);
  if (behind < 0 && Math.abs(p.y - b.y) < reach + 6 && near < 95) {
    return {
      state: "recover",
      x: b.x - dir * 42,
      y: b.y + (b.y > 0 ? -1 : 1) * (reach + 17),
    };
  }
  const aligned = ((b.x - p.x) * dx + (b.y - p.y) * dy) / length;
  const offset = near > reach + 10 ? reach * 0.91 : reach * 0.54;
  return {
    state: play.state,
    x: point.x - (dx / length) * offset,
    y: point.y - (dy / length) * offset,
    kick: near < reach + rules.reach + 10 && aligned > near * 0.47,
  };
}

function position(m, p, path, rivals, attacking) {
  const { w, h, goal } = m.field,
    dir = p.team ? -1 : 1,
    b = m.ball;
  const future = path.at(-1);
  if (p.role === "keeper") {
    const threat = path.find((pt) => pt.x * dir < -w + 45);
    return {
      state: "guard",
      x: -dir * (w - 28),
      y: clamp(threat?.y ?? future.y * 0.49, -goal + 10, goal - 10),
    };
  }
  const shift = attacking ? 0.23 : 0;
  const x = clamp(p.baseX + dir * w * shift + b.x * 0.53, -w + 54, w - 54);
  const y = p.baseY * 0.82 + future.y * 0.25;
  if (!attacking && p.role !== "attack") {
    let mark = null,
      cost = w * 0.55;
    for (const r of rivals) {
      const d = Math.hypot(r.x + r.vx * 10 - x, r.y + r.vy * 10 - y);
      if (d < cost) {
        cost = d;
        mark = r;
      }
    }
    if (mark)
      return {
        state: "mark",
        x: mark.x + mark.vx * 8 - dir * 36,
        y: mark.y + mark.vy * 8,
      };
  }
  return { state: attacking ? "support" : "hold", x, y };
}

export function think(m) {
  if (!m.rethink && m.frame % m.reaction !== 0) return;
  m.rethink = false;
  const path = forecast(m);
  for (const team of [0, 1]) {
    const friends = m.teams[team],
      rivals = m.teams[1 - team];
    let chaser = null,
      intercept,
      best = Infinity;
    for (const p of friends) {
      if (p.human) continue;
      const point =
        path.find((pt, i) => distance(p, pt) <= i * 6.6 + p.r + m.ball.r) ||
        path.at(-1);
      const d = distance(p, point);
      const cost =
        d +
        (p.role === "keeper" && d > 90 ? m.field.w : 0) -
        (p.pressing ? 13 : 0);
      if (cost < best) {
        chaser = p;
        intercept = point;
        best = cost;
      }
    }
    const human = friends.find((p) => p.human);
    if (chaser?.role === "keeper" && distance(chaser, m.ball) > 120)
      chaser = null;
    if (human && distance(human, m.ball) < 50 && distance(human, m.ball) < best)
      chaser = null;
    const attacking =
      m.ball.last?.team === team || (team ? -1 : 1) * m.ball.x > 0;
    for (const p of friends) {
      if (p.human) continue;
      p.pressing = p === chaser;
      const stuck =
        p.pressing &&
        distance(p, m.ball) <= p.r + m.ball.r + rules.reach &&
        Math.hypot(m.ball.vx, m.ball.vy) < 0.28;
      p.stalled = stuck ? (p.stalled || 0) + m.reaction : 0;
      const target = p.pressing
        ? press(m, p, intercept, friends, rivals)
        : position(m, p, path, rivals, attacking);
      p.state = target.state;
      let x = target.x - p.x,
        y = target.y - p.y;
      if (!p.pressing) {
        for (const q of friends) {
          if (q === p) continue;
          const d = distance(p, q);
          if (d < 52) {
            x += ((p.x - q.x) * (52 - d)) / 12;
            y += ((p.y - q.y) * (52 - d)) / 12;
          }
        }
        x -= p.vx * 6;
        y -= p.vy * 6;
      }
      p.action = { x, y, kick: !!target.kick };
    }
  }
}
