"use strict";
/* =====================================================================
   BABA. merkez sayfaları: KEŞFET · HAYAT · SOSYAL · İŞ
   Yalnızca görünüm: eski rotalar ve kayıtlı veriler aynen kalır.
   Her merkezin kendi kimliği var (awwwards Sites of the Day ve büyük markaların dilinden esinlenildi):
   - KEŞFET  → OpenAI: kırık beyaz, yumuşak aurora gradyanı, editoryal tipografi
   - HAYAT   → Apple: siyah sahne, gün batımı gradyanlı dev başlık, ürün sahnesi gibi bento
   - SOSYAL  → sıcak editoryal tipografi ve iki bağlantılı renkli panel
   - İŞ      → Mercedes: siyah-gümüş, ışık süzmesi, ince çizgiler ve hassas grid
   Logo ya da marka görseli kullanılmaz; tamamı bu uygulamaya özgü CSS/SVG.
   ===================================================================== */
const BABAGroups = (() => {
  const tr = (a, b) => I18N.lang === 'en' ? b : a;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } };

  const groups = {
    kesfet: { theme: 'kesfet', title: 'KEŞFET.', eyebrow: ['Merak et, oku, izle', 'Wonder, read, watch'], subtitle: ['Haberler, kişisel akış ve medya bir arada.', 'News, personal feed and media in one place.'],
      items: [['gundem', 'GÜNDEM.', ['Haber kaynakları, ilgi alanları ve sonra oku listesi', 'News sources, topics and a read-later list'], 'news'], ['akis', 'AKIŞ.', ['Kendi paylaşımların ve notların', 'Your own posts and notes'], 'feed'], ['play', 'PLAY.', ['Dizi, film, müzik ve podcast rafın', 'Your shelf of shows, films, music and podcasts'], 'play']] },
    hayat: { theme: 'hayat', title: 'HAYAT.', eyebrow: ['Yolculuklar · Kareler · Anılar', 'Journeys · Frames · Memories'], subtitle: ['Yolculuklar ve fotoğraflar tek yerde.', 'Travel and photography in one place.'],
      items: [['seyahat', 'SEYAHAT.', ['Antalya’dan en ucuz uçuşlar, rezervasyon ve 3D dünya', 'Cheapest flights from Antalya, bookings and a 3D globe'], 'travel'], ['foto', 'FOTOĞRAF.', ['Günün fotoğrafçısı ve 3D sokak galerisi', 'Photographer of the day and a 3D street gallery'], 'photo']] },
    sosyal: { theme: 'sosyal', title: 'SOSYAL.',
      items: [
        ['msn', 'Messenger.', ['Ailenle ve arkadaşlarınla konuş, grup sohbetlerini aç ve titreşim gönder.', 'Catch up with family and friends, open group chats and send nudges.'], ['Mesajlaşma', 'Messaging']],
        ['dost', 'DOST.', ['Psikoloji yazılarını keşfet veya kısa bir nefes molası ver.', 'Explore psychology articles or take a short breathing break.'], ['Okuma ve nefes', 'Reading and breathing']]
      ] },
    ismerkez: { theme: 'is', title: 'İŞ.', eyebrow: ['Hassasiyet · Düzen · Odak', 'Precision · Order · Focus'], subtitle: ['İş bağlantıları ve CBN iş araçları.', 'Work links and CBN work tools.'],
      items: [['is', 'İŞ MERKEZİ.', ['DSAn bağlantıları, hatırlatmalar ve takvim', 'DSAn links, reminders and calendar'], 'dial'], ['cbn/work', 'CBN İŞ ARAÇLARI.', ['Projeler, görevler ve iş alanı', 'Projects, tasks and the work space'], 'board']] }
  };

  /* ---------- kartların illüstrasyonları (özgün SVG/CSS) ---------- */
  const ART = {
    news: () => `<div class="hb-art hb-news" aria-hidden="true"><i></i><i></i><i></i><b></b><b></b><b></b><b></b><b></b><b></b></div>`,
    feed: () => `<div class="hb-art hb-feed" aria-hidden="true"><span></span><span></span><span></span></div>`,
    play: () => `<div class="hb-art hb-play" aria-hidden="true"><em>▶</em><div>${Array.from({ length: 22 }, (_, i) => `<i style="--i:${i}"></i>`).join('')}</div></div>`,
    travel: () => `<svg class="hb-art hb-travel" viewBox="0 0 400 220" aria-hidden="true"><defs><radialGradient id="hbG" cx=".5" cy=".55" r=".6"><stop offset="0" stop-color="#1b2a55"/><stop offset="1" stop-color="#05070f"/></radialGradient><linearGradient id="hbArc" x1="0" x2="1"><stop offset="0" stop-color="#ff9a3c"/><stop offset="1" stop-color="#ff2d6f"/></linearGradient></defs>
      <circle cx="200" cy="250" r="190" fill="url(#hbG)"/>${Array.from({ length: 90 }, (_, i) => { const a = i * 2.4, r = 30 + (i * 37) % 160, x = 200 + Math.cos(a) * r, y = 250 - Math.abs(Math.sin(a) * r * .6); return y < 228 ? `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="1.4" fill="#8fb4ff" opacity="${(.25 + (i % 5) / 8).toFixed(2)}"/>` : ''; }).join('')}
      <path class="hb-arc" d="M70 170 Q 200 20 330 150" fill="none" stroke="url(#hbArc)" stroke-width="3" stroke-linecap="round"/><circle cx="70" cy="170" r="5" fill="#ff9a3c"/><circle cx="330" cy="150" r="5" fill="#ff2d6f"/>
      <g class="hb-plane"><path d="M-9 0 L9 0 M0 -7 L4 0 L0 7" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round"/></g>
      <text x="62" y="196" fill="#ffb27a" font-size="13" font-weight="700" font-family="system-ui">AYT</text><text x="318" y="176" fill="#ff7aa5" font-size="13" font-weight="700" font-family="system-ui">EDI</text></svg>`,
    photo: () => `<div class="hb-art hb-photo" aria-hidden="true"><span class="p1"></span><span class="p2"></span><span class="p3"></span><span class="p4"></span></div>`,
    dial: () => `<svg class="hb-art hb-dial" viewBox="0 0 220 220" aria-hidden="true"><defs><linearGradient id="hbSil" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4f6f8"/><stop offset=".5" stop-color="#8a9099"/><stop offset="1" stop-color="#e6e9ec"/></linearGradient></defs>
      <circle cx="110" cy="110" r="96" fill="none" stroke="url(#hbSil)" stroke-width="1.5"/><circle cx="110" cy="110" r="78" fill="none" stroke="#2a2d33" stroke-width="1"/>
      ${Array.from({ length: 60 }, (_, i) => { const a = i / 60 * Math.PI * 2, r1 = i % 5 ? 88 : 82, x1 = 110 + Math.cos(a) * r1, y1 = 110 + Math.sin(a) * r1, x2 = 110 + Math.cos(a) * 94, y2 = 110 + Math.sin(a) * 94; return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${i % 5 ? '#4a4f57' : '#d9dde2'}" stroke-width="${i % 5 ? 1 : 2}"/>`; }).join('')}
      <g class="hb-hand"><line x1="110" y1="110" x2="110" y2="36" stroke="url(#hbSil)" stroke-width="2.5" stroke-linecap="round"/></g><g class="hb-hand2"><line x1="110" y1="110" x2="160" y2="110" stroke="#c9ced4" stroke-width="4" stroke-linecap="round"/></g><circle cx="110" cy="110" r="6" fill="url(#hbSil)"/></svg>`,
    board: () => `<div class="hb-art hb-board" aria-hidden="true">${[[3, 'a'], [2, 'b'], [4, 'c']].map(([n, c]) => `<div class="${c}">${Array.from({ length: n }, (_, i) => `<i style="--i:${i}"></i>`).join('')}</div>`).join('')}</div>`
  };

  /* ---------- canlı küçük bilgiler (yalnızca bu cihazdaki veriler) ---------- */
  function live(route) {
    try {
      if (route === 'seyahat') { const t = lsGet('trips', null); if (Array.isArray(t)) { const c = new Set(t.map(x => x.country).filter(Boolean)); return tr(`${t.length} şehir · ${c.size} ülke`, `${t.length} cities · ${c.size} countries`); } return tr('Gezilerim · 3D dünya', 'My travels · 3D globe'); }
      if (route === 'msn') { const b = document.querySelector('.nav a[data-r=msn] .ms-nb'); return b && b.textContent ? tr(`${b.textContent} okunmamış`, `${b.textContent} unread`) : ''; }
      if (route === 'dost') return tr('12 yazı · 1–5 dk nefes', '12 articles · 1–5 min breathing');
      if (route === 'foto') return tr('24 usta fotoğrafçı', '24 master photographers');
      if (route === 'gundem') return new Intl.DateTimeFormat(I18N.locale, { day: 'numeric', month: 'long', weekday: 'long' }).format(new Date());
      if (route === 'is') { const d = new Date(), j = new Date(d.getFullYear(), 0, 1), w = Math.ceil(((d - j) / 864e5 + j.getDay() + 1) / 7); return tr(`${w}. hafta`, `Week ${w}`); }
    } catch (e) {}
    return '';
  }

  const categoryName = label => label.toLocaleUpperCase('tr-TR').replace(/\.*$/, '.');
  /* Hayat: elde boyanmış çini hissi veren özgün üç kemerli pano */
  function tiles() {
    const leaf = (x, y, a, c) => `<ellipse cx="${x}" cy="${y}" rx="11" ry="4.5" fill="${c}" transform="rotate(${a} ${x} ${y})"/>`;
    const vine = flip => `<g transform="${flip ? 'translate(240 0) scale(-1 1)' : ''}"><path d="M22 330C14 250 46 210 26 150S40 60 100 34" fill="none" stroke="#7d8f3c" stroke-width="3"/>${[[24, 290, -40], [34, 262, 35], [37, 222, -30], [28, 176, 40], [27, 132, -50], [38, 100, 20], [60, 64, -25], [82, 46, 30]].map(([x, y, a], i) => leaf(x, y, a, i % 2 ? '#8fa64a' : '#3f6b3a')).join('')}<g fill="#d9822b"><circle cx="40" cy="244" r="5"/><circle cx="30" cy="116" r="6"/><circle cx="70" cy="52" r="4"/></g></g>`;
    const panel = (i, scene) => `<svg class="hy-tile" style="--i:${i}" viewBox="0 0 240 340"><defs><clipPath id="hyC${i}"><path d="M18 330V120C18 55 70 18 120 18s102 37 102 102v210Z"/></clipPath><pattern id="hyG${i}" width="30" height="30" patternUnits="userSpaceOnUse"><path d="M30 0H0V30" fill="none" stroke="#fff" stroke-opacity=".45"/></pattern></defs>
      <rect width="240" height="340" fill="#f1e8cf"/><g clip-path="url(#hyC${i})">${scene}</g><path d="M18 330V120C18 55 70 18 120 18s102 37 102 102v210Z" fill="none" stroke="#9c3d22" stroke-width="5"/>${vine(false)}${vine(true)}<rect width="240" height="340" fill="url(#hyG${i})"/><rect x="3" y="3" width="234" height="334" fill="none" stroke="#2f5233" stroke-width="6"/></svg>`;
    const sky = '<rect width="240" height="340" fill="#bfdbe6"/><circle cx="160" cy="100" r="30" fill="#f6d58a"/>';
    return `<div class="hy-tiles" aria-hidden="true">${panel(0, sky + '<path d="M0 220 70 130l45 55 40-45 85 90v110H0Z" fill="#7f9a8c"/><rect y="230" width="240" height="110" fill="#4f8ea6"/><path d="M70 262h100l-18 22H88Z" fill="#9c3d22"/><path d="M118 258V170l46 80Z" fill="#fbf6e6"/>')}${panel(1, '<rect width="240" height="340" fill="#f6efd9"/><circle cx="120" cy="170" r="62" fill="none" stroke="#d9822b" stroke-width="4"/><text x="120" y="204" text-anchor="middle" font-family="Cormorant Garamond,serif" font-style="italic" font-size="100" fill="#9c3d22">H</text>')}${panel(2, sky + '<path d="M0 250q60-60 130-20t110-10v120H0Z" fill="#8fa64a"/><path d="M0 285q80-40 240 5v50H0Z" fill="#3f6b3a"/><g fill="none" stroke="#1a2e18" stroke-width="3" stroke-linecap="round"><path d="M60 90q10-10 20 0 10-10 20 0M100 130q8-8 16 0 8-8 16 0"/></g>')}</div>`;
  }

  function heroArt(theme) {
    if (theme === 'hayat') return '';
    return `<div class="hb-precision" aria-hidden="true"><i></i></div>`;
  }

  function openSocial(host, group) {
    host.innerHTML = `<section class="bb-group-page social-lobby" aria-labelledby="social-title">
      <div class="social-intro-wipe" aria-hidden="true">
        <span class="social-wipe-word">BABA<span>.</span></span>
      </div>
      <div class="social-shell">
        <div class="social-top">
          <a href="#"><span aria-hidden="true">←</span> ${tr('Ana sayfa', 'Home')}</a>
          <span>BABA. / ${tr('SOSYAL', 'SOCIAL')}</span>
        </div>
        <header class="social-hero">
          <div class="social-intro">
            <p class="social-kicker">${tr('Mesajlaşma ve iyi oluş', 'Messaging and wellbeing')}</p>
            <h1 id="social-title">
              <span class="social-title-line"><span>${tr('Bağ kur.', 'Connect.')}</span></span>
              <span class="social-title-line"><em>${tr('Nefes al.', 'Breathe.')}</em></span>
            </h1>
            <p class="social-summary">${tr('Sevdiklerinle konuşmak ya da kendine kısa bir mola vermek için.', 'A place to catch up with loved ones or take a moment for yourself.')}</p>
          </div>
          <div class="social-stage" aria-hidden="true">
            <div class="social-deck">
              <div class="social-poster social-poster--chat">
                <div class="social-poster-paper">
                  <span class="social-poster-label">MESSENGER.</span>
                  <span class="social-bubble">${tr('Bir kahve?', 'Coffee?')}</span>
                  <span class="social-bubble">${tr('Olur!', 'Of course!')}</span>
                </div>
              </div>
              <div class="social-poster social-poster--breath">
                <div class="social-poster-paper">
                  <span class="social-poster-label">DOST.</span>
                  <span class="social-poster-rings"></span>
                  <span class="social-poster-note">${tr('Kısa bir mola', 'A short break')}</span>
                </div>
              </div>
            </div>
          </div>
        </header>
        <nav class="bb-group-grid social-entries" aria-label="${tr('Sosyal bölümler', 'Social sections')}">
          ${group.items.map(([route, label, description, kind]) => {
            const detail = live(route);
            return `<a class="bb-group-card social-entry social-entry--${route}" href="#${route}">
              <span class="social-kicker social-kind">${esc(tr(...kind))}</span>
              <h2>${esc(categoryName(label))}</h2>
              <p>${esc(tr(...description))}</p>
              ${detail ? `<span class="social-meta">${esc(detail)}</span>` : ''}
              <span class="social-arrow" aria-hidden="true">↗</span>
            </a>`;
          }).join('')}
        </nav>
      </div>
    </section>`;
  }

  function openExplore(host, group) {
    const actions = {
      gundem: ['Haberleri oku', 'Read the news'],
      akis: ['Akışı aç', 'Open the feed'],
      play: ['Medya rafını aç', 'Open the media shelf']
    };
    host.innerHTML = `<section class="bb-group-page explore-lobby" aria-labelledby="explore-title">
      <header class="explore-hero">
        <div class="explore-photo" aria-hidden="true"></div>
        <div class="explore-intro">
          <a class="explore-back" href="#"><span aria-hidden="true">←</span> ${tr('Ana sayfa', 'Home')}</a>
          <h1 id="explore-title"><span>${tr('KEŞFET.', 'EXPLORE.')}</span></h1>
          <p>${tr('Gündemi takip et, kendi akışını oluştur, izlemek ve dinlemek istediklerini biriktir.', 'Follow the news, build your own feed and save what you want to watch or listen to.')}</p>
          <button class="explore-jump" type="button">${tr('Bölümleri gör', 'Browse sections')} <span aria-hidden="true">↓</span></button>
        </div>
      </header>
      <nav class="bb-group-grid explore-grid" aria-label="${tr('Keşfet bölümleri', 'Explore sections')}" tabindex="-1">
        ${group.items.map(([route, title, description, art]) => `<a class="bb-group-card explore-card explore-card--${route}" href="#${route}">
          <div class="explore-card-art" aria-hidden="true"><div class="explore-card-turn">
            <div class="explore-card-front">${ART[art]()}</div>
            <div class="explore-card-rear">${esc(tr(...actions[route]))} <span>↗</span></div>
          </div></div>
          <div class="explore-card-info"><h2>${esc(categoryName(title))}</h2><span aria-hidden="true">↗</span><p>${esc(tr(...description))}</p></div>
        </a>`).join('')}
      </nav>
    </section>`;
    const grid = host.querySelector('.explore-grid');
    host.querySelector('.explore-jump').onclick = () => {
      grid.focus({ preventScroll: true });
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      grid.scrollIntoView({ behavior: reducedMotion ? 'instant' : 'smooth', block: 'start' });
    };
  }

  function open(host, id) {
    const g = groups[id]; if (!g) return;
    if (id === 'kesfet') return openExplore(host, g);
    if (id === 'sosyal') return openSocial(host, g);
    const letters = [...g.title].map((ch, i) => `<span style="--d:${i * 55}ms">${ch === ' ' ? '&nbsp;' : esc(ch)}</span>`).join('');
    host.innerHTML = `<section class="bb-group-page hb hb-${g.theme}">
      <header class="hb-hero">${heroArt(g.theme)}
        <div class="hb-hero-in"><a class="bb-group-back" href="#">← ${tr('Ana sayfa', 'Home')}</a>
          <p class="eyebrow hb-eye">BABA. / ${esc(g.title)} <span>${esc(tr(...g.eyebrow))}</span></p>
          <h1 aria-label="${esc(g.title)}"><span class="hb-split" aria-hidden="true">${letters}</span></h1>
          <p class="bb-group-sub">${esc(tr(...g.subtitle))}</p>
          <nav class="hb-jump" aria-label="${tr('Bölümler', 'Sections')}">${g.items.map(([r, l]) => `<a href="#${r}">${esc(categoryName(l))}</a>`).join('')}</nav>
        </div>
        <span class="hb-scroll" aria-hidden="true">${tr('Kaydır', 'Scroll')}<i></i></span>
      </header>
      <div class="bb-group-grid hb-bento n${g.items.length}">${g.items.map(([route, label, desc, art], i) => `<a class="bb-group-card hb-card" href="#${route}" style="--i:${i}">
          <div class="hb-card-art">${ART[art]()}</div>
          <div class="hb-card-txt"><span class="bb-group-number">0${i + 1}</span><h2>${esc(categoryName(label))}</h2><p>${esc(tr(...desc))}</p>${live(route) ? `<small class="hb-live">${esc(live(route))}</small>` : ''}</div>
          <span class="hb-go" aria-hidden="true">↗</span></a>`).join('')}</div>
      <footer class="hb-foot"><p class="bb-group-hint">${tr('Eski kategori bağlantıları çalışmaya devam eder.', 'Existing category links continue to work.')}</p></footer>
    </section>`;
    if (g.theme === 'hayat') {
      if (!document.getElementById('hyFonts')) { const l = document.createElement('link'); l.id = 'hyFonts'; l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,600;1,400&family=Montserrat:wght@400;600&display=swap'; document.head.appendChild(l); }
      host.querySelector('.hb-hero').insertAdjacentHTML('beforeend', tiles());
    }
    // imleç ışığı (spotlight) ve görünür olunca yükselen kartlar
    host.querySelectorAll('.hb-card').forEach(c => c.addEventListener('pointermove', e => { const r = c.getBoundingClientRect(); c.style.setProperty('--mx', (e.clientX - r.left) + 'px'); c.style.setProperty('--my', (e.clientY - r.top) + 'px'); }));
    const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(x => { if (x.isIntersecting) { x.target.classList.add('in'); io.unobserve(x.target); } }), { threshold: .15 }) : null;
    host.querySelectorAll('.hb-card').forEach(c => io ? io.observe(c) : c.classList.add('in'));
    requestAnimationFrame(() => host.querySelector('.hb') && host.querySelector('.hb').classList.add('ready'));
  }

  function injectCbn() {
    const r = location.hash.slice(1);
    if (r !== 'cbn' && !r.startsWith('cbn/')) return;
    const el = document.getElementById('cbnRoot'); if (!el || el.querySelector('.bb-cbn-shortcuts')) return;
    const box = document.createElement('nav'); box.className = 'bb-cbn-shortcuts'; box.setAttribute('aria-label', tr('CBN bağlantıları', 'CBN shortcuts'));
    box.innerHTML = '<a href="#today">' + tr('BUGÜN. / Bildirimler', 'TODAY / Notifications') + '</a><a href="#lab">' + tr('AI ARAÇLARI (LAB.)', 'AI TOOLS (LAB.)') + '</a><a href="zen/">' + tr('ZEN. / Sakin sahneler', 'ZEN. / Calm scenes') + '</a><a href="#cbn/work">' + tr('İŞ ARAÇLARI', 'WORK TOOLS') + '</a>';
    el.prepend(box);
  }
  function injectWork() {
    if (location.hash !== '#is') return; const el = document.getElementById('isRoot'); if (!el || el.querySelector('.bb-work-shortcut')) return;
    const a = document.createElement('a'); a.className = 'bb-work-shortcut'; a.href = '#cbn/work'; a.textContent = tr('CBN İş Araçlarını Aç ↗', 'Open CBN Work Tools ↗'); el.prepend(a);
  }
  function refresh() {
    const r = location.hash.slice(1);
    document.body.classList.toggle('hb-mode', ['kesfet', 'hayat', 'sosyal', 'ismerkez', 'today'].includes(r));
    injectCbn(); injectWork();
  }
  return { open, refresh, groups };
})();
