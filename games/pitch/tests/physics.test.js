import test from "node:test";
import assert from "node:assert/strict";
import { create, tick, arenas } from "../src/match.js";
import { move, step, rules } from "../src/physics.js";
const idle = { x: 0, y: 0, kick: false };
test("diagonals and straight runs have equal speed", () => {
  const [a, b] = create().players;
  for (let i = 0; i < 90; i++) {
    move(a, { x: 1, y: 1 });
    move(b, { x: 1, y: 0 });
  }
  assert.ok(b.vx > 2 && Math.abs(Math.hypot(a.vx, a.vy) - b.vx) < 1e-8);
});
test("kick reach, free motion and cooldown", () => {
  const m = create("practice"),
    p = m.players[0];
  p.x = -30;
  tick(m, [{ ...idle, kick: true }]);
  assert.equal(m.ball.vx, 0);
  p.x = -27;
  tick(m, [{ ...idle, kick: true }]);
  const speed = m.ball.vx;
  assert.ok(speed > 4);
  p.x = m.ball.x - 26;
  tick(m, [{ ...idle, kick: true }]);
  assert.equal(m.ball.vx, speed * rules.ballDamping);
  assert.equal(p.cool, rules.cooldown - 1);
});
test("overlapping players separate", () => {
  const m = create();
  m.players.forEach((p) => (p.x = 100));
  step(m.field, m.players, m.ball);
  assert.ok(m.players[1].x - m.players[0].x >= 30);
});
test("high speed wall, post and goal crossing on every pitch", () => {
  arenas.forEach((_, i) => {
    for (const zone of ["wall", "post", "goal"]) {
      const { field, ball } = create("cpu", 1, i);
      ball.y = zone === "goal" ? 0 : field.goal + (zone === "wall" ? 40 : 0);
      ball.vx = field.w + 100;
      assert.equal(step(field, [], ball), zone === "goal" ? 0 : -1);
      if (zone !== "goal") assert.ok(ball.vx < 0);
    }
  });
});
test("single goal, restart, timer and golden goal", () => {
  const m = create("local");
  function kickoff() {
    const time = m.ticks;
    assert.equal(m.countdown, 120);
    for (let i = 0; i < 120; i++) tick(m, [idle, idle]);
    assert.equal(m.ticks, time);
    assert.equal(m.countdown, 0);
  }
  kickoff();
  function score() {
    m.ball.x = m.field.w + 9;
    m.ball.vx = 2;
    for (let i = 0; i < 85; i++) tick(m, [idle, idle]);
  }
  score();
  assert.deepEqual(m.score, [1, 0]);
  assert.equal(m.ball.x, 0);
  kickoff();
  m.score[1] = 1;
  m.ticks = 1;
  tick(m, [idle, idle]);
  assert.equal(m.ticks, 0);
  assert.equal(m.over, false);
  score();
  assert.ok(m.over);
});
test("CPU scores against idle player", () => {
  const m = create();
  for (let i = 0; i < 3600 && !m.score[1]; i++) tick(m, [idle]);
  assert.equal(m.score[1], 1);
});
