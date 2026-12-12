export function render(canvas, m, alpha) {
  const c = canvas.getContext("2d");
  const ratio = Math.min(devicePixelRatio, 2.5);
  const width = Math.round(canvas.clientWidth * ratio),
    height = Math.round(canvas.clientHeight * ratio);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  const { w, h, goal, color, posts, radius, cutX, cutY } = m.field;
  const scale = Math.min(width / (2 * w + 100), height / (2 * h + 54));
  c.setTransform(scale, 0, 0, scale, width / 2, height / 2);
  c.clearRect(
    -width / scale,
    -height / scale,
    (2 * width) / scale,
    (2 * height) / scale,
  );
  function circle(x, y, r, fill) {
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    if (fill) {
      c.fillStyle = fill;
      c.fill();
    } else c.stroke();
  }
  c.save();
  c.beginPath();
  if (cutX) {
    c.moveTo(-w + cutX, -h);
    c.lineTo(w - cutX, -h);
    c.lineTo(w, -h + cutY);
    c.lineTo(w, h - cutY);
    c.lineTo(w - cutX, h);
    c.lineTo(-w + cutX, h);
    c.lineTo(-w, h - cutY);
    c.lineTo(-w, -h + cutY);
    c.closePath();
  } else c.roundRect(-w, -h, 2 * w, 2 * h, radius);
  c.fillStyle = color;
  c.fill();
  c.strokeStyle = "#e0ffdfaa";
  c.lineWidth = 2;
  c.stroke();
  c.clip();
  c.fillStyle = "#ffffff09";
  for (let i = -6; i < 6; i += 2) c.fillRect((i * w) / 6, -h, w / 6, 2 * h);
  c.restore();
  c.strokeStyle = "#e0ffdf80";
  c.lineWidth = 1.6;
  c.strokeRect(0, -h, 0, 2 * h);
  circle(0, 0, h * 0.34);
  circle(0, 0, 3, "#e0ffdfaa");
  const colors = ["#ff4857", "#428eff"];
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    const area = Math.min(goal + 38, h - Math.max(cutY, radius) - 4);
    c.strokeRect(w - 96, -area, 96, 2 * area);
    c.beginPath();
    c.arc(w - 69, 0, 42, Math.PI * 0.72, Math.PI * 1.28);
    c.stroke();
    c.strokeRect(w - 36, -goal, 36, goal * 2);
    circle(w - 69, 0, 2.6, "#e0ffdfaa");
    c.strokeStyle = colors[side === 1 ? 1 : 0];
    c.strokeRect(w, -goal, 28, 2 * goal);
    c.lineWidth = 0.7;
    c.globalAlpha = 0.55;
    for (let i = 0; i < 28; i += 7) c.strokeRect(w + i, -goal, 0, 2 * goal);
    for (let i = -goal; i < goal; i += 7) c.strokeRect(w, i, 28, 0);
    c.restore();
  }
  for (const p of posts) circle(p.x, p.y, p.r, "white");
  if (
    m.penalty &&
    !m.penalty.shooter &&
    !m.penalty.shot &&
    !m.delay &&
    !m.over
  ) {
    c.save();
    c.strokeStyle = "#c1fc63";
    c.lineWidth = 2;
    c.setLineDash([4, 5]);
    c.beginPath();
    c.moveTo(m.ball.x, 0);
    c.lineTo(w, m.penalty.aim);
    c.stroke();
    c.setLineDash([]);
    circle(w, m.penalty.aim, 5, "#c1fc63");
    c.restore();
  }
  c.textAlign = "center";
  c.textBaseline = "middle";
  for (const p of [...m.players, m.ball]) {
    const x = p.px + (p.x - p.px) * alpha,
      y = p.py + (p.y - p.py) * alpha;
    circle(x + 1, y + 3, p.r + 1, "#00161552");
    circle(x, y, p.r + 1.7, p.kick ? "white" : "#0b2527");
    if (p === m.ball) {
      circle(x, y, p.r, "#fff");
      continue;
    }
    if (p.human && m.size > 1) circle(x, y, p.r + 4, "#c1fc63");
    circle(x, y, p.r, colors[p.team]);
    if (p.role === "keeper") {
      c.strokeStyle = "#ffe18b";
      c.lineWidth = 2;
      circle(x, y, p.r - 1);
    }
    c.font = "bold 15px Arial";
    c.fillStyle = "white";
    c.fillText(p.number, x, y + 1);
    const human = p.human;
    if (human || m.size === 1) {
      c.font = "bold 11px Arial";
      c.fillStyle = human ? "#d6ff91" : "white";
      c.fillText(
        human ? (m.mode === "local" ? "P" + (p.team + 1) : "SEN") : "CPU",
        x,
        y + (y > h - 34 ? -27 : 28),
      );
    }
  }
}
