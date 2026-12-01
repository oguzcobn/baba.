// Silah modelleri — gerçek oranlarla (metre) parça parça kurulur: sürgü/gövde/kabza/namlu/şarjör/dipçik/dürbün.
// Model eksenleri: +z namlu yönü, kabza başlangıçta (elin içinde) orijin. muzzle: namlu ucunun yerel z'si.
import * as THREE from 'three';

const GC = new Map();
const geo = (k, f) => { if (!GC.has(k)) GC.set(k, f()); return GC.get(k); };
let M = null;
function mats() {
  if (M) return M;
  M = {
    steel: new THREE.MeshPhongMaterial({ color: 0x2a2c30, specular: 0x9aa0a8, shininess: 70 }),
    blued: new THREE.MeshPhongMaterial({ color: 0x1b1e24, specular: 0x6f7c92, shininess: 90 }),
    poly: new THREE.MeshPhongMaterial({ color: 0x1a1a1a, specular: 0x222222, shininess: 12 }),
    chrome: new THREE.MeshPhongMaterial({ color: 0xb9bec4, specular: 0xffffff, shininess: 140 }),
    wood: new THREE.MeshPhongMaterial({ color: 0x6b3f1f, specular: 0x3a2412, shininess: 30 }),
    darkwood: new THREE.MeshPhongMaterial({ color: 0x3f2614, specular: 0x2a1a0e, shininess: 25 }),
    olive: new THREE.MeshPhongMaterial({ color: 0x3c4430, specular: 0x222222, shininess: 15 }),
    lens: new THREE.MeshPhongMaterial({ color: 0x2a6a8a, specular: 0xffffff, shininess: 200, emissive: 0x05121a }),
    blade: new THREE.MeshPhongMaterial({ color: 0xcfd4d8, specular: 0xffffff, shininess: 160 }),
    brass: new THREE.MeshPhongMaterial({ color: 0xc9a043, specular: 0xffe6a0, shininess: 90 }),
    tape: new THREE.MeshPhongMaterial({ color: 0x8a6a3a, shininess: 5 }),
  };
  return M;
}
const box = (w, h, d) => geo(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d));
const cyl = (r0, r1, len, seg = 10) => geo(`c${r0},${r1},${len},${seg}`, () => { const g = new THREE.CylinderGeometry(r0, r1, len, seg); g.rotateX(Math.PI / 2); return g; });
function part(G, g, m, x, y, z, rx = 0, ry = 0, rz = 0) { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; G.add(o); return o; }
// tetik korkuluğu (yarım halka)
const guard = () => geo('guard', () => { const g = new THREE.TorusGeometry(0.022, 0.004, 4, 10, Math.PI); g.rotateZ(Math.PI); g.rotateY(Math.PI / 2); return g; });

export function buildWeapon(w) {
  const m = mats(), G = new THREE.Group(); G.userData.muzzle = 0.2;
  switch (w) {
    case 'bat': {
      part(G, geo('batG', () => { const g = new THREE.LatheGeometry([[0.001, -0.1], [0.018, -0.1], [0.016, 0.0], [0.017, 0.25], [0.03, 0.5], [0.036, 0.72], [0.034, 0.78], [0.001, 0.79]].map(([r, y]) => new THREE.Vector2(r, y)), 10); g.rotateX(Math.PI / 2); return g; }), m.wood, 0, 0, 0);
      part(G, cyl(0.02, 0.02, 0.12, 8), m.tape, 0, 0, -0.03); break;
    }
    case 'knife': {
      part(G, box(0.022, 0.03, 0.11), m.poly, 0, 0, 0);
      part(G, box(0.05, 0.012, 0.012), m.steel, 0, 0, 0.06);
      part(G, geo('bladeG', () => { const s = new THREE.Shape(); s.moveTo(0, -0.012); s.lineTo(0.15, -0.006); s.quadraticCurveTo(0.19, 0.0, 0.2, 0.016); s.lineTo(0, 0.016); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: 0.004, bevelEnabled: false }); g.rotateY(-Math.PI / 2); g.translate(0.002, 0, 0.065); return g; }), m.blade, 0, 0, 0);
      break;
    }
    case 'pistol': case 'silenced': {
      // Glock/Beretta oranları: sürgü 18.6 cm, kabza 12° eğik
      part(G, box(0.028, 0.032, 0.19), m.blued, 0, 0.065, 0.07);                // sürgü
      part(G, box(0.026, 0.006, 0.17), m.steel, 0, 0.083, 0.07);                // sürgü sırtı
      for (let i = 0; i < 5; i++) part(G, box(0.03, 0.022, 0.003), m.steel, 0, 0.065, -0.01 + i * 0.008); // tutuş tırtıkları
      part(G, box(0.026, 0.022, 0.16), m.poly, 0, 0.038, 0.075);               // çerçeve
      part(G, box(0.028, 0.105, 0.045), m.poly, 0, -0.012, 0.0, 0.21, 0, 0);    // kabza
      part(G, box(0.024, 0.01, 0.05), m.steel, 0, -0.064, -0.012, 0.21, 0, 0);  // şarjör tabanı
      part(G, guard(), m.poly, 0, 0.03, 0.045);
      part(G, box(0.004, 0.012, 0.004), m.steel, 0, 0.032, 0.04);              // tetik
      part(G, box(0.006, 0.008, 0.006), m.steel, 0, 0.087, 0.155);             // arpacık
      part(G, box(0.018, 0.008, 0.006), m.steel, 0, 0.087, -0.015);            // gez
      part(G, cyl(0.007, 0.007, 0.02, 8), m.steel, 0, 0.068, 0.17);
      G.userData.muzzle = 0.18; G.userData.y = 0.068;
      if (w === 'silenced') { part(G, cyl(0.017, 0.017, 0.17, 12), m.poly, 0, 0.068, 0.265); part(G, cyl(0.0175, 0.0175, 0.01, 12), m.steel, 0, 0.068, 0.355); G.userData.muzzle = 0.36; }
      break;
    }
    case 'revolver': {
      part(G, box(0.03, 0.05, 0.08), m.chrome, 0, 0.06, 0.02);                  // çerçeve
      part(G, cyl(0.022, 0.022, 0.045, 6), m.chrome, 0, 0.058, 0.04);           // altıpatlar silindiri
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; part(G, cyl(0.004, 0.004, 0.046, 6), m.blued, Math.cos(a) * 0.013, 0.058 + Math.sin(a) * 0.013, 0.04); }
      part(G, cyl(0.009, 0.009, 0.16, 10), m.chrome, 0, 0.072, 0.15);           // namlu 6"
      part(G, box(0.012, 0.012, 0.16), m.chrome, 0, 0.083, 0.15);               // namlu kaburgası
      part(G, cyl(0.005, 0.005, 0.12, 6), m.chrome, 0, 0.058, 0.12);            // ejektör çubuğu
      part(G, box(0.03, 0.1, 0.04), m.darkwood, 0, 0.0, -0.025, 0.35, 0, 0);    // ahşap kabza
      part(G, box(0.008, 0.02, 0.012), m.chrome, 0, 0.09, -0.02, -0.5, 0, 0);   // horoz
      part(G, guard(), m.chrome, 0, 0.03, 0.03);
      G.userData.muzzle = 0.23; G.userData.y = 0.072; break;
    }
    case 'smg': {
      // Uzi tipi: kabza içinden şarjör, katlanır dipçik
      part(G, box(0.045, 0.06, 0.25), m.blued, 0, 0.06, 0.06);
      part(G, box(0.04, 0.012, 0.2), m.steel, 0, 0.096, 0.06);
      part(G, box(0.035, 0.1, 0.045), m.poly, 0, -0.01, 0.03, 0.1, 0, 0);
      part(G, box(0.026, 0.13, 0.032), m.steel, 0, -0.09, 0.035, 0.1, 0, 0);    // şarjör
      part(G, cyl(0.009, 0.009, 0.06, 8), m.steel, 0, 0.055, 0.21);
      part(G, guard(), m.poly, 0, 0.03, 0.075);
      part(G, box(0.01, 0.01, 0.15), m.steel, 0.018, 0.07, -0.13); part(G, box(0.01, 0.01, 0.15), m.steel, -0.018, 0.07, -0.13); part(G, box(0.046, 0.04, 0.01), m.steel, 0, 0.06, -0.205);
      G.userData.muzzle = 0.24; G.userData.y = 0.055; break;
    }
    case 'shotgun': {
      part(G, box(0.04, 0.06, 0.2), m.blued, 0, 0.055, 0.12);                   // gövde
      part(G, cyl(0.011, 0.011, 0.5, 10), m.blued, 0, 0.07, 0.47);              // namlu 50 cm
      part(G, cyl(0.01, 0.01, 0.4, 8), m.steel, 0, 0.045, 0.42);                // fişek tüpü
      part(G, cyl(0.02, 0.02, 0.15, 10), m.wood, 0, 0.045, 0.38).userData.pump = 1; // pompa (kayar)
      part(G, box(0.032, 0.05, 0.08), m.wood, 0, 0.0, 0.0, 0.5, 0, 0);          // tabanca kabza boynu
      part(G, geo('sgStock', () => { const s = new THREE.Shape(); s.moveTo(0, 0.03); s.lineTo(-0.3, 0.035); s.lineTo(-0.31, -0.09); s.lineTo(-0.27, -0.09); s.lineTo(0, -0.01); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: 0.036, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 1 }); g.rotateY(-Math.PI / 2); g.translate(-0.018, 0.04, 0.02); return g; }), m.wood, 0, 0, 0);
      part(G, guard(), m.blued, 0, 0.02, 0.06);
      part(G, box(0.006, 0.006, 0.006), m.chrome, 0, 0.085, 0.71);
      G.userData.muzzle = 0.72; G.userData.y = 0.07; G.userData.long = true; break;
    }
    case 'rifle': {
      // AR-15/M4 oranları
      part(G, box(0.04, 0.065, 0.24), m.olive, 0, 0.06, 0.08);                  // alt+üst gövde
      part(G, box(0.022, 0.012, 0.3), m.steel, 0, 0.1, 0.12);                   // picatinny ray
      for (let i = 0; i < 10; i++) part(G, box(0.026, 0.004, 0.012), m.steel, 0, 0.108, -0.01 + i * 0.03);
      part(G, box(0.05, 0.055, 0.2), m.poly, 0, 0.065, 0.3);                    // el kundağı
      part(G, cyl(0.008, 0.008, 0.18, 8), m.steel, 0, 0.068, 0.48);             // namlu
      part(G, cyl(0.012, 0.012, 0.05, 8), m.steel, 0, 0.068, 0.585);            // alev gizleyici
      part(G, box(0.02, 0.05, 0.02), m.steel, 0, 0.11, 0.4);                    // ön nişangah
      part(G, geo('arMag', () => { const g = new THREE.BoxGeometry(0.024, 0.15, 0.06); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setZ(i, p.getZ(i) + (y + 0.075) * (y + 0.075) * 1.6); } g.computeVertexNormals(); return g; }), m.steel, 0, -0.04, 0.11, 0.18, 0, 0); // kavisli şarjör
      part(G, box(0.032, 0.09, 0.035), m.poly, 0, -0.01, 0.0, 0.32, 0, 0);     // tabanca kabza
      part(G, guard(), m.olive, 0, 0.03, 0.04);
      part(G, box(0.012, 0.012, 0.18), m.steel, 0, 0.075, -0.13);               // dipçik borusu
      part(G, box(0.038, 0.08, 0.17), m.poly, 0, 0.055, -0.2);                  // dipçik
      part(G, cyl(0.017, 0.017, 0.07, 12), m.poly, 0, 0.128, 0.07);             // red-dot
      part(G, cyl(0.014, 0.014, 0.002, 12), m.lens, 0, 0.128, 0.106);
      G.userData.muzzle = 0.61; G.userData.y = 0.068; G.userData.long = true; break;
    }
    case 'sniper': {
      part(G, box(0.042, 0.06, 0.22), m.blued, 0, 0.065, 0.1);
      part(G, cyl(0.01, 0.0085, 0.62, 10), m.blued, 0, 0.07, 0.52);              // uzun namlu
      part(G, cyl(0.016, 0.016, 0.06, 10), m.steel, 0, 0.07, 0.85);              // namlu freni
      part(G, geo('snStock', () => { const s = new THREE.Shape(); s.moveTo(0.42, 0.02); s.lineTo(0.42, -0.03); s.lineTo(0.06, -0.035); s.lineTo(0.02, -0.08); s.lineTo(-0.04, -0.08); s.lineTo(-0.08, -0.03); s.lineTo(-0.36, -0.06); s.lineTo(-0.38, 0.03); s.lineTo(-0.05, 0.03); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 1 }); g.rotateY(-Math.PI / 2); g.translate(-0.02, 0.05, 0); return g; }), m.olive, 0, 0, 0);
      // dürbün: tüp + objektif/oküler genişlemeleri + mercekler
      part(G, cyl(0.016, 0.016, 0.22, 12), m.poly, 0, 0.13, 0.12);
      part(G, cyl(0.027, 0.018, 0.06, 12), m.poly, 0, 0.13, 0.25); part(G, cyl(0.025, 0.025, 0.002, 12), m.lens, 0, 0.13, 0.281);
      part(G, cyl(0.018, 0.022, 0.05, 12), m.poly, 0, 0.13, -0.01);
      part(G, cyl(0.02, 0.02, 0.025, 10), m.steel, 0, 0.152, 0.12, Math.PI / 2, 0, 0);
      part(G, box(0.012, 0.03, 0.012), m.steel, 0, 0.1, 0.05); part(G, box(0.012, 0.03, 0.012), m.steel, 0, 0.1, 0.19);
      part(G, cyl(0.005, 0.005, 0.05, 6), m.chrome, 0.035, 0.075, 0.02, 0, Math.PI / 2, 0).userData.bolt = 1;   // sürgü kolu
      part(G, box(0.024, 0.06, 0.05), m.steel, 0, 0.0, 0.17);                    // şarjör
      part(G, guard(), m.blued, 0, 0.02, 0.07);
      for (const sx of [-1, 1]) part(G, cyl(0.005, 0.005, 0.14, 6), m.steel, sx * 0.03, -0.01, 0.42, -0.9, 0, sx * 0.3); // iki ayak
      G.userData.muzzle = 0.88; G.userData.y = 0.07; G.userData.long = true; break;
    }
  }
  return G;
}
