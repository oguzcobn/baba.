/* BEN. — 3B oda v5 (three.js r128, games/_lib'den). Sayfa yalnız sahneye yaklaşınca yükler.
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
      [['#ff5c1a', 60], ['#2bb673', 300], ['#5b8cff', 540]].forEach(function (c) { g.fillStyle = c[0]; g.beginPath(); if (g.roundRect) g.roundRect(c[1], 380, 210, 150, 22); else g.rect(c[1], 380, 210, 150); g.fill(); });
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

  function init(host, opts) {
    if (!T || !webgl()) return null;
    opts = opts || {};
    var mobile = matchMedia('(max-width:760px)').matches, reduced = !!opts.reduced, renderer;
    try { renderer = new T.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' }); } catch (e) { return null; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.75 : 2));
    renderer.outputEncoding = T.sRGBEncoding; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = .95;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
    host.appendChild(renderer.domElement);
    var label = document.createElement('div'); label.className = 'lbl3d'; label.setAttribute('aria-hidden', 'true'); host.appendChild(label);

    var scene = new T.Scene(); scene.background = new T.Color('#0e0a07'); scene.fog = new T.Fog('#0e0a07', 6, 14);
    var cam = new T.PerspectiveCamera(34, 1, .05, 40);

    /* ortam yansıması: sıcak lamba + soğuk pencere ışığından küçük bir sahne (PMREM) */
    var pm = new T.PMREMGenerator(renderer), envS = new T.Scene(); envS.background = new T.Color('#120d0a');
    var em = function (c, i) { return new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i), side: T.DoubleSide }); };
    var p1 = new T.Mesh(new T.PlaneGeometry(4, 3), em('#ffb46b', 3)); p1.position.set(4, 3, 2); p1.lookAt(0, 0, 0); envS.add(p1);
    var p2 = new T.Mesh(new T.PlaneGeometry(3, 3), em('#7fa2ff', 1.6)); p2.position.set(-4, 2, 1); p2.lookAt(0, 0, 0); envS.add(p2);
    var p3 = new T.Mesh(new T.PlaneGeometry(10, 10), em('#3a2a20', 1)); p3.position.set(0, -2, 0); p3.rotation.x = -Math.PI / 2; envS.add(p3);
    scene.environment = pm.fromScene(envS, .04).texture; pm.dispose();

    /* oda */
    add(scene, M(new T.PlaneGeometry(9, 3.4), mat('#20170f', { roughness: .95 })), 0, 1.7, 0);
    var left = add(scene, M(new T.PlaneGeometry(6, 3.4), mat('#170f0b', { roughness: .95 })), -3.2, 1.7, 3); left.rotation.y = Math.PI / 2;
    var fl = add(scene, M(new T.PlaneGeometry(9, 6), new T.MeshStandardMaterial({ map: woodTex('#3a2414', true), roughness: .55 })), 0, 0, 3); fl.rotation.x = -Math.PI / 2;
    var rug = add(scene, M(new T.PlaneGeometry(2.6, 1.6), new T.MeshStandardMaterial({ map: rugTex(), roughness: 1 })), .9, .003, 1.4); rug.rotation.x = -Math.PI / 2;
    add(scene, rbox(9, .08, .02, .005, mat('#2b1d14')), 0, .04, .01);
    /* pencere */
    var win = new T.Mesh(new T.PlaneGeometry(1.35, 1.16), new T.MeshBasicMaterial({ map: nightTex(), toneMapped: false })); win.position.set(-1.62, 1.55, .006); scene.add(win);
    var fr = mat('#3a281b', { roughness: .55 });
    [[-1.62, 2.16, 1.5, .07], [-1.62, .94, 1.5, .07], [-1.62, 1.55, 1.36, .035]].forEach(function (b) { add(scene, rbox(b[2], b[3], .08, .012, fr), b[0], b[1], .04); });
    [[-2.34, 1.55, .07, 1.29], [-.9, 1.55, .07, 1.29], [-1.62, 1.55, .035, 1.16]].forEach(function (b) { add(scene, rbox(b[2], b[3], .08, .012, fr), b[0], b[1], .04); });
    add(scene, rbox(1.66, .045, .18, .012, fr), -1.62, .9, .09);
    var pane = new T.Mesh(new T.PlaneGeometry(1.35, 1.16), phys('#ffffff', { transparent: true, opacity: .06, roughness: 0, clearcoat: 1 })); pane.position.set(-1.62, 1.55, .03); scene.add(pane);
    /* raflar ve masa */
    var wood = new T.MeshStandardMaterial({ map: woodTex('#8a5a3b'), roughness: .45 }), iron = mat('#1b1b1b', { metalness: .7, roughness: .4 });
    var S1 = 1.8, S2 = 1.28, D = .78, SC = 1.7;
    [S1, S2].forEach(function (y) { add(scene, rbox(3.1, .036, .28, .01, wood), 1.05, y, .14); [-.35, 1.05, 2.45].forEach(function (x) { add(scene, rbox(.024, .16, .024, .004, iron), x, y - .095, .02); add(scene, rbox(.024, .024, .22, .004, iron), x, y - .03, .12); }); });
    add(scene, rbox(3.7, .05, .72, .012, new T.MeshStandardMaterial({ map: woodTex('#6e472d'), roughness: .42 })), .9, D - .025, .42);
    [[-.88, .12], [-.88, .72], [2.68, .12], [2.68, .72]].forEach(function (p) { add(scene, rbox(.05, D - .05, .05, .008, mat('#24170e')), p[0], (D - .05) / 2, p[1]); });
    /* lamba */
    add(scene, cyl(.004, .004, .5, mat('#222'), 8), 2.75, 3.0, .62);
    add(scene, lathe([[.03, .22], [.034, .21], [.12, .06], [.17, 0], [.168, -.004], [.118, .055], [.03, .2]], new T.MeshStandardMaterial({ color: '#e9d6bb', side: T.DoubleSide, roughness: .6, emissive: '#ffb46b', emissiveIntensity: .22 })), 2.75, 2.55, .62);
    var bulb = add(scene, sph(.035, new T.MeshBasicMaterial({ color: '#ffe6bd' })), 2.75, 2.6, .62); bulb.castShadow = false;

    /* ışıklar */
    scene.add(new T.HemisphereLight('#a9a2ff', '#2a1a10', .18));
    var moon = new T.DirectionalLight('#86a6ff', .45); moon.position.set(-3.5, 3, 3.5); moon.castShadow = true; moon.shadow.mapSize.set(mobile ? 512 : 1024, mobile ? 512 : 1024);
    moon.shadow.camera.left = -3; moon.shadow.camera.right = 3.5; moon.shadow.camera.top = 3; moon.shadow.camera.bottom = -1; moon.shadow.bias = -.0015; scene.add(moon);
    var lamp = new T.PointLight('#ffad5e', 2.8, 7, 2); lamp.position.set(2.75, 2.55, .62); lamp.castShadow = true; lamp.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048); lamp.shadow.bias = -.0015; lamp.shadow.radius = 5; scene.add(lamp);
    var fill = new T.PointLight('#ff9a55', .45, 4, 2); fill.position.set(.2, 1.3, 1.5); scene.add(fill);
    var winGlow = new T.PointLight('#6f8fe0', .7, 3.5, 2); winGlow.position.set(-1.6, 1.5, .7); scene.add(winGlow);
    var rim = new T.SpotLight('#ffd9b0', .6, 6, .55, .6, 2); rim.position.set(.9, 3.1, 2.2); rim.target.position.set(1, 1.2, 0); scene.add(rim); scene.add(rim.target);

    /* etkileşimli nesneler */
    var place = [
      ['foto', dslr, .05, S1, .15], ['oyun', gamepad, .7, S1, .15], ['is', tug, 1.42, S1, .14], ['hayal', thistle, 2.14, S1, .14],
      ['seyahat', travel, .05, S2, .14], ['ts', scarf, .72, S2, .15], ['aile', frame, 1.42, S2, .15], ['egitim', books, 2.12, S2, .14],
      ['uzay', telescope, -.6, D, .36, 1.9], ['dijital', laptop, .32, D, .4, 1.45], ['iletisim', card, 1.65, D, .55, 2.3]
    ];
    var objs = {}, list = [], radar = null;
    place.forEach(function (p) {
      var g = p[1](), sc = p[5] || SC; if (g.userData.radar) radar = g.userData.radar;
      var rot = g.rotation.clone(); g.rotation.set(0, 0, 0); g.updateMatrixWorld(true);
      var lb = new T.Box3().setFromObject(g), sz = lb.getSize(new T.Vector3()), ce = lb.getCenter(new T.Vector3());
      var hit = new T.Mesh(new T.BoxGeometry(sz.x * 1.12 + .02, sz.y * 1.1 + .02, sz.z * 1.12 + .02), new T.MeshBasicMaterial({ visible: false })); hit.position.copy(ce); g.add(hit);
      g.rotation.copy(rot); g.scale.setScalar(sc); g.position.set(p[2], p[3] + (p[3] === D ? 0 : .018), p[4]);
      if (g.userData.tube) { g.updateMatrixWorld(true); g.userData.tube.lookAt(-1.3, 1.95, .02); }
      g.userData = { k: p[0], y0: g.position.y, lift: 0, ry0: g.rotation.y, s0: sc };
      g.traverse(function (c) { if (c.isMesh) c.userData.k = p[0]; }); scene.add(g); objs[p[0]] = g; list.push(g);
    });
    var m1 = mug(); m1.scale.setScalar(1.5); m1.position.set(1.1, D, .5); scene.add(m1);
    var pl = plant(); pl.scale.setScalar(1.6); pl.position.set(2.45, D, .38); scene.add(pl);
    scene.traverse(function (c) { if (c.isMesh && c.material && c.material.isMeshStandardMaterial && c.material.envMapIntensity === 1) c.material.envMapIntensity = .55; });

    /* kamera kadrajı */
    var base = new T.Vector3(), look = new T.Vector3(), intro = reduced ? 1 : 0, t0 = performance.now();
    function fit() {
      var w = host.clientWidth || 800, h = Math.round(w * (mobile ? .95 : .58)); renderer.setSize(w, h, false); renderer.domElement.style.width = '100%'; renderer.domElement.style.height = 'auto';
      cam.aspect = w / h; cam.updateProjectionMatrix();
      var x0 = mobile ? -1.02 : -2.3, x1 = mobile ? 2.6 : 2.95, y0 = mobile ? .72 : .62, y1 = mobile ? 2.3 : 2.45, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      var vf = cam.fov * Math.PI / 180, hf = 2 * Math.atan(Math.tan(vf / 2) * cam.aspect);
      var dist = Math.max(((x1 - x0) / 2) / Math.tan(hf / 2), ((y1 - y0) / 2) / Math.tan(vf / 2)) + .25;
      base.set(cx + .15, cy + .12, dist); look.set(cx, cy - .05, .2);
    }
    fit();

    /* etkileşim */
    var ray = new T.Raycaster(), ptr = new T.Vector2(), hov = null, par = { x: 0, y: 0, tx: 0, ty: 0 }, drag = null, el = renderer.domElement;
    function pick(e) {
      var r = el.getBoundingClientRect(); ptr.x = ((e.clientX - r.left) / r.width) * 2 - 1; ptr.y = -((e.clientY - r.top) / r.height) * 2 + 1;
      ray.setFromCamera(ptr, cam); var hit = ray.intersectObjects(list, true)[0]; return hit ? hit.object.userData.k : null;
    }
    function setHover(k) { hov = k; el.style.cursor = k ? 'pointer' : 'grab'; if (!k) label.classList.remove('on'); }
    el.addEventListener('pointermove', function (e) {
      var r = el.getBoundingClientRect(); par.tx = ((e.clientX - r.left) / r.width - .5); par.ty = ((e.clientY - r.top) / r.height - .5);
      if (drag) { par.tx = drag.px - (e.clientX - drag.x) / r.width * 1.6; }
      if (e.pointerType === 'mouse') setHover(pick(e));
    });
    el.addEventListener('pointerleave', function () { setHover(null); par.tx = par.ty = 0; });
    el.addEventListener('pointerdown', function (e) { drag = { x: e.clientX, y: e.clientY, px: par.tx }; });
    el.addEventListener('pointerup', function (e) {
      var moved = drag && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8; drag = null; if (moved) return;
      var k = pick(e); if (k) { setHover(k); if (opts.onOpen) opts.onOpen(k); }
    });

    /* görünürken çiz */
    var vis = true, raf = 0, prev = performance.now();
    var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) { vis = es[0].isIntersecting; if (vis && !raf) loop(); }) : null; if (io) io.observe(host);
    var ro = 'ResizeObserver' in window ? new ResizeObserver(fit) : null; if (ro) ro.observe(host); else window.addEventListener('resize', fit);
    var v = new T.Vector3(), bb = new T.Box3();
    function loop() {
      raf = 0; if (!vis || document.hidden) return;
      var now = performance.now(), dt = Math.min(.05, (now - prev) / 1000); prev = now;
      if (intro < 1) intro = Math.min(1, (now - t0) / 1800); var e = 1 - Math.pow(1 - intro, 3);
      par.x += (par.tx - par.x) * Math.min(1, dt * 4); par.y += (par.ty - par.y) * Math.min(1, dt * 4);
      var sway = reduced ? 0 : Math.sin(now / 3200) * .05;
      cam.position.set(base.x + par.x * .45 + sway, base.y - par.y * .2 + (1 - e) * .25, base.z * (1 + (1 - e) * .35));
      cam.lookAt(look);
      list.forEach(function (g) {
        var u = g.userData, want = (hov === u.k || opts.active === u.k) ? 1 : 0; u.lift += (want - u.lift) * Math.min(1, dt * 9);
        g.position.y = u.y0 + u.lift * .06; g.rotation.y = u.ry0 + u.lift * Math.sin(now / 260) * .07; g.scale.setScalar(u.s0 * (1 + u.lift * .06));
      });
      if (radar && !reduced) radar.rotation.y += dt * 2.2;
      if (!reduced) lamp.intensity = 2.8 + Math.sin(now / 900) * .05;
      renderer.render(scene, cam);
      if (hov) {
        bb.setFromObject(objs[hov]); v.set((bb.min.x + bb.max.x) / 2, bb.max.y + .03, (bb.min.z + bb.max.z) / 2).project(cam);
        var r = el.getBoundingClientRect(), hr = host.getBoundingClientRect();
        label.textContent = opts.label ? opts.label(hov) : hov; label.style.left = (r.left - hr.left + (v.x + 1) / 2 * r.width) + 'px'; label.style.top = (r.top - hr.top + (1 - v.y) / 2 * r.height) + 'px'; label.classList.add('on');
      }
      raf = requestAnimationFrame(loop);
    }
    document.addEventListener('visibilitychange', function () { if (!document.hidden && !raf) { prev = performance.now(); loop(); } });
    loop();

    return {
      keys: list.map(function (g) { return g.userData.k; }),
      project: function (k) { var g = objs[k]; if (!g) return null; bb.setFromObject(g); var c = bb.getCenter(new T.Vector3()).project(cam), r = el.getBoundingClientRect(); return { x: r.left + (c.x + 1) / 2 * r.width, y: r.top + (1 - c.y) / 2 * r.height }; },
      hover: setHover, setActive: function (k) { opts.active = k; },
      dispose: function () { cancelAnimationFrame(raf); if (io) io.disconnect(); if (ro) ro.disconnect(); renderer.dispose(); el.remove(); label.remove(); }
    };
  }
  window.BEN3D = { init: init };
})();
