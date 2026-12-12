const $ = (selector) => document.querySelector(selector);
const icons = {
  jersey:
    "M8 3L3 5 1 10 6 12V21H18V12L23 10 21 5 16 3Q12 10 8 3ZM6 12V9M18 12V9",
  flash: "M14 1L3 14H10L8 23 21 9H14Z",
  play: "M5 3L21 12 5 21Z",
  cpu: "M4 4H20Q22 4 22 6V15Q22 17 20 17H4Q2 17 2 15V6Q2 4 4 4ZM8 21H16M12 17V21M6 13L10 9 13 12 18 7",
  people:
    "M5 8A4 4 0 1 0 13 8A4 4 0 1 0 5 8M2 21V19Q2 15 9 15Q16 15 16 19V21M16 4Q22 8 16 12M18 15Q22 16 22 20V21",
  cone: "M2 21H22M5 21L10 3H14L19 21M8 10H16M7 15H17",
  goal: "M2 18V5H22V18M5 17V8H19V17M9 18A3 3 0 1 0 15 18A3 3 0 1 0 9 18M9 8V12M15 8V12M5 12H19",
  eye: "M1 12Q12 -3 23 12Q12 27 1 12ZM8.5 12A3.5 3.5 0 1 0 15.5 12A3.5 3.5 0 1 0 8.5 12",
  sound: "M2 9H6L12 4V20L6 15H2ZM16 8Q20 12 16 16M19 5Q25 12 19 19",
  mute: "M2 9H6L12 4V20L6 15H2ZM16 9L22 15M16 15L22 9",
  expand: "M9 3H3V9M15 3H21V9M21 15V21H15M9 21H3V15",
};
function icon(el, key) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 72;
  const c = canvas.getContext("2d");
  c.scale(3, 3);
  c.lineWidth = 1.9;
  c.lineJoin = c.lineCap = "round";
  c.strokeStyle = c.fillStyle = "white";
  const path = new Path2D(icons[key]);
  if (key === "flash" || key === "play") c.fill(path);
  else c.stroke(path);
  el.style.mask = "url(" + canvas.toDataURL() + ") center / contain no-repeat";
  el.style.backgroundColor = "currentColor";
  el.setAttribute("aria-hidden", "true");
}

export function initMenu(prefs) {
  const home = $("#home");
  const rows = [...home.querySelectorAll(".mode")];
  let selected = $("#quickRow");
  let sound = true,
    audio;
  try {
    sound = localStorage.getItem("pitch.menuSound") !== "off";
  } catch {}
  function tone(frequency) {
    if (
      !sound ||
      !window.AudioContext ||
      !navigator.userActivation?.hasBeenActive
    )
      return;
    audio ??= new AudioContext();
    if (audio.state === "suspended") audio.resume();
    const wave = audio.createOscillator(),
      gain = audio.createGain();
    const now = audio.currentTime;
    wave.frequency.value = frequency;
    wave.frequency.exponentialRampToValueAtTime(frequency * 0.72, now + 0.075);
    gain.gain.setValueAtTime(0.028, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);
    wave.connect(gain).connect(audio.destination);
    wave.start(now);
    wave.stop(now + 0.09);
  }
  for (const el of home.querySelectorAll("[data-icon]"))
    icon(el, el.dataset.icon);
  function updateSound() {
    $("#audioToggle").setAttribute("aria-pressed", String(sound));
    icon($("#audioToggle i"), sound ? "sound" : "mute");
  }
  updateSound();
  $("#audioToggle").onclick = () => {
    sound = !sound;
    try {
      localStorage.setItem("pitch.menuSound", sound ? "on" : "off");
    } catch {}
    updateSound();
    if (sound) tone(640);
  };
  const expand = $("#expand");
  if (!document.fullscreenEnabled) expand.hidden = true;
  expand.onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      expand.hidden = true;
    }
  };
  document.addEventListener("fullscreenchange", () => {
    $("#expand span").textContent = document.fullscreenElement
      ? "Tam ekrandan çık"
      : "Tam ekran";
  });
  function profile() {
    $("#profile span").textContent = prefs.nickname.trim() || "Misafir";
  }
  profile();
  $("#preferences").addEventListener("close", profile);
  $("#profile").onclick = () => {
    $("#home [data-panel=preferences]").click();
    $("#nickname").select();
  };
  const sizes = [...$("#size").options].map((o) => Number(o.value));
  let index = 0;
  const size = () => sizes[index];
  function select(row) {
    if (selected === row) return;
    selected.classList.remove("selected");
    selected = row;
    selected.classList.add("selected");
    tone(390);
  }
  function cycle(delta) {
    select($("#quickRow"));
    index = (index + delta + sizes.length) % sizes.length;
    $("#quickSize").textContent = size() + "v" + size();
  }
  $("#prevSize").onclick = () => cycle(-1);
  $("#nextSize").onclick = () => cycle(1);
  for (const row of rows) {
    row.addEventListener("pointerenter", () => select(row));
    row.addEventListener("focusin", () => select(row));
  }
  home.addEventListener("click", (e) => {
    if (e.target.closest("button") && !e.target.closest("#audioToggle"))
      tone(660);
  });
  document.addEventListener("keydown", (e) => {
    if (
      !document.body.classList.contains("lobby") ||
      document.querySelector("dialog[open]") ||
      e.ctrlKey ||
      e.altKey ||
      e.metaKey
    )
      return;
    const available = rows.filter((row) => !row.hidden);
    if (["ArrowDown", "ArrowUp", "KeyW", "KeyS"].includes(e.code)) {
      const delta = e.code === "ArrowDown" || e.code === "KeyS" ? 1 : -1;
      const next =
        available[
          (available.indexOf(selected) + delta + available.length) %
            available.length
        ];
      select(next);
      (next.id === "quickRow" ? $("#quick") : next).focus();
    } else if (["KeyA", "KeyD", "ArrowLeft", "ArrowRight"].includes(e.code)) {
      cycle(e.code === "KeyA" || e.code === "ArrowLeft" ? -1 : 1);
      $("#quick").focus();
    } else if (
      e.code === "Enter" &&
      !e.repeat &&
      (!e.target.closest("button") || e.target.matches("button.mode,#quick"))
    ) {
      const row = selected.hidden ? $("#quickRow") : selected;
      (row.id === "quickRow" ? $("#quick") : row).click();
    } else return;
    e.preventDefault();
  });
  return { size };
}
