export const rules = {
  playerRadius: 15,
  playerMassInv: 0.5,
  acceleration: 0.1,
  damping: 0.96,
  bounce: 0.5,
  kickAcceleration: 0.07,
  ballRadius: 10,
  ballMassInv: 1,
  ballDamping: 0.99,
  ballBounce: 0.5,
  strength: 5,
  reach: 4,
  cooldown: 12,
};
export const player = 1,
  ball = 2,
  post = 4;
export function body(group, x, y, r, mass, bounce) {
  return {
    group,
    mask: 7,
    x,
    y,
    px: x,
    py: y,
    vx: 0,
    vy: 0,
    r,
    mass,
    bounce,
    cool: 0,
  };
}

export function move(p, input) {
  const { x, y, kick } = input;
  const scale =
    (kick ? rules.kickAcceleration : rules.acceleration) /
    Math.max(1, Math.hypot(x, y));
  p.vx = (p.vx + x * scale) * rules.damping;
  p.vy = (p.vy + y * scale) * rules.damping;
  p.kick = kick;
  if (p.cool) p.cool--;
}

function contact(a, b) {
  if (!(a.mask & b.group) || !(b.mask & a.group)) return;
  const dx = b.x - a.x,
    dy = b.y - a.y,
    radius = a.r + b.r;
  if (Math.abs(dx) > radius || Math.abs(dy) > radius) return;
  const d = Math.hypot(dx, dy);
  if (d > radius) return;
  const nx = d ? dx / d : 1,
    ny = d ? dy / d : 0;
  const inv = a.mass + b.mass;
  const correction = (radius - d) / inv;
  a.x -= nx * correction * a.mass;
  a.y -= ny * correction * a.mass;
  b.x += nx * correction * b.mass;
  b.y += ny * correction * b.mass;
  const speed = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (speed >= 0) return;
  const impulse = (-(1 + Math.min(a.bounce, b.bounce)) * speed) / inv;
  a.vx -= nx * impulse * a.mass;
  a.vy -= ny * impulse * a.mass;
  b.vx += nx * impulse * b.mass;
  b.vy += ny * impulse * b.mass;
}

function bound(p, axis, limit) {
  const side = Math.sign(p[axis]);
  if (Math.abs(p[axis]) <= limit) return;
  p[axis] = side * limit;
  const v = "v" + axis;
  if (p[v] * side > 0) p[v] *= -p.bounce;
}

export function step(field, players, football) {
  const bodies = [...players, football];
  for (const p of bodies) {
    p.px = p.x;
    p.py = p.y;
  }
  for (const p of players) {
    if (!p.kick || p.cool) continue;
    const dx = football.x - p.x,
      dy = football.y - p.y,
      d = Math.hypot(dx, dy);
    if (!d || d > football.r + p.r + rules.reach) continue;
    football.vx += (rules.strength * dx) / d;
    football.vy += (rules.strength * dy) / d;
    p.cool = rules.cooldown;
  }
  football.vx *= rules.ballDamping;
  football.vy *= rules.ballDamping;
  // Bound travel between contact solves to less than half the smallest radius.
  const speed = bodies.reduce((sum, p) => sum + Math.hypot(p.vx, p.vy), 0);
  const slices = Math.max(1, Math.ceil(speed / 2));
  for (let s = 0; s < slices; s++) {
    const before = football.x;
    for (const p of bodies) {
      p.x += p.vx / slices;
      p.y += p.vy / slices;
    }
    for (let pass = 0; pass < 4; pass++) {
      for (let i = 0; i < bodies.length; i++) {
        const p = bodies[i];
        for (let j = i + 1; j < bodies.length; j++) contact(p, bodies[j]);
        for (const pole of field.posts) contact(p, pole);
        bound(p, "y", field.h - p.r);
        if (p !== football || Math.abs(p.y) >= field.goal)
          bound(p, "x", field.w - p.r);
        else if (Math.abs(p.x) > field.w) bound(p, "y", field.goal - p.r);
      }
    }
    const line = field.w + football.r;
    if (Math.abs(before) < line && Math.abs(football.x) >= line)
      return football.x > 0 ? 0 : 1;
  }
  return -1;
}
