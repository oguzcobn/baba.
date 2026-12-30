/* DOKSAN — logo ve açılış animasyonu.
   Fikir: O harfi kaledir, top kalenin doksanındadır (sağ üst köşe, tam 90°).
   Animasyon tek saatten (ms) çizilir; dışarıdan hiçbir dosya yüklemez, dokununca atlanır. */
(function (root) {
  'use strict';
  const D = root.DOKSAN = root.DOKSAN || {};
  const LETTERS = [
    { x: 0, o: 0, d: 'M0 0L98 0A58 58 0 0 1 156 58L156 142A58 58 0 0 1 98 200L0 200ZM48 46L94 46A14 14 0 0 1 108 60L108 140A14 14 0 0 1 94 154L48 154Z' },
    { x: 171, o: 1, d: 'M0 58A58 58 0 0 1 58 0L204 0L204 142A58 58 0 0 1 146 200L58 200A58 58 0 0 1 0 142ZM46 58A14 14 0 0 1 60 44L160 44L160 142A14 14 0 0 1 146 156L60 156A14 14 0 0 1 46 142Z' },
    { x: 390, o: 0, d: 'M0 0L48 0L48 76L98 0L155 0L90 98L160 200L102 200L48 120L48 200L0 200Z' },
    { x: 565, o: 0, d: 'M0 58A58 58 0 0 1 58 0L149 0L149 46L58 46A10 10 0 0 0 48 56L48 67A10 10 0 0 0 58 77L96 77A58 58 0 0 1 154 135L154 142A58 58 0 0 1 96 200L5 200L5 154L96 154A10 10 0 0 0 106 144L106 133A10 10 0 0 0 96 123L58 123A58 58 0 0 1 0 65Z' },
    { x: 734, o: 0, d: 'M0 58A58 58 0 0 1 58 0L104 0A58 58 0 0 1 162 58L162 200L114 200L114 150L48 150L48 200L0 200ZM48 60A14 14 0 0 1 62 46L100 46A14 14 0 0 1 114 60L114 104L48 104Z' },
    { x: 911, o: 0, d: 'M0 0L48 0L116 116L116 0L164 0L164 200L116 200L48 84L48 200L0 200Z' },
  ];
  const W = 1075, H = 200, OX = 171, BALL = { x: OX + 127, y: 77, r: 27 }, WHITE = '#ffffff', LIME = '#c6ff4f';
  const svg = () => `<svg class="dk-logo" viewBox="0 0 ${W} ${H}" aria-hidden="true" focusable="false">${LETTERS.map(l => `<path fill="${WHITE}" fill-rule="evenodd" transform="translate(${l.x})" d="${l.d}"/>`).join('')}<circle cx="${BALL.x}" cy="${BALL.y}" r="${BALL.r}" fill="${LIME}"/></svg>`;

  const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, seg = (t, a, b) => clamp((t - a) / (b - a));
  const inOut = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, out = t => 1 - Math.pow(1 - t, 4);
  const HIT = 760, LEAVE = 2880, END = 3250, FROM = { x: BALL.x - 400, y: BALL.y + 350 };
  // topun yolu: sol alttan gelir, hafif falso alır, köşede biter
  const path = u => { const v = clamp(u); return { x: lerp(FROM.x, BALL.x, v), y: lerp(FROM.y, BALL.y, v) + Math.sin(v * Math.PI) * 46, s: lerp(2.5, 1, Math.pow(v, .8)) }; };

  function build(tag) {
    const el = document.createElement('div'); el.className = 'dk-intro'; el.setAttribute('role', 'button'); el.tabIndex = 0; el.setAttribute('aria-label', tag.skip);
    const net = []; for (let i = -1; i < 11; i++) net.push(`M${OX + 40 + i * 14} 20V180`, `M${OX + 20} ${38 + i * 14}H${OX + 186}`);
    el.innerHTML = `<svg aria-hidden="true"><defs><clipPath id="dkNet"><path d="M${OX + 40} 38H${OX + 164}V162H${OX + 40}Z"/></clipPath></defs><g data-k="cam"><g data-k="net" clip-path="url(#dkNet)"><path data-k="mesh" d="${net.join('')}" fill="none" stroke="#fff" stroke-width="1.1"/></g>${LETTERS.map((l, i) => `<path data-l="${i}" fill="${WHITE}" fill-rule="evenodd" d="${l.d}"/>`).join('')}<path data-k="trail" fill="${LIME}"/><circle data-k="ring" cx="${BALL.x}" cy="${BALL.y}" fill="none" stroke="${LIME}"/><g data-k="ball"><circle r="${BALL.r}" fill="${LIME}"/></g></g></svg><p>${tag.line}</p><small>${tag.skip}</small>`;
    const q = {}; el.querySelectorAll('[data-k]').forEach(n => { q[n.dataset.k] = n; }); q.l = [...el.querySelectorAll('[data-l]')]; q.svg = el.querySelector('svg'); q.p = el.querySelector('p');
    return { el, q };
  }
  function draw({ el, q }, t, w, h) {
    // kamera: önce kalenin köşesi, sonra bütün yazı
    const z = inOut(seg(t, 930, 1680)), s0 = (w < h ? Math.min(h / 330, w / 190) : Math.max(w / 560, h / 300)) * (1 + .05 * clamp(t / HIT)), s1 = Math.min(w * (w < h ? .84 : .66), 1240) / W;
    const s = Math.exp(lerp(Math.log(s0), Math.log(s1), z)), k = Math.abs(s0 - s1) < .01 ? z : (1 / s - 1 / s0) / (1 / s1 - 1 / s0), fx = lerp(OX + 102, W / 2, k), a = t - HIT, sh = a > 0 && a < 420 ? Math.exp(-a / 95) * 5 : 0;
    q.cam.setAttribute('transform', `translate(${w / 2 + Math.sin(a * .075) * sh * s * .7} ${h / 2 - Math.cos(a * .062) * sh * s}) scale(${s}) translate(${-fx} ${-H / 2})`);
    LETTERS.forEach((l, i) => {
      if (l.o) { q.l[i].setAttribute('transform', `translate(${l.x})`); q.l[i].setAttribute('opacity', seg(t, 0, 260)); return; }
      const d = Math.abs(i - 1), e = out(seg(t, 1080 + d * 75, 1640 + d * 75)); // harfler kalenin arkasından sırayla açılır
      q.l[i].setAttribute('transform', `translate(${lerp(l.x + (i < 1 ? 34 : -34), l.x, e)})`); q.l[i].setAttribute('opacity', clamp(e * 1.5 - .3));
    });
    const u = Math.pow(seg(t, 130, HIT), 1.08), b = path(u), sq = a > 0 ? Math.exp(-a / 80) * Math.cos(a * .045) * .24 : 0;
    q.ball.setAttribute('transform', `translate(${b.x} ${b.y}) rotate(-40) scale(${b.s * (1 - sq)} ${b.s * (1 + sq * .6)}) rotate(40)`); q.ball.setAttribute('opacity', t > 130 ? 1 : 0);
    // iz: topun son konumlarından geçen, sona doğru incelen şerit
    const tail = a > 0 ? 1 - seg(a, 0, 240) : 1, L = [], R = [];
    if (tail > 0 && u > .01) for (let i = 0; i <= 14; i++) { const v = Math.max(0, u - i / 14 * .55 * tail), p = path(v), n = path(Math.min(1, v + .01)), o = path(Math.min(1, v + .01) - .01), dx = n.x - o.x, dy = n.y - o.y, m = Math.hypot(dx, dy) || 1, r = BALL.r * p.s * (1 - i / 14) * .96; L.push(`${(p.x - dy / m * r).toFixed(1)} ${(p.y + dx / m * r).toFixed(1)}`); R.unshift(`${(p.x + dy / m * r).toFixed(1)} ${(p.y - dx / m * r).toFixed(1)}`); }
    q.trail.setAttribute('d', L.length ? `M${L.concat(R).join('L')}Z` : 'M0 0'); q.trail.setAttribute('opacity', .42 * tail);
    const g = seg(a, 0, 520); q.ring.setAttribute('r', BALL.r + out(g) * 92); q.ring.setAttribute('stroke-width', 9 * (1 - g)); q.ring.setAttribute('opacity', a > 0 && g < 1 ? (1 - g) * .9 : 0);
    const nw = a > 0 ? Math.exp(-a / 170) * Math.sin(a * .026) * .2 : 0; q.net.setAttribute('opacity', seg(t, 60, 320) * .26 * (1 - seg(t, 1000, 1350)));
    q.mesh.setAttribute('transform', `translate(${OX + 46} 158) scale(${1 + nw}) translate(${-(OX + 46)} -158)`);
    const pe = out(seg(t, 1720, 2120)); q.p.style.opacity = pe; q.p.style.transform = `translate(-50%,${(1 - pe) * 16}px)`; q.p.style.top = `${h / 2 + H * s1 / 2 + Math.max(22, H * s1 * .26)}px`;
    el.style.opacity = 1 - seg(t, LEAVE, END);
  }
  let played = false, live = null;
  /* her sayfa yüklemesinde bir kez oynar; hareketi azalt ayarında hiç oynamaz */
  function play(o = {}) {
    if (live || (played && !o.force)) return null; played = true;
    if (!o.force && typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
    const v = build({ line: o.line || '', skip: o.skip || '' }), { el } = v; let t = 0, last = 0, raf = 0, w = 0, h = 0;
    const size = () => { w = el.clientWidth || innerWidth; h = el.clientHeight || innerHeight; v.q.svg.setAttribute('viewBox', `0 0 ${w} ${h}`); };
    const stop = () => { if (!live) return; live = null; cancelAnimationFrame(raf); clearTimeout(guard); removeEventListener('resize', size); removeEventListener('hashchange', stop); removeEventListener('keydown', key, true); el.remove(); };
    const skip = () => { if (t < LEAVE) t = LEAVE; }, key = e => { if (['Escape', 'Enter', ' '].includes(e.key)) { e.preventDefault(); skip(); } };
    const frame = now => { if (!live) return; t += last ? Math.min(50, now - last) : 0; last = now; if (t >= END) return stop(); draw(v, t, w, h); raf = requestAnimationFrame(frame); };
    const guard = setTimeout(stop, 8000); // sekme uyusa bile ekran kilitli kalmaz
    live = { stop, at: x => { cancelAnimationFrame(raf); clearTimeout(guard); t = x; draw(v, x, w, h); } };
    document.body.appendChild(el); size(); draw(v, 0, w, h); addEventListener('resize', size); addEventListener('hashchange', stop); addEventListener('keydown', key, true); el.addEventListener('click', skip); raf = requestAnimationFrame(frame);
    return live;
  }
  D.logo = { svg, play, END };
})(typeof globalThis !== 'undefined' ? globalThis : this);
