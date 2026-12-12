import { formation, think } from "./ai.js";
import { preparePenalty, penaltyTick } from "./shootout.js";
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
  m.rethink = true;
  const lineup = formation(m.field, m.size);
  for (const side of [-1, 1]) {
    if (m.mode === "practice" && side === 1) break;
    for (let i = 0; i < m.size; i++) {
      const [role, x, y] = lineup[i];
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
      p.human =
        i === 0 && m.mode !== "watch" && (!p.team || m.mode === "local");
      p.role = role;
      p.baseX =
        side *
        w *
        { keeper: 0.93, defence: 0.51, middle: 0, attack: -0.42 }[role];
      p.baseY = y * h;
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
  m.teams = [m.players.slice(0, m.size), m.players.slice(m.size)];
  if (m.mode === "penalty") preparePenalty(m);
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
  if (mode === "practice" || mode === "penalty") size = 1;
  const field = { ...arenas[arena] };
  if (size === 11) {
    const scale = Math.max(1, 470 / field.w, 240 / field.h);
    for (const key of ["w", "h", "cutX", "cutY", "radius"])
      field[key] = Math.round(field[key] * scale);
    field.goal = Math.max(78, field.goal);
  }
  const m = {
    reaction: 22 - level * 4,
    mode,
    size,
    field: stadium(field),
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

export function switchPlayer(m, team) {
  const side = m.teams[team];
  const current = side.find((p) => p.human);
  if (!current || side.length < 2 || m.delay || m.over) return;
  const distance = (p) => Math.hypot(p.x - m.ball.x, p.y - m.ball.y);
  const next = side
    .filter((p) => p !== current)
    .sort((a, b) => distance(a) - distance(b))[0];
  current.human = false;
  next.human = true;
  m.rethink = true;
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
  if (m.mode === "penalty") return penaltyTick(m, inputs[0]);
  if (m.mode !== "practice") think(m);
  for (const p of m.players) move(p, p.human ? inputs[p.team] : p.action);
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
