import { rules, body, ball, player, move, step } from "./physics.js";
import { arenas, stadium } from "./stadiums.js";
export { arenas };

export function reset(m) {
  const { w, h } = m.field;
  m.delay = 0;
  m.countdown = m.mode === "practice" ? 0 : 120;
  m.ball = body(
    ball,
    0,
    0,
    rules.ballRadius,
    rules.ballMassInv,
    rules.ballBounce,
  );
  m.players = [];
  if (m.mode === "practice") m.size = 1;
  for (const side of [-1, 1]) {
    if (m.mode === "practice" && side === 1) break;
    for (let i = 0; i < m.size; i++) {
      const x = i === 0 ? m.field.spawn : i === 1 ? 0.84 : 0.55;
      const y = i < 2 ? 0 : (i - 2) % 2 === 0 ? -0.53 + (i - 2) * 0.35 : 0.53;
      const p = body(
        player,
        side * x * w,
        y * h,
        rules.playerRadius,
        rules.playerMassInv,
        rules.bounce,
      );
      p.team = side < 0 ? 0 : 1;
      p.number = i + 1;
      // The conceding side takes the next centre kick.
      if (
        m.last !== undefined &&
        m.mode !== "practice" &&
        p.team !== m.last &&
        i === 0
      ) {
        p.x = p.px = side * (p.r + m.ball.r + 8);
      }
      m.players.push(p);
    }
  }
}
export function create(
  mode = "cpu",
  size = 1,
  arena = 0,
  minutes = 2,
  limit = 3,
  level = 3,
  overtime = true,
) {
  const m = {
    mode,
    size,
    field: stadium(arenas[arena]),
    overtime,
    events: [],
    ticks: minutes * 3600,
    score: [0, 0],
    limit,
    level,
    frame: 0,
    delay: 0,
    over: false,
  };
  reset(m);
  return m;
}

function bot(m, p) {
  const { w, h, goal } = m.field,
    b = m.ball,
    side = p.team ? 1 : -1;
  if (p.action && m.frame % (22 - 4 * m.level)) return p.action;
  const distance = (q) => Math.hypot(b.x - q.x, b.y - q.y);
  const time = (Math.min(35, distance(p) / 3) * m.level) / 5;
  let x = b.x + b.vx * time,
    y = b.y + b.vy * time;
  if (Math.abs(y) > h) y = Math.sign(y) * 2 * h - y;
  const pursue = m.players.every(
    (q) => q.team !== p.team || distance(q) >= distance(p),
  );
  if (pursue) {
    // Approach from behind the ball, looping around it when caught upfield.
    const behind = (p.x - b.x) * side;
    if (behind < 0 && Math.abs(p.y - b.y) < 32) {
      y = b.y + (b.y > 0 ? -40 : 40);
      x = b.x + side * 45;
    } else {
      x += side * 13;
      const target = Math.abs(b.y) < 12 ? goal * 0.6 : 0;
      y += ((b.y - target) * 23) / Math.max(65, w + b.x * side);
    }
  } else if (p.number === 2) {
    x = side * (w - 36);
    y = Math.max(-goal, Math.min(goal, y * 0.65));
  } else {
    x = x * 0.45 + side * w * (p.number % 2 ? 0.29 : -0.18);
    y = y * 0.35 + (p.number - 3) * h * 0.31;
  }
  const kick = (p.x - b.x) * side > 10 && distance(p) < 32;
  p.action = { x: x - p.x, y: y - p.y, kick };
  return p.action;
}
export function tick(m, inputs) {
  if (m.over) return;
  if (m.delay) {
    if (!--m.delay) {
      if (m.won) m.over = true;
      else reset(m);
    }
    return;
  }
  if (m.countdown) {
    m.countdown--;
    return;
  }
  m.frame++;
  m.players.forEach((p, i) => {
    let control =
      i === 0
        ? inputs[0]
        : i === m.size && m.mode === "local"
          ? inputs[1]
          : null;
    if (m.mode === "watch") control = null;
    move(p, control || bot(m, p));
  });
  const team = step(m.field, m.players, m.ball);
  if (m.mode !== "practice" && m.ticks) m.ticks--;

  const timedOut = !m.ticks && m.mode !== "practice";
  if (team >= 0) {
    const { last, previous } = m.ball;
    const own = !!last && last.team !== team;
    const assist = !own && previous?.team === team ? previous.number : null;
    m.events.push({ team, scorer: last?.number, own, assist, frame: m.frame });
    m.score[team]++;
    m.delay = 84;
    m.last = team;
  }
  const tied = m.score[0] === m.score[1];
  const reachedLimit =
    m.mode !== "practice" && m.score.some((n) => n >= m.limit);
  m.won = reachedLimit || (timedOut && (!tied || !m.overtime));
  if (m.won && !m.delay) m.over = true;
}
