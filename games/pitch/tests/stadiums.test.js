import test from "node:test";
import assert from "node:assert/strict";
import { create, tick } from "../src/match.js";
import { step, wall, post } from "../src/physics.js";
import { arenas, parseStadium } from "../src/stadiums.js";
const idle = [
  { x: 0, y: 0 },
  { x: 0, y: 0 },
];

test("stadium JSON and five-a-side starts are valid", () => {
  for (const [id, a] of arenas.entries()) {
    assert.deepEqual(parseStadium(a), a);
    const m = create("local", 5, id);
    for (const p of m.players) {
      for (const q of m.players) {
        if (p !== q) assert.ok(Math.hypot(p.x - q.x, p.y - q.y) >= p.r + q.r);
      }
    }
  }
  for (const bad of [
    { radius: 500 },
    { w: null },
    { color: "red" },
    { cutX: 9 },
    { spawn: 1 },
    { goal: -2 },
  ]) {
    assert.throws(() => parseStadium({ ...arenas[0], ...bad }));
  }
});

test("round corners and diagonal banks reflect on both axes", () => {
  for (const id of [3, 5]) {
    for (const x of [-1, 1])
      for (const y of [-1, 1]) {
        const { field, ball } = create("local", 1, id);
        ball.x = x * (field.w - 90);
        ball.y = y * (field.h - 90);
        ball.vx = x * 100;
        ball.vy = y * 100;
        assert.equal(step(field, [], ball), -1);
        assert.ok(ball.vx * x < 0 && ball.vy * y < 0);
      }
  }
});

test("swept glancing strikes reflect from either post at high speed", () => {
  for (const x of [-1, 1])
    for (const y of [-1, 1]) {
      const { field, ball } = create();
      ball.x = x * (field.w - 30);
      ball.y = y * (field.goal - 14.999);
      ball.vx = x * 232;
      step(field, [], ball);
      assert.ok(ball.vy * y < 0);
    }
});

test("wall and post masks affect only their collision groups", () => {
  const { field, ball } = create();
  ball.mask &= ~wall;
  ball.vy = field.h + 30;
  step(field, [], ball);
  assert.ok(ball.y > field.h);
  ball.mask &= ~post;
  ball.y = field.goal;
  ball.vy = 0;
  ball.vx = field.w + 30;
  assert.equal(step(field, [], ball), -1);
  assert.ok(ball.x > field.w);
});

test("partial crossings never count, complete crossing only once", () => {
  const m = create("local");
  m.countdown = 0;
  m.ball.x = m.field.w + 8;
  m.ball.vx = 1.5;
  tick(m, idle);
  assert.deepEqual(m.score, [0, 0]);
  tick(m, idle);
  for (let i = 0; i < 84; i++) tick(m, idle);
  assert.deepEqual(m.score, [1, 0]);
  assert.equal(m.events.length, 1);
  assert.equal(m.countdown, 120);
});

test("last-tick equaliser honours overtime and own goal attribution", () => {
  for (const overtime of [false, true]) {
    const m = create("local", 1, 0, 1, 3, 3, overtime);
    m.score[1] = 1;
    m.ticks = 1;
    m.countdown = 0;
    m.ball.last = m.players[1];
    m.ball.x = m.field.w + 9;
    m.ball.vx = 3;
    for (let i = 0; i < 85; i++) tick(m, idle);
    assert.deepEqual(m.score, [1, 1]);
    assert.equal(m.events[0].own, true);
    assert.equal(m.over, !overtime);
  }
});

test("a teammate's pass is credited and goal limit ends play", () => {
  const m = create("local", 2, 0, 2, 1);
  m.countdown = 0;
  m.players[0].x = m.field.w - 35;
  m.ball.x = m.field.w - 9;
  m.ball.last = m.players[1];
  for (let i = 0; i < 100; i++) tick(m, [{ x: 0, y: 0, kick: true }, idle[1]]);
  assert.equal(m.events[0].assist, 2);
  assert.equal(m.events[0].scorer, 1);
  assert.equal(m.over, true);
});
