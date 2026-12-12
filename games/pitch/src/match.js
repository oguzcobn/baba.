import { rules, body, post, ball, player, move, step } from "./physics.js";

export const arenas = [
  ["Klasik", 390, 204, 68, "#15674c"],
  ["Mini", 290, 164, 57, "#23634c"],
  ["Büyük", 480, 250, 84, "#286745"],
  ["Sokak", 342, 178, 61, "#485266"],
  ["Futsal", 365, 192, 58, "#17647a"],
  ["Buz", 410, 190, 55, "#547e99"],
  ["Gece", 422, 218, 72, "#193e47"],
  ["Antrenman", 326, 202, 80, "#446238"],
];
export function reset(m) {
  const { w, h } = m.field;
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
      const x = i === 0 ? 0.32 : i === 1 ? 0.84 : 0.55;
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
) {
  const [name, w, h, goal, color] = arenas[arena];
  const posts = [-1, 1].flatMap((x) =>
    [-1, 1].map((y) => body(post, x * w, y * goal, 5, 0, 0.75)),
  );
  const m = {
    mode,
    size,
    field: { name, w, h, goal, color, posts },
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
  if (team >= 0) {
    m.score[team]++;
    m.delay = 84;
    m.last = team;
    m.won = m.mode !== "practice" && (m.score[team] >= m.limit || !m.ticks);
  } else if (!m.ticks && m.score[0] !== m.score[1]) m.over = true;
}
