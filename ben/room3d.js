/* BEN. — 3B oda v6: renkli izometrik diorama, bol animasyon (three.js r128, games/_lib'den). Sayfa yalnız sahneye yaklaşınca yükler.
   Ayrıntılı modeller: yuvarlatılmış kenarlar (bevel), torna profilleri (lathe), ortam yansıması (PMREM), yumuşak gölgeler.
   BEN3D.init(host, { onOpen(k), label(k), reduced }) → api { keys, project(k), hover(k), setActive(k), dispose() }
   WebGL yoksa init null döner (SVG yedeği kalır). Logo ya da marka işareti yok; nesneler özgün çizimdir. */
(function () {
  'use strict';
  var T = window.THREE;
  function webgl() { try { var c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; } }

  /* ---------- yardımcılar ---------- */
  function tex(w, h, fn) { var c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); var t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8; return t; }
  function mat(color, o) { return new T.MeshStandardMaterial(Object.assign({ color: color, roughness: 0.6, metalness: 0 }, o || {})); }
  function phys(color, o) { return new T.MeshPhysicalMaterial(Object.assign({ color: color, roughness: 0.3, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.2 }, o || {})); }
  function add(parent, m, x, y, z) { m.position.set(x || 0, y || 0, z || 0); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; }
  function M(geo, m) { var o = new T.Mesh(geo, m); o.castShadow = true; o.receiveShadow = true; return o; }
  function rrShape(w, h, r) { var s = new T.Shape(), x = -w / 2, y = -h / 2; r = Math.max(0.0001, Math.min(r, w / 2, h / 2));
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; }
  /* yuvarlatılmış kutu: köşeler ve kenarlar yumuşak; ışığı kenarlarda yakalar */
  function rbox(w, h, d, r, m) {
    r = Math.min(r, w / 2.2, h / 2.2, d / 2.2); var b = r * .7;
    var g = new T.ExtrudeGeometry(rrShape(w - 2 * b, h - 2 * b, Math.max(r - b, .0005)), { depth: Math.max(d - 2 * b, .0002), bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 3, curveSegments: 6 });
    g.translate(0, 0, -(d - 2 * b) / 2); return M(g, m);
  }
  function cyl(rt, rb, h, m, seg) { return M(new T.CylinderGeometry(rt, rb, h, seg || 40), m); }
  function sph(r, m) { return M(new T.SphereGeometry(r, 32, 20), m); }
  function lathe(pts, m, seg) { return M(new T.LatheGeometry(pts.map(function (p) { return new T.Vector2(p[0], p[1]); }), seg || 48), m); }
  function tube(points, r, m) { return M(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(function (p) { return new T.Vector3(p[0], p[1], p[2]); })), 24, r, 8), m); }
  function zRot(o) { o.rotation.x = Math.PI / 2; return o; }   // silindiri +z yönüne yatır

  /* ---------- dokular ---------- */
  function nightTex() {
    return tex(1024, 880, function (g, w, h) {
      var s = g.createLinearGradient(0, 0, 0, h * .62); s.addColorStop(0, '#081028'); s.addColorStop(1, '#2a4377'); g.fillStyle = s; g.fillRect(0, 0, w, h * .62);
      for (var i = 0; i < 160; i++) { var a = .25 + Math.random() * .7; g.fillStyle = 'rgba(255,255,255,' + a + ')'; var r = Math.random() < .1 ? 2.4 : 1.3; g.beginPath(); g.arc(Math.random() * w, Math.random() * h * .55, r, 0, 7); g.fill(); }
      var mx = w * .72, my = h * .2; var glow = g.createRadialGradient(mx, my, 30, mx, my, 200); glow.addColorStop(0, 'rgba(244,234,212,.4)'); glow.addColorStop(1, 'rgba(244,234,212,0)'); g.fillStyle = glow; g.fillRect(0, 0, w, h);
      g.fillStyle = '#f4ead4'; g.beginPath(); g.arc(mx, my, 50, 0, 7); g.fill();
      g.fillStyle = 'rgba(190,180,160,.35)'; [[-14, -10, 12], [16, 8, 9], [4, 22, 6], [-20, 18, 5]].forEach(function (c) { g.beginPath(); g.arc(mx + c[0], my + c[1], c[2], 0, 7); g.fill(); });
      var sea = g.createLinearGradient(0, h * .62, 0, h); sea.addColorStop(0, '#1a3466'); sea.addColorStop(1, '#06122b'); g.fillStyle = sea; g.fillRect(0, h * .62, w, h * .38);
      g.fillStyle = '#0d1d3d'; g.beginPath(); g.moveTo(0, h * .62); for (var x = 0; x <= w; x += 16) g.lineTo(x, h * .6 - 16 - Math.sin(x / 70) * 14 - Math.max(0, 60 - Math.abs(x - w * .45) / 3)); g.lineTo(w, h * .62); g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,210,140,.95)'; for (var k = 0; k < 40; k++) { g.fillRect(10 + k * 25 + Math.sin(k * 3) * 9, h * .6 - 8 - (k % 4) * 4, 2.6, 2.6); }
      for (var y = h * .64; y < h; y += 7) { var ww = 70 - (y - h * .64) * .1; g.fillStyle = 'rgba(244,234,212,' + (0.28 - (y - h * .64) / h * .4) + ')'; g.fillRect(mx - ww / 2 + Math.sin(y * .7) * 10, y, ww, 2.2); }
    });
  }
  function woodTex(base, dark) { return tex(512, 512, function (g, w, h) { g.fillStyle = base; g.fillRect(0, 0, w, h); for (var i = 0; i < 140; i++) { g.strokeStyle = 'rgba(0,0,0,' + (0.03 + Math.random() * .08) + ')'; g.lineWidth = .6 + Math.random() * 2.2; g.beginPath(); var y = Math.random() * h; g.moveTo(0, y); g.bezierCurveTo(w * .3, y + 8 * Math.random(), w * .6, y - 8 * Math.random(), w, y + 4); g.stroke(); } if (dark) { g.fillStyle = 'rgba(0,0,0,.18)'; for (var j = 0; j < 6; j++) g.fillRect(0, j * h / 6, w, 2); } }); }
  function screenTex() {
    return tex(1024, 640, function (g, w, h) {
      var s = g.createLinearGradient(0, 0, w, h); s.addColorStop(0, '#1b2440'); s.addColorStop(1, '#0a0e1e'); g.fillStyle = s; g.fillRect(0, 0, w, h);
      g.fillStyle = '#fff'; g.font = '900 110px system-ui, sans-serif'; g.fillText('BABA', 60, 160); g.fillStyle = '#ff5c1a'; g.fillText('.', 60 + g.measureText('BABA').width, 160);
      g.fillStyle = '#7f93c9'; [[60, 215, 440], [60, 255, 600], [60, 295, 320]].forEach(function (r) { g.fillRect(r[0], r[1], r[2], 16); });
      [['#c4553b', 60], ['#2c6372', 300], ['#d8c5a8', 540]].forEach(function (c) { g.fillStyle = c[0]; g.beginPath(); if (g.roundRect) g.roundRect(c[1], 380, 210, 150, 22); else g.rect(c[1], 380, 210, 150); g.fill(); });
      g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(800, 60, 160, 470);
    });
  }
  function ticketTex() { return tex(640, 280, function (g, w, h) { g.fillStyle = '#f5efe6'; g.fillRect(0, 0, w, h); g.fillStyle = '#ff5c1a'; g.fillRect(0, 0, w, 64); g.fillStyle = '#fff'; g.font = '700 30px system-ui'; g.fillText('BOARDING PASS', 28, 44); g.fillStyle = '#1d1d1f'; g.font = '900 84px system-ui, sans-serif'; g.fillText('AYT', 28, 170); g.fillText('AMS', 300, 170); g.font = '400 60px system-ui'; g.fillText('→', 205, 165); g.setLineDash([10, 10]); g.strokeStyle = '#b9ad9d'; g.lineWidth = 4; g.beginPath(); g.moveTo(500, 70); g.lineTo(500, h); g.stroke(); g.fillStyle = '#1d1d1f'; for (var i = 0; i < 26; i++) g.fillRect(520 + i * 4, 200, (i % 3) + 1, 50); }); }
  function passportTex() { return tex(400, 560, function (g, w, h) { g.fillStyle = '#6e1626'; g.fillRect(0, 0, w, h); g.strokeStyle = '#d9b56b'; g.lineWidth = 6; g.beginPath(); g.arc(w / 2, h * .48, 70, 0, 7); g.stroke(); g.beginPath(); g.ellipse(w / 2, h * .48, 30, 70, 0, 0, 7); g.stroke(); g.beginPath(); g.moveTo(w / 2 - 70, h * .48); g.lineTo(w / 2 + 70, h * .48); g.stroke(); g.fillStyle = '#d9b56b'; g.font = '700 38px Georgia, serif'; g.textAlign = 'center'; g.fillText('PASAPORT', w / 2, h * .2); g.font = '600 26px Georgia, serif'; g.fillText('PASSPORT', w / 2, h * .8); }); }
  function scarfTex() { return tex(512, 512, function (g, w, h) { g.fillStyle = '#7a1530'; g.fillRect(0, 0, w, h); g.fillStyle = '#5bb4e8'; g.fillRect(0, 120, w, 70); g.fillRect(0, 300, w, 50); for (var i = 0; i < 4000; i++) { g.fillStyle = 'rgba(0,0,0,' + Math.random() * .12 + ')'; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } }); }
  function photoTex() {
    return tex(640, 520, function (g, w, h) {
      var s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#9cc7e6'); s.addColorStop(.6, '#f6d7a8'); s.addColorStop(1, '#e8b98a'); g.fillStyle = s; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(255,220,150,.9)'; g.beginPath(); g.arc(520, 120, 46, 0, 7); g.fill();
      g.fillStyle = '#c9925f'; g.fillRect(0, 400, w, 120);
      [[150, 300, 44, '#3d2a20', 120], [270, 308, 40, '#523528', 112], [380, 350, 30, '#6b4434', 78], [470, 362, 26, '#7d5240', 66]].forEach(function (p) { g.fillStyle = p[3]; g.beginPath(); g.arc(p[0], p[1] - p[2] * 1.7, p[2], 0, 7); g.fill(); g.beginPath(); if (g.roundRect) g.roundRect(p[0] - p[2] * 1.15, p[1] - p[2] * .5, p[2] * 2.3, p[4] + 140, p[2] * .9); else g.rect(p[0] - p[2] * 1.15, p[1] - p[2] * .5, p[2] * 2.3, p[4] + 140); g.fill(); });
      g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(0, 0, w, h * .1);
    });
  }
  function spineTex(color, band) { return tex(128, 512, function (g, w, h) { g.fillStyle = color; g.fillRect(0, 0, w, h); g.fillStyle = band; g.fillRect(0, 40, w, 10); g.fillRect(0, 60, w, 4); g.fillRect(0, h - 70, w, 10); g.fillStyle = 'rgba(255,255,255,.75)'; g.fillRect(w * .3, 140, w * .4, 200); g.fillStyle = 'rgba(0,0,0,.15)'; g.fillRect(0, 0, 8, h); g.fillRect(w - 8, 0, 8, h); }); }
  function cardTex() { return tex(640, 380, function (g, w, h) { g.fillStyle = '#f6efe7'; g.fillRect(0, 0, w, h); g.fillStyle = '#120f0c'; g.font = '800 60px system-ui, sans-serif'; g.fillText('Oğuzhan Çoban', 44, 140); g.fillStyle = '#ff5c1a'; g.fillRect(44, 180, 380, 14); g.fillStyle = '#6b625a'; g.font = '500 38px system-ui, sans-serif'; g.fillText('Travel & Event Specialist', 44, 270); g.fillText('Antalya', 44, 320); }); }
  function rugTex() { return tex(512, 512, function (g, w, h) { g.fillStyle = '#3a1f1a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#c47a4a'; g.lineWidth = 10; g.strokeRect(30, 30, w - 60, h - 60); g.strokeStyle = '#7a3a2a'; g.lineWidth = 6; g.strokeRect(60, 60, w - 120, h - 120); for (var i = 0; i < 6000; i++) { g.fillStyle = 'rgba(255,255,255,' + Math.random() * .04 + ')'; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } }); }

  /* ---------- nesneler (taban = y 0, ön yüz +z) ---------- */
  function dslr() {
    var o = new T.Group(), black = mat('#18181a', { roughness: .55 }), rubber = mat('#0f0f10', { roughness: .9 }), metal = mat('#9aa0a6', { metalness: .9, roughness: .25 });
    add(o, rbox(.14, .092, .072, .014, black), 0, .046, 0);
    add(o, rbox(.04, .095, .088, .016, rubber), -.058, .048, .006);
    var hump = new T.Shape(); hump.moveTo(-.034, 0); hump.lineTo(.034, 0); hump.lineTo(.02, .034); hump.lineTo(-.02, .034); hump.closePath();
    var hg = new T.ExtrudeGeometry(hump, { depth: .05, bevelEnabled: true, bevelThickness: .004, bevelSize: .004, bevelSegments: 2 }); hg.translate(0, 0, -.025); add(o, M(hg, black), .004, .088, -.002);
    add(o, cyl(.014, .014, .008, metal), .045, .1, 0); add(o, cyl(.009, .009, .006, metal), -.058, .099, .012);
    add(o, rbox(.004, .05, .003, .001, mat('#b3261e')), -.04, .05, .046);
    add(o, zRot(cyl(.037, .037, .012, metal)), .006, .046, .042);
    add(o, zRot(cyl(.033, .034, .09, black)), .006, .046, .09);
    for (var i = 0; i < 7; i++) add(o, zRot(cyl(.0355, .0355, .004, rubber)), .006, .046, .063 + i * .0065);
    add(o, zRot(cyl(.036, .036, .006, black)), .006, .046, .133);
    var glass = M(new T.SphereGeometry(.03, 32, 16, 0, Math.PI * 2, 0, .55), phys('#13263f', { metalness: .4, roughness: .05, clearcoat: 1, envMapIntensity: 1.6 })); glass.rotation.x = Math.PI / 2; add(o, glass, .006, .046, .118);
    [-1, 1].forEach(function (s) { add(o, rbox(.006, .012, .01, .002, metal), s * .071, .08, 0); });
    o.rotation.y = -.42; return o;
  }
  function gamepad() {
    var o = new T.Group(), shell = phys('#eceae6', { roughness: .35, clearcoat: .4 }), dk = mat('#1e1f22', { roughness: .5 });
    var s = new T.Shape();
    s.moveTo(-.06, .07); s.quadraticCurveTo(0, .08, .06, .07); s.bezierCurveTo(.085, .068, .1, .05, .106, .02); s.bezierCurveTo(.112, -.012, .106, -.048, .086, -.054);
    s.bezierCurveTo(.07, -.058, .058, -.042, .048, -.022); s.quadraticCurveTo(0, -.012, -.048, -.022); s.bezierCurveTo(-.058, -.042, -.07, -.058, -.086, -.054);
    s.bezierCurveTo(-.106, -.048, -.112, -.012, -.106, .02); s.bezierCurveTo(-.1, .05, -.085, .068, -.06, .07);
    var g = new T.ExtrudeGeometry(s, { depth: .02, bevelEnabled: true, bevelThickness: .011, bevelSize: .009, bevelSegments: 5, curveSegments: 24 }); g.translate(0, 0, -.01); add(o, M(g, shell));
    function stick(x, y) { add(o, zRot(cyl(.013, .015, .012, dk)), x, y, .025); add(o, zRot(cyl(.012, .012, .006, mat('#2a2b2f', { roughness: .8 }))), x, y, .033); }
    stick(-.055, .033); stick(.025, -.004);
    add(o, rbox(.034, .011, .006, .002, dk), -.025, -.004, .024); add(o, rbox(.011, .034, .006, .002, dk), -.025, -.004, .024);
    [['#2bb673', .058, .02], ['#d94141', .072, .034], ['#2f6fd8', .044, .034], ['#f2c230', .058, .048]].forEach(function (b) { add(o, zRot(cyl(.0075, .0075, .007, phys(b[0], { emissive: b[0], emissiveIntensity: .15 }))), b[1], b[2], .025); });
    add(o, zRot(cyl(.011, .011, .004, mat('#ff5c1a', { emissive: '#ff5c1a', emissiveIntensity: .9 }))), 0, .045, .023);
    [-1, 1].forEach(function (k) { add(o, rbox(.05, .012, .02, .005, dk), k * .06, .074, -.004); });
    o.position.y = .058; o.rotation.x = -.22; o.rotation.y = .12; var w = new T.Group(); w.add(o); return w;
  }
  function tug() {
    var o = new T.Group(), radar = null;
    var prof = new T.Shape(); prof.moveTo(-.18, .03); prof.lineTo(-.17, .0); prof.lineTo(.13, 0); prof.quadraticCurveTo(.19, .012, .2, .06); prof.lineTo(-.18, .056); prof.closePath();
    var hg = new T.ExtrudeGeometry(prof, { depth: .074, bevelEnabled: true, bevelThickness: .012, bevelSize: .01, bevelSegments: 4, curveSegments: 16 }); hg.translate(0, 0, -.037);
    add(o, M(hg, phys('#1c3f86', { roughness: .35 })), 0, .035, 0);
    add(o, rbox(.36, .016, .096, .006, mat('#8f1d1d', { roughness: .6 })), -.005, .04, 0);
    add(o, rbox(.37, .012, .1, .005, phys('#f3f5f8')), .008, .1, 0);
    var white = phys('#f3f5f8', { roughness: .35 }), glass = phys('#162638', { metalness: .5, roughness: .08, clearcoat: 1 });
    add(o, rbox(.15, .052, .08, .008, white), -.015, .13, 0); add(o, rbox(.152, .012, .082, .003, glass), -.015, .137, 0);
    add(o, rbox(.09, .046, .07, .008, white), .005, .178, 0); add(o, rbox(.092, .014, .072, .003, glass), .005, .185, 0);
    add(o, rbox(.1, .006, .08, .002, mat('#2a2a2a')), .005, .204, 0);
    add(o, cyl(.014, .017, .06, phys('#ff7c52', { roughness: .4 })), -.06, .19, 0); add(o, cyl(.0145, .0145, .012, mat('#1d1d1f')), -.06, .225, 0);
    add(o, cyl(.0025, .0025, .11, mat('#cfd6df', { metalness: .7, roughness: .3 })), .02, .26, 0);
    radar = new T.Group(); radar.position.set(.02, .3, 0); add(radar, rbox(.05, .006, .008, .002, mat('#e8ebef')), 0, 0, 0); o.add(radar);
    for (var i = 0; i < 6; i++) { var f = M(new T.TorusGeometry(.012, .005, 10, 20), mat('#111', { roughness: .9 })); f.position.set(-.14 + i * .05, .07, .052); o.add(f); var f2 = f.clone(); f2.position.z = -.052; o.add(f2); }
    add(o, rbox(.3, .014, .07, .005, new T.MeshStandardMaterial({ map: woodTex('#6b4428'), roughness: .5 })), 0, .007, 0);
    [-1, 1].forEach(function (s) { add(o, cyl(.005, .005, .03, mat('#c9a24a', { metalness: .9, roughness: .25 })), s * .1, .025, 0); });
    o.userData.radar = radar; o.rotation.y = .32; return o;
  }
  function thistle() {
    var o = new T.Group();
    add(o, lathe([[0, 0], [.045, 0], [.052, .02], [.05, .08], [.034, .13], [.03, .15], [.034, .155], [0, .155]], phys('#5d7080', { roughness: .25, clearcoat: .8 })));
    var stem = mat('#3f7b4a', { roughness: .7 }), head = mat('#8e5bbf', { roughness: .85 }), cal = mat('#4c8a55', { roughness: .7 });
    [[-.06, .36, .01], [.005, .4, -.01], [.07, .34, .015]].forEach(function (t) {
      add(o, tube([[0, .15, 0], [t[0] * .3, .24, t[2] * .3], [t[0], t[1] - .03, t[2]]], .004, stem));
      var c = sph(.026, cal); c.scale.set(1, .9, 1); add(o, c, t[0], t[1] - .022, t[2]);
      var tuft = new T.InstancedMesh(new T.ConeGeometry(.0035, .03, 5), head, 40), d = new T.Object3D();
      for (var k = 0; k < 40; k++) { var a = k * 2.399, r = .02 * Math.sqrt((k + .5) / 40); d.position.set(t[0] + Math.cos(a) * r, t[1] + .002, t[2] + Math.sin(a) * r); d.rotation.set(Math.sin(a) * r * 18, 0, -Math.cos(a) * r * 18); d.updateMatrix(); tuft.setMatrixAt(k, d.matrix); }
      tuft.castShadow = true; o.add(tuft);
      for (var j = 0; j < 8; j++) { var sp = M(new T.ConeGeometry(.004, .03, 4), cal), aa = j / 8 * Math.PI * 2; sp.position.set(t[0] + Math.cos(aa) * .022, t[1] - .03, t[2] + Math.sin(aa) * .022); sp.rotation.set(Math.sin(aa) * 2.2, 0, -Math.cos(aa) * 2.2); o.add(sp); }
    });
    return o;
  }
  function travel() {
    var o = new T.Group();
    var pp = rbox(.1, .14, .012, .006, new T.MeshStandardMaterial({ map: passportTex(), roughness: .7 })); add(o, pp, -.055, .07, -.03); pp.rotation.x = -.16; pp.rotation.z = .06;
    var tk = new T.Mesh(new T.BoxGeometry(.17, .074, .003), [mat('#f3ede4'), mat('#f3ede4'), mat('#f3ede4'), mat('#f3ede4'), new T.MeshStandardMaterial({ map: ticketTex(), roughness: .55 }), mat('#f3ede4')]);
    add(o, tk, .05, .038, .03); tk.rotation.x = -.38;
    var tag = rbox(.03, .045, .004, .004, mat('#ff5c1a')); add(o, tag, .12, .025, .05); tag.rotation.set(-.3, .3, .2);
    return o;
  }
  function scarf() {
    var o = new T.Group(), m = new T.MeshStandardMaterial({ map: scarfTex(), roughness: .95 });
    for (var i = 0; i < 3; i++) { var b = rbox(.26 - i * .016, .034, .17, .014, m); add(o, b, 0, .017 + i * .033, i * .004); b.rotation.y = (i - 1) * .05; }
    var tail = rbox(.09, .17, .014, .006, m); add(o, tail, .1, -.065, .094); tail.rotation.x = .08;
    var f = mat('#5bb4e8', { roughness: .9 }); for (var j = 0; j < 7; j++) add(o, cyl(.0025, .0025, .04, f, 6), .063 + j * .012, -.17, .095);
    return o;
  }
  function frame() {
    var o = new T.Group(), gold = mat('#c79a5a', { metalness: .55, roughness: .3 });
    var outer = rrShape(.21, .18, .012); outer.holes.push(rrShape(.168, .138, .004));
    var fg = new T.ExtrudeGeometry(outer, { depth: .012, bevelEnabled: true, bevelThickness: .006, bevelSize: .005, bevelSegments: 3 }); fg.translate(0, .09, -.006); add(o, M(fg, gold));
    add(o, new T.Mesh(new T.PlaneGeometry(.17, .14), new T.MeshStandardMaterial({ map: photoTex(), roughness: .5 })), 0, .09, -.002);
    add(o, new T.Mesh(new T.PlaneGeometry(.17, .14), phys('#ffffff', { transparent: true, opacity: .08, roughness: .02, clearcoat: 1 })), 0, .09, .003);
    var st = rbox(.03, .14, .006, .003, mat('#6b4a2a')); add(o, st, 0, .065, -.04); st.rotation.x = .35;
    o.rotation.x = -.08; o.rotation.y = -.12; return o;
  }
  function books() {
    var o = new T.Group(), page = mat('#f1e7d2', { roughness: .9 });
    function book(w, h, d, color, band, x, rz) {
      var cover = mat(color, { roughness: .7 }), sp = new T.MeshStandardMaterial({ map: spineTex(color, band), roughness: .6 });
      var b = new T.Mesh(new T.BoxGeometry(w, h, d), [cover, cover, page, cover, sp, cover]); b.castShadow = b.receiveShadow = true;
      var g = new T.Group(); g.add(b); b.position.y = h / 2; g.position.x = x; g.rotation.z = rz || 0; o.add(g);
    }
    book(.036, .22, .15, '#244f8f', '#d9b56b', -.064); book(.03, .19, .14, '#e6d3ad', '#7a4a35', -.03); book(.042, .24, .16, '#e8673a', '#f6efe7', .007); book(.028, .2, .14, '#1f1f22', '#ff5c1a', .043);
    book(.03, .17, .13, '#3f7b4a', '#d9b56b', .09, -.28);
    return o;
  }
  function laptop() {
    var o = new T.Group(), al = phys('#a9afb7', { metalness: .75, roughness: .28, clearcoat: .3 });
    add(o, rbox(.34, .013, .235, .008, al), 0, .0065, 0);
    var keys = new T.InstancedMesh(new T.BoxGeometry(.0185, .003, .0175), mat('#2a2d33', { roughness: .65 }), 13 * 5), d = new T.Object3D(), n = 0;
    for (var r = 0; r < 5; r++) for (var c = 0; c < 13; c++) { d.position.set(-.135 + c * .0225, .0145, -.078 + r * .0215); d.updateMatrix(); keys.setMatrixAt(n++, d.matrix); }
    o.add(keys); add(o, rbox(.1, .002, .055, .004, phys('#9aa1a9', { metalness: .6, roughness: .35 })), 0, .0135, .07);
    var hinge = new T.Group(); hinge.position.set(0, .013, -.115); hinge.rotation.x = -.3; o.add(hinge);
    add(hinge, rbox(.34, .225, .01, .008, al), 0, .1125, 0);
    add(hinge, rbox(.33, .215, .002, .006, mat('#0c0d10', { roughness: .3 })), 0, .1125, .0055);
    var sc = new T.Mesh(new T.PlaneGeometry(.31, .19), new T.MeshBasicMaterial({ map: screenTex(), toneMapped: false })); sc.position.set(0, .1135, .0068); hinge.add(sc);
    var hc = cyl(.004, .004, .3, al); hc.rotation.z = Math.PI / 2; add(hinge, hc, 0, 0, 0);
    o.rotation.y = .2; return o;
  }
  function telescope() {
    var o = new T.Group(), white = phys('#f1f3f6', { roughness: .3 }), dk = mat('#1b1c1f', { roughness: .5 }), al = mat('#b8bec6', { metalness: .85, roughness: .3 });
    for (var i = 0; i < 3; i++) { var a = i / 3 * Math.PI * 2 + .5; var leg = cyl(.004, .005, .2, al, 12); leg.position.set(Math.cos(a) * .045, .095, Math.sin(a) * .045); leg.rotation.set(-Math.sin(a) * .42, 0, Math.cos(a) * .42); add(o, leg, leg.position.x, leg.position.y, leg.position.z); add(o, sph(.007, dk), Math.cos(a) * .088, .005, Math.sin(a) * .088); }
    add(o, cyl(.014, .016, .03, dk), 0, .2, 0);
    var t = new T.Group(); t.position.set(0, .23, 0); o.add(t);
    add(t, zRot(cyl(.03, .03, .3, white)), 0, 0, .03); add(t, zRot(cyl(.033, .033, .06, dk)), 0, 0, .19); add(t, zRot(cyl(.031, .031, .02, mat('#c79a5a', { metalness: .7, roughness: .3 }))), 0, 0, -.1);
    var lens = M(new T.CircleGeometry(.029, 32), phys('#1a3352', { metalness: .5, roughness: .05, clearcoat: 1 })); lens.position.set(0, 0, .2195); t.add(lens);
    add(t, zRot(cyl(.009, .009, .05, dk)), 0, -.03, -.12); add(t, zRot(cyl(.007, .007, .03, al)), 0, -.03, -.15);
    add(t, zRot(cyl(.008, .008, .11, white)), 0, .042, .02); add(t, rbox(.01, .03, .02, .003, dk), 0, .03, .02);
    o.userData.tube = t; return o;
  }
  function card() {
    var o = new T.Group(), c = new T.Mesh(new T.BoxGeometry(.11, .002, .066), [mat('#f6efe7'), mat('#f6efe7'), new T.MeshStandardMaterial({ map: cardTex(), roughness: .55 }), mat('#f6efe7'), mat('#f6efe7'), mat('#f6efe7')]);
    add(o, c, 0, .034, 0); c.rotation.x = 1.08;
    add(o, rbox(.08, .018, .04, .006, phys('#2a1b11', { roughness: .4 })), 0, .009, .006);
    o.rotation.y = -.2; return o;
  }
  function mug() {
    var o = new T.Group(), cer = phys('#efeae3', { roughness: .22, clearcoat: .6 });
    add(o, lathe([[0, 0], [.036, 0], [.04, .006], [.041, .09], [.043, .095], [.038, .095], [.036, .01], [0, .012]], cer));
    var h = M(new T.TorusGeometry(.024, .0065, 12, 28, Math.PI * 1.2), cer); h.rotation.z = -Math.PI * .6; add(o, h, .042, .05, 0);
    add(o, cyl(.036, .036, .002, phys('#2b170c', { roughness: .1, clearcoat: 1 })), 0, .082, 0);
    return o;
  }
  function plant() {
    var o = new T.Group();
    add(o, lathe([[0, 0], [.05, 0], [.068, .11], [.074, .115], [.074, .125], [.064, .125], [.058, .118], [0, .118]], mat('#b0613f', { roughness: .85 })));
    add(o, cyl(.058, .058, .004, mat('#3b2416', { roughness: 1 })), 0, .116, 0);
    var leafS = new T.Shape(); leafS.moveTo(0, 0); leafS.bezierCurveTo(.022, .08, .018, .2, 0, .27); leafS.bezierCurveTo(-.018, .2, -.022, .08, 0, 0);
    var lg = new T.ExtrudeGeometry(leafS, { depth: .002, bevelEnabled: true, bevelThickness: .002, bevelSize: .002, bevelSegments: 2, curveSegments: 16 });
    var lm = [mat('#3f7b4a', { roughness: .55 }), mat('#4f8f57', { roughness: .55 }), mat('#2f6a3f', { roughness: .55 })];
    for (var i = 0; i < 9; i++) { var l = M(lg, lm[i % 3]), a = i * 2.3; l.position.set(Math.cos(a) * .025, .115, Math.sin(a) * .025); l.rotation.set(Math.sin(a) * .25, -a, Math.cos(a) * .22); l.scale.setScalar(.8 + (i % 4) * .12); o.add(l); }
    return o;
  }

  /* ---------- v6 ek modeller: gezegen, roket, puf ---------- */
  function planetTex() { return tex(512, 256, function (g, w, h) { var s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#e8cfa8'); s.addColorStop(.45, '#c4553b'); s.addColorStop(.75, '#8f3a28'); s.addColorStop(1, '#5a2418'); g.fillStyle = s; g.fillRect(0, 0, w, h); for (var i = 0; i < 9; i++) { g.fillStyle = 'rgba(255,255,255,' + (.06 + Math.random() * .12) + ')'; g.fillRect(0, Math.random() * h, w, 4 + Math.random() * 14); } }); }
  function planet() {
    var o = new T.Group(), p = sph(.2, new T.MeshStandardMaterial({ map: planetTex(), roughness: .5 })); o.add(p);
    var ring = M(new T.TorusGeometry(.32, .022, 12, 64), phys('#d8c5a8', { roughness: .3, metalness: .3 })); ring.rotation.x = Math.PI / 2.3; ring.scale.z = .3; o.add(ring);
    var moonS = sph(.05, mat('#e8eef5', { roughness: .6 })); o.add(moonS); o.userData.moon = moonS; o.userData.ball = p; return o;
  }
  function rocket() {
    var o = new T.Group(), inner = new T.Group(); inner.rotation.x = Math.PI / 2; o.add(inner);
    add(inner, lathe([[0, -.09], [.035, -.08], [.045, -.02], [.045, .04], [.036, .08], [.016, .11], [0, .12]], phys('#ffffff', { roughness: .25 })));
    add(inner, lathe([[0, .07], [.034, .07], [.022, .1], [.01, .115], [0, .122]], phys('#c4553b', { roughness: .3 })), 0, .001, 0);
    var win = M(new T.TorusGeometry(.016, .005, 8, 20), mat('#c9a25a', { metalness: .8, roughness: .25 })); add(inner, win, 0, .025, .043);
    add(inner, M(new T.CircleGeometry(.014, 20), phys('#bcd6da', { emissive: '#1f4b57', emissiveIntensity: .4 })), 0, .025, .044);
    for (var i = 0; i < 3; i++) { var f = rbox(.006, .05, .04, .003, phys('#1f4b57')), a = i / 3 * Math.PI * 2; f.position.set(Math.sin(a) * .045, -.07, Math.cos(a) * .045); f.rotation.y = a; inner.add(f); }
    var flame = M(new T.ConeGeometry(.026, .09, 16), new T.MeshBasicMaterial({ color: '#ffc93c', transparent: true, opacity: .9 })); flame.rotation.x = Math.PI; flame.position.y = -.13; inner.add(flame);
    var core = M(new T.ConeGeometry(.014, .06, 12), new T.MeshBasicMaterial({ color: '#ff7a3d' })); core.rotation.x = Math.PI; core.position.y = -.12; inner.add(core);
    o.userData.flame = flame; return o;
  }
  function pouf(color) {
    var o = new T.Group();
    add(o, lathe([[0, 0], [.2, 0], [.26, .05], [.27, .14], [.24, .22], [.15, .26], [0, .27]], mat(color, { roughness: .9 })));
    add(o, cyl(.03, .03, .01, mat('#ffffff')), 0, .27, 0); return o;
  }
  function dotTexF() { return tex(64, 64, function (g) { var r = g.createRadialGradient(32, 32, 0, 32, 32, 30); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.45, 'rgba(255,255,255,.85)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }); }
  function heartTexF() { return tex(64, 64, function (g) { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(32, 54); g.bezierCurveTo(4, 34, 8, 10, 32, 22); g.bezierCurveTo(56, 10, 60, 34, 32, 54); g.fill(); }); }
  function starTexF() { return tex(64, 64, function (g) { g.fillStyle = '#fff'; g.beginPath(); for (var i = 0; i < 8; i++) { var r = i % 2 ? 9 : 30, a = i * Math.PI / 4 - Math.PI / 2; g.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); } g.closePath(); g.fill(); }); }
  function skyTex() {
    return tex(1024, 880, function (g, w, h) {
      var s = g.createLinearGradient(0, 0, 0, h * .66); s.addColorStop(0, '#0f2a31'); s.addColorStop(.5, '#1f4b57'); s.addColorStop(.85, '#c4553b'); s.addColorStop(1, '#e8a184'); g.fillStyle = s; g.fillRect(0, 0, w, h * .66);
      var mx = w * .72, my = h * .2, glow = g.createRadialGradient(mx, my, 30, mx, my, 220); glow.addColorStop(0, 'rgba(255,240,210,.55)'); glow.addColorStop(1, 'rgba(255,240,210,0)'); g.fillStyle = glow; g.fillRect(0, 0, w, h);
      g.fillStyle = '#fff4dc'; g.beginPath(); g.arc(mx, my, 54, 0, 7); g.fill();
      var sea = g.createLinearGradient(0, h * .62, 0, h); sea.addColorStop(0, '#2c6372'); sea.addColorStop(1, '#0f2a31'); g.fillStyle = sea; g.fillRect(0, h * .62, w, h * .38);
      g.fillStyle = '#14313a'; g.beginPath(); g.moveTo(0, h * .62); for (var x = 0; x <= w; x += 16) g.lineTo(x, h * .6 - 16 - Math.sin(x / 70) * 14 - Math.max(0, 70 - Math.abs(x - w * .4) / 3)); g.lineTo(w, h * .62); g.closePath(); g.fill();
      for (var y = h * .64; y < h; y += 9) { var ww = 80 - (y - h * .64) * .1; g.fillStyle = 'rgba(255,240,210,' + (0.4 - (y - h * .64) / h * .5) + ')'; g.fillRect(mx - ww / 2 + Math.sin(y * .7) * 10, y, ww, 3); }
    });
  }
  function starsTex() { var t = tex(1024, 512, function (g, w, h) { for (var i = 0; i < 120; i++) { g.fillStyle = 'rgba(255,255,255,' + (.4 + Math.random() * .6) + ')'; var r = Math.random() < .12 ? 3 : 1.6; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, r, 0, 7); g.fill(); } }); t.wrapS = T.RepeatWrapping; return t; }
  function easeBack(t) { var c = 1.9; t = Math.min(1, Math.max(0, t)); return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); }

  function init(host, opts) {
    if (!T || !webgl()) return null;
    opts = opts || {};
    var mobile = matchMedia('(max-width:760px)').matches, reduced = !!opts.reduced, renderer;
    try { renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' }); } catch (e) { return null; }
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.75 : 2));
    renderer.outputEncoding = T.sRGBEncoding; renderer.toneMapping = T.NoToneMapping;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
    host.appendChild(renderer.domElement);
    var label = document.createElement('div'); label.className = 'lbl3d'; label.setAttribute('aria-hidden', 'true'); host.appendChild(label);

    var scene = new T.Scene(), cam = new T.OrthographicCamera(-1, 1, 1, -1, .1, 80);

    var pm = new T.PMREMGenerator(renderer), envS = new T.Scene(); envS.background = new T.Color('#2a2238');
    var em = function (c, i) { return new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i), side: T.DoubleSide }); };
    [['#ffffff', 1.4, [4, 4, 3]], ['#ff9ec0', .8, [-4, 2, 2]], ['#9fe8d6', .7, [0, 3, -4]], ['#b9a6ff', .5, [0, -3, 0]]].forEach(function (q) { var p = new T.Mesh(new T.PlaneGeometry(5, 4), em(q[0], q[1])); p.position.set(q[2][0], q[2][1], q[2][2]); p.lookAt(0, 0, 0); envS.add(p); });
    scene.environment = pm.fromScene(envS, .04).texture; pm.dispose();

    /* renkli diorama kabuğu */
    var X0 = -2.6, X1 = 3.1, Z1 = 1.75, H = 3.1, TH = .16, XM = (X0 + X1) / 2, room = new T.Group(); scene.add(room);
    add(room, rbox(X1 - X0 + TH, .34, Z1 + TH, .08, phys('#163a43', { roughness: .5 })), XM - TH / 2, -.17, Z1 / 2 - TH / 2);
    var fl = add(room, M(new T.PlaneGeometry(X1 - X0, Z1), new T.MeshStandardMaterial({ map: woodTex('#c79b6d', true), roughness: .5 })), XM, .002, Z1 / 2); fl.rotation.x = -Math.PI / 2;
    add(room, rbox(X1 - X0 + TH, H, TH, .05, mat('#cdbda5', { roughness: .92 })), XM - TH / 2, H / 2, -TH / 2);
    add(room, rbox(TH, H, Z1 + TH, .05, mat('#bba98e', { roughness: .92 })), X0 - TH / 2, H / 2, Z1 / 2 - TH / 2);
    [[.6, 2.75, '#c4553b', .07], [1.9, 2.82, '#1f4b57', .05], [2.4, 2.6, '#d8c5a8', .04]].forEach(function (d) { var c = M(new T.CircleGeometry(d[3], 32), mat(d[2], { roughness: .8 })); c.position.set(d[0], d[1], .003); room.add(c); });
    var rug = add(room, M(new T.PlaneGeometry(1.5, .9), new T.MeshStandardMaterial({ map: tex(512, 320, function (g, w, h) { g.fillStyle = '#b4523b'; g.fillRect(0, 0, w, h); g.strokeStyle = '#efe6d8'; g.lineWidth = 6; g.strokeRect(22, 22, w - 44, h - 44); g.strokeStyle = 'rgba(239,230,216,.5)'; g.lineWidth = 2; g.strokeRect(36, 36, w - 72, h - 72); for (var i = 0; i < 5000; i++) { g.fillStyle = 'rgba(0,0,0,' + Math.random() * .07 + ')'; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } }), roughness: 1 })), 1.0, .006, 1.2); rug.rotation.x = -Math.PI / 2;
    var pf = pouf('#1f4b57'); pf.scale.setScalar(1.5); pf.position.set(-1.75, 0, 1.15); room.add(pf);
    /* pencere: gün batımı + kayan yıldızlar */
    var win = new T.Mesh(new T.PlaneGeometry(1.35, 1.16), new T.MeshBasicMaterial({ map: skyTex(), toneMapped: false })); win.position.set(-1.62, 1.55, .006); room.add(win);
    var stT = starsTex(); stT.repeat.set(1, 1); var stars = new T.Mesh(new T.PlaneGeometry(1.35, .7), new T.MeshBasicMaterial({ map: stT, transparent: true, toneMapped: false, depthWrite: false })); stars.position.set(-1.62, 1.78, .008); room.add(stars);
    var fr = phys('#f4efe8', { roughness: .4 });
    [[-1.62, 2.16, 1.5, .07], [-1.62, .94, 1.5, .07], [-1.62, 1.55, 1.36, .035]].forEach(function (b) { add(room, rbox(b[2], b[3], .08, .012, fr), b[0], b[1], .04); });
    [[-2.34, 1.55, .07, 1.29], [-.9, 1.55, .07, 1.29], [-1.62, 1.55, .035, 1.16]].forEach(function (b) { add(room, rbox(b[2], b[3], .08, .012, fr), b[0], b[1], .04); });
    add(room, rbox(1.66, .045, .18, .012, new T.MeshStandardMaterial({ map: woodTex('#7a5538'), roughness: .45 })), -1.62, .9, .09);
    /* raflar, masa */
    var S1 = 1.8, S2 = 1.28, D = .78, SC = 1.7, shelfM = new T.MeshStandardMaterial({ map: woodTex('#6b4a33'), roughness: .4 }), iron = phys('#17181c', { roughness: .35, metalness: .4 });
    [S1, S2].forEach(function (y) { add(room, rbox(3.1, .04, .28, .012, shelfM), 1.05, y, .14); [-.35, 1.05, 2.45].forEach(function (x) { add(room, rbox(.03, .16, .03, .006, iron), x, y - .095, .02); add(room, rbox(.03, .03, .22, .006, iron), x, y - .03, .12); }); });
    add(room, rbox(3.7, .06, .72, .02, new T.MeshStandardMaterial({ map: woodTex('#8a6242'), roughness: .38 })), .9, D - .03, .42);
    [[-.88, .12], [-.88, .72], [2.68, .12], [2.68, .72]].forEach(function (p) { add(room, rbox(.06, D - .06, .06, .02, iron), p[0], (D - .06) / 2, p[1]); });
    /* lamba (renk değiştirir) */
    add(room, cyl(.006, .006, .45, mat('#17181c'), 8), .38, 2.88, .62);
    var shadeM = phys('#c9a25a', { side: T.DoubleSide, roughness: .3, metalness: .7, emissive: '#e8b56a', emissiveIntensity: .12 });
    add(room, lathe([[.03, .22], [.034, .21], [.12, .06], [.17, 0], [.168, -.004], [.118, .055], [.03, .2]], shadeM), .38, 2.45, .62);
    var bulb = add(room, sph(.035, new T.MeshBasicMaterial({ color: '#fff3d6' })), .38, 2.5, .62); bulb.castShadow = false;

    /* ışıklar */
    scene.add(new T.HemisphereLight('#fff6ea', '#a8916f', .42));
    var sun = new T.DirectionalLight('#fff1e0', .72); sun.position.set(4, 7, 6); sun.target.position.set(.3, 1, 1); scene.add(sun.target); sun.castShadow = true;
    sun.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048); sun.shadow.camera.left = -4.5; sun.shadow.camera.right = 4.5; sun.shadow.camera.top = 4; sun.shadow.camera.bottom = -3; sun.shadow.camera.near = 1; sun.shadow.camera.far = 20; sun.shadow.bias = -.0012; sun.shadow.radius = 4; scene.add(sun);
    var lamp = new T.PointLight('#ffcf94', 1, 4.5, 2); lamp.position.set(.38, 2.45, .62); scene.add(lamp);
    var winGlow = new T.PointLight('#9fc4cc', .6, 3.5, 2); winGlow.position.set(-1.6, 1.5, .8); scene.add(winGlow);

    /* etkileşimli nesneler */
    var place = [
      ['foto', dslr, .05, S1, .15], ['oyun', gamepad, .7, S1, .15], ['is', tug, 1.42, S1, .14], ['hayal', thistle, 2.14, S1, .14],
      ['seyahat', travel, .05, S2, .14], ['ts', scarf, .72, S2, .15], ['aile', frame, 1.42, S2, .15], ['egitim', books, 2.12, S2, .14],
      ['uzay', telescope, -.6, D, .36, 1.9], ['dijital', laptop, .32, D, .4, 1.45], ['iletisim', card, 1.65, D, .55, 2.3]
    ];
    var objs = {}, list = [], radar = null, screen = null, tubeT = null;
    place.forEach(function (p, i) {
      var g = p[1](), sc = p[5] || SC; if (g.userData.radar) radar = g.userData.radar;
      var rot = g.rotation.clone(); g.rotation.set(0, 0, 0); g.updateMatrixWorld(true);
      var lb = new T.Box3().setFromObject(g), sz = lb.getSize(new T.Vector3()), ce = lb.getCenter(new T.Vector3());
      var hit = new T.Mesh(new T.BoxGeometry(sz.x * 1.12 + .02, sz.y * 1.1 + .02, sz.z * 1.12 + .02), new T.MeshBasicMaterial({ visible: false })); hit.position.copy(ce); g.add(hit);
      g.rotation.copy(rot); g.scale.setScalar(sc); g.position.set(p[2], p[3] + (p[3] === D ? 0 : .02), p[4]);
      if (g.userData.tube) { g.updateMatrixWorld(true); tubeT = g.userData.tube; tubeT.lookAt(-1.3, 1.95, .02); }
      g.traverse(function (c) { if (c.isMesh && c.material && c.material.isMeshBasicMaterial && c.material.map && !screen && p[0] === 'dijital') screen = c; });
      g.userData = { k: p[0], y0: g.position.y, lift: 0, ry0: g.rotation.y, rz0: g.rotation.z, s0: sc, ph: i * 1.3, d: i * .09 };
      g.traverse(function (c) { if (c.isMesh) c.userData.k = p[0]; }); scene.add(g); objs[p[0]] = g; list.push(g);
    });
    var m1 = mug(); m1.scale.setScalar(1.5); m1.position.set(1.1, D, .5); scene.add(m1);
    var pl = plant(); pl.scale.setScalar(1.6); pl.position.set(2.45, D, .38); scene.add(pl);
    var pla = planet(); pla.position.set(2.95, 2.85, .35); pla.scale.setScalar(.8); scene.add(pla);
    var rk = rocket(); rk.scale.setScalar(1.3); scene.add(rk);
    scene.traverse(function (c) { if (c.isMesh && c.material && c.material.isMeshStandardMaterial && c.material.envMapIntensity === 1) c.material.envMapIntensity = .4; });

    /* uçuşan konfeti */
    var CN = mobile ? 24 : 40, conf = new T.InstancedMesh(new T.OctahedronGeometry(.014, 0), new T.MeshStandardMaterial({ roughness: .4, metalness: .1 }), CN), cd = [], dmy = new T.Object3D();
    var pal = ['#c4553b', '#d8c5a8', '#f4efe8', '#1f4b57', '#e8a184', '#c9a25a'].map(function (c) { return new T.Color(c); });
    for (var ci = 0; ci < CN; ci++) { cd.push({ x: X0 + .2 + Math.random() * (X1 - X0 - .4), y: Math.random() * H, z: .2 + Math.random() * (Z1 - .3), s: .5 + Math.random() * .9, v: .05 + Math.random() * .12, r: Math.random() * 6 }); conf.setColorAt(ci, pal[ci % pal.length]); }
    scene.add(conf);

    /* parçacık havuzu: buhar, kalpler, yıldızlar, tıklama patlaması */
    var dotT = dotTexF(), heartT = heartTexF(), starT = starTexF(), pool = [];
    for (var pi = 0; pi < 110; pi++) { var sp = new T.Sprite(new T.SpriteMaterial({ map: dotT, transparent: true, depthWrite: false, toneMapped: false })); sp.visible = false; scene.add(sp); pool.push({ s: sp, life: 0, max: 1, v: new T.Vector3(), g: 0, sz: .05, grow: 0 }); }
    function emit(pos, o) { for (var i = 0; i < pool.length; i++) { var q = pool[i]; if (q.life > 0) continue; q.life = q.max = o.life || 1.4; q.s.material.map = o.map || dotT; q.s.material.color.set(o.color || '#ffffff'); q.s.position.copy(pos); q.v.set(o.vx || 0, o.vy || 0, o.vz || 0); q.g = o.g || 0; q.sz = o.size || .05; q.grow = o.grow || 0; q.s.visible = true; return; } }
    function burst(k) { if (reduced) return; var b = new T.Box3().setFromObject(objs[k]), c = b.getCenter(new T.Vector3()); for (var i = 0; i < 22; i++) { var a = Math.random() * Math.PI * 2, sp = .5 + Math.random() * .8; emit(c, { map: Math.random() < .5 ? starT : dotT, color: pal[i % pal.length].getStyle(), vx: Math.cos(a) * sp, vy: 1 + Math.random() * 1.2, vz: Math.sin(a) * sp * .5 + .4, g: -3.2, life: 1.1, size: .06 + Math.random() * .05 }); } }

    /* izometrik kamera */
    var center = new T.Vector3(), az0 = .58, el = .46, intro = reduced ? 1 : 0, t0 = performance.now(), fitBox;
    function place3(az, elv) { var d = new T.Vector3(Math.sin(az) * Math.cos(elv), Math.sin(elv), Math.cos(az) * Math.cos(elv)).multiplyScalar(30); cam.position.copy(center).add(d); cam.lookAt(center); cam.updateMatrixWorld(true); }
    function fit() {
      var w = host.clientWidth || 800, h = Math.round(w * (mobile ? 1.1 : .6)); renderer.setSize(w, h, false); renderer.domElement.style.width = '100%'; renderer.domElement.style.height = 'auto';
      fitBox = mobile ? new T.Box3(new T.Vector3(-1.2, .6, .1), new T.Vector3(3.0, 2.95, .9)) : new T.Box3(new T.Vector3(X0 - .2, -.35, -.2), new T.Vector3(X1 + .1, H + .05, Z1 + .1));
      fitBox.getCenter(center); place3(az0, el);
      var mn = new T.Vector2(1e9, 1e9), mx = new T.Vector2(-1e9, -1e9), v = new T.Vector3();
      for (var i = 0; i < 8; i++) { v.set(i & 1 ? fitBox.max.x : fitBox.min.x, i & 2 ? fitBox.max.y : fitBox.min.y, i & 4 ? fitBox.max.z : fitBox.min.z).applyMatrix4(cam.matrixWorldInverse); mn.min(v); mx.max(v); }
      var cw = (mx.x - mn.x) * 1.03, ch = (mx.y - mn.y) * 1.03, asp = w / h; if (cw / ch < asp) cw = ch * asp; else ch = cw / asp;
      var ox = (mn.x + mx.x) / 2, oy = (mn.y + mx.y) / 2;
      cam.left = ox - cw / 2; cam.right = ox + cw / 2; cam.top = oy + ch / 2; cam.bottom = oy - ch / 2; cam.updateProjectionMatrix();
    }
    fit();

    /* etkileşim */
    var ray = new T.Raycaster(), ptr = new T.Vector2(), hov = null, par = { x: 0, y: 0, tx: 0, ty: 0 }, drag = null, el2 = renderer.domElement;
    function pick(e) {
      var r = el2.getBoundingClientRect(); ptr.x = ((e.clientX - r.left) / r.width) * 2 - 1; ptr.y = -((e.clientY - r.top) / r.height) * 2 + 1;
      ray.setFromCamera(ptr, cam); var hit = ray.intersectObjects(list, true)[0]; return hit ? hit.object.userData.k : null;
    }
    function setHover(k) { hov = k; el2.style.cursor = k ? 'pointer' : 'grab'; if (!k) label.classList.remove('on'); }
    el2.addEventListener('pointermove', function (e) {
      var r = el2.getBoundingClientRect(); par.tx = ((e.clientX - r.left) / r.width - .5); par.ty = ((e.clientY - r.top) / r.height - .5);
      if (drag) par.tx = drag.px - (e.clientX - drag.x) / r.width * 1.6;
      if (e.pointerType === 'mouse') setHover(pick(e));
    });
    el2.addEventListener('pointerleave', function () { setHover(null); par.tx = par.ty = 0; });
    el2.addEventListener('pointerdown', function (e) { drag = { x: e.clientX, y: e.clientY, px: par.tx }; });
    el2.addEventListener('pointerup', function (e) {
      var moved = drag && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8; drag = null; if (moved) return;
      var k = pick(e); if (k) { setHover(k); burst(k); if (opts.onOpen) opts.onOpen(k); }
    });

    /* çizim döngüsü (yalnız görünürken) */
    var vis = true, raf = 0, prev = performance.now(), acc = { steam: 0, heart: 0, star: 0, code: 0, shoot: 3 }, shooting = null;
    var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) { vis = es[0].isIntersecting; if (vis && !raf) { prev = performance.now(); loop(); } }) : null; if (io) io.observe(host);
    var ro = 'ResizeObserver' in window ? new ResizeObserver(fit) : null; if (ro) ro.observe(host); else window.addEventListener('resize', fit);
    var v = new T.Vector3(), bb = new T.Box3(), tmp = new T.Vector3(), hue = 0, lensTip = new T.Vector3(0, 0, .23);
    function loop() {
      raf = 0; if (!vis || document.hidden) return;
      var now = performance.now(), dt = Math.min(.05, (now - prev) / 1000), t = now / 1000; prev = now;
      if (intro < 1) intro = Math.min(1, (now - t0) / 2200); var ie = 1 - Math.pow(1 - intro, 3), ti = (now - t0) / 1000;
      par.x += (par.tx - par.x) * Math.min(1, dt * 4); par.y += (par.ty - par.y) * Math.min(1, dt * 4);
      var sway = reduced ? 0 : Math.sin(t / 4) * .06;
      place3(az0 + par.x * .22 + sway + (1 - ie) * .5, el - par.y * .08 + (1 - ie) * .15);
      cam.zoom = .82 + ie * .18; cam.updateProjectionMatrix();
      room.position.y = reduced ? 0 : Math.sin(t * .8) * .025;
      list.forEach(function (g) {
        var u = g.userData, want = (hov === u.k || opts.active === u.k) ? 1 : 0; u.lift += (want - u.lift) * Math.min(1, dt * 9);
        var pop = reduced ? 1 : easeBack((ti - .5 - u.d) / .7), bob = reduced ? 0 : Math.sin(t * 1.7 + u.ph) * .012;
        g.position.y = u.y0 + bob + u.lift * .08;
        g.scale.setScalar(u.s0 * Math.max(.001, pop) * (1 + u.lift * .08));
        var wig = reduced ? 0 : (u.k === 'oyun' ? Math.sin(t * 2.4) * .08 : u.k === 'is' ? Math.sin(t * 1.4) * .05 : u.k === 'hayal' ? Math.sin(t * 1.1) * .04 : 0);
        g.rotation.z = u.rz0 + wig;
        g.rotation.y = u.ry0 + u.lift * Math.sin(now / 200) * .12 + (u.k === 'uzay' && !reduced ? Math.sin(t * .5) * .18 : 0) + (u.k === 'seyahat' && !reduced ? Math.sin(t * .9) * .06 : 0);
      });
      if (!reduced) {
        if (radar) radar.rotation.y += dt * 2.6;
        stT.offset.x += dt * .012;
        hue = (hue + dt * .05) % 1; lamp.intensity = 1 + Math.sin(t * 1.1) * .06;
        if (screen) screen.material.color.setScalar(.92 + Math.sin(t * 1.3) * .06);
        pla.rotation.y += dt * .4; pla.userData.ball.rotation.y += dt * .8; pla.userData.moon.position.set(Math.cos(t * 1.3) * .42, Math.sin(t * 1.3) * .1, Math.sin(t * 1.3) * .42);
        var a = t * .7, rp = tmp.set(1.05 + Math.cos(a) * 1.75, 2.55 + Math.sin(a * 2) * .12, .95 + Math.sin(a) * .6); rk.position.copy(rp);
        v.set(1.05 + Math.cos(a + .05) * 1.75, 2.55 + Math.sin((a + .05) * 2) * .12, .95 + Math.sin(a + .05) * .6); rk.lookAt(v);
        rk.userData.flame.scale.set(1, .8 + Math.random() * .5, 1);
        acc.steam += dt; if (acc.steam > .3) { acc.steam = 0; emit(tmp.set(1.1 + (Math.random() - .5) * .04, D + .15, .5), { vy: .22, vx: (Math.random() - .5) * .05, life: 1.8, size: .045, grow: .06, color: '#ffffff' }); }
        acc.heart += dt; if (acc.heart > 1.1) { acc.heart = 0; emit(tmp.set(1.42 + (Math.random() - .5) * .15, S2 + .36, .26), { map: heartT, vy: .28, vx: (Math.random() - .5) * .1, life: 1.8, size: .07, color: Math.random() < .5 ? '#c4553b' : '#e8a184' }); }
        acc.star += dt; if (acc.star > .5 && tubeT) { acc.star = 0; tubeT.localToWorld(v.copy(lensTip)); emit(v, { map: starT, vx: -.18 + (Math.random() - .5) * .1, vy: .15 + Math.random() * .1, life: 1.2, size: .055, color: '#ffc93c' }); }
        acc.code += dt; if (acc.code > .45) { acc.code = 0; emit(tmp.set(.32 + (Math.random() - .5) * .4, D + .4, .3), { vy: .25, life: 1.3, size: .03, color: '#f4efe8' }); }
        acc.shoot -= dt; if (acc.shoot < 0) { acc.shoot = 4 + Math.random() * 4; shooting = { t: 0 }; }
        if (shooting) { shooting.t += dt; var st = shooting.t / .9; if (st > 1) shooting = null; else for (var k = 0; k < 2; k++) emit(tmp.set(-1.0 - st * .95, 2.08 - st * .42, .03), { life: .35, size: .04 - k * .01, color: '#fff7d6' }); }
        for (var ci2 = 0; ci2 < CN; ci2++) { var q = cd[ci2]; q.y += q.v * dt; q.r += dt; if (q.y > H) q.y = .1; dmy.position.set(q.x + Math.sin(q.r + ci2) * .08, q.y, q.z); dmy.rotation.set(q.r, q.r * .7, 0); dmy.scale.setScalar(q.s); dmy.updateMatrix(); conf.setMatrixAt(ci2, dmy.matrix); }
        conf.instanceMatrix.needsUpdate = true;
      }
      for (var pj = 0; pj < pool.length; pj++) { var q2 = pool[pj]; if (q2.life <= 0) continue; q2.life -= dt; if (q2.life <= 0) { q2.s.visible = false; continue; } q2.v.y += q2.g * dt; q2.s.position.addScaledVector(q2.v, dt); var f = q2.life / q2.max; q2.s.material.opacity = Math.min(1, f * 1.6); q2.s.scale.setScalar(q2.sz + q2.grow * (1 - f)); }
      renderer.render(scene, cam);
      if (hov) {
        bb.setFromObject(objs[hov]); v.set((bb.min.x + bb.max.x) / 2, bb.max.y + .03, (bb.min.z + bb.max.z) / 2).project(cam);
        var r = el2.getBoundingClientRect(), hr = host.getBoundingClientRect();
        label.textContent = opts.label ? opts.label(hov) : hov; label.style.left = (r.left - hr.left + (v.x + 1) / 2 * r.width) + 'px'; label.style.top = (r.top - hr.top + (1 - v.y) / 2 * r.height) + 'px'; label.classList.add('on');
      }
      raf = requestAnimationFrame(loop);
    }
    document.addEventListener('visibilitychange', function () { if (!document.hidden && !raf) { prev = performance.now(); loop(); } });
    loop();

    return {
      keys: list.map(function (g) { return g.userData.k; }),
      project: function (k) { var g = objs[k]; if (!g) return null; bb.setFromObject(g); var c = bb.getCenter(new T.Vector3()).project(cam), r = el2.getBoundingClientRect(); return { x: r.left + (c.x + 1) / 2 * r.width, y: r.top + (1 - c.y) / 2 * r.height }; },
      hover: setHover, setActive: function (k) { opts.active = k; },
      dispose: function () { cancelAnimationFrame(raf); if (io) io.disconnect(); if (ro) ro.disconnect(); renderer.dispose(); el2.remove(); label.remove(); }
    };
  }
  window.BEN3D = { init: init };
})();
