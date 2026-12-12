const $ = (selector) => document.querySelector(selector);
const storageKey = "pitch.preferences.v1";
const actions = {
  KeyW: "Yukarı",
  KeyS: "Aşağı",
  KeyA: "Sol",
  KeyD: "Sağ",
  Space: "Şut",
  KeyX: "Alternatif şut",
  KeyQ: "Oyuncu değiştir",
  KeyR: "Topu sıfırla",
  ArrowUp: "2P · Yukarı",
  ArrowDown: "2P · Aşağı",
  ArrowLeft: "2P · Sol",
  ArrowRight: "2P · Sağ",
  Enter: "2P · Şut",
  ShiftRight: "2P · Oyuncu değiştir",
};
const defaults = {
  nickname: "",
  zoom: "1",
  classic: "normal",
  resolution: "2.5",
  swap: false,
  padSize: "22",
  inset: "5",
  stickY: "3",
  kickY: "3",
  switchX: "50",
};
const initialKeys = Object.fromEntries(
  Object.keys(actions).map((code) => [code, code]),
);
export const prefs = { ...defaults, bindings: { ...initialKeys } };
const names = {
  Space: "Boşluk",
  Enter: "Enter",
  ShiftRight: "Sağ Shift",
  ShiftLeft: "Sol Shift",
  ArrowUp: "↑",
  ArrowDown: "↓",
  ArrowLeft: "←",
  ArrowRight: "→",
};
const keyName = (code) => names[code] || code.replace(/^(Key|Digit)/, "");
export const label = (action) => keyName(prefs.bindings[action]);
export function logicalKey(code) {
  return Object.keys(actions).find((action) => prefs.bindings[action] === code);
}
let awaiting = null;
function capture(action) {
  awaiting = action;
  for (const button of $("#bindings").querySelectorAll("button")) {
    const waiting = button.dataset.action === action;
    button.classList.toggle("waiting", waiting);
    button.textContent = waiting ? "Tuşa bas…" : label(button.dataset.action);
  }
  $("#keyError").textContent = "";
}
function position(root, unit) {
  const [joystick, shot, swapButton] =
    root.id === "touch" ? [$("#pad"), $("#kick"), $("#change")] : root.children;
  root.style.setProperty("--control", prefs.padSize + unit);
  for (const [el, right, height] of [
    [joystick, prefs.swap, prefs.stickY],
    [shot, !prefs.swap, prefs.kickY],
  ]) {
    el.style.left = right ? "auto" : prefs.inset + "%";
    el.style.right = right ? prefs.inset + "%" : "auto";
    el.style.bottom = height + "%";
  }
  swapButton.style.left = prefs.switchX + "%";
  if (root.id === "mini") {
    swapButton.style.bottom = "2%";
    swapButton.style.transform = "translateX(-50%)";
  }
}
function update() {
  position($("#touch"), "vmin");
  position($("#mini"), "px");
  $("#instructions").textContent =
    help("local", 11) + " • Antrenmanda topu sıfırla " + label("KeyR");
  try {
    localStorage.setItem(storageKey, JSON.stringify(prefs));
  } catch {}
}
function populate() {
  for (const key of Object.keys(defaults)) {
    const el = $("#" + key);
    if (el.type === "checkbox") el.checked = prefs[key];
    else el.value = prefs[key];
    el.oninput = () => {
      prefs[key] = el.type === "checkbox" ? el.checked : el.value;
      update();
    };
  }
  capture(null);
  update();
}
export function initPreferences() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (saved) {
      for (const key of Object.keys(defaults)) {
        const el = $("#" + key);
        const value = saved[key];
        if (typeof value !== typeof defaults[key]) continue;
        if (el.type === "range" && !(+value >= +el.min && +value <= +el.max))
          continue;
        if (el.options && ![...el.options].some((o) => o.value === value))
          continue;
        prefs[key] = typeof value === "string" ? value.slice(0, 12) : value;
      }
      const codes = Object.keys(actions).map((k) => saved.bindings?.[k]);
      if (
        codes.every((code) => typeof code === "string" && code.length > 0) &&
        new Set(codes).size === codes.length
      )
        for (const key of Object.keys(actions))
          prefs.bindings[key] = saved.bindings[key];
    }
  } catch {}
  for (const [key, title] of Object.entries(actions)) {
    const row = document.createElement("label");
    const button = document.createElement("button");
    button.dataset.action = key;
    button.onclick = () => capture(key);
    row.append(title, button);
    $("#bindings").append(row);
  }
  $("#preferences").onkeydown = (e) => {
    if (!awaiting) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.code === "Escape") return capture(null);
    if (
      !/^(Key[A-Z]|Digit[0-9]|Arrow(Up|Down|Left|Right)|Shift(Left|Right)|Space|Enter|Numpad\d)$/.test(
        e.code,
      )
    ) {
      $("#keyError").textContent =
        "Harf, sayı, yön, Shift, Enter veya Boşluk seç.";
      return;
    }
    const other = logicalKey(e.code);
    if (other) prefs.bindings[other] = prefs.bindings[awaiting];
    prefs.bindings[awaiting] = e.code;
    capture(null);
    update();
  };
  $("#preferences").addEventListener("close", () => capture(null));
  $("#defaults").onclick = () => {
    Object.assign(prefs, defaults, { bindings: { ...initialKeys } });
    populate();
  };
  populate();
}

export function help(mode, size) {
  const arrows = ["ArrowUp", "ArrowLeft", "ArrowDown", "ArrowRight"]
    .map(label)
    .join("");
  const move = ["KeyW", "KeyA", "KeyS", "KeyD"].map(label).join("");
  const kick = label("Space");
  if (mode === "watch") return "Seyirci • Tab ile maç özeti";
  if (mode === "penalty")
    return (
      label("ArrowUp") +
      " " +
      label("ArrowDown") +
      " Nişan al / Kaleyi koru • " +
      kick +
      " Şut"
    );
  const base =
    mode === "local"
      ? "P1 " + move + " + " + kick + "　P2 " + arrows + " + " + label("Enter")
      : move +
        " / " +
        arrows +
        " Hareket • " +
        kick +
        " / " +
        label("KeyX") +
        " Şut";
  if (mode === "practice") return base + " • " + label("KeyR") + " Sıfırla";
  return (
    base +
    (size > 1
      ? " • Değiştir " +
        label("KeyQ") +
        (mode === "local" ? " / " + label("ShiftRight") : "")
      : "")
  );
}
