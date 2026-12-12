import { move, step } from "./physics.js";

export function preparePenalty(m) {
  const shooter = m.events.length % 2;
  const dir = shooter ? -1 : 1;
  const { w, goal } = m.field;
  const striker = m.players[shooter],
    keeper = m.players[1 - shooter];
  const spot = dir * (w - 115);
  m.ball.x = m.ball.px = spot;
  striker.x = striker.px = spot - dir * (striker.r + m.ball.r + 25);
  keeper.x = keeper.px = dir * (w - keeper.r - 2);
  keeper.role = "keeper";
  m.ticks = 360;
  // Deterministic placement for each round, with no change to movement or power.
  const angle = Math.sin((m.events.length + 1) * 2.4);
  m.penalty = {
    shooter,
    dir,
    aim: shooter ? angle * goal * 0.85 : 0,
    shot: false,
  };
}

export function decided(score, taken) {
  if (taken >= 10) return taken % 2 === 0 && score[0] !== score[1];
  const redLeft = 5 - Math.ceil(taken / 2),
    blueLeft = 5 - Math.floor(taken / 2);
  return score[0] > score[1] + blueLeft || score[1] > score[0] + redLeft;
}

export function penaltyTick(m, input) {
  const round = m.penalty;
  const { shooter, dir, aim } = round;
  const striker = m.players[shooter],
    keeper = m.players[1 - shooter];
  const b = m.ball;
  if (shooter === 0 && !round.run)
    round.aim = Math.max(
      -m.field.goal,
      Math.min(m.field.goal, aim + input.y * 2),
    );
  if (input.kick || shooter === 1) round.run = true;
  const offset = (-round.aim * (b.r + striker.r)) / 115;
  if (!round.shot) {
    const steer = offset - striker.y - striker.vy * 4;
    move(striker, {
      x: round.run ? dir : 0,
      y: steer * 0.34,
      kick: !!round.run,
    });
  } else {
    striker.vx = striker.vy = 0;
    striker.kick = false;
  }
  if (!keeper.action || m.ticks % m.reaction === 0) {
    keeper.action = {
      y: round.shot ? b.y + b.vy * (3 + m.level * 2) - keeper.y : 0,
    };
  }
  move(keeper, {
    x: 0,
    y: shooter === 1 ? input.y : keeper.action.y,
    kick: false,
  });
  keeper.vx = 0;
  const team = step(m.field, m.players, b);
  const bound = m.field.goal - keeper.r - 5;
  keeper.y = Math.max(-bound, Math.min(bound, keeper.y));
  if (!round.shot && b.last === striker) {
    round.shot = true;
    striker.mask = 0;
    m.ticks = 120;
  }
  m.ticks--;
  const miss =
    round.shot &&
    (b.last === keeper || b.vx * dir <= 0 || Math.abs(b.y) > m.field.goal + 10);
  if (team < 0 && !miss && m.ticks > 0) return;
  const scored = team === shooter;
  if (scored) m.score[shooter]++;
  m.events.push({ team: shooter, scored, frame: m.frame });
  m.won = decided(m.score, m.events.length);
  m.delay = 84;
}
