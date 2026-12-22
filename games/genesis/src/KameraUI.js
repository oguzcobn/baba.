// GENESIS · Kamera ajanı KAM-03 — uçan gövde, kendi gözünden çekim ve hız göstergesi
import * as THREE from 'three';
import { SpeedAgent, pickAngle } from './Kamera.js';
import { LEVELS } from './Perf39.js';
const LAYER = 1;   // robotların görme sistemi bu katmanı görmez; ajan öğrenmeyi etkilemez

export function mountKamera(a) {
  const P = a.perf39, K = { angle: -0.58, pos: new THREE.Vector3(-6, 1.5, 2.5), look: new THREE.Vector3(-3.2, 0.7, 0), next: 0, t: 0 }; a.kamera = K;
  const S = K.agent = new SpeedAgent((key, on) => { P.mods[key] = on; P.apply(P.level); });
  const G = K.group = new THREE.Group(); G.name = 'KAM-03';
  const shell = new THREE.MeshStandardMaterial({ color: 0xe9f0f0, roughness: 0.4 }), dark = new THREE.MeshStandardMaterial({ color: 0x14202a, roughness: 0.3 }), led = new THREE.MeshBasicMaterial({ color: 0x81f1d4 });
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); G.add(m); return m; };
  add(new THREE.SphereGeometry(0.13, 20, 14), shell, 0, 0, 0); const lens = add(new THREE.CylinderGeometry(0.065, 0.075, 0.08, 20), dark, 0, 0, 0.12); lens.rotation.x = Math.PI / 2;
  add(new THREE.SphereGeometry(0.02, 10, 8), led, 0.07, 0.07, 0.09);
  const rotors = [-0.2, 0.2].map((x) => { const m = add(new THREE.TorusGeometry(0.09, 0.012, 6, 20), dark, x, 0.06, 0); m.rotation.x = Math.PI / 2; return m; });
  add(new THREE.BoxGeometry(0.4, 0.02, 0.03), dark, 0, 0.05, 0);
  G.traverse((o) => o.layers.set(LAYER)); a.scene.add(G); a.camera.layers.enable(LAYER);

  // Gösterge: üst çubuğun altında; dokununca kamera ajanının gözüne geçer ya da çıkar
  const chip = document.createElement('button'), dot = document.createElement('i'), num = document.createElement('b'), msg = document.createElement('span');
  chip.className = 'kam'; chip.type = 'button'; chip.title = 'Kamera ajanının gözüne geç / çık'; msg.setAttribute('role', 'status'); num.textContent = 'KAM-03'; chip.append(dot, num, msg); document.body.append(chip); K.chip = chip;
  let until = 0;
  K.say = (t) => { if (!t) return; msg.textContent = t; until = performance.now() + 6500; };
  K.setView = (on) => { if (a.renderer.flat) { K.say('Bu tarayıcıda 3B kapalı; haritanın hızını ölçüyorum.'); return false; } a.hud._selectCam(on ? 'drone' : 'cinematic', a.cameraRig); return true; };
  chip.onclick = () => { if (K.setView(a.cameraRig.mode !== 'drone')) K.say(a.cameraRig.mode === 'drone' ? 'Şimdi benim gözümden bakıyorsun.' : 'Dışarıdan bakıyorsun; ben çekime devam ediyorum.'); };
  /** Performans ölçümünden saniyede bir gelir. */
  K.sample = (fps) => {
    const flat = !!a.renderer.flat; K.say(S.sample(fps, { auto: a.qualityPreset === 'auto', level: P.level, flat }));
    const st = fps >= 50 ? 'ok' : fps >= 34 ? 'mid' : 'bad'; chip.dataset.st = st; num.textContent = `KAM-03 · ${Math.round(fps)} kare/sn`; led.color.set({ ok: 0x81f1d4, mid: 0xffe072, bad: 0xff6b6b }[st]);
  };
  K.level = (name) => K.say(`Hıza göre kaliteyi “${name}” yaptım.`);
  K.report = () => S.report({ flat: !!a.renderer.flat, levelName: LEVELS[P.level].name });
  const want = new THREE.Vector3(), aim = new THREE.Vector3();
  /** Uçuş: konuşulan karakteri engelsiz bir açıdan çeker. */
  K.update = (dt, now) => {
    if (msg.textContent && now > until) msg.textContent = '';
    const r = a.pair?.which ? a.pair.peer : a.robot, view = a.cameraRig.mode === 'drone', R = view ? 2.9 : 1.9; K.t += dt;
    if (!P.calm) K.angle += dt * 0.07;
    if (now > K.next) { K.next = now + 500; const N = a.nav30planner, g = N && pickAngle(K.angle, r.position.x, r.position.z, R, (x, z) => !N.blocked(x, z) && N.lineFree({ x, z }, r.position)); K.high = g == null; if (g != null) K.angle = g; }
    want.set(r.position.x + Math.sin(K.angle) * R, r.position.y + (K.high ? 2.6 : 1.35) + (P.calm ? 0 : Math.sin(K.t * 1.6) * 0.03), r.position.z + Math.cos(K.angle) * R); aim.set(r.position.x, r.position.y + 0.72, r.position.z);
    if (a.cameraRig.mode === 'cinematic') want.set(r.position.x + 0.62, r.position.y + 1.08 + (P.calm ? 0 : Math.sin(K.t * 1.6) * 0.03), r.position.z - 0.42);   // dış çekimde kadrajda, karakterin omzunun üstünde
    const k = 1 - Math.exp(-dt * 3); K.pos.lerp(want, k); K.look.lerp(aim, 1 - Math.exp(-dt * 5));
    G.position.copy(K.pos); G.lookAt(K.look); G.visible = !view; for (const m of rotors) m.rotation.z += dt * 20;
    if (view) { a.camera.position.copy(K.pos); a.camera.lookAt(K.look); }
  };
  return K;
}
