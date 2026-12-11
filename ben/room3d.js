/* BEN. — oda v11 (tam ekran, giriş animasyonu, ışık noktaları, kayan yıldız) (tıklayınca nesneye yaklaşır, bilgi kartı oda içinde): foto-gerçekçi render + derinlik haritası (three.js r128).
   Fare/parmakla bakış açısı kayar (derinlik paralaksı), lamba nefes alır, pencere ışığında toz süzülür,
   nesnelerin üstünde tıklanabilir noktalar vardır. Telefonda görüntü kaydırılır; project(k) nesneyi ortalar.
   Görseller: room/room-wide.webp (render), room/room-depth.webp (beyaz = yakın). Çerçevelerdeki yapay yüzler bulanık.
   BEN3D.init(host, { onOpen(k), label(k), reduced }) → api { keys, project(k), hover(k), setActive(k), dispose() } */
(function () {
  'use strict';
  var T = window.THREE;
  var BASE = (document.currentScript && document.currentScript.src) ? document.currentScript.src.replace(/[^/]*$/, '').replace(/\?.*$/, '') : '';
  function webgl() { try { var c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; } }
  /* render üzerindeki nesneler (0–1, sol üstten) */
  var SPOTS = [
    ['egitim', .206, .297], ['hayal', .275, .382], ['uzay', .435, .483], ['seyahat', .361, .794],
    ['iletisim', .530, .521], ['dijital', .650, .459], ['is', .699, .338], ['foto', .693, .552],
    ['aile', .759, .514], ['oyun', .846, .594], ['ts', .889, .276]
  ];
  var IMG_AR = 1350 / 2400;

  var VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }';
  var FS = [
    'precision highp float;',
    'uniform sampler2D tImg; uniform sampler2D tDep; uniform vec2 uMouse; uniform vec2 uScale; uniform vec2 uOff; uniform float uT; uniform float uStr; uniform vec3 uHi; uniform float uAsp; uniform float uIn; uniform vec4 uG[5]; uniform vec3 uGc[5];',
    'varying vec2 vUv;',
    'float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }',
    'void main(){',
    '  vec2 uv = uOff + vUv * uScale;',
    '  vec2 o = uMouse * uStr;',
    '  vec2 p = uv; float d = 0.5;',
    '  for (int i = 0; i < 4; i++) { d = texture2D(tDep, p).r; p = uv + o * (d - 0.42); }',
    '  p = clamp(p, vec2(0.001), vec2(0.999));',
    '  vec3 c = texture2D(tImg, p).rgb;',
    '  vec2 q = vec2(p.x, 1.0 - p.y);',              /* üstten ölçülen koordinat */
    '  vec2 lp = (q - vec2(0.551, 0.083)) * vec2(1.0, uAsp);',
    '  c += vec3(1.0, 0.82, 0.6) * exp(-dot(lp, lp) * 60.0) * (0.10 + 0.05 * sin(uT * 1.3));',
    '  float beam = clamp(1.0 - abs((q.x - 0.40) - (q.y - 0.40) * 0.5) * 5.0, 0.0, 1.0) * smoothstep(0.95, 0.3, q.y) * (0.035 + 0.02 * sin(uT * 0.6));',
    '  c += vec3(1.0, 0.9, 0.75) * beam;',
    '  vec2 hp = (q - uHi.xy) * vec2(1.0, uAsp);',
    '  float hl = length(hp);',
    '  c *= 1.0 - uHi.z * 0.30 * smoothstep(0.03, 0.12, hl);',
    '  for (int i = 0; i < 5; i++) { vec2 g = (q - uG[i].xy) * vec2(1.0, uAsp); c += uGc[i] * exp(-dot(g, g) * uG[i].z) * (0.55 + 0.45 * sin(uT * uG[i].w + float(i) * 1.7)); }',
    '  vec2 sw = (q - vec2(0.40, 0.405)) * vec2(1.0, 4.0); float sea = exp(-dot(sw, sw) * 90.0); float tw = step(0.985, fract(sin(dot(floor(q * vec2(900.0, 500.0)) + floor(uT * 3.0), vec2(12.9898, 78.233))) * 43758.5453));',
    '  c += vec3(1.0, 0.92, 0.75) * sea * tw * 0.6;',
    '  vec2 v = vUv - 0.5; c *= 1.0 - dot(v, v) * (0.5 + uHi.z * 0.4);',
    '  c *= smoothstep(0.0, 1.0, uIn);',
    '  c += (hash(vUv * 900.0 + uT) - 0.5) * 0.02;',
    '  gl_FragColor = vec4(c, 1.0);',
    '}'
  ].join('\n');

  function init(host, opts) {
    if (!T || !webgl()) return null;
    opts = opts || {};
    var mobile = matchMedia('(max-width:760px)').matches, reduced = !!opts.reduced, renderer;
    try { renderer = new T.WebGLRenderer({ antialias: false, alpha: false, powerPreference: 'high-performance' }); } catch (e) { return null; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    host.appendChild(renderer.domElement);
    var el = renderer.domElement; el.setAttribute('aria-hidden', 'true');

    var st = document.createElement('style');
    st.textContent = '.hs{position:absolute;z-index:3;width:38px;height:38px;margin:-19px 0 0 -19px;border-radius:50%;border:0;padding:0;cursor:pointer;background:transparent;display:grid;place-items:center;transition:opacity .5s}' +
      '.hs::before{content:"";width:12px;height:12px;border-radius:50%;background:#f2ece3;box-shadow:0 0 0 2px rgba(23,24,28,.35),0 4px 12px rgba(0,0,0,.45);transition:transform .4s cubic-bezier(.22,.8,.2,1),background .3s}' +
      '.hs::after{content:"";position:absolute;inset:8px;border-radius:50%;border:1.5px solid rgba(242,236,227,.85);animation:hsp 2.6s cubic-bezier(.22,.8,.2,1) infinite;pointer-events:none}' +
      '.hs:hover::before,.hs.on::before,.hs:focus-visible::before{transform:scale(1.4);background:#c4553b}' +
      '.hs:focus-visible{outline:2px solid #c4553b;outline-offset:2px}' +
      '@keyframes hsp{0%{transform:scale(.6);opacity:1}100%{transform:scale(1.9);opacity:0}}' +
      '.r3d .dust{position:absolute;left:0;top:0;pointer-events:none;z-index:2}' +
      '.rcard{position:absolute;z-index:7;left:clamp(16px,3vw,44px);top:clamp(70px,11vh,110px);bottom:clamp(16px,4vh,40px);width:min(440px,42%);max-height:none;overscroll-behavior:contain;overflow:auto;line-height:1.6;font-size:15px;color:#17181c;background:rgba(242,236,227,.9);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);border-radius:20px;padding:22px 24px 20px;box-shadow:0 30px 60px -20px rgba(0,0,0,.55);opacity:0;transform:translateY(16px);transition:opacity .5s cubic-bezier(.22,.8,.2,1),transform .6s cubic-bezier(.22,.8,.2,1);pointer-events:none}' +
      '.rcard.on{opacity:1;transform:none;pointer-events:auto}.rcard.on>*{animation:rcIn .7s cubic-bezier(.22,.8,.2,1) both}.rcard.on>*:nth-child(2){animation-delay:.06s}.rcard.on>*:nth-child(3){animation-delay:.12s}.rcard.on>*:nth-child(4){animation-delay:.18s}.rcard.on>*:nth-child(5){animation-delay:.24s}.rcard.on>*:nth-child(n+6){animation-delay:.3s}@keyframes rcIn{from{opacity:0;transform:translateY(14px)}}.rcard .k{font-size:11px;font-weight:700;letter-spacing:.28em;text-transform:uppercase;color:#c4553b}.rcard h3{font-size:clamp(26px,3vw,38px);line-height:1;letter-spacing:-.05em;margin:8px 0 10px;font-weight:800}.rcard p{margin:0 0 10px;color:rgba(23,24,28,.82)}.rcard a{color:#1f4b57;font-weight:600}' +
      '.rcard .back{all:unset;cursor:pointer;display:inline-flex;gap:8px;align-items:center;margin-top:6px;font-size:13px;font-weight:700;padding:9px 14px;border-radius:999px;background:#17181c;color:#f2ece3}.rcard .back:focus-visible{outline:2px solid #c4553b;outline-offset:2px}' +
      '.r3d.zoomed .hs:not(.on){opacity:0!important;pointer-events:none}.r3d.zoomed canvas{cursor:zoom-out}' +
      '@media(max-width:760px){.rcard{left:8px;right:8px;top:auto;bottom:8px;width:auto;max-height:58%;padding:18px 18px 16px}}' +
      '@media(prefers-reduced-motion:reduce){.hs::after{animation:none}.rcard{transition:none}}';
    host.appendChild(st);
    var label = document.createElement('div'); label.className = 'lbl3d'; label.setAttribute('aria-hidden', 'true'); host.appendChild(label);
    var dust = document.createElement('canvas'); dust.className = 'dust'; dust.setAttribute('aria-hidden', 'true'); host.appendChild(dust);
    var dctx = dust.getContext('2d');

    var scene = new T.Scene(), cam = new T.OrthographicCamera(-.5, .5, .5, -.5, -1, 1), loader = new T.TextureLoader();
    function lt(u) { var t = loader.load(BASE + u); t.minFilter = T.LinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = false; return t; }
    var uni = { tImg: { value: lt('room/room-wide.webp?v=3') }, tDep: { value: lt('room/room-depth.webp') }, uMouse: { value: new T.Vector2() }, uScale: { value: new T.Vector2(1, 1) }, uOff: { value: new T.Vector2() },
      uT: { value: 0 }, uIn: { value: 0 },
      uG: { value: [new T.Vector4(.650, .459, 140, 1.1), new T.Vector4(.881, .525, 160, 1.7), new T.Vector4(.782, .683, 260, 2.6), new T.Vector4(.563, .424, 180, .9), new T.Vector4(.035, .635, 120, 3.1)] },
      uGc: { value: [new T.Vector3(.10, .16, .30), new T.Vector3(.22, .12, .06), new T.Vector3(.32, .12, .03), new T.Vector3(.20, .14, .07), new T.Vector3(.24, .15, .06)] }, uStr: { value: mobile ? .034 : .026 }, uHi: { value: new T.Vector3(0, 0, 0) }, uAsp: { value: IMG_AR } };
    scene.add(new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ uniforms: uni, vertexShader: VS, fragmentShader: FS })));

    /* görünüm: masaüstünde tüm görüntü, telefonda kırpılmış ve kaydırılabilir */
    var intro = reduced ? 1 : 0, view = { w: 1, h: 1, pan: .66, panT: .66, sx: 1, sy: .965 }, btns = {}, hov = null, zoom = { k: null, t: 0, tt: 0 };
    var card = document.createElement('div'); card.className = 'rcard'; card.setAttribute('role', 'dialog'); card.setAttribute('aria-modal', 'false'); card.tabIndex = -1; host.appendChild(card);
    function fit() {
      var w = host.clientWidth || 800, h = host.clientHeight > 120 ? host.clientHeight : Math.round(w * (mobile ? 1.05 : IMG_AR));
      renderer.setSize(w, h, false); el.style.width = '100%'; el.style.height = 'auto';
      dust.width = w; dust.height = h; dust.style.width = '100%'; dust.style.height = '100%';
      view.w = w; view.h = h; var car = h / w;
      if (car < IMG_AR) { view.sx = .965; view.sy = .965 * car / IMG_AR; } else { view.sy = .965; view.sx = .965 * IMG_AR / car; }
      layout();
    }
    function toScreen(u, v) {
      var m = uni.uMouse.value, s = uni.uStr.value * .08, o = uni.uOff.value, c = uni.uScale.value;
      return { x: ((u - m.x * s) - o.x) / c.x * view.w, y: ((v + m.y * s) - (1 - o.y - c.y)) / c.y * view.h };
    }
    function layout() {
      var maxOff = 1 - view.sx; view.pan = Math.max(0, Math.min(1, view.pan));
      var bx = maxOff * view.pan, by = (1 - view.sy) / 2, sx = view.sx, sy = view.sy, e = zoom.t * zoom.t * (3 - 2 * zoom.t), zs = zoom.k && spot(zoom.k);
      if (zs && e > 0) {
        var Z = mobile ? 2.1 : 2.5, tx = view.sx / Z, ty = view.sy / Z, fx = mobile ? .5 : .66, fy = mobile ? .3 : .45;
        var ox = Math.max(0, Math.min(1 - tx, zs[1] - fx * tx)), oy = Math.max(0, Math.min(1 - ty, (1 - zs[2]) - (1 - fy) * ty));
        sx += (tx - sx) * e; sy += (ty - sy) * e; bx += (ox - bx) * e; by += (oy - by) * e;
      }
      if (intro < 1) { var ie = 1 - Math.pow(1 - intro, 3), iz = 1 + .22 * (1 - ie), cx = bx + sx / 2, cy = by + sy / 2; sx /= iz; sy /= iz; bx = cx - sx / 2; by = cy - sy / 2; }
      uni.uScale.value.set(sx, sy); uni.uOff.value.set(bx, by);
      SPOTS.forEach(function (s) { var b = btns[s[0]]; if (!b) return; var p = toScreen(s[1], s[2]); b.style.left = p.x.toFixed(1) + 'px'; b.style.top = p.y.toFixed(1) + 'px'; b.style.opacity = (p.x > 8 && p.x < view.w - 8) ? 1 : 0; });
    }
    function spot(k) { for (var i = 0; i < SPOTS.length; i++) if (SPOTS[i][0] === k) return SPOTS[i]; return null; }
    function placeLabel() { if (!hov) return; var b = btns[hov]; label.style.left = b.style.left; label.style.top = (parseFloat(b.style.top) - 8) + 'px'; }
    function setHover(k) {
      hov = k; Object.keys(btns).forEach(function (q) { btns[q].classList.toggle('on', q === k || q === opts.active); });
      if (k) { label.textContent = opts.label ? opts.label(k) : k; placeLabel(); label.classList.add('on'); } else label.classList.remove('on');
    }
    function center(k, instant) { var s = spot(k); if (!s || view.sx >= .96) return; view.panT = Math.max(0, Math.min(1, (s[1] - view.sx / 2) / (1 - view.sx))); if (instant) { view.pan = view.panT; layout(); } }

    SPOTS.forEach(function (s) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'hs'; b.dataset.k = s[0];
      b.setAttribute('aria-label', opts.label ? opts.label(s[0]) : s[0]);
      b.addEventListener('mouseenter', function () { setHover(s[0]); });
      b.addEventListener('mouseleave', function () { setHover(null); });
      b.addEventListener('focus', function () { setHover(s[0]); center(s[0]); });
      b.addEventListener('blur', function () { setHover(null); });
      b.addEventListener('click', function (e) { e.stopPropagation(); if (opts.onOpen) opts.onOpen(s[0]); });
      host.appendChild(b); btns[s[0]] = b;
    });

    /* fare / dokunma: bakış ve (telefonda) kaydırma */
    var tm = new T.Vector2(), drag = null;
    el.addEventListener('pointermove', function (e) {
      var r = el.getBoundingClientRect(); tm.set(((e.clientX - r.left) / r.width - .5) * 2, -((e.clientY - r.top) / r.height - .5) * 2);
      if (drag && !zoom.k) view.panT = Math.max(0, Math.min(1, drag.p - (e.clientX - drag.x) / r.width * view.sx / Math.max(.001, 1 - view.sx)));
    });
    el.addEventListener('pointerdown', function (e) { drag = { x: e.clientX, y: e.clientY, p: view.panT }; });
    el.addEventListener('click', function (e) { if (cardK && !(drag && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8)) unfocus(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && cardK) { e.stopPropagation(); unfocus(); } }, true);
    function focusOn(k, m) {
      cardK = k; if (spot(k)) { zoom.k = k; zoom.tt = 1; center(k); host.classList.add('zoomed'); opts.active = k; } else { zoom.tt = 0; } setHover(null);
      card.innerHTML = '<div class="k">' + (m[1] || '') + '</div><h3>' + m[0] + '</h3>' + m[2] + '<button type="button" class="back">← ' + (opts.back || 'Odaya dön') + '</button>';
      card.setAttribute('aria-label', card.querySelector('h3').textContent);
      card.querySelector('.back').onclick = function (ev) { ev.stopPropagation(); unfocus(); };
      card.classList.add('on'); setTimeout(function () { card.focus({ preventScroll: true }); }, reduced ? 0 : 500);
    }
    var cardK = null;
    function unfocus() { if (!cardK) return; var k = cardK; cardK = null; zoom.tt = 0; card.classList.remove('on'); host.classList.remove('zoomed'); opts.active = null; setHover(null); if (opts.onClose) opts.onClose(k); if (btns[k]) btns[k].focus({ preventScroll: true }); }
    window.addEventListener('pointerup', function () { drag = null; });
    el.addEventListener('pointerleave', function () { tm.set(0, 0); });

    /* toz parçacıkları */
    var motes = []; for (var i = 0; i < (mobile ? 24 : 44); i++) motes.push({ x: .3 + Math.random() * .3, y: Math.random(), r: .6 + Math.random() * 1.5, v: .006 + Math.random() * .012, a: Math.random() * 6 });
    function drawDust(dt, t) {
      dctx.clearRect(0, 0, dust.width, dust.height); if (reduced) return;
      motes.forEach(function (m) {
        m.y -= m.v * dt; m.a += dt * .5; if (m.y < .08) { m.y = .92; m.x = .3 + Math.random() * .3; }
        var u = m.x + Math.sin(m.a) * .012, p = toScreen(u, m.y), light = Math.max(0, 1 - Math.abs((u - .40) - (m.y - .40) * .5) * 5);
        dctx.globalAlpha = .08 + .6 * light * (.6 + .4 * Math.sin(t * 2 + m.a)); dctx.fillStyle = '#fff3dc';
        dctx.beginPath(); dctx.arc(p.x, p.y, m.r, 0, 7); dctx.fill();
      });
      dctx.globalAlpha = 1;
      if (!star && Math.random() < dt * .12) star = { t: 0, u: .33 + Math.random() * .1, v: .21 + Math.random() * .05 };
      if (star) { star.t += dt; var k2 = star.t / .9; if (k2 > 1) star = null; else { var a = toScreen(star.u + k2 * .06, star.v + k2 * .04), b2 = toScreen(star.u + k2 * .06 - .02, star.v + k2 * .04 - .013), g = dctx.createLinearGradient(a.x, a.y, b2.x, b2.y); g.addColorStop(0, 'rgba(255,248,230,' + (1 - k2) + ')'); g.addColorStop(1, 'rgba(255,248,230,0)'); dctx.strokeStyle = g; dctx.lineWidth = 1.6; dctx.beginPath(); dctx.moveTo(a.x, a.y); dctx.lineTo(b2.x, b2.y); dctx.stroke(); } }
    }
    var star = null;

    var vis = true, raf = 0, prev = performance.now(), t0 = prev, mouse = uni.uMouse.value;
    var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) { vis = es[0].isIntersecting; if (vis && !raf) { prev = performance.now(); loop(); } }) : null; if (io) io.observe(host);
    var ro = 'ResizeObserver' in window ? new ResizeObserver(fit) : null; if (ro) ro.observe(host); else window.addEventListener('resize', fit);
    function loop() {
      raf = 0; if (!vis || document.hidden) return;
      var now = performance.now(), dt = Math.min(.05, (now - prev) / 1000), t = (now - t0) / 1000; prev = now;
      var zf = 1 - zoom.t * .8, ax = reduced ? 0 : (tm.x + Math.sin(t * .35) * .3) * zf, ay = reduced ? 0 : (tm.y + Math.sin(t * .27) * .15) * zf;
      mouse.x += (ax - mouse.x) * Math.min(1, dt * 3); mouse.y += (ay - mouse.y) * Math.min(1, dt * 3);
      view.pan += (view.panT - view.pan) * Math.min(1, dt * 6);
      zoom.t += (zoom.tt - zoom.t) * (reduced ? 1 : Math.min(1, dt * 3.2)); if (zoom.tt === 0 && zoom.t < .002) { zoom.t = 0; zoom.k = null; }
      if (zoom.k) { mouse.x *= .9; mouse.y *= .9; }
      uni.uT.value = t; if (intro < 1) intro = Math.min(1, t / 2.6); uni.uIn.value = reduced ? 1 : Math.min(1, t / 1.4);
      var hk = hov || opts.active, s = hk && spot(hk), hz = uni.uHi.value;
      if (s) { hz.x = s[1]; hz.y = s[2]; } hz.z += ((s ? 1 : 0) - hz.z) * Math.min(1, dt * 6);
      layout(); placeLabel(); drawDust(dt, t);
      renderer.render(scene, cam);
      raf = requestAnimationFrame(loop);
    }
    fit();
    document.addEventListener('visibilitychange', function () { if (!document.hidden && !raf) { prev = performance.now(); loop(); } });
    loop();

    return {
      keys: SPOTS.map(function (s) { return s[0]; }),
      project: function (k) { if (!btns[k]) return null; center(k, true); var r = btns[k].getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; },
      hover: setHover, setActive: function (k) { opts.active = k; setHover(hov); },
      focus: focusOn, unfocus: unfocus, zoomed: function () { return cardK; },
      dispose: function () { cancelAnimationFrame(raf); if (io) io.disconnect(); if (ro) ro.disconnect(); renderer.dispose(); [el, label, dust, st, card].forEach(function (n) { n.remove(); }); Object.keys(btns).forEach(function (k) { btns[k].remove(); }); }
    };
  }
  window.BEN3D = { init: init };
})();
