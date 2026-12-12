import { body, post } from "./physics.js";

// Half extents and mirrored corner cuts use the same units as the simulation.
export const arenas = [
  ["Klasik", 390, 204, 68, "#15674c", 30, 0, 0, 0.32],
  ["Mini", 290, 164, 57, "#23634c", 48, 0, 0, 0.29],
  ["Büyük", 480, 250, 84, "#286745", 54, 0, 0, 0.36],
  ["Sokak", 342, 178, 61, "#485266", 0, 78, 58, 0.31],
  ["Futsal", 365, 192, 58, "#17647a", 38, 0, 0, 0.3],
  ["Buz", 410, 190, 55, "#547e99", 88, 0, 0, 0.35],
  ["Gece", 422, 218, 72, "#193e47", 0, 56, 72, 0.34],
  ["Antrenman", 326, 202, 80, "#446238", 0, 90, 48, 0.28],
].map(([name, w, h, goal, color, radius, cutX, cutY, spawn]) => ({
  name,
  w,
  h,
  goal,
  color,
  radius,
  cutX,
  cutY,
  spawn,
}));

export function parseStadium(data) {
  const {
    name,
    w,
    h,
    goal,
    color,
    radius = 0,
    cutX = 0,
    cutY = 0,
    spawn = 0.32,
  } = data;
  const within = (n, min, max) => Number.isFinite(n) && n >= min && n <= max;
  if (
    typeof name !== "string" ||
    !name.trim() ||
    name.length > 32 ||
    typeof color !== "string" ||
    !/^#[0-9a-f]{6}$/i.test(color) ||
    !within(w, 280, 580) ||
    !within(h, 160, 300) ||
    !within(goal, 48, h * 0.5) ||
    !within(spawn, 0.27, 0.4) ||
    !within(radius, 0, h - goal - 44) ||
    (radius > 0 && radius < 24) ||
    !within(cutX, 0, w * 0.3) ||
    !within(cutY, 0, h - goal - 44) ||
    Boolean(cutX) !== Boolean(cutY) ||
    (radius && cutX)
  )
    throw Error("Saha ölçüleri geçersiz.");
  return { name: name.trim(), w, h, goal, color, radius, cutX, cutY, spawn };
}

export function stadium(config) {
  const { w, h, goal, cutX, cutY } = config;
  const posts = [-1, 1].flatMap((x) =>
    [-1, 1].map((y) => body(post, x * w, y * goal, 5, 0, 0.75)),
  );
  // Unit outward normal and signed distance of the diagonal bank in quadrant I.
  let bank = null;
  if (cutX) {
    const length = Math.hypot(cutX, cutY);
    const nx = cutY / length,
      ny = cutX / length;
    bank = { nx, ny, offset: (w - cutX) * nx + h * ny };
  }
  return { ...config, posts, bank };
}
