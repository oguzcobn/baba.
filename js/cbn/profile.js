"use strict";
/* CBN · Profil ve 3D Pixar Maskot — kullanıcıya özel seçilebilir 5 adet 3D animasyonlu maskot. */
(() => {
  const { S, L, esc, modal, toast } = CBN;

  const MASCOTS = [
    {
      id: 'bot',
      name: ['ROBO', 'ROBO'],
      role: ['Akıllı asistan', 'Smart assistant'],
      say: ['Bugün odaklanalım!', 'Let’s stay sharp today!'],
      img: 'src/assets/images/mascot_robo_pixar_1796998957288.jpg',
      bg: 'linear-gradient(145deg,#2F5DFF 0%,#1B38A8 100%)',
      accent: '#FFC53D',
      mono: 'R'
    },
    {
      id: 'cat',
      name: ['MİLO', 'MILO'],
      role: ['Meraklı kedi', 'Curious cat'],
      say: ['Notlar seni bekliyor.', 'Your notes are waiting.'],
      img: 'src/assets/images/mascot_cat_pixar_1796998961790.jpg',
      bg: 'linear-gradient(145deg,#FF8A2B 0%,#C2410C 100%)',
      accent: '#FFE066',
      mono: 'M'
    },
    {
      id: 'owl',
      name: ['BİLGE', 'SAGE'],
      role: ['Gece baykuşu', 'Night owl'],
      say: ['Planlı gün, sakin zihin.', 'Clear plan, calm mind.'],
      img: 'src/assets/images/mascot_owl_pixar_1796998961981.jpg',
      bg: 'linear-gradient(145deg,#0D9488 0%,#134E4A 100%)',
      accent: '#FDE047',
      mono: 'B'
    },
    {
      id: 'fox',
      name: ['KÂŞİF', 'SCOUT'],
      role: ['Hızlı tilki', 'Quick fox'],
      say: ['Hadi sıradaki göreve!', 'On to the next task!'],
      img: 'src/assets/images/mascot_fox_pixar_1796998963883.jpg',
      bg: 'linear-gradient(145deg,#E63946 0%,#9B1C2E 100%)',
      accent: '#FFF1D6',
      mono: 'K'
    },
    {
      id: 'astro',
      name: ['NOVA', 'NOVA'],
      role: ['Uzay kâşifi', 'Space explorer'],
      say: ['Yeni fikirler yörüngede.', 'Fresh ideas in orbit.'],
      img: 'src/assets/images/mascot_astro_pixar_1796998962710.jpg',
      bg: 'linear-gradient(145deg,#4338CA 0%,#1E1B4B 100%)',
      accent: '#38BDF8',
      mono: 'N'
    }
  ];

  const MOODS = {
    happy: ['Neşeli', 'Cheerful'],
    focus: ['Odaklı', 'Focused'],
    calm: ['Sakin', 'Calm']
  };

  const validId = id => MASCOTS.some(m => m.id === id) ? id : null;
  const hashPick = seed => {
    const str = String(seed || 'baba');
    let h = 0;
    for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
    return MASCOTS[h % MASCOTS.length].id;
  };

  const prof = () => S.settings && S.settings.profile && typeof S.settings.profile === 'object' ? S.settings.profile : null;
  const name = () => {
    const p = prof();
    return (p && typeof p.name === 'string' && p.name.trim().slice(0, 40)) || (CBN.me() || {}).name || '';
  };
  const currentId = () => {
    const p = prof();
    return (p && validId(p.mascot)) || hashPick((CBN.me() || {}).key || name());
  };
  const currentMood = () => {
    const p = prof();
    return p && MOODS[p.mood] ? p.mood : 'happy';
  };
  const info = id => MASCOTS.find(m => m.id === (validId(id) || currentId())) || MASCOTS[0];

  /* Gerçekçi Pixar stili 3D portre + canlı imleç takibi, 3D baş çevirme ve stüdyo ışığı */
  function renderMascot(id, size, opts = {}) {
    const m = info(id);
    const sz = Math.max(28, Number(size) || 96);
    const mood = opts.mood || currentMood();
    const mini = opts.mini != null ? !!opts.mini : sz <= 44;
    const track = opts.track === false ? '' : (opts.track === 'soft' ? 'soft' : '1');
    const label = L(m.name[0], m.name[1]) + ' — ' + L(m.role[0], m.role[1]);
    const cls = 'cbn-m3' + (opts.interactive ? ' is-interactive' : '') + (mini ? ' is-mini' : '') + ' mood-' + mood;
    return `<span class="${cls}" data-mascot="${m.id}"${track ? ` data-track="${track}"` : ''} style="--m3-sz:${sz}px;--m3-bg:${m.bg};--m3-ac:${m.accent}" role="img" aria-label="${esc(label)}">
      <span class="m3-stage">
        <span class="m3-fallback" aria-hidden="true">${esc(m.mono)}</span>
        <img class="m3-img" src="${m.img}" alt="${esc(label)}" loading="eager" decoding="async" draggable="false" referrerpolicy="no-referrer" onerror="this.style.display='none'">
        <span class="m3-sheen" aria-hidden="true"></span>
        <span class="m3-rim" aria-hidden="true"></span>
      </span>
    </span>`;
  }

  const mine = (size, opts) => renderMascot(currentId(), size, Object.assign({ mini: (Number(size) || 96) <= 44 }, opts));

  /* Global imleç takip motoru: mouse ekranda nereye giderse tüm 3D maskotlar kafasını yumuşakça o yöne çevirir */
  const tracker = (() => {
    let bound = false, raf = 0, px = 0, py = 0, inside = false;
    const states = new WeakMap();
    const canTrack = () => {
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
      if (window.matchMedia && !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return false;
      return true;
    };
    const getState = el => {
      let s = states.get(el);
      if (!s) {
        s = { rx: 0, ry: 0, rz: 0, tx: 0, ty: 0, gx: 30, gy: 22 };
        states.set(el, s);
      }
      return s;
    };
    const tick = () => {
      raf = 0;
      const nodes = document.querySelectorAll('.cbn-m3[data-track]');
      if (!nodes.length) return;
      const vw = window.innerWidth || 1280, vh = window.innerHeight || 800;
      let moving = false;
      for (let i = 0; i < nodes.length; i++) {
        const el = nodes[i];
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height || r.bottom < -40 || r.top > vh + 40 || r.right < -40 || r.left > vw + 40) continue;
        const s = getState(el);
        const soft = el.dataset.track === 'soft';
        const isMini = el.classList.contains('is-mini');
        const k = soft ? 0.55 : 1;
        let tRx = 0, tRy = 0, tRz = 0, tTx = 0, tTy = 0, tGx = 30, tGy = 22;
        if (inside) {
          const cx = r.left + r.width * 0.5;
          const cy = r.top + r.height * 0.5;
          const nx = Math.tanh((px - cx) / 280);
          const ny = Math.tanh((py - cy) / 230);
          tRy = nx * 24 * k;
          tRx = -ny * 19 * k;
          tRz = nx * ny * 5 * k;
          const maxShiftX = isMini ? 3.2 : 7.5;
          const maxShiftY = isMini ? 2.6 : 6.2;
          tTx = nx * maxShiftX * k;
          tTy = ny * maxShiftY * k;
          tGx = 50 + nx * 34;
          tGy = 42 + ny * 32;
        }
        const a = inside ? 0.16 : 0.1;
        s.rx += (tRx - s.rx) * a;
        s.ry += (tRy - s.ry) * a;
        s.rz += (tRz - s.rz) * a;
        s.tx += (tTx - s.tx) * a;
        s.ty += (tTy - s.ty) * a;
        s.gx += (tGx - s.gx) * a;
        s.gy += (tGy - s.gy) * a;
        const diff = Math.abs(tRx - s.rx) + Math.abs(tRy - s.ry) + Math.abs(tTx - s.tx) + Math.abs(tTy - s.ty);
        if (diff > 0.05) {
          moving = true;
          el.classList.add('is-tracking');
        } else if (!inside) {
          s.rx = tRx; s.ry = tRy; s.rz = tRz; s.tx = tTx; s.ty = tTy; s.gx = tGx; s.gy = tGy;
          el.classList.remove('is-tracking');
        }
        el.style.setProperty('--m3-rx', s.rx.toFixed(2) + 'deg');
        el.style.setProperty('--m3-ry', s.ry.toFixed(2) + 'deg');
        el.style.setProperty('--m3-rz', s.rz.toFixed(2) + 'deg');
        el.style.setProperty('--m3-tx', s.tx.toFixed(2) + 'px');
        el.style.setProperty('--m3-ty', s.ty.toFixed(2) + 'px');
        el.style.setProperty('--m3-gx', s.gx.toFixed(1) + '%');
        el.style.setProperty('--m3-gy', s.gy.toFixed(1) + '%');
      }
      if (moving) raf = requestAnimationFrame(tick);
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };
    const onMove = e => {
      if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
      px = e.clientX;
      py = e.clientY;
      inside = true;
      kick();
    };
    const onExit = () => {
      if (!inside) return;
      inside = false;
      kick();
    };
    return function ensure() {
      if (!canTrack()) return;
      if (!bound) {
        bound = true;
        window.addEventListener('pointermove', onMove, { passive: true });
        document.addEventListener('mouseleave', onExit);
        window.addEventListener('blur', onExit);
      }
      if (inside) kick();
    };
  })();

  function bindTilt(stageEl) {
    if (stageEl && !stageEl.dataset.track) stageEl.dataset.track = '1';
    tracker();
  }

  async function selectMascot(id, silent) {
    const mid = validId(id);
    if (!mid) return;
    const prev = prof() || {};
    S.settings.profile = Object.assign({}, prev, {
      name: (prev.name && String(prev.name).trim()) || name(),
      mascot: mid,
      mood: prev.mood && MOODS[prev.mood] ? prev.mood : 'happy',
      at: Date.now()
    });
    await CBN.saveSettings();
    try { if (typeof Snd !== 'undefined') Snd.click(); } catch (e) {}
    CBN.redraw();
    if (CBN.profile && CBN.profile.syncWriter) CBN.profile.syncWriter();
    if (!silent) {
      const m = info(mid);
      toast(L(`${m.name[0]} 3D maskotun seçildi`, `${m.name[1]} selected as your 3D mascot`));
    }
  }

  function wizard() {
    let sel = currentId();
    let mood = currentMood();
    let nm = name();

    modal({
      title: L('3D Maskotunu Seç', 'Choose Your 3D Mascot'),
      wide: true,
      html: `<div class="m3-pick">
        <div class="m3-pick-hero">
          <div class="m3-pick-stage" data-stage></div>
          <div class="m3-pick-info">
            <p class="m3-pick-badge" data-role></p>
            <h3 class="m3-pick-title" data-title></h3>
            <p class="m3-pick-say" data-say></p>
            <label class="m3-pick-name">
              <span>${L('Görünen adın', 'Your display name')}</span>
              <input type="text" maxlength="40" value="${esc(nm)}" placeholder="${L('Adın…', 'Your name…')}" data-nm>
            </label>
            <div class="m3-pick-moods" role="radiogroup" aria-label="${L('Maskot ruh hali', 'Mascot mood')}">
              ${Object.keys(MOODS).map(k => `<button type="button" class="cbn-btn ghost sm m3-mood${mood === k ? ' on' : ''}" data-mood="${k}" role="radio" aria-checked="${mood === k}">${esc(L(MOODS[k][0], MOODS[k][1]))}</button>`).join('')}
            </div>
          </div>
        </div>
        <div class="m3-grid" role="radiogroup" aria-label="${L('5 adet 3D maskot', '5 selectable 3D mascots')}">
          ${MASCOTS.map(m => `<button type="button" class="m3-choice${m.id === sel ? ' on' : ''}" data-mid="${m.id}" role="radio" aria-checked="${m.id === sel}">
            <span class="m3-choice-fig">${renderMascot(m.id, 72, { mood, track: 'soft' })}</span>
            <strong>${esc(L(m.name[0], m.name[1]))}</strong>
            <small>${esc(L(m.role[0], m.role[1]))}</small>
          </button>`).join('')}
        </div>
        <div class="cbn-actions">
          <button type="button" class="cbn-btn ghost" data-a="cancel">${L('Vazgeç', 'Cancel')}</button>
          <button type="button" class="cbn-btn" data-a="save">${L('Maskotu kaydet', 'Save mascot')}</button>
        </div>
      </div>`,
      onOpen(box, close) {
        const $ = q => box.querySelector(q);
        const paint = () => {
          const m = info(sel);
          const stage = $('[data-stage]');
          stage.innerHTML = renderMascot(sel, 164, { mood, interactive: true, track: true });
          bindTilt(stage.querySelector('.cbn-m3'));
          $('[data-role]').textContent = L(m.role[0], m.role[1]);
          $('[data-title]').textContent = L(m.name[0], m.name[1]);
          $('[data-say]').textContent = '“' + L(m.say[0], m.say[1]) + '”';
          box.querySelectorAll('[data-mid]').forEach(b => {
            const on = b.dataset.mid === sel;
            b.classList.toggle('on', on);
            b.setAttribute('aria-checked', String(on));
          });
          box.querySelectorAll('[data-mood]').forEach(b => {
            const on = b.dataset.mood === mood;
            b.classList.toggle('on', on);
            b.setAttribute('aria-checked', String(on));
          });
        };
        box.querySelectorAll('[data-mid]').forEach(b => b.onclick = () => {
          sel = b.dataset.mid;
          try { if (typeof Snd !== 'undefined') Snd.click(); } catch (e) {}
          paint();
        });
        box.querySelectorAll('[data-mood]').forEach(b => b.onclick = () => {
          mood = b.dataset.mood;
          try { if (typeof Snd !== 'undefined') Snd.click(); } catch (e) {}
          paint();
        });
        const nmInp = $('[data-nm]');
        nmInp.oninput = () => { nm = nmInp.value; };
        $('[data-a=cancel]').onclick = close;
        $('[data-a=save]').onclick = async () => {
          const prev = prof() || {};
          S.settings.profile = Object.assign({}, prev, {
            name: nm.trim().slice(0, 40),
            mascot: sel,
            mood,
            at: Date.now()
          });
          await CBN.saveSettings();
          try { if (typeof Snd !== 'undefined') Snd.click(); } catch (e) {}
          close();
          CBN.redraw();
          writer.sync();
          const m = info(sel);
          toast(L(`${m.name[0]} 3D maskotun hazır`, `${m.name[1]} 3D mascot is ready`));
        };
        paint();
      }
    });
  }

  /* Yazarken WhatsApp tarzı animasyon: yazı yerine seçili 3D maskotun bir deftere yazdığı canlı sahne */
  const writer = (() => {
    let bound = false, el = null, hideT = null, pulseT = null, curMid = null;

    const isEditable = t => {
      if (!t || t.nodeType !== 1) return false;
      if (t.disabled || t.readOnly) return false;
      if (!t.closest('.cbn, .cbn-modal')) return false;
      if (t.isContentEditable) return true;
      const tag = t.tagName;
      if (tag === 'TEXTAREA') return true;
      if (tag === 'INPUT') {
        const ty = (t.type || 'text').toLowerCase();
        return ['text', 'search', 'email', 'url', 'tel', 'number'].includes(ty);
      }
      return false;
    };

    const markup = m => `
      <div class="cbn-typer-scene" style="--tw-ac:${m.accent}">
        <div class="cbn-typer-mascot">
          ${renderMascot(m.id, 34, { track: false, mini: true })}
        </div>
        <div class="cbn-typer-desk" aria-hidden="true">
          <svg class="cbn-typer-svg" viewBox="0 0 84 62" fill="none" xmlns="http://www.w3.org/2000/svg">
            <!-- Defter gölgesi -->
            <ellipse cx="42" cy="56" rx="34" ry="4.5" fill="rgba(15,23,42,.18)"/>
            <!-- Açık defter kapağı -->
            <rect x="7" y="13" width="68" height="41" rx="6" fill="url(#cbnNbCover)" stroke="rgba(15,23,42,.18)" stroke-width="1.2"/>
            <!-- Sol ve sağ kağıt sayfaları -->
            <path d="M11 16.5C11 15.1 12.1 14 13.5 14H40V51H13.5C12.1 51 11 49.9 11 48.5V16.5Z" fill="#FFFDF7"/>
            <path d="M42 14H68.5C69.9 14 71 15.1 71 16.5V48.5C71 49.9 69.9 51 68.5 51H42V14Z" fill="#FFFFFF"/>
            <!-- Orta cilt çizgisi + spiral halkalar -->
            <line x1="41" y1="13.5" x2="41" y2="52" stroke="rgba(79,70,229,.22)" stroke-width="1.4"/>
            <g stroke="#94A3B8" stroke-width="1.6" stroke-linecap="round">
              <path d="M38.5 19.5C39.8 18.2 42.2 18.2 43.5 19.5"/>
              <path d="M38.5 27.5C39.8 26.2 42.2 26.2 43.5 27.5"/>
              <path d="M38.5 35.5C39.8 34.2 42.2 34.2 43.5 35.5"/>
              <path d="M38.5 43.5C39.8 42.2 42.2 42.2 43.5 43.5"/>
            </g>
            <!-- Sol sayfa dolu satırlar -->
            <g stroke="#CBD5E1" stroke-width="2" stroke-linecap="round">
              <line x1="16" y1="22" x2="34" y2="22"/>
              <line x1="16" y1="28.5" x2="31" y2="28.5"/>
              <line x1="16" y1="35" x2="35" y2="35"/>
              <line x1="16" y1="41.5" x2="27" y2="41.5"/>
            </g>
            <!-- Renkli ayraç şeridi -->
            <path d="M29 14H34V22L31.5 19.8L29 22V14Z" fill="#F43F5E"/>
            <!-- Sağ sayfada canlı yazılan satırlar -->
            <line class="cbn-nb-line l1" x1="47" y1="22" x2="65" y2="22" stroke="#4F46E5" stroke-width="2.2" stroke-linecap="round"/>
            <line class="cbn-nb-line l2" x1="47" y1="29" x2="63" y2="29" stroke="#EC4899" stroke-width="2.2" stroke-linecap="round"/>
            <line class="cbn-nb-line l3" x1="47" y1="36" x2="66" y2="36" stroke="#0EA5E9" stroke-width="2.2" stroke-linecap="round"/>
            <line class="cbn-nb-line l4" x1="47" y1="43" x2="59" y2="43" stroke="#10B981" stroke-width="2.2" stroke-linecap="round"/>
            <!-- Animasyonlu kalem -->
            <g class="cbn-nb-pen">
              <path d="M55 28L71 8.5C72.2 7 74.4 6.8 75.8 8C77.2 9.2 77.4 11.3 76.2 12.8L60.2 32.3L53.6 34.4L55 28Z" fill="url(#cbnPenGrad)" stroke="#1E1B4B" stroke-width="1.2" stroke-linejoin="round"/>
              <path d="M55 28L60.2 32.3L53.6 34.4L55 28Z" fill="#FEF08A"/>
              <circle cx="53.6" cy="34.4" r="1.4" fill="#4F46E5"/>
              <path d="M68.2 11.9L73.4 16.2" stroke="rgba(255,255,255,.75)" stroke-width="1.4"/>
            </g>
            <!-- Küçük canlı parıltı -->
            <g class="cbn-nb-spark">
              <path d="M75 23L76.1 25.7L78.8 26.8L76.1 27.9L75 30.6L73.9 27.9L71.2 26.8L73.9 25.7L75 23Z" fill="#FBBF24"/>
            </g>
            <defs>
              <linearGradient id="cbnNbCover" x1="7" y1="13" x2="75" y2="54" gradientUnits="userSpaceOnUse">
                <stop stop-color="#4F46E5"/>
                <stop offset="0.55" stop-color="#8B5CF6"/>
                <stop offset="1" stop-color="#EC4899"/>
              </linearGradient>
              <linearGradient id="cbnPenGrad" x1="55" y1="30" x2="76" y2="9" gradientUnits="userSpaceOnUse">
                <stop stop-color="#F59E0B"/>
                <stop offset="1" stop-color="#F43F5E"/>
              </linearGradient>
            </defs>
          </svg>
          <span class="cbn-typer-dots"><i></i><i></i><i></i></span>
        </div>
      </div>`;

    const ensureEl = () => {
      const m = info();
      if (!el || !el.isConnected) {
        el = document.createElement('div');
        el.className = 'cbn-typer';
        el.setAttribute('aria-hidden', 'true');
        document.body.appendChild(el);
        curMid = null;
      }
      if (curMid !== m.id) {
        curMid = m.id;
        el.innerHTML = markup(m);
      }
      return el;
    };

    const hide = () => {
      clearTimeout(hideT);
      hideT = null;
      if (el) el.classList.remove('show', 'stroke');
    };

    const ping = () => {
      if (!document.body.classList.contains('cbn-mode')) return hide();
      const box = ensureEl();
      box.classList.add('show');
      box.classList.remove('stroke');
      void box.offsetWidth;
      box.classList.add('stroke');
      clearTimeout(pulseT);
      pulseT = setTimeout(() => { if (el) el.classList.remove('stroke'); }, 220);
      clearTimeout(hideT);
      hideT = setTimeout(hide, 1450);
    };

    const onInput = e => { if (isEditable(e.target)) ping(); };
    const onKey = e => {
      if (!isEditable(e.target)) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key && (e.key.length === 1 || e.key === 'Backspace' || e.key === 'Enter')) ping();
    };
    const onBlur = e => {
      if (isEditable(e.target)) {
        clearTimeout(hideT);
        hideT = setTimeout(hide, 260);
      }
    };

    return {
      ensure() {
        if (bound) return;
        bound = true;
        document.addEventListener('input', onInput, true);
        document.addEventListener('keydown', onKey, true);
        document.addEventListener('focusout', onBlur, true);
        addEventListener('hashchange', hide);
      },
      sync() {
        if (el && el.isConnected) {
          curMid = null;
          ensureEl();
        }
      },
      hide
    };
  })();

  tracker();
  writer.ensure();

  CBN.profile = {
    MASCOTS,
    svg: renderMascot,
    render: renderMascot,
    mine,
    name,
    currentId,
    info,
    bindTilt,
    ensureCursorTracker: tracker,
    syncWriter: writer.sync,
    selectMascot,
    wizard,
    has: () => !!(prof() && validId(prof().mascot))
  };
})();
