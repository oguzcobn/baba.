import { parseStadium } from "./stadiums.js";
import { create, reset, tick, arenas } from "./match.js";
import { render } from "./render.js";
import { rules } from "./physics.js";

const $ = (s) => document.querySelector(s);
const canvas = $("canvas"),
  dialog = $("dialog"),
  start = $("#start");
const touch = navigator.maxTouchPoints > 0;
const keys = new Set();
let activeSettings = [];
let match = create(),
  playing = false,
  elapsed = 0,
  last = 0;
let stick = { x: 0, y: 0 },
  firing = false;
arenas.forEach(({ name }, i) => $("#arena").add(new Option(name, i)));
for (let i = 1; i <= 5; i++) $("#size").add(new Option(i + " × " + i, i));
for (const [key, value] of Object.entries(rules)) {
  const label = document.createElement("label");
  label.textContent = key;
  const input = document.createElement("input");
  input.type = "number";
  input.name = key;
  input.value = value;
  input.required = true;
  input.step = key === "cooldown" ? "1" : "any";
  input.min = value * 0.5;
  input.max = Math.min(
    value * 1.5,
    ["bounce", "ballBounce", "damping", "ballDamping"].includes(key)
      ? 1
      : Infinity,
  );
  label.append(input);
  $("details").append(label);
}
function clear() {
  keys.clear();
  stick = { x: 0, y: 0 };
  firing = false;
  $("#pad i").style.transform = "";
}
function play(active) {
  playing = active;
  clear();
  last = 0;
  elapsed = 0;
  start.hidden = active;
  start.textContent = match.over
    ? "Rövanş　↻"
    : match.frame
      ? "Devam　▶"
      : "Maça başla　▶";
  $("#menu").textContent = active ? "❚❚" : "☰";
  $("#touch").hidden = !touch || !active || match.mode === "watch";
  $("#reset").hidden = match.mode !== "practice" || !active;
  $("footer").hidden = touch && active;
}
function begin() {
  if (match.over) match = create(...activeSettings);
  play(true);
}
function preview() {
  const m = create("watch", +$("#size").value, +$("#arena").value);
  const { w, h, goal } = m.field;
  $("#dimensions").textContent =
    w * 2 + " × " + h * 2 + "  ·  Kale " + goal * 2;
  render($("#preview"), m, 1);
}
$("#arena").onchange = preview;
$("#size").onchange = preview;
$("#mapFile").onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  e.target.value = "";
  try {
    if (file.size > 16384) throw Error();
    const config = parseStadium(JSON.parse(await file.text()));
    const id = arenas.push(config) - 1;
    $("#arena").add(new Option(config.name, id, true, true));
    $("#mapError").textContent = "";
    preview();
  } catch {
    $("#mapError").textContent =
      "Geçersiz saha. JSON biçimini ve ölçüleri kontrol et.";
  }
};
function settings() {
  play(false);
  dialog.showModal();
  dialog.scrollTop = 0;
  preview();
}
function newMatch() {
  for (const key of Object.keys(rules))
    rules[key] = $("form").elements[key].valueAsNumber;
  activeSettings = [
    $("#mode").value,
    +$("#size").value,
    +$("#arena").value,
    +$("#minutes").value,
    +$("#limit").value,
    $("#level").selectedIndex + 1,
    $("#overtime").value === "golden",
  ];
  match = create(...activeSettings);
  $("#touch").style.flexDirection = $("#swap").checked ? "row-reverse" : "row";
  $("#red").textContent =
    match.mode === "watch" ? "CPU" : match.mode === "local" ? "P1" : "SEN";
  $("#blue").textContent =
    match.mode === "local" ? "P2" : match.mode === "practice" ? "–" : "CPU";
  $("#help").textContent =
    match.mode === "local"
      ? "P1 • WASD + Boşluk　 P2 • Oklar + Enter"
      : match.mode === "practice"
        ? "WASD • Boşluk ile şut • R ile sıfırla"
        : match.mode === "watch"
          ? "Seyirci"
          : "WASD / Oklar • Boşluk veya X ile şut";
  dialog.close();
  document.activeElement.blur();
  play(true);
}
$("form").onsubmit = (e) => {
  e.preventDefault();
  newMatch();
};
$("#close").onclick = () => dialog.close();
$("#options").onclick = settings;
$("#menu").onclick = () => (playing ? play(false) : settings());
start.onclick = begin;
$("#reset").onclick = () => reset(match);
canvas.onpointerdown = () => {
  if (!playing) begin();
};
window.onblur = () => play(false);
document.onvisibilitychange = () => {
  if (document.hidden) play(false);
};
window.BABASDK?.on("pause", clear);
window.onkeydown = (e) => {
  if (dialog.open) return;
  if (e.code === "Escape" && !e.repeat) {
    if (playing) play(false);
    else settings();
    return;
  }
  if (match.mode === "practice" && e.code === "KeyR") reset(match);
  if (
    ![
      "KeyW",
      "KeyS",
      "KeyA",
      "KeyD",
      "ArrowUp",
      "ArrowLeft",
      "ArrowDown",
      "ArrowRight",
      "Space",
      "KeyX",
      "Enter",
    ].includes(e.code)
  )
    return;
  if (
    !playing &&
    e.target.matches("button") &&
    ["Space", "Enter"].includes(e.code)
  )
    return;
  e.preventDefault();
  if (!playing && !e.repeat) begin();
  keys.add(e.code);
};
window.onkeyup = (e) => keys.delete(e.code);
function controls() {
  const local = match.mode === "local";
  const axis = (positive, negative) =>
    Number(keys.has(positive)) - Number(keys.has(negative));
  const x = axis("ArrowRight", "ArrowLeft"),
    y = axis("ArrowDown", "ArrowUp");
  return [
    {
      x: stick.x + axis("KeyD", "KeyA") + (local ? 0 : x),
      y: stick.y + axis("KeyS", "KeyW") + (local ? 0 : y),
      kick: firing || keys.has("Space") || keys.has("KeyX"),
    },
    { x, y, kick: keys.has("Enter") },
  ];
}
const pad = $("#pad"),
  kick = $("#kick");
pad.onpointerdown = (e) => {
  pad.setPointerCapture(e.pointerId);
  pad.onpointermove(e);
};
pad.onpointermove = (e) => {
  if (!pad.hasPointerCapture(e.pointerId)) return;
  const box = pad.getBoundingClientRect(),
    r = box.width / 2;
  const x = e.clientX - box.left - r,
    y = e.clientY - box.top - r;
  const length = Math.max(r * 0.55, Math.hypot(x, y));
  stick = { x: x / length, y: y / length };
  $("#pad i").style.transform =
    "translate(" + stick.x * r * 0.55 + "px," + stick.y * r * 0.55 + "px)";
};
pad.onlostpointercapture = () => {
  stick = { x: 0, y: 0 };
  $("#pad i").style.transform = "";
};
kick.onpointerdown = (e) => {
  kick.setPointerCapture(e.pointerId);
  firing = true;
};
kick.onlostpointercapture = () => {
  firing = false;
};
function frame(now) {
  if (playing) {
    elapsed += Math.min(100, now - (last || now));
    while (elapsed >= 1000 / 60) {
      elapsed -= 1000 / 60;
      tick(match, controls());
      if (match.over) {
        play(false);
        break;
      }
    }
  }
  last = now;
  render(canvas, match, playing && !match.delay ? (elapsed * 60) / 1000 : 1);
  const seconds = Math.ceil(match.ticks / 60);
  const clock =
    match.mode === "practice"
      ? "∞"
      : !seconds && !match.won
        ? "ALTIN GOL"
        : [Math.floor(seconds / 60), seconds % 60]
            .map((n) => String(n).padStart(2, "0"))
            .join(":");
  if ($("time").textContent !== clock) $("time").textContent = clock;
  if ($("#left").textContent !== String(match.score[0]))
    $("#left").textContent = match.score[0];
  if ($("#right").textContent !== String(match.score[1]))
    $("#right").textContent = match.score[1];
  const winner = match.score[0] > match.score[1] ? "Kırmızı" : "Mavi";
  let message = "";
  if (match.over)
    message =
      match.score[0] === match.score[1] ? "Berabere" : winner + " kazandı";
  else if (!playing && match.frame) message = "Duraklatıldı";
  else if (match.delay) {
    const event = match.events.at(-1);
    const team = event.team ? "MAVİ" : "KIRMIZI";
    message = team + " • GOL!";
    if (event.scorer)
      message += " #" + event.scorer + (event.own ? " (kendi kalesine)" : "");
    if (event.assist) message += " · Asist #" + event.assist;
  } else if (playing && match.countdown)
    message = String(Math.ceil(match.countdown / 60));
  if ($("#notice").textContent !== message) $("#notice").textContent = message;
  requestAnimationFrame(frame);
}

play(false);
requestAnimationFrame(frame);
