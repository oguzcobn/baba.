import test from "node:test";
import assert from "node:assert/strict";
import { create, switchPlayer, tick, arenas } from "../src/match.js";
import { decided } from "../src/shootout.js";
import { forecast, choosePlay } from "../src/ai.js";
const idle = { x: 0, y: 0, kick: false };

test("22 players start in two balanced 4-3-3 formations and finish on every field", () => {
  for (let i = 0; i < arenas.length; i++) {
    const m = create("watch", 11, i);
    assert.equal(m.players.length, 22);
    for (const team of m.teams) {
      const roles = ["keeper", "defence", "middle", "attack"];
      assert.deepEqual(
        roles.map((role) => team.filter((p) => p.role === role).length),
        [1, 4, 3, 3],
      );
    }
    for (const p of m.players)
      for (const q of m.players)
        if (p !== q) assert.ok(Math.hypot(p.x - q.x, p.y - q.y) > p.r + q.r);
    const actions = new Set();
    for (let frame = 0; frame < 36000 && !m.over; frame++) {
      tick(m, []);
      for (const p of m.players) actions.add(p.state);
    }
    assert.ok(m.over, m.field.name);
    for (const state of ["guard", "pass", "shoot", "mark", "support"])
      assert.ok(actions.has(state), state);
  }
});

test("two humans can switch independently and keep legal controls", () => {
  const m = create("local", 11);
  m.countdown = 0;
  for (const team of [0, 1]) {
    switchPlayer(m, team);
    assert.equal(m.teams[team].filter((p) => p.human).length, 1);
    assert.equal(m.teams[team][0].human, false);
  }
  tick(m, [
    { ...idle, x: 1 },
    { ...idle, x: -1 },
  ]);
  const [red, blue] = m.players.filter((p) => p.human);
  assert.ok(red.vx > 0 && blue.vx < 0);
  assert.ok(m.players.every((p) => Math.hypot(p.vx, p.vy) <= 0.1));
});

test("goalkeeper and rebound forecast use the same field as legal play", () => {
  const m = create("watch", 11);
  m.ball.y = m.field.h - 12;
  m.ball.vy = 5;
  const path = forecast(m);
  assert.ok(path.at(-1).y < m.ball.y);
  assert.equal(m.ball.vy, 5);
  m.countdown = 0;
  tick(m, []);
  assert.equal(m.teams[0][1].state, "guard");
});

test("a blocked central lane favours an open forward pass", () => {
  const m = create("watch", 11);
  const [p, receiver] = m.teams[0];
  const blocker = m.teams[1][0];
  Object.assign(blocker, { x: 70, y: 0 });
  Object.assign(receiver, { role: "attack", x: 160, y: 120 });
  assert.equal(choosePlay(m, p, [p, receiver], [blocker]).state, "pass");
});

test("classic duel escapes the corner and finishes", () => {
  const m = create("watch", 1);
  for (let i = 0; i < 18000 && !m.over; i++) tick(m, []);
  assert.ok(m.over);
});

test("shootout alternates striker and keeper, ends early or in sudden death", () => {
  assert.ok(decided([3, 0], 6));
  assert.ok(!decided([2, 0], 6));
  assert.ok(!decided([4, 4], 10));
  assert.ok(!decided([5, 4], 11));
  assert.ok(decided([5, 4], 12));
  const m = create("penalty", 11);
  for (let i = 0; i < 7500 && !m.over; i++) {
    const aim = m.ticks > 336 && !m.penalty.shooter;
    tick(m, [{ x: 0, y: aim ? 1 : 0, kick: !aim }]);
  }
  assert.ok(m.over);
  assert.ok(m.score[0] > 0);
  assert.equal(m.players.length, 2);
  m.events.forEach((e, i) => assert.equal(e.team, i % 2));
});

test("an unused penalty expires without a goal", () => {
  const m = create("penalty");
  for (let i = 0; i < 480; i++) tick(m, [idle]);
  assert.equal(m.events[0].scored, false);
  assert.deepEqual(m.score, [0, 0]);
});
