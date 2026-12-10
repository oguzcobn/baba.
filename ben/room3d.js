/* BEN. — 3B oda (three.js r128, games/_lib'den). Sayfa yalnız sahneye yaklaşınca yükler.
   BEN3D.init(host, { onOpen(k), label(k), reduced }) → api { keys, project(k), open(k), hover(k), dispose() }
   Nesneler userData.k taşır; fare/dokunma ışın izleme (raycast) ile seçilir. WebGL yoksa init null döner (SVG yedeği kalır). */
(function () {
  'use strict';
  var T = window.THREE;
  function webgl() { try { var c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; } }
  function tex(w, h, fn) { var c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); var t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t; }
  function mat(color, o) { return new T.MeshStandardMaterial(Object.assign({ color: color, roughness: 0.72, metalness: 0 }, o || {})); }
  function mesh(geo, m, x, y, z) { var o = new T.Mesh(geo, m); o.position.set(x || 0, y || 0, z || 0); o.castShadow = true; o.receiveShadow = true; return o; }
  function box(w, h, d, m, x, y, z) { return mesh(new T.BoxGeometry(w, h, d), m, x, y, z); }
  function cyl(rt, rb, h, m, x, y, z, seg) { return mesh(new T.CylinderGeometry(rt, rb, h, seg || 28), m, x, y, z); }
  function sph(r, m, x, y, z) { return mesh(new T.SphereGeometry(r, 24, 16), m, x, y, z); }

  /* ---------- dokular ---------- */
  function nightTex() {
    return tex(512, 440, function (g, w, h) {
      var s = g.createLinearGradient(0, 0, 0, h * .62); s.addColorStop(0, '#0b1530'); s.addColorStop(1, '#2a4377'); g.fillStyle = s; g.fillRect(0, 0, w, h * .62);
      for (var i = 0; i < 70; i++) { g.fillStyle = 'rgba(255,255,255,' + (0.3 + Math.random() * .6) + ')'; g.fillRect(Math.random() * w, Math.random() * h * .55, 1.6, 1.6); }
      g.fillStyle = '#f4ead4'; g.beginPath(); g.arc(w * .72, h * .2, 26, 0, 7); g.fill();
      var glow = g.createRadialGradient(w * .72, h * .2, 20, w * .72, h * .2, 90); glow.addColorStop(0, 'rgba(244,234,212,.35)'); glow.addColorStop(1, 'rgba(244,234,212,0)'); g.fillStyle = glow; g.fillRect(0, 0, w, h);
      var sea = g.createLinearGradient(0, h * .62, 0, h); sea.addColorStop(0, '#1a3466'); sea.addColorStop(1, '#081633'); g.fillStyle = sea; g.fillRect(0, h * .62, w, h * .38);
      g.fillStyle = 'rgba(15,30,60,.9)'; g.beginPath(); g.moveTo(0, h * .6); for (var x = 0; x <= w; x += 32) g.lineTo(x, h * .6 - 10 - Math.sin(x / 40) * 8 - (x > w * .3 && x < w * .6 ? 26 : 0)); g.lineTo(w, h * .62); g.lineTo(0, h * .62); g.fill();
      g.fillStyle = 'rgba(244,234,212,.25)'; for (var y = h * .64; y < h; y += 9) { var ww = 30 - (y - h * .64) * .05; g.fillRect(w * .72 - ww / 2 + Math.sin(y) * 6, y, ww, 2); }
      g.fillStyle = 'rgba(255,214,150,.9)'; for (var k = 0; k < 14; k++) g.fillRect(20 + k * 34 + Math.sin(k) * 8, h * .6 - 6 - (k % 3) * 3, 2, 2);
    });
  }
  function screenTex() {
    return tex(512, 320, function (g, w, h) {
      var s = g.createLinearGradient(0, 0, w, h); s.addColorStop(0, '#1b2440'); s.addColorStop(1, '#0c1022'); g.fillStyle = s; g.fillRect(0, 0, w, h);
      g.fillStyle = '#fff'; g.font = '900 54px system-ui, sans-serif'; g.fillText('BABA', 30, 78); g.fillStyle = '#ff5c1a'; g.fillText('.', 30 + g.measureText('BABA').width, 78);
      g.fillStyle = '#7f93c9'; [[30, 104, 220], [30, 126, 300], [30, 148, 160]].forEach(function (r) { g.fillRect(r[0], r[1], r[2], 9); });
      g.fillStyle = '#ff5c1a'; g.fillRect(30, 190, 110, 34); g.fillStyle = '#2bb673'; g.fillRect(152, 190, 110, 34);
      g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(400, 40, 80, 220);
    });
  }
  function ticketTex() { return tex(320, 140, function (g, w, h) { g.fillStyle = '#f3ede4'; g.fillRect(0, 0, w, h); g.fillStyle = '#ff5c1a'; g.fillRect(0, 0, w, 34); g.fillStyle = '#1d1d1f'; g.font = '800 44px system-ui, sans-serif'; g.fillText('AYT → AMS', 18, 100); g.setLineDash([6, 6]); g.strokeStyle = '#b9ad9d'; g.lineWidth = 3; g.beginPath(); g.moveTo(250, 40); g.lineTo(250, h); g.stroke(); }); }
  function scarfTex() { return tex(256, 256, function (g, w, h) { g.fillStyle = '#7a1530'; g.fillRect(0, 0, w, h); g.fillStyle = '#5bb4e8'; g.fillRect(0, 60, w, 34); g.fillRect(0, 150, w, 26); }); }
  function photoTex() {
    /* manzara fotoğrafı (süs) */
    return tex(320, 260, function (g, w, h) {
      var sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#7fb2e0'); sky.addColorStop(1, '#f6d7a8'); g.fillStyle = sky; g.fillRect(0, 0, w, h);
      g.fillStyle = '#ffd27a'; g.beginPath(); g.arc(240, 70, 22, 0, 7); g.fill();
      g.fillStyle = '#5b7f8f'; g.beginPath(); g.moveTo(0, 170); g.lineTo(80, 90); g.lineTo(150, 150); g.lineTo(220, 100); g.lineTo(320, 170); g.lineTo(320, 260); g.lineTo(0, 260); g.fill();
      g.fillStyle = '#3f6b55'; g.beginPath(); g.moveTo(0, 200); g.quadraticCurveTo(160, 160, 320, 205); g.lineTo(320, 260); g.lineTo(0, 260); g.fill();
    });
  }
  function cardTex() { return tex(320, 190, function (g, w, h) { g.fillStyle = '#f6efe7'; g.fillRect(0, 0, w, h); g.fillStyle = '#120f0c'; g.font = '800 30px system-ui, sans-serif'; g.fillText('Oğuzhan Çoban', 22, 70); g.fillStyle = '#ff5c1a'; g.fillRect(22, 92, 200, 8); g.fillStyle = '#6b625a'; g.font = '500 20px system-ui, sans-serif'; g.fillText('Travel & Event Specialist', 22, 140); }); }
  function woodTex(base) { return tex(256, 256, function (g, w, h) { g.fillStyle = base; g.fillRect(0, 0, w, h); for (var i = 0; i < 60; i++) { g.strokeStyle = 'rgba(0,0,0,' + (0.04 + Math.random() * .07) + ')'; g.lineWidth = 1 + Math.random() * 2; g.beginPath(); var y = Math.random() * h; g.moveTo(0, y); g.bezierCurveTo(w * .3, y + 6, w * .6, y - 6, w, y + 3); g.stroke(); } }); }

  /* ---------- nesneler (taban noktası = 0) ---------- */
  function camera() {
    var o = new T.Group(), dark = mat('#1b1b1d', { roughness: .45 }), grey = mat('#2c2c2f', { roughness: .5 });
    o.add(box(.21, .12, .08, dark, 0, .06, 0), box(.07, .045, .06, dark, -.045, .14, 0), box(.21, .015, .082, grey, 0, .118, 0));
    var lens = cyl(.047, .05, .075, mat('#111', { roughness: .3 }), .02, .06, .075); lens.rotation.x = Math.PI / 2; o.add(lens);
    var glass = cyl(.032, .032, .004, mat('#1f3a5c', { roughness: .05, metalness: .6 }), .02, .06, .114); glass.rotation.x = Math.PI / 2; o.add(glass);
    o.add(box(.022, .01, .02, mat('#ff5c1a', { emissive: '#ff5c1a', emissiveIntensity: .4 }), .075, .13, 0));
    o.rotation.y = -0.25; return o;
  }
  function controller() {
    /* ayakta, önü kameraya dönük oyun kolu: yuvarlak gövde + iki tutamak + düğmeler */
    var o = new T.Group(), body = mat('#ece7e1', { roughness: .45 }), dk = mat('#2a2a2a', { roughness: .5 });
    var sh = new T.Shape(), w = .085, y0 = .045, y1 = .115, r = .03;
    sh.moveTo(-w + r, y0); sh.lineTo(w - r, y0); sh.quadraticCurveTo(w, y0, w, y0 + r); sh.lineTo(w, y1 - r); sh.quadraticCurveTo(w, y1, w - r, y1); sh.lineTo(-w + r, y1); sh.quadraticCurveTo(-w, y1, -w, y1 - r); sh.lineTo(-w, y0 + r); sh.quadraticCurveTo(-w, y0, -w + r, y0);
    var bd = mesh(new T.ExtrudeGeometry(sh, { depth: .04, bevelEnabled: true, bevelThickness: .008, bevelSize: .008, bevelSegments: 3 }), body, 0, 0, -.02); o.add(bd);
    [-1, 1].forEach(function (s) { var g = cyl(.042, .042, .052, body, s * .085, .05, 0); g.rotation.x = Math.PI / 2; o.add(g); });
    o.add(box(.016, .05, .006, dk, -.06, .085, .03), box(.05, .016, .006, dk, -.06, .085, .03));
    [['#ff5c1a', .06, .105], ['#1f6fb4', .08, .085], ['#2bb673', .04, .085], ['#f2c230', .06, .065]].forEach(function (b) { var c = cyl(.009, .009, .008, mat(b[0], { emissive: b[0], emissiveIntensity: .3 }), b[1], b[2], .03); c.rotation.x = Math.PI / 2; o.add(c); });
    [-1, 1].forEach(function (s) { var st = cyl(.016, .016, .01, dk, s * .028, .06, .028); st.rotation.x = Math.PI / 2; o.add(st); });
    o.position.y = .006; o.rotation.x = -.12; o.rotation.y = .1; return o;
  }
  function ship() {
    var o = new T.Group(), sh = new T.Shape();
    sh.moveTo(-.17, .07); sh.lineTo(.19, .07); sh.lineTo(.15, 0); sh.lineTo(-.15, 0); sh.lineTo(-.17, .07);
    var hull = mesh(new T.ExtrudeGeometry(sh, { depth: .09, bevelEnabled: true, bevelThickness: .008, bevelSize: .008, bevelSegments: 2 }), mat('#1d3f7a', { roughness: .4 }), 0, .02, -.045); o.add(hull);
    var white = mat('#eef2f7', { roughness: .45 });
    o.add(box(.38, .012, .1, white, .01, .098, 0), box(.13, .06, .08, white, -.02, .135, 0), box(.1, .016, .082, mat('#1d3f7a'), -.02, .148, 0), box(.05, .05, .06, white, -.03, .19, 0));
    o.add(cyl(.014, .016, .05, mat('#ff7c52', { emissive: '#ff5c1a', emissiveIntensity: .15 }), -.03, .235, 0), cyl(.003, .003, .14, mat('#cfd6df'), .11, .17, 0));
    o.add(box(.24, .02, .06, mat('#4a3324'), 0, .01, 0));
    o.rotation.y = 0.35; return o;
  }
  function globe() {
    var o = new T.Group(), sea = new T.Mesh(new T.SphereGeometry(.085, 32, 24), mat('#2b5ea7', { roughness: .45 }));
    sea.position.y = .135; sea.castShadow = true; o.add(sea);
    var land = mat('#3f9b6a', { roughness: .7 });
    [[.3, .4, .5], [-.6, .1, .35], [1.6, -.3, .45], [2.4, .5, .3]].forEach(function (p) { var l = sph(.032, land, 0, 0, 0); l.scale.set(1.4, 1, .3); l.position.setFromSphericalCoords(.08, Math.PI / 2 - p[1], p[0]); l.position.y += .135; l.lookAt(0, .135, 0); o.add(l); });
    var ring = mesh(new T.TorusGeometry(.1, .004, 8, 40), mat('#8a6a40', { metalness: .5, roughness: .4 }), 0, .135, 0); ring.rotation.y = Math.PI / 2; ring.rotation.z = .4; o.add(ring);
    o.add(cyl(.008, .008, .04, mat('#8a6a40'), 0, .03, 0), cyl(.045, .05, .012, mat('#8a6a40'), 0, .006, 0));
    return o;
  }
  function travel() {
    var o = new T.Group(), pp = box(.1, .14, .012, mat('#7a1b2a', { roughness: .6 }), -.06, .07, -.03); pp.rotation.x = -.16; pp.rotation.z = .06; o.add(pp);
    var em = mesh(new T.TorusGeometry(.02, .003, 8, 24), mat('#d9b56b', { metalness: .8, roughness: .3, emissive: '#6b5020', emissiveIntensity: .3 }), -.06, .085, -.022); em.rotation.x = -.16; o.add(em);
    var tk = new T.Mesh(new T.BoxGeometry(.17, .074, .004), [mat('#f3ede4'), mat('#f3ede4'), mat('#f3ede4'), mat('#f3ede4'), new T.MeshStandardMaterial({ map: ticketTex(), roughness: .6 }), mat('#f3ede4')]);
    tk.position.set(.05, .04, .03); tk.rotation.x = -.35; tk.castShadow = true; o.add(tk); return o;
  }
  function scarf() {
    var o = new T.Group(), m = new T.MeshStandardMaterial({ map: scarfTex(), roughness: .95 });
    for (var i = 0; i < 3; i++) { var b = box(.26 - i * .015, .034, .17, m, 0, .017 + i * .034, i * .004); b.rotation.y = (i - 1) * .05; o.add(b); }
    var tail = box(.09, .16, .012, m, .1, -.06, .095); tail.rotation.x = .1; o.add(tail);
    var f = mat('#5bb4e8'); for (var j = 0; j < 6; j++) o.add(box(.004, .04, .004, f, .065 + j * .014, -.16, .1));
    return o;
  }
  function frame() {
    var o = new T.Group(); o.add(box(.21, .18, .02, mat('#c89b5f', { roughness: .4, metalness: .25 }), 0, .09, 0));
    var p = new T.Mesh(new T.PlaneGeometry(.17, .14), new T.MeshStandardMaterial({ map: photoTex(), roughness: .5 })); p.position.set(0, .09, .0105); o.add(p);
    var st = box(.03, .14, .008, mat('#8a6a40'), 0, .065, -.04); st.rotation.x = .35; o.add(st);
    o.rotation.x = -.1; o.rotation.y = -.12; return o;
  }
  function books() {
    var o = new T.Group();
    [[.036, .22, .15, '#2b5ea7', -.06], [.03, .19, .14, '#e9d8b6', -.025], [.04, .24, .16, '#ff7c52', .012]].forEach(function (b) { o.add(box(b[0], b[1], b[2], mat(b[3], { roughness: .8 }), b[4], b[1] / 2, 0)); });
    var t = box(.03, .17, .13, mat('#3f7b4a', { roughness: .8 }), .07, .085, 0); t.rotation.z = -.28; t.position.x = .062; o.add(t);
    return o;
  }
  function laptop() {
    var o = new T.Group(), al = mat('#9aa1ab', { roughness: .35, metalness: .5 });
    o.add(box(.36, .014, .25, al, 0, .007, 0), box(.3, .002, .12, mat('#3a3f47'), 0, .015, -.03));
    var hinge = new T.Group(); hinge.position.set(0, .014, -.125); hinge.rotation.x = -.28;
    hinge.add(box(.36, .23, .012, mat('#2a2e35', { roughness: .4 }), 0, .115, 0));
    var sc = new T.Mesh(new T.PlaneGeometry(.33, .2), new T.MeshBasicMaterial({ map: screenTex(), toneMapped: false })); sc.position.set(0, .118, .0065); hinge.add(sc);
    o.add(hinge); o.rotation.y = .18; return o;
  }
  function card() { var o = new T.Group(), c = new T.Mesh(new T.BoxGeometry(.11, .003, .066), [mat('#f6efe7'), mat('#f6efe7'), new T.MeshStandardMaterial({ map: cardTex(), roughness: .6 }), mat('#f6efe7'), mat('#f6efe7'), mat('#f6efe7')]); c.position.set(0, .03, 0); c.rotation.x = 1.05; c.castShadow = true; c.receiveShadow = true; o.add(c); o.add(box(.07, .018, .03, mat('#2a1b11'), 0, .009, .012)); o.rotation.y = -.2; return o; }
  function mug() { var o = new T.Group(), m = mat('#ece7e1', { roughness: .35 }); o.add(cyl(.04, .037, .095, m, 0, .0475, 0)); var h = mesh(new T.TorusGeometry(.025, .007, 8, 20, Math.PI), m, .042, .05, 0); h.rotation.z = -Math.PI / 2; o.add(h); o.add(cyl(.035, .035, .002, mat('#3b2416'), 0, .09, 0)); return o; }
  function plant() {
    var o = new T.Group(); o.add(cyl(.07, .052, .12, mat('#b0613f', { roughness: .85 }), 0, .06, 0));
    var leaf = mat('#3f7b4a', { roughness: .7 }); for (var i = 0; i < 7; i++) { var l = sph(.03, leaf, Math.cos(i) * .03, .17 + (i % 3) * .03, Math.sin(i) * .03); l.scale.set(.7, 2.6, .35); l.rotation.z = Math.cos(i * 2) * .5; l.rotation.y = i; o.add(l); }
    return o;
  }

  function init(host, opts) {
    if (!T || !webgl()) return null;
    opts = opts || {};
    var mobile = matchMedia('(max-width:760px)').matches, reduced = !!opts.reduced;
    var renderer = new T.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 1.75));
    renderer.outputEncoding = T.sRGBEncoding; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = .92;
    renderer.shadowMap.enabled = !mobile; renderer.shadowMap.type = T.PCFSoftShadowMap;
    host.appendChild(renderer.domElement);
    var label = document.createElement('div'); label.className = 'lbl3d'; label.setAttribute('aria-hidden', 'true'); host.appendChild(label);

    var scene = new T.Scene(); scene.background = new T.Color('#0f0b08'); scene.fog = new T.Fog('#0f0b08', 6, 14);
    var cam = new T.PerspectiveCamera(36, 1, .05, 40);

    /* oda */
    var wall = mat('#1e1611', { roughness: .95 }), floorM = new T.MeshStandardMaterial({ map: woodTex('#3a2616'), roughness: .8 });
    var back = mesh(new T.PlaneGeometry(9, 3.2), wall, 0, 1.6, 0); scene.add(back);
    var left = mesh(new T.PlaneGeometry(6, 3.2), mat('#17110d', { roughness: .95 }), -3.2, 1.6, 3); left.rotation.y = Math.PI / 2; scene.add(left);
    var fl = mesh(new T.PlaneGeometry(9, 6), floorM, 0, 0, 3); fl.rotation.x = -Math.PI / 2; scene.add(fl);
    /* pencere */
    var win = new T.Mesh(new T.PlaneGeometry(1.35, 1.16), new T.MeshBasicMaterial({ map: nightTex(), toneMapped: false })); win.position.set(-1.62, 1.55, .006); scene.add(win);
    var fr = mat('#3b2a1e', { roughness: .7 });
    [[-1.62, 2.15, 1.47, .06], [-1.62, .95, 1.47, .06], [-1.62, 1.55, 1.35, .035]].forEach(function (b) { scene.add(box(b[2], b[3], .07, fr, b[0], b[1], .035)); });
    [[-2.32, 1.55, .06, 1.26], [-.92, 1.55, .06, 1.26], [-1.62, 1.55, .035, 1.16]].forEach(function (b) { scene.add(box(b[2], b[3], .07, fr, b[0], b[1], .035)); });
    scene.add(box(1.6, .04, .16, fr, -1.62, .91, .08));
    /* raflar ve masa */
    var wood = new T.MeshStandardMaterial({ map: woodTex('#8a5a3b'), roughness: .6 });
    var S1 = 1.8, S2 = 1.28, D = .78, SC = 1.7;
    [S1, S2].forEach(function (y) { scene.add(box(3.1, .035, .28, wood, 1.05, y, .14)); [-.35, 1.05, 2.45].forEach(function (x) { scene.add(box(.03, .14, .03, mat('#1b1b1b', { metalness: .6, roughness: .4 }), x, y - .08, .03)); }); });
    var deskM = new T.MeshStandardMaterial({ map: woodTex('#6e472d'), roughness: .55 });
    scene.add(box(3.7, .045, .72, deskM, .9, D - .0225, .42));
    [[-.9, .1], [-.9, .74], [2.7, .1], [2.7, .74]].forEach(function (p) { scene.add(box(.05, D - .045, .05, mat('#2a1b11'), p[0], (D - .045) / 2, p[1])); });
    /* lamba */
    var cord = cyl(.004, .004, .5, mat('#222'), 2.75, 3.0, .62, 6); scene.add(cord);
    var shade = mesh(new T.ConeGeometry(.17, .2, 32, 1, true), new T.MeshStandardMaterial({ color: '#e7d3b8', side: T.DoubleSide, roughness: .8, emissive: '#ffb46b', emissiveIntensity: .3 }), 2.75, 2.65, .62); scene.add(shade);
    var bulb = sph(.04, new T.MeshBasicMaterial({ color: '#ffe2b0' }), 2.75, 2.58, .62); scene.add(bulb);

    /* ışıklar */
    scene.add(new T.HemisphereLight('#a9a2ff', '#2a1a10', .2));
    var moon = new T.DirectionalLight('#7fa2ff', .3); moon.position.set(-3, 3, 4); scene.add(moon);
    var lamp = new T.PointLight('#ffad5e', 2.6, 6.5, 2); lamp.position.set(2.75, 2.5, .62); lamp.castShadow = !mobile; lamp.shadow.mapSize.set(1024, 1024); lamp.shadow.bias = -.002; lamp.shadow.radius = 4; scene.add(lamp);
    var fill = new T.PointLight('#ff9a55', .45, 4, 2); fill.position.set(.2, 1.2, 1.4); scene.add(fill);
    var winGlow = new T.PointLight('#6f8fe0', .6, 3.5, 2); winGlow.position.set(-1.6, 1.5, .6); scene.add(winGlow);

    /* etkileşimli nesneler */
    var place = [
      ['foto', camera, .05, S1, .15], ['oyun', controller, .7, S1, .16], ['is', ship, 1.4, S1, .14],
      ['seyahat', travel, .05, S2, .14], ['ts', scarf, .72, S2, .15], ['egitim', books, 2.12, S2, .14],
      ['dijital', laptop, .3, D, .4, 1.4], ['iletisim', card, 1.65, D, .55, 2.4]
    ];
    var objs = {}, list = [];
    place.forEach(function (p) {
      var g = p[1](), sc = p[5] || SC; g.scale.setScalar(sc); g.position.set(p[2], p[3] + (p[3] === D ? 0 : .0175), p[4]); g.userData = { k: p[0], y0: g.position.y, lift: 0, ry0: g.rotation.y, s0: sc };
      // görünmez tıklama kutusu: nesnenin boşluklarına (atkı ile ucu arası, saplar arası) tıklamak da nesneyi seçer
      var rot = g.rotation.clone(), pos = g.position.clone(), scl = g.scale.clone(); g.rotation.set(0, 0, 0); g.position.set(0, 0, 0); g.scale.set(1, 1, 1); g.updateMatrixWorld(true);
      var lb = new T.Box3().setFromObject(g), sz = lb.getSize(new T.Vector3()), ce = lb.getCenter(new T.Vector3());
      var hit = new T.Mesh(new T.BoxGeometry(sz.x * 1.12 + .02, sz.y * 1.1 + .02, sz.z * 1.12 + .02), new T.MeshBasicMaterial({ visible: false })); hit.position.copy(ce); g.add(hit);
      g.rotation.copy(rot); g.position.copy(pos); g.scale.copy(scl);
      g.traverse(function (c) { if (c.isMesh) c.userData.k = p[0]; }); scene.add(g); objs[p[0]] = g; list.push(g);
    });
    var gl = globe(); gl.scale.setScalar(SC); gl.position.set(2.12, S1 + .0175, .14); scene.add(gl);
    var ph = frame(); ph.scale.setScalar(SC); ph.position.set(1.42, S2 + .0175, .15); scene.add(ph);
    var m1 = mug(); m1.scale.setScalar(1.5); m1.position.set(1.1, D, .5); scene.add(m1);
    var pl = plant(); pl.scale.setScalar(1.6); pl.position.set(2.45, D, .38); scene.add(pl);

    /* kamera kadrajı */
    var base = new T.Vector3(), look = new T.Vector3(), intro = reduced ? 1 : 0, t0 = performance.now();
    function fit() {
      var w = host.clientWidth || 800, h = Math.round(w * (mobile ? .92 : .58)); renderer.setSize(w, h, false); renderer.domElement.style.width = '100%'; renderer.domElement.style.height = 'auto';
      cam.aspect = w / h; cam.updateProjectionMatrix();
      var x0 = mobile ? -.4 : -2.3, x1 = mobile ? 2.6 : 2.95, y0 = mobile ? .72 : .62, y1 = mobile ? 2.3 : 2.45, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      var vf = cam.fov * Math.PI / 180, hf = 2 * Math.atan(Math.tan(vf / 2) * cam.aspect);
      var dist = Math.max(((x1 - x0) / 2) / Math.tan(hf / 2), ((y1 - y0) / 2) / Math.tan(vf / 2)) + .25;
      base.set(cx + .15, cy + .12, dist); look.set(cx, cy - .05, .2);
    }
    fit();

    /* etkileşim */
    var ray = new T.Raycaster(), ptr = new T.Vector2(), hov = null, par = { x: 0, y: 0, tx: 0, ty: 0 }, drag = null;
    function pick(e) {
      var r = renderer.domElement.getBoundingClientRect(); ptr.x = ((e.clientX - r.left) / r.width) * 2 - 1; ptr.y = -((e.clientY - r.top) / r.height) * 2 + 1;
      ray.setFromCamera(ptr, cam); var hit = ray.intersectObjects(list, true)[0]; return hit ? hit.object.userData.k : null;
    }
    function setHover(k) { hov = k; renderer.domElement.style.cursor = k ? 'pointer' : 'grab'; if (!k) label.classList.remove('on'); }
    var el = renderer.domElement;
    el.addEventListener('pointermove', function (e) {
      var r = el.getBoundingClientRect(); par.tx = ((e.clientX - r.left) / r.width - .5); par.ty = ((e.clientY - r.top) / r.height - .5);
      if (drag) { par.tx = drag.px - (e.clientX - drag.x) / r.width * 1.6; }
      if (e.pointerType === 'mouse') setHover(pick(e));
    });
    el.addEventListener('pointerleave', function () { setHover(null); par.tx = par.ty = 0; });
    el.addEventListener('pointerdown', function (e) { drag = { x: e.clientX, y: e.clientY, px: par.tx, t: Date.now() }; });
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
      if (!reduced) { lamp.intensity = 2.6 + Math.sin(now / 900) * .05; }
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
