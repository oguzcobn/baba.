'use strict';
/* ==== Yaşayan Şehir (CSEHIR): alışveriş yapanlar, sahilde koşanlar ve balıkçılar,
   trafik kazaları, polis müdahalesi ve 112 ambulans + sedyeli kurtarma ==== */
const CSEHIR = (() => {
  const PI = Math.PI, TAU = PI * 2;
  const angD = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
  const dist2 = (ax, az, bx, bz) => (ax - bx) * (ax - bx) + (az - bz) * (az - bz);
  const syDeniz = () => (typeof SY0 !== 'undefined' ? SY0 : 0);

  /* ---- Ortak doku / malzeme yardımcıları ---- */
  const matCache = {};
  const mStd = (key, opts) => matCache[key] || (matCache[key] = SM_(opts));

  function mkTabelaTex(w, h, draw) {
    const t = cvs(w, h, draw);
    t.anisotropy = 4;
    return t;
  }

  /* ---- 3B Alışveriş eşyaları: poşet, bez/kraft çanta, pazar sepeti ---- */
  const propGeos = {};
  function propKur() {
    if (propGeos.ok) return;
    propGeos.ok = 1;
    // Poşet (pazar / market poşeti)
    propGeos.posetGov = new THREE.CylinderGeometry(.115, .145, .30, 8);
    propGeos.posetGov.scale(1.15, 1, .68);
    propGeos.posetGov.translate(0, -.21, 0);
    propGeos.posetSap = new THREE.TorusGeometry(.058, .011, 6, 12, PI);
    propGeos.posetSap.translate(0, -.065, 0);
    // Kraft / mağaza alışveriş çantası
    propGeos.cantaGov = new THREE.BoxGeometry(.29, .33, .13);
    propGeos.cantaGov.translate(0, -.22, 0);
    propGeos.cantaSap = new THREE.TorusGeometry(.055, .009, 6, 12, PI);
    propGeos.cantaSap.translate(0, -.055, 0);
    // Pazar sepeti (içi meyve/sebze dolu)
    propGeos.sepetGov = new THREE.CylinderGeometry(.16, .12, .22, 10);
    propGeos.sepetGov.translate(0, -.23, 0);
    propGeos.sepetSap = new THREE.TorusGeometry(.14, .013, 6, 14, PI);
    propGeos.sepetSap.translate(0, -.12, 0);
    propGeos.sebze = new THREE.SphereGeometry(.058, 7, 6);
    // Sağlık ekibi sırt/göğüs yelek rozeti (112)
    propGeos.yelek = new THREE.BoxGeometry(.34, .38, .24);
    propGeos.yelekSerit = new THREE.BoxGeometry(.355, .055, .255);
  }

  function mkAlisEsya(tur, renk) {
    propKur();
    const g = new THREE.Group();
    if (tur === 'poset') {
      const m = mStd('pos_' + renk, { color: renk, roughness: .52, metalness: .04 });
      const b = new THREE.Mesh(propGeos.posetGov, m);
      b.castShadow = true;
      const s1 = new THREE.Mesh(propGeos.posetSap, m);
      s1.position.z = .028;
      const s2 = new THREE.Mesh(propGeos.posetSap, m);
      s2.position.z = -.028;
      // İçeriden görünen taze ürünler
      const mU = mStd('urun_y', { color: '#458a38', roughness: .8 });
      const mM = mStd('urun_t', { color: '#e67e22', roughness: .7 });
      const u1 = new THREE.Mesh(propGeos.sebze, mU);
      u1.position.set(-.04, -.07, 0);
      const u2 = new THREE.Mesh(propGeos.sebze, mM);
      u2.position.set(.045, -.075, .01);
      g.add(b, s1, s2, u1, u2);
    } else if (tur === 'canta') {
      const m = mStd('cnt_' + renk, { color: renk, roughness: .78 });
      const mSap = mStd('cnt_sap', { color: '#2b2420', roughness: .7 });
      const b = new THREE.Mesh(propGeos.cantaGov, m);
      b.castShadow = true;
      const s1 = new THREE.Mesh(propGeos.cantaSap, mSap);
      s1.position.z = .045;
      const s2 = new THREE.Mesh(propGeos.cantaSap, mSap);
      s2.position.z = -.045;
      g.add(b, s1, s2);
    } else {
      const mSep = mStd('sepet_h', { color: '#b48344', roughness: .88 });
      const b = new THREE.Mesh(propGeos.sepetGov, mSep);
      b.castShadow = true;
      const sap = new THREE.Mesh(propGeos.sepetSap, mSep);
      const m1 = mStd('urun_y', { color: '#458a38', roughness: .8 });
      const m2 = mStd('urun_k', { color: '#c83428', roughness: .65 });
      const m3 = mStd('urun_t', { color: '#e67e22', roughness: .7 });
      const u1 = new THREE.Mesh(propGeos.sebze, m1); u1.position.set(-.055, -.11, .03);
      const u2 = new THREE.Mesh(propGeos.sebze, m2); u2.position.set(.05, -.11, -.02);
      const u3 = new THREE.Mesh(propGeos.sebze, m3); u3.position.set(0, -.10, -.045);
      g.add(b, sap, u1, u2, u3);
    }
    g.visible = false;
    scene.add(g);
    return g;
  }

  /* ---- 3B Olta + Misina + Şamandıra + Balıkçı Kovası ---- */
  function mkOltaTakimi() {
    const g = new THREE.Group();
    const mSap = mStd('olta_sap', { color: '#5c3c24', roughness: .82 });
    const mGov = mStd('olta_gov', { color: '#24292e', roughness: .42, metalness: .35 });
    const mUcu = mStd('olta_uc', { color: '#e85b2c', roughness: .45 });
    const mMak = mStd('olta_mak', { color: '#b9c2c8', roughness: .32, metalness: .72 });
    // Sap ve makara
    const sap = new THREE.Mesh(new THREE.CylinderGeometry(.016, .018, .45, 7), mSap);
    sap.rotation.x = -PI / 2; sap.position.z = -.08;
    const mak = new THREE.Mesh(new THREE.CylinderGeometry(.032, .032, .055, 10), mMak);
    mak.rotation.z = PI / 2; mak.position.set(0, -.045, -.22);
    // Uzun esnek kamış (3.3 m)
    const gov = new THREE.Mesh(new THREE.CylinderGeometry(.005, .014, 2.5, 6), mGov);
    gov.rotation.x = -PI / 2; gov.position.z = -1.52;
    const uc = new THREE.Mesh(new THREE.CylinderGeometry(.0025, .005, .95, 6), mUcu);
    uc.rotation.x = -PI / 2; uc.position.set(0, -.04, -3.22);
    uc.rotation.x = -PI / 2 + .09;
    g.add(sap, mak, gov, uc);
    g.visible = false;
    scene.add(g);

    // Misina (8 noktalı eğri çizgi)
    const linePos = new Float32Array(8 * 3);
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.BufferAttribute(linePos, 3));
    const lineMat = new THREE.LineBasicMaterial({ color: 0xdce8ef, transparent: true, opacity: .62 });
    const misina = new THREE.Line(lineGeo, lineMat);
    misina.frustumCulled = false;
    misina.visible = false;
    scene.add(misina);

    // Şamandıra (kırmızı-beyaz)
    const sam = new THREE.Group();
    const sUst = new THREE.Mesh(new THREE.SphereGeometry(.055, 8, 6), mStd('sam_k', { color: '#ef3224', roughness: .35 }));
    sUst.position.y = .025;
    const sAlt = new THREE.Mesh(new THREE.ConeGeometry(.045, .09, 8), mStd('sam_b', { color: '#f5f5f2', roughness: .4 }));
    sAlt.rotation.x = PI; sAlt.position.y = -.035;
    sam.add(sUst, sAlt);
    sam.visible = false;
    scene.add(sam);

    // Balıkçı kovası + yem kutusu
    const kova = new THREE.Group();
    const kGov = new THREE.Mesh(new THREE.CylinderGeometry(.17, .135, .30, 10), mStd('kova_m', { color: '#2b6b9c', roughness: .55 }));
    kGov.position.y = .15; kGov.castShadow = true;
    const kSu = new THREE.Mesh(new THREE.CircleGeometry(.155, 10), mStd('kova_s', { color: '#22536a', roughness: .2 }));
    kSu.rotation.x = -PI / 2; kSu.position.y = .26;
    const yem = new THREE.Mesh(new THREE.BoxGeometry(.22, .11, .14), mStd('kova_y', { color: '#d95432', roughness: .65 }));
    yem.position.set(.26, .055, .05); yem.castShadow = true;
    kova.add(kGov, kSu, yem);
    kova.visible = false;
    scene.add(kova);

    return { g, misina, linePos, lineGeo, sam, kova };
  }

  /* ---- 112 Sağlık Görevlisi Yelek Eklentisi ---- */
  function mkSaglikYelek() {
    propKur();
    const g = new THREE.Group();
    const mAna = mStd('sag_y', { color: '#d82b2b', roughness: .55 });
    const mRef = mStd('sag_r', { color: '#eef4f8', emissive: '#667788', emissiveIntensity: .35, roughness: .3 });
    const mHil = mStd('sag_h', { color: '#ffffff', roughness: .4 });
    const v = new THREE.Mesh(propGeos.yelek, mAna);
    const s1 = new THREE.Mesh(propGeos.yelekSerit, mRef); s1.position.y = -.09;
    const s2 = new THREE.Mesh(propGeos.yelekSerit, mRef); s2.position.y = .09;
    const h1 = new THREE.Mesh(new THREE.BoxGeometry(.11, .035, .02), mHil); h1.position.set(0, 0, .13);
    const h2 = new THREE.Mesh(new THREE.BoxGeometry(.035, .11, .02), mHil); h2.position.set(0, 0, .13);
    g.add(v, s1, s2, h1, h2);
    g.visible = false;
    scene.add(g);
    return g;
  }

  /* ---- 3B Acil Durum Araçları, Kaza Araçları, Sedye, Koniler ---- */
  function mkTeker(r = .34, w = .22) {
    const g = new THREE.Group();
    const lastik = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 14), mStd('tk_l', { color: '#17181b', roughness: .88 }));
    lastik.rotation.z = PI / 2; lastik.castShadow = true;
    const jant = new THREE.Mesh(new THREE.CylinderGeometry(r * .58, r * .58, w + .02, 10), mStd('tk_j', { color: '#cfd4d8', roughness: .3, metalness: .72 }));
    jant.rotation.z = PI / 2;
    const ciz = new THREE.Mesh(new THREE.BoxGeometry(w + .03, r * .85, .05), mStd('tk_c', { color: '#4c5258', roughness: .4, metalness: .6 }));
    g.add(lastik, jant, ciz);
    return g;
  }

  function mkGlowSprite(hex, scale = 2.6) {
    const t = cvs(64, 64, g => {
      const a = g.createRadialGradient(32, 32, 2, 32, 32, 31);
      a.addColorStop(0, '#ffffff');
      a.addColorStop(.32, hex);
      a.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = a; g.fillRect(0, 0, 64, 64);
    });
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: t, transparent: true, opacity: .88, depthWrite: false, blending: THREE.AdditiveBlending
    }));
    sp.scale.set(scale, scale, 1);
    return sp;
  }

  function mkKazaArac(renk, ezikYon) {
    const g = new THREE.Group();
    const mGov = SM_({ color: renk, roughness: .32, metalness: .42 });
    const mCam = mStd('ar_cam', { color: '#18242c', roughness: .12, metalness: .55 });
    const mTam = mStd('ar_tam', { color: '#222428', roughness: .72 });
    const mFar = SM_({ color: '#fff4d4', emissive: '#ffdf9a', emissiveIntensity: 1.2 });
    const mStop = SM_({ color: '#b81d18', emissive: '#ff281c', emissiveIntensity: 1.1 });
    const mDort = SM_({ color: '#ff9c14', emissive: '#ff8800', emissiveIntensity: 0 });

    // Ana gövde
    const alt = new THREE.Mesh(new THREE.BoxGeometry(1.82, .62, 4.35), mGov);
    alt.position.set(0, .62, 0); alt.castShadow = alt.receiveShadow = true;
    const kab = new THREE.Mesh(new THREE.BoxGeometry(1.62, .56, 2.15), mGov);
    kab.position.set(0, 1.16, .18); kab.castShadow = true;
    const camOn = new THREE.Mesh(new THREE.BoxGeometry(1.52, .44, 2.22), mCam);
    camOn.position.set(0, 1.15, .18);
    const camYan = new THREE.Mesh(new THREE.BoxGeometry(1.66, .42, 1.85), mCam);
    camYan.position.set(0, 1.15, .18);
    // Çarpışmadan hafif kalkık kaput
    const kaput = new THREE.Mesh(new THREE.BoxGeometry(1.66, .08, 1.25), mGov);
    kaput.position.set(0, .96, -1.42);
    kaput.rotation.x = -.16;
    kaput.rotation.z = ezikYon * .05;
    // Tamponlar
    const tOn = new THREE.Mesh(new THREE.BoxGeometry(1.84, .26, .22), mTam);
    tOn.position.set(ezikYon * .05, .36, -2.18); tOn.rotation.y = ezikYon * .07;
    const tArk = new THREE.Mesh(new THREE.BoxGeometry(1.84, .26, .20), mTam);
    tArk.position.set(0, .36, 2.16);
    // Farlar, stoplar ve dörtlü flaşörler
    const f1 = new THREE.Mesh(new THREE.BoxGeometry(.34, .16, .08), mFar); f1.position.set(-.62, .68, -2.17);
    const f2 = new THREE.Mesh(new THREE.BoxGeometry(.34, .16, .08), mFar); f2.position.set(.62, .68, -2.17);
    const s1 = new THREE.Mesh(new THREE.BoxGeometry(.36, .16, .08), mStop); s1.position.set(-.62, .68, 2.17);
    const s2 = new THREE.Mesh(new THREE.BoxGeometry(.36, .16, .08), mStop); s2.position.set(.62, .68, 2.17);
    const d1 = new THREE.Mesh(new THREE.BoxGeometry(.18, .15, .10), mDort); d1.position.set(-.84, .68, -2.14);
    const d2 = new THREE.Mesh(new THREE.BoxGeometry(.18, .15, .10), mDort); d2.position.set(.84, .68, -2.14);
    const d3 = new THREE.Mesh(new THREE.BoxGeometry(.18, .15, .10), mDort); d3.position.set(-.84, .68, 2.14);
    const d4 = new THREE.Mesh(new THREE.BoxGeometry(.18, .15, .10), mDort); d4.position.set(.84, .68, 2.14);

    g.add(alt, kab, camOn, camYan, kaput, tOn, tArk, f1, f2, s1, s2, d1, d2, d3, d4);
    for (const sx of [-.86, .86]) for (const sz of [-1.32, 1.32]) {
      const tk = mkTeker(.33, .21);
      tk.position.set(sx, .33, sz);
      g.add(tk);
    }
    g.visible = false;
    scene.add(g);
    return { g, mDort };
  }

  function mkPolisAraci() {
    const g = new THREE.Group();
    const mBeyaz = SM_({ color: '#f3f5f8', roughness: .28, metalness: .22 });
    const mLaci = SM_({ color: '#103568', roughness: .32, metalness: .28 });
    const mCam = mStd('ar_cam', { color: '#18242c', roughness: .12, metalness: .55 });
    const mTam = mStd('ar_tam', { color: '#1f2329', roughness: .72 });
    const mFar = SM_({ color: '#fff8e2', emissive: '#ffe9b2', emissiveIntensity: 1.8 });
    const mStop = SM_({ color: '#c41e18', emissive: '#ff2b1c', emissiveIntensity: 1.2 });

    const alt = new THREE.Mesh(new THREE.BoxGeometry(1.86, .64, 4.55), mBeyaz);
    alt.position.set(0, .64, 0); alt.castShadow = alt.receiveShadow = true;
    const kusak = new THREE.Mesh(new THREE.BoxGeometry(1.88, .24, 4.52), mLaci);
    kusak.position.set(0, .54, 0);
    const kaputM = new THREE.Mesh(new THREE.BoxGeometry(1.56, .04, 1.32), mLaci);
    kaputM.position.set(0, .97, -1.52);
    const kab = new THREE.Mesh(new THREE.BoxGeometry(1.66, .58, 2.24), mBeyaz);
    kab.position.set(0, 1.22, .14); kab.castShadow = true;
    const cam1 = new THREE.Mesh(new THREE.BoxGeometry(1.56, .45, 2.30), mCam); cam1.position.set(0, 1.20, .14);
    const cam2 = new THREE.Mesh(new THREE.BoxGeometry(1.70, .43, 1.92), mCam); cam2.position.set(0, 1.20, .14);
    const tOn = new THREE.Mesh(new THREE.BoxGeometry(1.88, .26, .20), mTam); tOn.position.set(0, .35, -2.28);
    const tArk = new THREE.Mesh(new THREE.BoxGeometry(1.88, .26, .20), mTam); tArk.position.set(0, .35, 2.28);

    // Yan POLİS 155 yazısı
    const pTex = mkTabelaTex(512, 128, c => {
      c.fillStyle = '#103568'; c.fillRect(0, 0, 512, 128);
      c.fillStyle = '#f5f8fc'; c.fillRect(0, 0, 512, 16); c.fillRect(0, 112, 512, 16);
      c.fillStyle = '#ffffff'; c.font = '900 72px Arial,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('POLİS  155', 256, 66);
    });
    const mPolYaz = SM_({ map: pTex, roughness: .4 });
    const ySol = new THREE.Mesh(new THREE.PlaneGeometry(2.1, .34), mPolYaz);
    ySol.position.set(-.945, .64, .1); ySol.rotation.y = -PI / 2;
    const ySag = new THREE.Mesh(new THREE.PlaneGeometry(2.1, .34), mPolYaz);
    ySag.position.set(.945, .64, .1); ySag.rotation.y = PI / 2;

    // Tepe çakar lambası (kırmızı / mavi)
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.18, .10, .24), mTam);
    bar.position.set(0, 1.56, .08);
    const mK = SM_({ color: '#ff2b2b', emissive: '#ff1818', emissiveIntensity: 0 });
    const mM = SM_({ color: '#2b82ff', emissive: '#1a75ff', emissiveIntensity: 0 });
    const lK = new THREE.Mesh(new THREE.BoxGeometry(.48, .13, .22), mK); lK.position.set(-.32, 1.60, .08);
    const lM = new THREE.Mesh(new THREE.BoxGeometry(.48, .13, .22), mM); lM.position.set(.32, 1.60, .08);
    const spK = mkGlowSprite('#ff2222', 2.4); spK.position.set(-.32, 1.68, .08);
    const spM = mkGlowSprite('#2488ff', 2.4); spM.position.set(.32, 1.68, .08);

    const f1 = new THREE.Mesh(new THREE.BoxGeometry(.36, .16, .08), mFar); f1.position.set(-.64, .70, -2.28);
    const f2 = new THREE.Mesh(new THREE.BoxGeometry(.36, .16, .08), mFar); f2.position.set(.64, .70, -2.28);
    const s1 = new THREE.Mesh(new THREE.BoxGeometry(.38, .16, .08), mStop); s1.position.set(-.64, .70, 2.28);
    const s2 = new THREE.Mesh(new THREE.BoxGeometry(.38, .16, .08), mStop); s2.position.set(.64, .70, 2.28);

    g.add(alt, kusak, kaputM, kab, cam1, cam2, tOn, tArk, ySol, ySag, bar, lK, lM, spK, spM, f1, f2, s1, s2);
    const tekerler = [];
    for (const sx of [-.89, .89]) for (const sz of [-1.42, 1.38]) {
      const tk = mkTeker(.34, .22);
      tk.position.set(sx, .34, sz);
      g.add(tk); tekerler.push(tk);
    }
    g.visible = false;
    scene.add(g);
    return { g, mK, mM, spK, spM, tekerler };
  }

  function mkAmbulans() {
    const g = new THREE.Group();
    const mBeyaz = SM_({ color: '#f7f8fa', roughness: .30, metalness: .16 });
    const mKirm = SM_({ color: '#d91f26', roughness: .36, metalness: .18 });
    const mIc = SM_({ color: '#dce4ea', roughness: .75 });
    const mZem = SM_({ color: '#58646e', roughness: .82 });
    const mCam = mStd('ar_cam', { color: '#18242c', roughness: .12, metalness: .55 });
    const mTam = mStd('ar_tam', { color: '#1f2329', roughness: .72 });
    const mFar = SM_({ color: '#fff8e2', emissive: '#ffe9b2', emissiveIntensity: 2.0 });
    const mStop = SM_({ color: '#c41e18', emissive: '#ff2b1c', emissiveIntensity: 1.4 });
    const mIcIsik = SM_({ color: '#fff8e8', emissive: '#fff4d4', emissiveIntensity: 1.6 });

    // Ön sürücü kabini ve burun (z = -2.8 .. -0.9)
    const burun = new THREE.Mesh(new THREE.BoxGeometry(2.06, .88, 1.22), mBeyaz);
    burun.position.set(0, .78, -2.18); burun.castShadow = true;
    const kabUst = new THREE.Mesh(new THREE.BoxGeometry(2.04, 1.22, 1.05), mBeyaz);
    kabUst.position.set(0, 1.68, -1.38); kabUst.castShadow = true;
    const onCam = new THREE.Mesh(new THREE.BoxGeometry(1.88, .72, .12), mCam);
    onCam.position.set(0, 1.66, -1.91); onCam.rotation.x = .24;
    const yanCam = new THREE.Mesh(new THREE.BoxGeometry(2.08, .62, .85), mCam);
    yanCam.position.set(0, 1.66, -1.36);

    // Arka hasta kabini (içi görünür, arka kapılar açılır!) z = -0.9 .. +2.65
    const taban = new THREE.Mesh(new THREE.BoxGeometry(2.12, .22, 3.65), mZem);
    taban.position.set(0, .54, .85); taban.receiveShadow = true;
    const tavan = new THREE.Mesh(new THREE.BoxGeometry(2.12, .16, 3.65), mBeyaz);
    tavan.position.set(0, 2.48, .85); tavan.castShadow = true;
    const solDuvar = new THREE.Mesh(new THREE.BoxGeometry(.12, 1.88, 3.65), mBeyaz);
    solDuvar.position.set(-1.0, 1.50, .85); solDuvar.castShadow = true;
    const sagDuvar = new THREE.Mesh(new THREE.BoxGeometry(.12, 1.88, 3.65), mBeyaz);
    sagDuvar.position.set(1.0, 1.50, .85); sagDuvar.castShadow = true;
    const araBolme = new THREE.Mesh(new THREE.BoxGeometry(1.94, 1.86, .12), mIc);
    araBolme.position.set(0, 1.50, -.92);
    // İç sedye rayı ve tavan lambası
    const ray1 = new THREE.Mesh(new THREE.BoxGeometry(.08, .05, 2.8), mStd('sed_al', { color: '#bfc6cc', roughness: .35, metalness: .7 }));
    ray1.position.set(-.26, .67, 1.0);
    const ray2 = ray1.clone(); ray2.position.x = .26;
    const tavanL = new THREE.Mesh(new THREE.BoxGeometry(.7, .06, 1.6), mIcIsik);
    tavanL.position.set(0, 2.38, .9);

    // Kırmızı acil kuşağı
    const seritSol = new THREE.Mesh(new THREE.BoxGeometry(.03, .28, 4.95), mKirm);
    seritSol.position.set(-1.065, 1.12, .16);
    const seritSag = new THREE.Mesh(new THREE.BoxGeometry(.03, .28, 4.95), mKirm);
    seritSag.position.set(1.065, 1.12, .16);
    const seritOn = new THREE.Mesh(new THREE.BoxGeometry(2.08, .22, .05), mKirm);
    seritOn.position.set(0, .92, -2.80);

    // Yan 112 ACİL tabelaları
    const aTex = mkTabelaTex(512, 192, c => {
      c.fillStyle = '#f7f8fa'; c.fillRect(0, 0, 512, 192);
      c.fillStyle = '#d91f26'; c.fillRect(0, 134, 512, 34);
      // Hilal
      c.beginPath(); c.arc(92, 68, 44, 0, TAU); c.fill();
      c.fillStyle = '#f7f8fa'; c.beginPath(); c.arc(108, 68, 34, 0, TAU); c.fill();
      c.fillStyle = '#d91f26'; c.font = '900 84px Arial,sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle';
      c.fillText('112', 160, 68);
      c.fillStyle = '#123a70'; c.font = '800 38px Arial,sans-serif';
      c.fillText('ACİL', 340, 72);
      c.fillStyle = '#ffffff'; c.font = '700 22px Arial,sans-serif'; c.textAlign = 'center';
      c.fillText('T.C. SAĞLIK BAKANLIĞI · AMBULANS', 256, 152);
    });
    const mAmbYaz = SM_({ map: aTex, roughness: .42 });
    const ySol = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 1.05), mAmbYaz);
    ySol.position.set(-1.07, 1.66, .85); ySol.rotation.y = -PI / 2;
    const ySag = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 1.05), mAmbYaz);
    ySag.position.set(1.07, 1.66, .85); ySag.rotation.y = PI / 2;

    // Açılır çift arka kapı (sol ve sağ dış menteşeli!)
    const solKapi = new THREE.Group();
    solKapi.position.set(-1.0, 1.50, 2.66);
    const skGov = new THREE.Mesh(new THREE.BoxGeometry(.98, 1.84, .09), mBeyaz);
    skGov.position.set(.49, 0, 0); skGov.castShadow = true;
    const skCam = new THREE.Mesh(new THREE.BoxGeometry(.66, .58, .11), mCam);
    skCam.position.set(.50, .42, 0);
    const skSer = new THREE.Mesh(new THREE.BoxGeometry(.98, .26, .11), mKirm);
    skSer.position.set(.49, -.38, 0);
    solKapi.add(skGov, skCam, skSer);

    const sagKapi = new THREE.Group();
    sagKapi.position.set(1.0, 1.50, 2.66);
    const gkGov = new THREE.Mesh(new THREE.BoxGeometry(.98, 1.84, .09), mBeyaz);
    gkGov.position.set(-.49, 0, 0); gkGov.castShadow = true;
    const gkCam = new THREE.Mesh(new THREE.BoxGeometry(.66, .58, .11), mCam);
    gkCam.position.set(-.50, .42, 0);
    const gkSer = new THREE.Mesh(new THREE.BoxGeometry(.98, .26, .11), mKirm);
    gkSer.position.set(-.49, -.38, 0);
    sagKapi.add(gkGov, gkCam, gkSer);

    // Tamponlar ve farlar
    const tOn = new THREE.Mesh(new THREE.BoxGeometry(2.10, .30, .24), mTam); tOn.position.set(0, .38, -2.80);
    const tArk = new THREE.Mesh(new THREE.BoxGeometry(2.12, .22, .22), mTam); tArk.position.set(0, .36, 2.72);
    const f1 = new THREE.Mesh(new THREE.BoxGeometry(.36, .18, .08), mFar); f1.position.set(-.72, .74, -2.80);
    const f2 = new THREE.Mesh(new THREE.BoxGeometry(.36, .18, .08), mFar); f2.position.set(.72, .74, -2.80);
    const s1 = new THREE.Mesh(new THREE.BoxGeometry(.22, .38, .08), mStop); s1.position.set(-.96, .85, 2.68);
    const s2 = new THREE.Mesh(new THREE.BoxGeometry(.22, .38, .08), mStop); s2.position.set(.96, .85, 2.68);

    // Ön ve arka mavi/kırmızı acil çakarlar
    const mM = SM_({ color: '#1e82ff', emissive: '#1678ff', emissiveIntensity: 0 });
    const mK = SM_({ color: '#ff2b2b', emissive: '#ff1818', emissiveIntensity: 0 });
    const barOn = new THREE.Mesh(new THREE.BoxGeometry(1.56, .14, .28), mTam); barOn.position.set(0, 2.58, -1.35);
    const lM1 = new THREE.Mesh(new THREE.BoxGeometry(.54, .16, .26), mM); lM1.position.set(-.45, 2.62, -1.35);
    const lM2 = new THREE.Mesh(new THREE.BoxGeometry(.54, .16, .26), mM); lM2.position.set(.45, 2.62, -1.35);
    const lK1 = new THREE.Mesh(new THREE.BoxGeometry(.34, .15, .26), mK); lK1.position.set(0, 2.62, -1.35);
    const lArk1 = new THREE.Mesh(new THREE.BoxGeometry(.32, .14, .14), mM); lArk1.position.set(-.78, 2.56, 2.62);
    const lArk2 = new THREE.Mesh(new THREE.BoxGeometry(.32, .14, .14), mM); lArk2.position.set(.78, 2.56, 2.62);
    const spM = mkGlowSprite('#1e88ff', 2.8); spM.position.set(-.45, 2.72, -1.35);
    const spM2 = mkGlowSprite('#1e88ff', 2.8); spM2.position.set(.45, 2.72, -1.35);
    const spK = mkGlowSprite('#ff2222', 2.4); spK.position.set(0, 2.72, -1.35);

    g.add(
      burun, kabUst, onCam, yanCam, taban, tavan, solDuvar, sagDuvar, araBolme,
      ray1, ray2, tavanL, seritSol, seritSag, seritOn, ySol, ySag,
      solKapi, sagKapi, tOn, tArk, f1, f2, s1, s2,
      barOn, lM1, lM2, lK1, lArk1, lArk2, spM, spM2, spK
    );
    const tekerler = [];
    for (const sx of [-.98, .98]) for (const sz of [-1.72, 1.58]) {
      const tk = mkTeker(.38, .24);
      tk.position.set(sx, .38, sz);
      g.add(tk); tekerler.push(tk);
    }
    g.visible = false;
    scene.add(g);
    return { g, solKapi, sagKapi, mM, mK, spM, spM2, spK, tekerler };
  }

  function mkSedye() {
    const g = new THREE.Group();
    const ust = new THREE.Group();
    const ayaklar = new THREE.Group();
    const mAl = mStd('sed_al', { color: '#cfd6dc', roughness: .32, metalness: .74 });
    const mTur = SM_({ color: '#ef6a1c', roughness: .65 });
    const mYast = SM_({ color: '#f4f6f8', roughness: .78 });
    const mKem = SM_({ color: '#1d2228', roughness: .7 });
    const mTek = mStd('tk_l', { color: '#17181b', roughness: .88 });

    // Üst şasi ve turuncu şilte
    const sasi = new THREE.Mesh(new THREE.BoxGeometry(.64, .05, 1.94), mAl);
    const silte = new THREE.Mesh(new THREE.BoxGeometry(.60, .10, 1.88), mTur);
    silte.position.y = .07; silte.castShadow = true;
    const yastik = new THREE.Mesh(new THREE.BoxGeometry(.44, .08, .28), mYast);
    yastik.position.set(0, .14, -.72);
    // Hasta emniyet kemerleri
    const k1 = new THREE.Mesh(new THREE.BoxGeometry(.62, .025, .07), mKem); k1.position.set(0, .125, -.15);
    const k2 = new THREE.Mesh(new THREE.BoxGeometry(.62, .025, .07), mKem); k2.position.set(0, .125, .36);
    // Yan korkuluklar ve itme tutamakları
    for (const sx of [-.33, .33]) {
      const yan = new THREE.Mesh(new THREE.CylinderGeometry(.016, .016, 1.98, 8), mAl);
      yan.rotation.x = PI / 2; yan.position.set(sx, .11, 0);
      ust.add(yan);
    }
    for (const sz of [-.98, .98]) {
      const kol = new THREE.Mesh(new THREE.CylinderGeometry(.017, .017, .66, 8), mAl);
      kol.rotation.z = PI / 2; kol.position.set(0, .11, sz);
      ust.add(kol);
    }
    ust.add(sasi, silte, yastik, k1, k2);
    ust.position.y = .72;

    // Alt X-makas bacaklar ve 4 teker
    for (const sx of [-.25, .25]) {
      const b1 = new THREE.Mesh(new THREE.CylinderGeometry(.016, .016, .88, 6), mAl);
      b1.position.set(sx, .38, 0); b1.rotation.x = .68;
      const b2 = new THREE.Mesh(new THREE.CylinderGeometry(.016, .016, .88, 6), mAl);
      b2.position.set(sx, .38, 0); b2.rotation.x = -.68;
      ayaklar.add(b1, b2);
    }
    for (const sx of [-.26, .26]) for (const sz of [-.66, .66]) {
      const tk = new THREE.Mesh(new THREE.CylinderGeometry(.075, .075, .04, 10), mTek);
      tk.rotation.z = PI / 2; tk.position.set(sx, .075, sz);
      ayaklar.add(tk);
    }
    g.add(ayaklar, ust);
    g.visible = false;
    scene.add(g);
    return { g, ust, ayaklar };
  }

  function mkKoni() {
    const g = new THREE.Group();
    const mT = mStd('koni_t', { color: '#ff5d14', roughness: .48 });
    const mB = mStd('koni_b', { color: '#f4f6f8', emissive: '#667788', emissiveIntensity: .35, roughness: .32 });
    const mTab = mStd('ar_tam', { color: '#1f2329', roughness: .78 });
    const tab = new THREE.Mesh(new THREE.BoxGeometry(.34, .04, .34), mTab); tab.position.y = .02;
    const kon = new THREE.Mesh(new THREE.ConeGeometry(.13, .54, 10), mT); kon.position.y = .31; kon.castShadow = true;
    const ser = new THREE.Mesh(new THREE.CylinderGeometry(.065, .092, .12, 10), mB); ser.position.y = .34;
    g.add(tab, kon, ser);
    g.visible = false;
    scene.add(g);
    return g;
  }

  function mkUcgen() {
    const g = new THREE.Group();
    const m = SM_({ color: '#ff2818', emissive: '#b81008', emissiveIntensity: .55, roughness: .35 });
    const a = new THREE.Mesh(new THREE.BoxGeometry(.52, .05, .04), m); a.position.y = .06;
    const b = new THREE.Mesh(new THREE.BoxGeometry(.48, .05, .04), m); b.position.set(-.12, .25, 0); b.rotation.z = 1.05;
    const c = new THREE.Mesh(new THREE.BoxGeometry(.48, .05, .04), m); c.position.set(.12, .25, 0); c.rotation.z = -1.05;
    g.add(a, b, c);
    g.visible = false;
    scene.add(g);
    return g;
  }

  /* ---- WebAudio 112/Polis iki tonlu hafif siren ---- */
  const SIREN = {
    osc: null, gain: null, lp: null, aktif: false,
    tik(dt, sx, sz, acik) {
      if (!AC || !OUT || !soundOn || !acik) {
        if (this.gain && AC) this.gain.gain.setTargetAtTime(0, AC.currentTime, .12);
        this.aktif = false;
        return;
      }
      const d = Math.hypot(sx - cam.position.x, sz - cam.position.z);
      if (d > 92) {
        if (this.gain) this.gain.gain.setTargetAtTime(0, AC.currentTime, .18);
        return;
      }
      if (!this.osc) {
        try {
          const osc = AC.createOscillator();
          const lp = AC.createBiquadFilter();
          const g = AC.createGain();
          osc.type = 'triangle';
          osc.frequency.value = 660;
          lp.type = 'lowpass';
          lp.frequency.value = 1650;
          g.gain.value = 0;
          osc.connect(lp).connect(g).connect(OUT);
          osc.start();
          this.osc = osc; this.lp = lp; this.gain = g;
        } catch (e) { return; }
      }
      const t = AC.currentTime;
      const hi = ((clock / .42) | 0) & 1;
      const freq = hi ? 880 : 660;
      const vol = clamp((1 - d / 92) * (1 - d / 92) * .052, 0, .052);
      this.osc.frequency.setTargetAtTime(freq, t, .03);
      this.gain.gain.setTargetAtTime(vol, t, .08);
      this.aktif = true;
    },
    sus() {
      if (this.gain && AC) this.gain.gain.setTargetAtTime(0, AC.currentTime, .08);
      this.aktif = false;
    }
  };

  /* ---- Kisi havuzu yardımcısı (NPC.A'ya dokunmadan NPC.H GPU satırlarını kullanır) ---- */
  function mkKisi(id, ad, tip) {
    const n = new Kisi({ id, ad, yas: 30, mes: '', kis: 'sakin', tip, dis: 1, rutin: [] });
    n.plan = () => {};
    n.gor = 0;
    n.cs = 1;
    return n;
  }

  function yerlestirArac(obj, x, z, h, yOfs = 0) {
    const y = ground(x, z);
    const fx = Math.sin(h), fz = -Math.cos(h);
    const yOn = ground(x + fx * 1.6, z + fz * 1.6, y + 1);
    const yArk = ground(x - fx * 1.6, z - fz * 1.6, y + 1);
    const pit = clamp(Math.atan2(yOn - yArk, 3.2), -.26, .26);
    obj.position.set(x, y + yOfs, z);
    obj.rotation.order = 'YXZ';
    obj.rotation.set(pit, -h, 0);
  }

  /* ---- 1) ALIŞVERİŞ & PAZAR İNSANLARI ---- */
  const ALIS_SOZ = [
    'Taze hamsi gelmiş, akşama tava var!',
    'Şu mandalinadan iki kilo tart abla.',
    'Poşetler ağır oldu ama pazardan boş dönülmez.',
    'Yayla tereyağı mis gibi kokuyor.',
    'Uzun Sokak bugün ne kalabalık!',
    'Karalahana tazecik, akşam çorba yaparız.',
    'Bu mağazada güzel indirim varmış.',
    'Fındıkla mısır ununu da aldık mı tamamdır.'
  ];
  const POSET_RENK = ['#f3f4f6', '#2c7ec9', '#d83832', '#2f9152', '#e8b52c', '#e67e22'];
  const CANTA_RENK = ['#8b2338', '#1e3c5c', '#a97b50', '#2b5842', '#e8e0d0', '#3d3448'];

  const ALIS = {
    rotalar: [],
    kisi: [],
    kur() {
      this.rotalar = [];
      // Kadınlar Pazarı iç & ön tezgâh rotaları
      if (typeof KPZ !== 'undefined' && KPZ.W && typeof PZ_ !== 'undefined' && PZ_.length) {
        const pts = [];
        for (let i = 0; i < PZ_.length; i += Math.max(1, (PZ_.length / 18) | 0)) {
          const q = PZ_[i];
          const w = KPZ.W(q[1] + q[3] * 1.25, q[2]);
          pts.push([w[0], w[1], 1]);
        }
        if (pts.length >= 4) this.rotalar.push({ ad: 'pazar', pts });
      }
      // Atatürk Alanı (Meydan) alışveriş ve vitrin turu
      if (typeof L !== 'undefined' && L.meydan) {
        const m = L.meydan.p;
        const mPts = [
          [m[0] - 26, m[1] - 6], [m[0] - 14, m[1] + 10], [m[0] + 4, m[1] + 14],
          [m[0] + 22, m[1] + 8], [m[0] + 26, m[1] - 8], [m[0] + 10, m[1] - 16],
          [m[0] - 12, m[1] - 14], [m[0] - 32, m[1] + 4]
        ].filter(p => !hit(p[0], p[1], .45, ground(p[0], p[1]) + .7)).map(p => [p[0], p[1], 0]);
        if (mPts.length >= 4) this.rotalar.push({ ad: 'meydan', pts: mPts });
      }
      // Uzun Sokak, Kahramanmaraş Cd. ve yürüyüş sokakları
      for (const r of RD) {
        if (r.p.length < 4) continue;
        const uyg = r.n === 'Uzun Sokak' || r.n === 'Kahramanmaraş Caddesi' || r.t === 'walk';
        if (!uyg) continue;
        const p0 = r.p[0];
        if (Math.hypot(p0[0] - L.meydan.p[0], p0[1] - L.meydan.p[1]) > 750) continue;
        for (const yan of [-1, 1]) {
          const off = r.t === 'walk' ? yan * Math.min(2.2, r.w * .32) : yan * (r.w / 2 + 1.05);
          const pts = [];
          for (let i = 0; i < r.p.length; i += 2) {
            const p = r.p[i], T = r.tan[i];
            const x = p[0] - T[1] * off, z = p[1] + T[0] * off;
            if (!hit(x, z, .35, ground(x, z) + .7)) pts.push([x, z, 0]);
          }
          if (pts.length >= 3) this.rotalar.push({ ad: r.n || 'carsi', pts });
        }
      }
      // Havuz oluştur
      const adet = TEL ? 8 : 16;
      const tipler = [0, 1, 2, 6, 8, 3, 4, 5, 9, 10, 12];
      for (let i = 0; i < adet; i++) {
        const tip = tipler[i % tipler.length];
        const n = mkKisi('cs_al_' + i, 'Alışverişçi', tip);
        const sagTur = i % 3 === 0 ? 'sepet' : (i % 3 === 1 ? 'poset' : 'canta');
        const sagRenk = sagTur === 'poset' ? POSET_RENK[i % POSET_RENK.length] : CANTA_RENK[i % CANTA_RENK.length];
        const sag = mkAlisEsya(sagTur, sagRenk);
        const sol = (i % 2 === 0) ? mkAlisEsya('poset', POSET_RENK[(i + 3) % POSET_RENK.length]) : null;
        const a = {
          n, sag, sol, rota: null, idx: 0, yon: 1, mola: 0, sozT: 6 + Math.random() * 14,
          aktif: false, bT: 0
        };
        n.isl = (o) => {
          // Poşet/çanta tutan elin doğal tutuş pozu
          const sal = Math.sin(n.faz * TAU) * (n.v > .1 ? .06 : .008);
          ANI.el(o, 'R_', _v(.24, .78 + Math.abs(sal) * .3, -.06 + sal), .72, _v(.7, -.6, .4), ANI.YON.tut);
          if (sol) {
            ANI.el(o, 'L_', _v(-.24, .78 + Math.abs(sal) * .3, -.06 - sal), .72, _v(-.7, -.6, .4), ANI.YON.tut);
          }
        };
        n.bd_ = () => {
          if (!n.gor) { sag.visible = false; if (sol) sol.visible = false; return; }
          const pr = n.dunya(ANI.P.R_Hand);
          sag.visible = true;
          sag.position.set(pr[0], pr[1] - .02, pr[2]);
          const sal = Math.sin(n.faz * TAU) * (n.v > .1 ? .18 : .02);
          sag.rotation.set(sal, -n.h, .04);
          if (sol) {
            const pl = n.dunya(ANI.P.L_Hand);
            sol.visible = true;
            sol.position.set(pl[0], pl[1] - .02, pl[2]);
            sol.rotation.set(-sal, -n.h, -.04);
          }
        };
        this.kisi.push(a);
      }
    },
    yerlestir(a, px, pz) {
      // Oyuncuya yakın en uygun alışveriş rotasını bul
      const aday = [];
      for (const r of this.rotalar) {
        for (let i = 0; i < r.pts.length; i++) {
          const p = r.pts[i], d = Math.hypot(p[0] - px, p[1] - pz);
          if (d > 8 && d < 62) aday.push([r, i, d]);
        }
      }
      if (!aday.length) return false;
      const sec = aday[(Math.random() * aday.length) | 0];
      const r = sec[0], i = sec[1], p = r.pts[i];
      a.rota = r; a.idx = i; a.yon = Math.random() < .5 ? 1 : -1;
      a.mola = Math.random() < .3 ? 2 + Math.random() * 4 : 0;
      const n = a.n;
      n.x = p[0]; n.z = p[1]; n.y = ground(n.x, n.z);
      const nx = r.pts[clamp(i + a.yon, 0, r.pts.length - 1)];
      n.h = Math.atan2(nx[0] - n.x, -(nx[1] - n.z));
      n.v = 0; n.gor = 1; n.D = sec[2];
      a.aktif = true;
      return true;
    },
    tik(dt, px, pz, kare) {
      for (let i = 0; i < this.kisi.length; i++) {
        const a = this.kisi[i], n = a.n;
        if (!a.aktif) {
          if ((kare + i) % 18 === 0) this.yerlestir(a, px, pz);
          continue;
        }
        const d = Math.hypot(n.x - px, n.z - pz);
        n.D = d;
        if (d > 74) {
          a.aktif = false; n.gor = 0; n.birakSatir();
          a.sag.visible = false; if (a.sol) a.sol.visible = false;
          continue;
        }
        // Hareket / vitrin-tezgâh molası
        if (a.mola > 0) {
          a.mola -= dt;
          n.v *= Math.exp(-dt * 7);
          if (!n.ck || n.ck === 'dur') { n.ck = 'bakin'; n.t = 0; n.ct = 5; }
        } else {
          const pts = a.rota.pts;
          const tPt = pts[a.idx];
          const dx = tPt[0] - n.x, dz = tPt[1] - n.z, l = Math.hypot(dx, dz);
          if (l < .75) {
            if (Math.random() < (a.rota.ad === 'pazar' ? .55 : .28)) {
              a.mola = 3.5 + Math.random() * 5.5;
              // Tezgâha/vitrine doğru dön
              n.yer = { h: n.h + (Math.random() < .5 ? PI / 2 : -PI / 2) };
            }
            a.idx += a.yon;
            if (a.idx >= pts.length || a.idx < 0) {
              a.yon *= -1;
              a.idx = clamp(a.idx + a.yon * 2, 0, pts.length - 1);
            }
          } else {
            n.yer = null;
            const th = Math.atan2(dx, -dz);
            n.don(th, dt, 4.8);
            const hiz = 1.02 + (i % 4) * .09;
            n.v += (hiz - n.v) * Math.min(1, dt * 4);
            let nx = n.x + dx / l * n.v * dt;
            let nz = n.z + dz / l * n.v * dt;
            // Oyuncudan nazikçe kaçın
            const ox = nx - S.x, oz = nz - S.z, od = Math.hypot(ox, oz);
            if (od < .85 && od > .01) { nx += ox / od * (.85 - od) * .5; nz += oz / od * (.85 - od) * .5; }
            const pHit = hit(nx, nz, .26, n.y + .6);
            if (pHit) { nx += pHit[0]; nz += pHit[1]; }
            n.x = nx; n.z = nz;
            const gy = ground(nx, nz, n.y + 1);
            n.y += clamp(gy - n.y, -dt * 3, dt * 3);
          }
        }
        // Yakındayken canlı konuşma balonu
        a.sozT -= dt;
        if (a.sozT <= 0) {
          a.sozT = 16 + Math.random() * 20;
          if (d < 13 && Math.random() < .42) {
            n.der(ALIS_SOZ[(i + ((clock / 5) | 0)) % ALIS_SOZ.length], 3.4);
          }
        }
        const s = d < 30 ? 1 : d < 50 ? 3 : 6;
        a.bT += dt;
        if ((kare + n.no) % s === 0) { n.tik(Math.min(.22, a.bT), s > 1); a.bT = 0; }
      }
    }
  };

  /* ---- 2) SAHİLDE KOŞANLAR ---- */
  const KOSU_SOZ = [
    'Sahil havası harika!',
    'İyi koşular!',
    'Sabah sporu gibisi yok.',
    'Tempo bozulmasın, devam!'
  ];
  const KOSUCU = {
    parkurlar: [],
    kisi: [],
    kur() {
      this.parkurlar = [];
      // SHL.bol yürüyüş şeridi (mavi bisiklet yolunun hemen yanındaki sahil koşu yolu)
      if (typeof SHL !== 'undefined' && SHL.bol) {
        for (const B of SHL.bol) {
          if (B.length < 6) continue;
          const pts = [];
          for (let i = 0; i < B.length; i += 2) {
            const p = B[i], o = p[4] + 8.9;
            pts.push([p[0] + p[2] * o, p[1] + p[3] * o]);
          }
          if (pts.length >= 4) this.parkurlar.push(pts);
        }
      }
      // Ganita Parkı sahil yürüyüş/koşu hatları
      if (typeof GNP !== 'undefined' && GNP.hat) {
        for (const r of GNP.hat()) {
          if (r.p.length >= 8) this.parkurlar.push(r.p.map(q => [q[0], q[1]]));
        }
      }
      const adet = TEL ? 4 : 8;
      const tipler = [1, 2, 5, 9, 11, 6, 10, 14];
      for (let i = 0; i < adet; i++) {
        const n = mkKisi('cs_ks_' + i, 'Koşucu', tipler[i % tipler.length]);
        this.kisi.push({ n, pts: null, idx: 0, yon: 1, mola: 0, sozT: 10 + Math.random() * 14, aktif: false, bT: 0 });
      }
    },
    yerlestir(a, px, pz) {
      const aday = [];
      for (const pts of this.parkurlar) {
        for (let i = 0; i < pts.length; i++) {
          const p = pts[i], d = Math.hypot(p[0] - px, p[1] - pz);
          if (d > 14 && d < 66) aday.push([pts, i, d]);
        }
      }
      if (!aday.length) return false;
      const sec = aday[(Math.random() * aday.length) | 0];
      a.pts = sec[0]; a.idx = sec[1]; a.yon = Math.random() < .5 ? 1 : -1;
      a.mola = 0;
      const p = a.pts[a.idx], n = a.n;
      n.x = p[0]; n.z = p[1]; n.y = ground(n.x, n.z);
      const nx = a.pts[clamp(a.idx + a.yon, 0, a.pts.length - 1)];
      n.h = Math.atan2(nx[0] - n.x, -(nx[1] - n.z));
      n.v = 3.0; n.gor = 1; n.D = sec[2];
      a.aktif = true;
      return true;
    },
    tik(dt, px, pz, kare) {
      for (let i = 0; i < this.kisi.length; i++) {
        const a = this.kisi[i], n = a.n;
        if (!a.aktif) {
          if ((kare + i * 3) % 20 === 0) this.yerlestir(a, px, pz);
          continue;
        }
        const d = Math.hypot(n.x - px, n.z - pz);
        n.D = d;
        if (d > 76) { a.aktif = false; n.gor = 0; n.birakSatir(); continue; }
        if (a.mola > 0) {
          a.mola -= dt;
          n.v *= Math.exp(-dt * 6);
        } else {
          const tPt = a.pts[a.idx];
          const dx = tPt[0] - n.x, dz = tPt[1] - n.z, l = Math.hypot(dx, dz);
          if (l < 1.1) {
            a.idx += a.yon;
            if (a.idx >= a.pts.length || a.idx < 0) {
              a.yon *= -1;
              a.idx = clamp(a.idx + a.yon * 2, 0, a.pts.length - 1);
              a.mola = 3 + Math.random() * 4;
            }
          } else {
            const th = Math.atan2(dx, -dz);
            n.don(th, dt, 6.2);
            const hedefV = 2.85 + (i % 3) * .28;
            n.v += (hedefV - n.v) * Math.min(1, dt * 4);
            let nx = n.x + dx / l * n.v * dt, nz = n.z + dz / l * n.v * dt;
            const ox = nx - S.x, oz = nz - S.z, od = Math.hypot(ox, oz);
            if (od < 1.15 && od > .01) {
              nx += ox / od * (1.15 - od) * .45;
              nz += oz / od * (1.15 - od) * .45;
            }
            n.x = nx; n.z = nz;
            const gy = ground(nx, nz, n.y + 1);
            n.y += clamp(gy - n.y, -dt * 4, dt * 4);
          }
        }
        a.sozT -= dt;
        if (a.sozT <= 0) {
          a.sozT = 18 + Math.random() * 20;
          if (d < 12 && Math.random() < .38) n.der(KOSU_SOZ[i % KOSU_SOZ.length], 2.8);
        }
        const s = d < 32 ? 1 : d < 52 ? 3 : 6;
        a.bT += dt;
        if ((kare + n.no) % s === 0) { n.tik(Math.min(.22, a.bT), s > 1); a.bT = 0; }
      }
    }
  };

  /* ---- 3) SAHİLDE OLTA İLE BALIK TUTANLAR ---- */
  const BALIK_SOZ = [
    'İstavrit iyi vuruyor bugün!',
    'Misina gerildi, geliyor galiba!',
    'Karadeniz’in bereketi başka oluyor.',
    'Akşama taze balık var maşallah.',
    'Yemi kaptı kerata, bir daha atalım.'
  ];
  const BALIKCI = {
    noktalar: [],
    kisi: [],
    kur() {
      this.noktalar = [];
      const ekle = (x, z, nx, nz) => {
        const inl = inland(x, z);
        if (inl < 1.2 || inl > 16) return;
        const y = ground(x, z);
        if (y < .2 || y > 7.5) return;
        if (hit(x, z, .4, y + .7)) return;
        // Önünde gerçekten deniz var mı kontrol et
        if (inland(x + nx * 9, z + nz * 9) > -.3) return;
        const h = Math.atan2(nx, -nz);
        this.noktalar.push({ x, z, y, h, nx, nz, dolu: false });
      };
      // 1) SHL.bol sahil kayalık / kıyı kenarı
      if (typeof SHL !== 'undefined' && SHL.bol) {
        for (const B of SHL.bol) {
          for (let i = 1; i < B.length; i += 6) {
            const p = B[i], k = SHL.kiyi(p);
            if (k === null || k < 14) continue;
            const o = p[4] + Math.max(11.5, k - 2.6);
            ekle(p[0] + p[2] * o, p[1] + p[3] * o, p[2], p[3]);
          }
        }
      }
      // 2) Ganita Parkı rıhtım & seyir kıyısı
      if (typeof GNP !== 'undefined' && GNP.px) {
        const gAday = [
          [562, 544], [582, 558], [620, 410], [720, 360], [880, 430],
          [1160, 620], [1340, 640], [1510, 520], [1640, 470]
        ];
        for (const [u, v] of gAday) {
          const w = GNP.px(u, v);
          // Deniz yönünü inland gradyanından bul
          const gx = inland(w[0] + 4, w[1]) - inland(w[0] - 4, w[1]);
          const gz = inland(w[0], w[1] + 4) - inland(w[0], w[1] - 4);
          const gl = Math.hypot(gx, gz) || 1;
          ekle(w[0], w[1], -gx / gl, -gz / gl);
        }
      }
      // 3) Faroz mendirek & kıyı noktaları
      const farozPts = [
        [-2238, -584], [-2212, -622], [-2168, -654], [-2102, -686],
        [-2024, -718], [-1964, -736], [-1916, -618], [-1918, -545]
      ];
      for (const [x, z] of farozPts) {
        const gx = inland(x + 4, z) - inland(x - 4, z);
        const gz = inland(x, z + 4) - inland(x, z - 4);
        const gl = Math.hypot(gx, gz) || 1;
        ekle(x, z, -gx / gl, -gz / gl);
      }

      const adet = TEL ? 4 : 8;
      const tipler = [3, 4, 5, 10, 11, 12, 13, 14];
      for (let i = 0; i < adet; i++) {
        const n = mkKisi('cs_bl_' + i, 'Balıkçı', tipler[i % tipler.length]);
        const tak = mkOltaTakimi();
        const a = {
          n, tak, nokta: null, cekT: 5 + Math.random() * 12, cekP: 0,
          sozT: 8 + Math.random() * 16, aktif: false, bT: 0
        };
        n.isl = (o) => {
          const vur = a.cekP > 0 ? Math.sin(a.cekP * PI) : 0;
          const sal = Math.sin(n.sn * 1.15 + i) * .025;
          ANI.el(o, 'R_', _v(.14, 1.08 + sal + vur * .24, -.32 + vur * .06), 1, _v(.6, -.8, .3), ANI.YON.tut);
          ANI.el(o, 'L_', _v(-.03, 1.20 + sal + vur * .28, -.42 + vur * .04), 1, _v(-.6, -.8, .3), ANI.YON.tut);
        };
        n.bd_ = () => {
          if (!n.gor || !a.nokta) {
            tak.g.visible = tak.misina.visible = tak.sam.visible = tak.kova.visible = false;
            return;
          }
          const vur = a.cekP > 0 ? Math.sin(a.cekP * PI) : 0;
          const pEl = n.dunya(ANI.P.R_Hand);
          const egim = .38 + Math.sin(n.sn * .85 + i) * .04 + vur * .42;
          tak.g.visible = true;
          tak.g.position.set(pEl[0], pEl[1], pEl[2]);
          tak.g.rotation.order = 'YXZ';
          tak.g.rotation.set(egim, -n.h, 0);

          // Kamış ucu dünya konumu (local [0, -0.04, -3.68])
          const L_ = 3.62;
          const cE = Math.cos(egim), sE = Math.sin(egim);
          const fx = Math.sin(n.h), fz = -Math.cos(n.h);
          const ux = pEl[0] + fx * (L_ * cE);
          const uy = pEl[1] + L_ * sE;
          const uz = pEl[2] + fz * (L_ * cE);

          // Şamandıra su üzerinde dalgalanır; balık vurunca batar
          const suY = syDeniz() + Math.sin(clock * 2.4 + i * 1.7) * .06 - vur * .18;
          const sx = a.nokta.x + a.nokta.nx * (7.2 - vur * 1.4);
          const sz = a.nokta.z + a.nokta.nz * (7.2 - vur * 1.4);
          tak.sam.visible = true;
          tak.sam.position.set(sx, suY, sz);
          tak.sam.rotation.z = Math.sin(clock * 3.1 + i) * .18;

          // Sarkık misina
          const lp = tak.linePos;
          for (let k = 0; k < 8; k++) {
            const u = k / 7, sark = Math.sin(u * PI) * (.32 * (1 - vur * .8));
            lp[k * 3] = lerp(ux, sx, u);
            lp[k * 3 + 1] = lerp(uy, suY, u) - sark;
            lp[k * 3 + 2] = lerp(uz, sz, u);
          }
          tak.lineGeo.attributes.position.needsUpdate = true;
          tak.misina.visible = true;
        };
        this.kisi.push(a);
      }
    },
    yerlestir(a, px, pz) {
      let en = null, md = 76;
      for (const q of this.noktalar) {
        if (q.dolu) continue;
        const d = Math.hypot(q.x - px, q.z - pz);
        if (d < md && d > 5) { md = d; en = q; }
      }
      if (!en) return false;
      en.dolu = true;
      a.nokta = en;
      const n = a.n;
      n.x = en.x; n.z = en.z; n.y = en.y; n.h = en.h;
      n.yer = { h: en.h };
      n.v = 0; n.gor = 1; n.D = md;
      // Kovayı balıkçının yanına koy
      const rx_ = Math.cos(en.h), rz_ = Math.sin(en.h);
      const kx = en.x + rx_ * .68, kz = en.z + rz_ * .68;
      a.tak.kova.position.set(kx, ground(kx, kz), kz);
      a.tak.kova.rotation.y = -en.h;
      a.tak.kova.visible = true;
      a.aktif = true;
      return true;
    },
    birak(a) {
      if (a.nokta) a.nokta.dolu = false;
      a.nokta = null; a.aktif = false;
      a.n.gor = 0; a.n.birakSatir();
      a.tak.g.visible = a.tak.misina.visible = a.tak.sam.visible = a.tak.kova.visible = false;
    },
    tik(dt, px, pz, kare) {
      for (let i = 0; i < this.kisi.length; i++) {
        const a = this.kisi[i], n = a.n;
        if (!a.aktif) {
          if ((kare + i * 5) % 24 === 0) this.yerlestir(a, px, pz);
          continue;
        }
        const d = Math.hypot(n.x - px, n.z - pz);
        n.D = d;
        if (d > 82) { this.birak(a); continue; }
        // Periyodik balık vuruşu / çekme hareketi
        if (a.cekP > 0) {
          a.cekP += dt * .48;
          if (a.cekP >= 1) a.cekP = 0;
        } else {
          a.cekT -= dt;
          if (a.cekT <= 0) {
            a.cekT = 10 + Math.random() * 14;
            a.cekP = .01;
            if (d < 15 && Math.random() < .5) n.der(BALIK_SOZ[(i + ((clock / 7) | 0)) % BALIK_SOZ.length], 3.4);
          }
        }
        a.sozT -= dt;
        if (a.sozT <= 0) {
          a.sozT = 22 + Math.random() * 20;
          if (d < 12 && Math.random() < .35) n.der(BALIK_SOZ[i % BALIK_SOZ.length], 3.2);
        }
        const s = d < 32 ? 1 : d < 54 ? 3 : 6;
        a.bT += dt;
        if ((kare + n.no) % s === 0) { n.tik(Math.min(.22, a.bT), s > 1); a.bT = 0; }
      }
    }
  };

  /* ---- 4) TRAFİK KAZASI + POLİS + 112 AMBULANS & SEDYELİ KURTARMA ---- */
  const KAZA = {
    kuruldu: false,
    aktif: false,
    tip: 'kaza', // 'kaza' veya 'ambulans'
    evre: 0,     // 0:KAZA 1:YAKLAS 2:MUDAHALE 3:SEDYE 4:YUKLEME 5:AYRILIS
    t: 0,
    dumanT: 0,
    otoSayac: 55,
    yol: null,   // { r, d, o, sKaza, len, nokta(s) }
    merkez: null, // [x, z, h, fx, fz, rx, rz]
    aracA: null, aracB: null, polisArac: null, ambArac: null, sedye: null,
    koniler: [], ucgen: null,
    // Aktörler
    yarali: null, surucu: null, polis: null, sag1: null, sag2: null, izl1: null, izl2: null,
    yelek1: null, yelek2: null,
    // Dinamik durumlar
    polS: 0, ambS: 0, polHiz: 0, ambHiz: 0, kapiAci: 0,
    sedPos: [0, 0, 0, 0], // x, y, z, h
    sedYat: 0,            // 0=yerde, 1=sedyede
    yarYat: 1,            // 1=sırtüstü yatıyor

    kur() {
      if (this.kuruldu) return;
      this.kuruldu = true;
      this.aracA = mkKazaArac('#8a1c28', 1);
      this.aracB = mkKazaArac('#c8ccd0', -1);
      this.polisArac = mkPolisAraci();
      this.ambArac = mkAmbulans();
      this.sedye = mkSedye();
      this.ucgen = mkUcgen();
      for (let i = 0; i < 4; i++) this.koniler.push(mkKoni());

      // Aktörler (NPC.H GPU satır havuzu)
      this.yarali = mkKisi('cs_kz_yar', 'Yaralı', 11);
      this.surucu = mkKisi('cs_kz_sur', 'Sürücü', 12);
      this.polis = mkKisi('cs_kz_pol', 'Polis Memuru', 15);
      this.sag1 = mkKisi('cs_kz_s1', '112 Görevlisi', 7);
      this.sag2 = mkKisi('cs_kz_s2', '112 Görevlisi', 14);
      this.izl1 = mkKisi('cs_kz_i1', 'Vatandaş', 1);
      this.izl2 = mkKisi('cs_kz_i2', 'Vatandaş', 4);
      this.yelek1 = mkSaglikYelek();
      this.yelek2 = mkSaglikYelek();

      // Yaralı: sırtüstü yatış pozu (asfaltta veya sedyede!)
      this.yarali.isl = (o) => {
        if (!this.yarYat) return;
        const nefes = Math.sin(clock * 3.1) * .04;
        // Hafif bükülü dizler ve göğüste eller
        o.q.L_Thigh.premultiply(rx(-.24));
        o.q.L_Calf.premultiply(rx(.42));
        o.q.R_Thigh.premultiply(rx(-.18));
        o.q.R_Calf.premultiply(rx(.32));
        ANI.don(o, ['Spine1', 'Spine2'], rx(nefes));
        ANI.el(o, 'L_', _v(-.22, .96, -.16), .75, _v(-.8, -.2, .4), ANI.YON.dayan);
        ANI.el(o, 'R_', _v(.18, 1.02, -.18), .75, _v(.8, -.2, .4), ANI.YON.dayan);
        // Tüm gövdeyi sırtüstü yatır (+PI/2 X ekseni)
        ANI.don(o, ANI.n, rx(PI / 2));
        o.pel.set(0, .14, 0);
      };

      // Sağlık görevlileri: 112 yeleği gövdeye bağla, sedye taşırken eller tutamaklara gitsin, çömelirken yaralıya baksın
      const baglaSaglik = (n, yelek, taraf) => {
        n.isl = (o) => {
          if (n._comel) {
            if (ANI.ok3 && ANI.k.comel) {
              NPC.orn(NPC.I[n.tip], o, 'comel', .55);
            } else {
              o.pel.y *= .58;
              o.q.L_Thigh.premultiply(rx(-1.1)); o.q.L_Calf.premultiply(rx(1.75));
              o.q.R_Thigh.premultiply(rx(-1.1)); o.q.R_Calf.premultiply(rx(1.75));
              ANI.don(o, ['Spine', 'Spine1', 'Spine2'], rx(-.45));
            }
            const il = Math.sin(clock * 4.5 + taraf) * .035;
            ANI.el(o, 'L_', _v(-.16, .46 + il, -.38), .9, _v(-.6, .2, .4), ANI.YON.asagi);
            ANI.el(o, 'R_', _v(.16, .46 - il, -.38), .9, _v(.6, .2, .4), ANI.YON.asagi);
          } else if (n._tasi) {
            ANI.el(o, 'L_', _v(-.28, .86, -.30), .92, _v(-.7, -.6, .4), ANI.YON.tut);
            ANI.el(o, 'R_', _v(.28, .86, -.30), .92, _v(.7, -.6, .4), ANI.YON.tut);
          }
        };
        n.bd_ = () => {
          if (!n.gor) { yelek.visible = false; return; }
          const sp = n.dunya(ANI.P.Spine2 || ANI.P.Pelvis);
          yelek.visible = true;
          yelek.position.set(sp[0], sp[1] + .02, sp[2]);
          yelek.rotation.set(n._comel ? .42 : 0, -n.h, 0);
        };
      };
      baglaSaglik(this.sag1, this.yelek1, 0);
      baglaSaglik(this.sag2, this.yelek2, 1);
    },

    /* Yol üzerinde temiz, araçların yaklaşabileceği bir kaza noktası seç */
    yolBul(minD, maxD) {
      const px = S.x, pz = S.z, pfx = Math.sin(S.h), pfz = -Math.cos(S.h);
      let en = null, enPuan = -1e9;
      for (const r of RD) {
        if (r.t === 'walk' || r.t === 'bridge' || r.t === 'bike' || r.kan || r.w < 6.8 || r.p.length < 10) continue;
        if (agr(r, 0) < 1.3) continue;
        const N = r.p.length - 1, L_ = N * r.st;
        if (L_ < 75) continue;
        for (let i = 3; i < N - 3; i += 2) {
          const p = r.p[i], d = Math.hypot(p[0] - px, p[1] - pz);
          if (d < minD || d > maxD) continue;
          const s = i * r.st;
          // En az bir yönde 48 m geriden yaklaşma + 24 m ileri çıkış alanı olsun
          for (const dir of [1, -1]) {
            if (r.ow && r.ow !== dir) continue;
            const geri = dir > 0 ? s : L_ - s;
            const ileri = dir > 0 ? L_ - s : s;
            if (geri < 42 || ileri < 18) continue;
            const onDot = ((p[0] - px) * pfx + (p[1] - pz) * pfz) / (d || 1);
            const puan = onDot * 22 - Math.abs(d - (minD + maxD) * .45) * .6 + (r.w >= 10 ? 8 : 0);
            if (puan > enPuan) {
              enPuan = puan;
              const o = r.t === 'main' ? 4.2 : clamp(r.w * .24, 1.8, 3.2);
              en = { r, d: dir, o, sKaza: s, len: L_ };
            }
          }
        }
      }
      if (!en) return null;
      en.nokta = (s, oEk = 0) => {
        const r = en.r, N = r.p.length - 1;
        const sc = clamp(s, .1, N * r.st - .1);
        const u = sc / r.st, k = Math.min(N - 1, u | 0), f = u - k;
        const a = r.p[k], b = r.p[k + 1], T = r.tan[k];
        const e = (en.o + oEk) * en.d;
        const x = lerp(a[0], b[0], f) - T[1] * e;
        const z = lerp(a[1], b[1], f) + T[0] * e;
        const h = Math.atan2(T[0] * en.d, -T[1] * en.d);
        return [x, z, h, Math.sin(h), -Math.cos(h), Math.cos(h), Math.sin(h)];
      };
      return en;
    },

    baslat(tip = 'kaza', elle = false) {
      if (S.z > 15000) {
        if (elle) toast('Şehir merkezine geç', 'Canlı trafik olayları Trabzon şehir merkezinde çalışır.');
        return false;
      }
      this.kur();
      this.temizle(true);
      const y = this.yolBul(elle ? 18 : 38, elle ? 65 : 92) || this.yolBul(12, 130);
      if (!y) {
        if (elle) toast('Uygun yol bulunamadı', 'Ana bir caddeye yaklaşıp tekrar dene.');
        return false;
      }
      this.yol = y;
      this.tip = tip;
      this.merkez = y.nokta(y.sKaza);
      const [mx, mz, mh, fx, fz, rx_, rz_] = this.merkez;
      this.aktif = true;
      this.evre = 0;
      this.t = 0;
      this.kapiAci = 0;
      this.sedYat = 0;
      this.yarYat = 1;

      // Kaza araçları (sadece 'kaza' kipinde)
      if (tip === 'kaza') {
        this.aracA.g.visible = true;
        this.aracB.g.visible = true;
        this.ucgen.visible = true;
        yerlestirArac(this.aracA.g, mx + fx * 1.4 - rx_ * .45, mz + fz * 1.4 - rz_ * .45, mh + .42);
        yerlestirArac(this.aracB.g, mx - fx * 1.9 + rx_ * .55, mz - fz * 1.9 + rz_ * .55, mh - .28);
        const uP = y.nokta(y.sKaza - y.d * 10.5);
        this.ucgen.position.set(uP[0], ground(uP[0], uP[1]), uP[1]);
        this.ucgen.rotation.y = -uP[2];
      }

      // Yaralı: asfaltta çarpışma noktasının yanında sırtüstü yatıyor
      const yx = mx + rx_ * 1.65 - fx * .2, yz = mz + rz_ * 1.65 - fz * .2;
      this.yarali.x = yx; this.yarali.z = yz; this.yarali.y = ground(yx, yz);
      this.yarali.h = mh + PI * .5; this.yarali.gor = 1; this.yarali.v = 0;

      // İkinci sürücü ve izleyiciler (kaldırım kenarında)
      if (tip === 'kaza') {
        const sx = mx + rx_ * 3.1 + fx * 2.2, sz = mz + rz_ * 3.1 + fz * 2.2;
        this.surucu.x = sx; this.surucu.z = sz; this.surucu.y = ground(sx, sz);
        this.surucu.h = Math.atan2(mx - sx, -(mz - sz)); this.surucu.yer = { h: this.surucu.h };
        this.surucu.gor = 1; this.surucu.ck = 'telkon'; this.surucu.t = 0; this.surucu.ct = 8;
      }
      const i1x = mx + rx_ * 4.1 - fx * 1.4, i1z = mz + rz_ * 4.1 - fz * 1.4;
      this.izl1.x = i1x; this.izl1.z = i1z; this.izl1.y = ground(i1x, i1z);
      this.izl1.h = Math.atan2(yx - i1x, -(yz - i1z)); this.izl1.yer = { h: this.izl1.h };
      this.izl1.gor = 1; this.izl1.ck = 'bakin';
      const i2x = mx + rx_ * 4.4 + fx * .5, i2z = mz + rz_ * 4.4 + fz * .5;
      this.izl2.x = i2x; this.izl2.z = i2z; this.izl2.y = ground(i2x, i2z);
      this.izl2.h = Math.atan2(yx - i2x, -(yz - i2z)); this.izl2.yer = { h: this.izl2.h };
      this.izl2.gor = 1; this.izl2.ck = 'konus1';

      // Polis ve 112 Ambulansı yolun gerisinden yola çıkar
      this.polS = y.sKaza - y.d * 48;
      this.ambS = y.sKaza - y.d * 58;
      this.polHiz = 13.5;
      this.ambHiz = 14.2;

      const p0 = y.nokta(this.polS, -.8);
      yerlestirArac(this.polisArac.g, p0[0], p0[1], p0[2]);
      this.polisArac.g.visible = true;

      const a0 = y.nokta(this.ambS, .5);
      yerlestirArac(this.ambArac.g, a0[0], a0[1], a0[2]);
      this.ambArac.g.visible = true;
      this.ambArac.solKapi.rotation.y = 0;
      this.ambArac.sagKapi.rotation.y = 0;

      // Polis ve sağlık ekibi araçlar durana kadar gizli
      for (const n of [this.polis, this.sag1, this.sag2]) { n.gor = 0; n.birakSatir(); n._comel = 0; n._tasi = 0; }
      this.yelek1.visible = this.yelek2.visible = false;
      this.sedye.g.visible = false;
      for (const k of this.koniler) k.visible = false;

      if (elle) {
        toast(
          tip === 'kaza' ? 'Trafik Kazası!' : '112 Ambulans Sevk Edildi',
          tip === 'kaza'
            ? 'Polis ve 112 ambulans olay yerine geliyor. Mini haritada yanıp sönen noktayı takip et.'
            : '112 ambulans ve sağlık ekibi sedyeyle olay yerine ulaşıyor.'
        );
      }
      this.izl1.der(tip === 'kaza' ? '112’yi aradım, polis de yolda!' : 'Ambulans hemen geliyor, dayan kardeşim!', 4.2);
      return true;
    },

    temizle(sessiz = false) {
      if (!this.kuruldu) return;
      this.aktif = false;
      this.evre = 0;
      this.t = 0;
      SIREN.sus();
      for (const o of [this.aracA?.g, this.aracB?.g, this.polisArac?.g, this.ambArac?.g, this.sedye?.g, this.ucgen, this.yelek1, this.yelek2]) {
        if (o) o.visible = false;
      }
      for (const k of this.koniler) k.visible = false;
      for (const n of [this.yarali, this.surucu, this.polis, this.sag1, this.sag2, this.izl1, this.izl2]) {
        if (n) { n.gor = 0; n.birakSatir(); n._comel = 0; n._tasi = 0; }
      }
      if (!sessiz) toast('Olay temizlendi', 'Yol trafiğe açıldı.');
    },

    /* Aktör yürütme yardımcısı */
    yurut(n, tx, tz, hiz, dt) {
      const dx = tx - n.x, dz = tz - n.z, d = Math.hypot(dx, dz);
      if (d < .18) { n.v *= Math.exp(-dt * 10); return true; }
      const th = Math.atan2(dx, -dz);
      n.don(th, dt, 7);
      const v = Math.min(hiz, d * 3 + .35);
      n.v += (v - n.v) * Math.min(1, dt * 8);
      const step = Math.min(d, n.v * dt);
      n.x += dx / d * step;
      n.z += dz / d * step;
      n.y = ground(n.x, n.z, n.y + 1);
      return d < .28;
    },

    /* Çakar ve dörtlü ışıkları + yaklaşan şehir trafiğini yavaşlatma */
    isikVeTrafik(dt) {
      const fl = ((clock * 8) | 0) & 1;
      const dort = ((clock * 2.4) | 0) & 1;
      if (this.aracA.g.visible) {
        this.aracA.mDort.emissiveIntensity = dort ? 4.2 : 0;
        this.aracB.mDort.emissiveIntensity = dort ? 4.2 : 0;
      }
      if (this.polisArac.g.visible) {
        this.polisArac.mK.emissiveIntensity = fl ? 7.5 : .2;
        this.polisArac.mM.emissiveIntensity = fl ? .2 : 7.5;
        this.polisArac.spK.visible = !!fl;
        this.polisArac.spM.visible = !fl;
      }
      if (this.ambArac.g.visible) {
        this.ambArac.mM.emissiveIntensity = fl ? 7.5 : .4;
        this.ambArac.mK.emissiveIntensity = fl ? .4 : 7.5;
        this.ambArac.spM.visible = !!fl;
        this.ambArac.spM2.visible = !!fl;
        this.ambArac.spK.visible = !fl;
      }
      // Kaza motor dumanı (SRS.puf 7 argüman!)
      if (this.tip === 'kaza' && this.evre < 5) {
        this.dumanT -= dt;
        if (this.dumanT <= 0 && typeof SRS !== 'undefined' && SRS.puf) {
          this.dumanT = .22;
          const p = this.aracA.g.position;
          const h = -this.aracA.g.rotation.y;
          SRS.puf(p.x + Math.sin(h) * 1.5, p.y + 1.05, p.z - Math.cos(h) * 1.5, (Math.random() - .5) * .35, (Math.random() - .5) * .35, .62, 0);
        }
      }
      // Çevredeki normal trafik araçlarını kaza bölgesinde durdur/yavaşlat
      if (this.merkez && typeof cars !== 'undefined') {
        const [mx, mz] = this.merkez;
        for (const filo of [cars, dol]) {
          for (const c of filo.a) {
            if (!c.r) continue;
            const dx = mx - (c.gx ?? c.x), dz = mz - (c.gz ?? c.z), d2 = dx * dx + dz * dz;
            if (d2 > 900) continue;
            const d = Math.sqrt(d2);
            const dot = (dx * Math.sin(c.hh) - dz * Math.cos(c.hh)) / (d || 1);
            if (dot > .18 && d < 28) {
              const lim = d < 14 ? 0 : (d - 14) * .38;
              if (c.cv > lim) c.cv = Math.max(lim, c.cv - dt * 9);
              if (d < 14.5) c.carp = Math.max(c.carp || 0, clock + .18);
            }
          }
        }
      }
    },

    tik(dt, px, pz) {
      // Otomatik kaza / yaralı NPC kontrolü
      if (!this.aktif) {
        if (S.mode === 'ride' && S.z < 15000 && !DLG_.acik && !SEMT.kavga) {
          // Yakında yere düşmüş bir NPC varsa otomatik 112 ambulans çağır!
          if (typeof NPC !== 'undefined' && NPC.yk) {
            for (const n of NPC.yk) {
              if (n.sl && n.sl.d === 'YAT' && n.D < 32) {
                this.baslat('ambulans', true);
                return;
              }
            }
          }
          this.otoSayac -= dt;
          if (this.otoSayac <= 0) {
            this.otoSayac = 78 + Math.random() * 45;
            if (this.baslat('kaza', false)) {
              const d = Math.round(Math.hypot(this.merkez[0] - px, this.merkez[1] - pz));
              toast('İleride Trafik Kazası', `${d} m ötede kaza oldu. Polis ve 112 ambulans bölgeye sevk ediliyor.`);
            }
          }
        }
        return;
      }

      // Oyuncu 260 m'den fazla uzaklaştıysa sahneyi temizle
      if (Math.hypot(this.merkez[0] - px, this.merkez[1] - pz) > 260) {
        this.temizle(true);
        return;
      }

      this.t += dt;
      this.isikVeTrafik(dt);

      const y = this.yol;
      const [mx, mz, mh, fx, fz, rx_, rz_] = this.merkez;
      const polDurS = y.sKaza - y.d * 13.5;
      const ambDurS = y.sKaza - y.d * 6.8;

      // EVRE 0: Kaza anı ve şaşkınlık (0 -> 2.8 sn)
      if (this.evre === 0) {
        SIREN.tik(dt, this.ambArac.g.position.x, this.ambArac.g.position.z, true);
        if (this.t > 2.6) { this.evre = 1; this.t = 0; }
      }

      // EVRE 1: Polis aracı ve 112 Ambulans yoldan sirenle gelip kaza gerisinde durur
      else if (this.evre === 1) {
        const polKal = (polDurS - this.polS) * y.d;
        const ambKal = (ambDurS - this.ambS) * y.d;
        const pv = polKal <= .25 ? 0 : clamp(Math.sqrt(polKal * 4.2), 1.4, 14);
        const av = ambKal <= .25 ? 0 : clamp(Math.sqrt(ambKal * 4.0), 1.4, 14.5);
        this.polS += pv * dt * y.d;
        this.ambS += av * dt * y.d;

        const pP = y.nokta(this.polS, -.8);
        yerlestirArac(this.polisArac.g, pP[0], pP[1], pP[2]);
        for (const tk of this.polisArac.tekerler) tk.rotation.x -= pv * dt / .34;

        const aP = y.nokta(this.ambS, .55);
        yerlestirArac(this.ambArac.g, aP[0], aP[1], aP[2]);
        for (const tk of this.ambArac.tekerler) tk.rotation.x -= av * dt / .38;

        SIREN.tik(dt, aP[0], aP[1], pv > .4 || av > .4);

        if (polKal <= .35 && ambKal <= .35) {
          this.evre = 2; this.t = 0;
          SIREN.sus();
          // Polis aracı kapısından Polis Memuru iner ve konileri yerleştirir
          this.polis.x = pP[0] + pP[5] * 1.4;
          this.polis.z = pP[1] + pP[6] * 1.4;
          this.polis.y = ground(this.polis.x, this.polis.z);
          this.polis.h = pP[2]; this.polis.gor = 1;
          this.polis.der('Açılın arkadaşlar, yolu emniyete alıyoruz!', 3.6);

          // Konileri polis aracının arkasına diz
          for (let i = 0; i < 4; i++) {
            const cP = y.nokta(this.polS - y.d * (4.2 + i * 2.2), -.9 + i * .35);
            this.koniler[i].position.set(cP[0], ground(cP[0], cP[1]), cP[1]);
            this.koniler[i].visible = true;
          }

          // 112 Sağlık ekibi arka kapıların önünde hazırlanır
          const arkaX = aP[0] - aP[3] * 3.1, arkaZ = aP[1] - aP[4] * 3.1;
          this.sag1.x = arkaX - aP[5] * .42; this.sag1.z = arkaZ - aP[6] * .42;
          this.sag1.y = ground(this.sag1.x, this.sag1.z); this.sag1.h = aP[2]; this.sag1.gor = 1;
          this.sag2.x = arkaX + aP[5] * .42; this.sag2.z = arkaZ + aP[6] * .42;
          this.sag2.y = ground(this.sag2.x, this.sag2.z); this.sag2.h = aP[2]; this.sag2.gor = 1;
          this.sag1.der('112 burada! Sedyeyi indiriyoruz.', 3.4);

          // Sedye ambulansın arkasında açılır
          this.sedye.g.visible = true;
          this.sedye.ayaklar.scale.y = 1;
          this.sedye.ust.position.y = .72;
          this.sedPos = [arkaX, ground(arkaX, arkaZ), arkaZ, aP[2]];
        }
      }

      // EVRE 2: Arka kapılar açılır, 112 ekibi sedyeyle yaralıya yürür ve çömelip ilk müdahale yapar
      else if (this.evre === 2) {
        this.kapiAci = Math.min(2.05, this.kapiAci + dt * 2.4);
        this.ambArac.solKapi.rotation.y = -this.kapiAci;
        this.ambArac.sagKapi.rotation.y = this.kapiAci;

        // Polis kaza araçlarının yanına gelip trafiği/sürücüyü kontrol eder
        const pHedX = mx - fx * 3.2 - rx_ * 1.4, pHedZ = mz - fz * 3.2 - rz_ * 1.4;
        if (this.yurut(this.polis, pHedX, pHedZ, 1.55, dt)) {
          this.polis.yer = { h: Math.atan2(mx - this.polis.x, -(mz - this.polis.z)) };
          this.polis.ck = 'konus1';
        }

        // Sedye hedefi: yaralının tam yanı
        const yx = this.yarali.x, yz = this.yarali.z;
        const sedHedX = yx + rx_ * .95, sedHedZ = yz + rz_ * .95;
        const sDx = sedHedX - this.sedPos[0], sDz = sedHedZ - this.sedPos[2], sL = Math.hypot(sDx, sDz);

        if (sL > .32) {
          const sh = Math.atan2(sDx, -sDz);
          const step = Math.min(sL, dt * 1.45);
          this.sedPos[0] += sDx / sL * step;
          this.sedPos[2] += sDz / sL * step;
          this.sedPos[1] = ground(this.sedPos[0], this.sedPos[2]);
          this.sedPos[3] = sh;
          const sfX = Math.sin(sh), sfZ = -Math.cos(sh);
          this.sag1._tasi = 1; this.sag1._comel = 0;
          this.sag2._tasi = 1; this.sag2._comel = 0;
          this.yurut(this.sag1, this.sedPos[0] + sfX * 1.12, this.sedPos[2] + sfZ * 1.12, 1.65, dt);
          this.yurut(this.sag2, this.sedPos[0] - sfX * 1.12, this.sedPos[2] - sfZ * 1.12, 1.65, dt);
        } else {
          // Sedye yaralının yanına indi — sağlık görevlileri çömelip müdahale ediyor
          this.sedPos[3] = this.yarali.h;
          this.sag1._tasi = 0; this.sag1._comel = 1;
          this.sag2._tasi = 0; this.sag2._comel = 1;
          this.sag1.v = 0; this.sag2.v = 0;
          const p1x = yx - rx_ * .72 + fx * .32, p1z = yz - rz_ * .72 + fz * .32;
          const p2x = yx - rx_ * .72 - fx * .38, p2z = yz - rz_ * .72 - fz * .38;
          this.sag1.x = lerp(this.sag1.x, p1x, Math.min(1, dt * 5));
          this.sag1.z = lerp(this.sag1.z, p1z, Math.min(1, dt * 5));
          this.sag1.y = ground(this.sag1.x, this.sag1.z);
          this.sag1.don(Math.atan2(yx - this.sag1.x, -(yz - this.sag1.z)), dt, 6);
          this.sag2.x = lerp(this.sag2.x, p2x, Math.min(1, dt * 5));
          this.sag2.z = lerp(this.sag2.z, p2z, Math.min(1, dt * 5));
          this.sag2.y = ground(this.sag2.x, this.sag2.z);
          this.sag2.don(Math.atan2(yx - this.sag2.x, -(yz - this.sag2.z)), dt, 6);

          // Sedyeyi hafif alçalt (yaralıyı almak için)
          this.sedye.ayaklar.scale.y = lerp(this.sedye.ayaklar.scale.y, .35, Math.min(1, dt * 4));
          this.sedye.ust.position.y = lerp(this.sedye.ust.position.y, .28, Math.min(1, dt * 4));

          if (!this._mSoz && this.t > 4.2) {
            this._mSoz = 1;
            this.sag1.der('Nabız düzenli, boyunluğu taktık. Sedyeye alıyoruz!', 3.8);
          }
          if (this.t > 8.2) {
            this.evre = 3; this.t = 0; this._mSoz = 0;
            this.sag2.der('Bir, iki, üç… Dikkatlice kaldıralım!', 3.2);
          }
        }
        this.sedye.g.position.set(this.sedPos[0], this.sedPos[1], this.sedPos[2]);
        this.sedye.g.rotation.set(0, -this.sedPos[3], 0);
      }

      // EVRE 3: Yaralı sedyeye yatırılır, sedye yükseltilir ve iki sağlıkçı sedyeyi ambulansa götürür
      else if (this.evre === 3) {
        const aP = y.nokta(this.ambS, .55);
        const arkaX = aP[0] - aP[3] * 3.25, arkaZ = aP[1] - aP[4] * 3.25;
        if (this.t < 1.6) {
          // Yaralı yumuşakça sedyenin turuncu şiltesine alınır ve sedye sürüş yüksekliğine kalkar
          const k = sm(0, 1.5, this.t);
          this.sedye.ayaklar.scale.y = lerp(.35, 1, k);
          this.sedye.ust.position.y = lerp(.28, .72, k);
          this.yarali.x = lerp(this.yarali.x, this.sedPos[0], Math.min(1, dt * 6));
          this.yarali.z = lerp(this.yarali.z, this.sedPos[2], Math.min(1, dt * 6));
          this.yarali.y = this.sedPos[1] + this.sedye.ust.position.y + .06;
          this.yarali.h = this.sedPos[3];
          this.sag1._comel = k < .5 ? 1 : 0; this.sag2._comel = k < .5 ? 1 : 0;
          this.sag1._tasi = k >= .5 ? 1 : 0; this.sag2._tasi = k >= .5 ? 1 : 0;
        } else {
          // Sedyeyi ambulansın açık arka kapılarına doğru sür
          const dx = arkaX - this.sedPos[0], dz = arkaZ - this.sedPos[2], l = Math.hypot(dx, dz);
          const sh = l > .25 ? Math.atan2(dx, -dz) : aP[2];
          const step = Math.min(l, dt * 1.42);
          if (l > .15) {
            this.sedPos[0] += dx / l * step;
            this.sedPos[2] += dz / l * step;
          }
          this.sedPos[1] = ground(this.sedPos[0], this.sedPos[2]);
          this.sedPos[3] += angD(this.sedPos[3], sh) * Math.min(1, dt * 5);

          const sfX = Math.sin(this.sedPos[3]), sfZ = -Math.cos(this.sedPos[3]);
          this.sag1._tasi = 1; this.sag2._tasi = 1;
          this.sag1._comel = 0; this.sag2._comel = 0;
          this.yurut(this.sag1, this.sedPos[0] + sfX * 1.12, this.sedPos[2] + sfZ * 1.12, 1.65, dt);
          this.yurut(this.sag2, this.sedPos[0] - sfX * 1.12, this.sedPos[2] - sfZ * 1.12, 1.65, dt);

          // Yaralı sedye üstünde yatmaya devam eder
          this.yarali.x = this.sedPos[0];
          this.yarali.z = this.sedPos[2];
          this.yarali.y = this.sedPos[1] + .78;
          this.yarali.h = this.sedPos[3];

          if (l < .38) {
            this.evre = 4; this.t = 0;
            this.sag1.der('Sedyeyi içeri sürüyoruz, kapıları kapatın!', 3.2);
          }
        }
        this.sedye.g.position.set(this.sedPos[0], this.sedPos[1], this.sedPos[2]);
        this.sedye.g.rotation.set(0, -this.sedPos[3], 0);
      }

      // EVRE 4: Sedye ve yaralı ambulansın içine kayar, sağlıkçılar biner, arka kapılar kapanır
      else if (this.evre === 4) {
        const aP = y.nokta(this.ambS, .55);
        const icX = aP[0] - aP[3] * .65, icZ = aP[1] - aP[4] * .65;
        const k = sm(0, 2.2, this.t);
        this.sedPos[0] = lerp(this.sedPos[0], icX, Math.min(1, dt * 3.5));
        this.sedPos[2] = lerp(this.sedPos[2], icZ, Math.min(1, dt * 3.5));
        this.sedPos[3] += angD(this.sedPos[3], aP[2]) * Math.min(1, dt * 6);
        // Ambulansın tabanına girerken ayaklar katlanır
        this.sedye.ayaklar.scale.y = lerp(1, .15, k);
        this.sedye.ust.position.y = lerp(.72, .74, k);
        this.sedye.g.position.set(this.sedPos[0], ground(aP[0], aP[1]), this.sedPos[2]);
        this.sedye.g.rotation.set(0, -this.sedPos[3], 0);

        this.yarali.x = this.sedPos[0];
        this.yarali.z = this.sedPos[2];
        this.yarali.y = ground(aP[0], aP[1]) + .80;
        this.yarali.h = this.sedPos[3];

        if (this.t > 2.0) {
          // Sağlıkçılar içeri biner, arka kapılar kapanır
          this.sag1.gor = 0; this.sag1.birakSatir(); this.yelek1.visible = false;
          this.sag2.gor = 0; this.sag2.birakSatir(); this.yelek2.visible = false;
          this.yarali.gor = 0; this.yarali.birakSatir();
          this.sedye.g.visible = false;
          this.kapiAci = Math.max(0, this.kapiAci - dt * 2.8);
          this.ambArac.solKapi.rotation.y = -this.kapiAci;
          this.ambArac.sagKapi.rotation.y = this.kapiAci;
        }
        // Polis memuru aracına döner
        const pP = y.nokta(this.polS, -.8);
        this.yurut(this.polis, pP[0] + pP[5] * 1.35, pP[1] + pP[6] * 1.35, 1.5, dt);

        if (this.t > 3.6 && this.kapiAci <= .02) {
          this.evre = 5; this.t = 0;
          this.polis.gor = 0; this.polis.birakSatir();
          for (const kn of this.koniler) kn.visible = false;
          this.ambHiz = 1;
          this.polHiz = 0;
          toast('112 Ambulans Hareket Etti', 'Yaralı sedyeyle ambulansa alındı ve hastaneye sevk ediliyor.');
        }
      }

      // EVRE 5: Ambulans sirenle uzaklaşır, ardından polis aracı ve kaza temizlenir
      else if (this.evre === 5) {
        this.ambHiz = Math.min(15.5, this.ambHiz + dt * 4.8);
        this.ambS += this.ambHiz * dt * y.d;
        const aP = y.nokta(this.ambS, 1.4);
        yerlestirArac(this.ambArac.g, aP[0], aP[1], aP[2]);
        for (const tk of this.ambArac.tekerler) tk.rotation.x -= this.ambHiz * dt / .38;
        SIREN.tik(dt, aP[0], aP[1], true);

        if (this.t > 2.2) {
          this.polHiz = Math.min(13.5, this.polHiz + dt * 4.2);
          this.polS += this.polHiz * dt * y.d;
          const pP = y.nokta(this.polS, -1.1);
          yerlestirArac(this.polisArac.g, pP[0], pP[1], pP[2]);
          for (const tk of this.polisArac.tekerler) tk.rotation.x -= this.polHiz * dt / .34;
        }
        // Yolun sonuna ulaşınca veya 8.5 sn geçince sahneyi temizle
        const bit = this.t > 8.5 || this.ambS <= .5 || this.ambS >= y.len - .5;
        if (bit) {
          this.temizle(true);
          return;
        }
      }

      // Aktif kaza/kurtarma NPC iskeletlerini güncelle
      for (const n of [this.yarali, this.surucu, this.polis, this.sag1, this.sag2, this.izl1, this.izl2]) {
        if (!n || !n.gor) continue;
        n.D = Math.hypot(n.x - px, n.z - pz);
        n.tik(Math.min(.05, dt), false);
      }
    }
  };

  /* ---- Ana modül ---- */
  return {
    ok: false,
    kare: 0,
    kur() {
      if (this.ok) return;
      this.ok = true;
      ALIS.kur();
      KOSUCU.kur();
      BALIKCI.kur();
    },
    tik(dt) {
      if (!this.ok || !NPC.ok || !ANI.ok2) return;
      this.kare++;
      const px = S.mode === 'fly' ? cam.position.x : S.x;
      const pz = S.mode === 'fly' ? cam.position.z : S.z;
      // Şehir dışındaysa (Sümela/Maçka) sadece temiz kal
      if (pz > 15000) {
        if (KAZA.aktif) KAZA.temizle(true);
        return;
      }
      ALIS.tik(dt, px, pz, this.kare);
      KOSUCU.tik(dt, px, pz, this.kare);
      BALIKCI.tik(dt, px, pz, this.kare);
      KAZA.tik(dt, px, pz);
    },
    kazaBaslat(elle = true) {
      return KAZA.baslat('kaza', elle);
    },
    ambulansCagir() {
      return KAZA.baslat('ambulans', true);
    },
    kazaTemizle(sessiz = false) {
      KAZA.temizle(sessiz);
    },
    kazaNokta() {
      if (!KAZA.aktif || !KAZA.merkez) return null;
      return KAZA.evre === 5
        ? [KAZA.ambArac.g.position.x, KAZA.ambArac.g.position.z]
        : [KAZA.merkez[0], KAZA.merkez[1]];
    },
    yenile() {
      const px = S.x, pz = S.z;
      for (const a of ALIS.kisi) { a.aktif = false; a.n.gor = 0; a.n.birakSatir(); a.sag.visible = false; if (a.sol) a.sol.visible = false; ALIS.yerlestir(a, px, pz); }
      for (const a of KOSUCU.kisi) { a.aktif = false; a.n.gor = 0; a.n.birakSatir(); KOSUCU.yerlestir(a, px, pz); }
      for (const a of BALIKCI.kisi) { BALIKCI.birak(a); BALIKCI.yerlestir(a, px, pz); }
      toast('Şehir Canlandırıldı', 'Çevredeki alışverişçiler, sahil koşucuları ve balıkçılar yenilendi.');
    },
    durum() {
      const a = ALIS.kisi.filter(x => x.aktif).length;
      const k = KOSUCU.kisi.filter(x => x.aktif).length;
      const b = BALIKCI.kisi.filter(x => x.aktif).length;
      const evreAd = ['Kaza anı', 'Polis & 112 yolda', 'İlk müdahale', 'Sedyeyle taşıma', 'Ambulansa yükleme', 'Hastaneye sevk'];
      return `Alışveriş: ${a} · Koşucu: ${k} · Balıkçı: ${b}` + (KAZA.aktif ? ` · Olay: ${evreAd[KAZA.evre]}` : '');
    }
  };
})();
