/* =====================================================================
   BABA. — Match3D: kariyer maçının gerçekçi 3D yayın görüntüsü (Three.js r164, yerel)
   Maç mantığı Match2D'de kalır; bu dosya yalnız gösterir. Match2D her karede push() ile konumları,
   emit() ile olayları (vuruş, uzanış, müdahale, gol) yollar. Görüntü DELAY saniye geriden gelir:
   böylece vuruştan önce ayak savrulur ve hareketler ileriye bakılarak yumuşatılır.
   Varlıklar: data/match3d (tools/match3d/build.py üretir; MakeHuman CC0 + CMU mocap).
   ===================================================================== */
const Match3D = (() => {
  'use strict';
  const W = 105, H = 68, DELAY = .5, D2R = Math.PI / 180;
  const T = (tr, en) => (typeof I18N !== 'undefined' && I18N.lang === 'en') ? en : tr;
  const clamp = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const rgb = h => { h = String(h || '#888').replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); const n = parseInt(h, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const lum = c => { const [r, g, b] = rgb(c); return (r * 299 + g * 587 + b * 114) / 1000; }, cd = (a, b) => { const x = rgb(a), y = rgb(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); };
  const hash = t => { let h = 7; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) >>> 0; return h; };
  const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const base = (() => { const s = document.currentScript && document.currentScript.src; return s ? new URL('../', s).href : new URL('./', location.href).href; })();
  const supported = (() => { try { const c = document.createElement('canvas'); return !!c.getContext('webgl2'); } catch (e) { return false; } })();
  const pref = { get: () => { try { return localStorage.getItem('baba_match_view') !== '2d'; } catch (e) { return true; } }, set: v => { try { localStorage.setItem('baba_match_view', v ? '3d' : '2d'); } catch (e) {} } };

  /* ---------- varlıklar (bir kez yüklenir) ---------- */
  let THREE = null, A = null, loading = null, hz = 60, probing = false;
  // ekranın yenileme hızı: 3D yüklenirken, sahne henüz boşken ölçülür (60 / 90 / 120 / 144)
  function probeHz() { if (probing) return; probing = true; const d = []; let l = 0; const f = t => { if (l) d.push(t - l); l = t; if (d.length < 50) return requestAnimationFrame(f); d.sort((a, b) => a - b); const m = 1000 / Math.max(3, d[14]); hz = [60, 75, 90, 120, 144, 165, 240].reduce((a, b) => Math.abs(b - m) < Math.abs(a - m) ? b : a); probing = false; }; requestAnimationFrame(f); }
  // uzaktaki oyuncu ve gölge için sade üçgen listesi: yakın köşeler birleşir, aynı tamponun sonuna eklenir
  function addLod(g, cell) { const P = g.attributes.position, Uv = g.attributes.uv, I = g.index.array, map = new Map(), rep = new Uint16Array(P.count); for (let i = 0; i < P.count; i++) { const k = Math.round(P.getX(i) / cell) + '|' + Math.round(P.getY(i) / cell) + '|' + Math.round(P.getZ(i) / cell) + '|' + Math.round(Uv.getX(i) * 14) + '|' + Math.round(Uv.getY(i) * 14); if (!map.has(k)) map.set(k, i); rep[i] = map.get(k); }
    const o = []; for (let i = 0; i < I.length; i += 3) { const a = rep[I[i]], b = rep[I[i + 1]], c = rep[I[i + 2]]; if (a !== b && b !== c && a !== c) o.push(a, b, c); } const n = new Uint16Array(I.length + o.length); n.set(I); n.set(o, I.length); g.setIndex(new THREE.BufferAttribute(n, 1)); g.lod = [[0, I.length], [I.length, o.length]]; g.setDrawRange(0, I.length); }
  // MakeHuman bind pose, metres. Use the same continuous field for cloth and skin.
  function athlete(g, hdr, build) {
    const V = THREE.Vector3, joint = name => new V().fromArray(hdr.joints[hdr.bones.indexOf('Left' + name)]);
    const segments = [
      ['UpLeg', 'Leg', .119, .42, [.055, .11, .15]],
      ['Leg', 'Foot', .084, .33, [.065, .11, .14]],
      ['Arm', 'ForeArm', .089, .43, [.025, .08, .13]],
      ['ForeArm', 'Hand', .067, .29, [.02, .05, .075]]
    ].map(([a,b,r,peak,gains]) => ({line:new THREE.Line3(joint(a),joint(b)), r, peak, gain:gains[build]}));
    const p = new V(), d = new V(), center = new V(), elbow = joint("ForeArm");
    const source = g.attributes.position, pos = source.clone();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      if (y < .115 || y > 1.5) continue;
      p.set(Math.abs(x), y, z);
      const chest = ss(1.09,1.34,y) * (1-ss(1.4,1.5,y)) * (1-ss(.18,.275,p.x));
      const waist = ss(.93,1.065,y) * (1-ss(1.065,1.24,y)) * (1-ss(.15,.22,p.x));
      const taper = chest * [0,.022,.042][build] - waist * [.055,.035,.008][build];
      let dx = p.x * taper, dy = 0, dz = z * taper;
      for (const {line,r,peak,gain} of segments) {
        const t = line.closestPointToPointParameter(p, true);
        if (t <= 0 || t >= 1) continue;
        d.subVectors(p,line.at(t,center));
        const w = gain * ss(0,peak,t) * (1-ss(peak,1,t)) * (1-ss(r*.77,r,d.length()));
        dx += d.x*w; dy += d.y*w; dz += d.z*w;
        // kas kütleleri: baldır (iç baş daha dolgun ve alçak), ön/arka üst bacak, diz inceliği, pazu, arka kol, ön kol
        const D=d.length()||1, on=d.z/D, dis=d.x/D, tp=(m,q)=>Math.exp(-((t-m)**2)/(q*q)), gz=[.8,1,1.2][build]*(1-ss(r*.95,r*1.35,D)); let k=0;
        if(line===segments[1].line) k=.011*tp(.25,.13)*Math.max(0,-on+.15)*(1+.35*Math.max(0,-dis))-.004*tp(.62,.2)-.003*tp(.02,.06);
        else if(line===segments[0].line) k=.009*tp(.45,.22)*Math.max(0,on)+.006*tp(.5,.2)*Math.max(0,-on)+.006*tp(.78,.09)*Math.max(0,on*.6-dis*.8)-.004*tp(.95,.05);
        else if(line===segments[2].line) k=.007*tp(.58,.17)*Math.max(0,on)+.006*tp(.42,.18)*Math.max(0,-on)+.007*tp(.16,.14)*Math.max(0,dis);
        else k=.006*tp(.2,.15)-.002*tp(.8,.2);
        k*=gz/D; dx+=d.x*k; dy+=d.y*k; dz+=d.z*k;
      }
      // Preserve volume beside the elbow crease during flexion.
      d.subVectors(p,elbow);
      const jointVolume = .105 * (1-ss(.04,.105,d.length()));
      dx += jointVolume*d.x; dz += jointVolume*d.z;
      pos.setXYZ(i,x+Math.sign(x)*dx,y+dy,z+dz);
    }
    g.setAttribute('position',pos);
    // Transport normals through the deformation without hardening UV seams.
    const normals = g.attributes.normal.clone(), original = g.attributes.normal;
    const a = new V(), b = new V(), n = new V(), rot = new THREE.Quaternion();
    const before = new THREE.BufferGeometry();
    before.setAttribute('position',source); before.setIndex(g.index);
    before.computeVertexNormals();
    g.deleteAttribute('normal'); g.computeVertexNormals();
    for (let i=0; i<pos.count; i++) {
      a.fromBufferAttribute(before.attributes.normal,i); b.fromBufferAttribute(g.attributes.normal,i);
      if (!a.lengthSq() || !b.lengthSq()) continue;
      n.fromBufferAttribute(original,i).applyQuaternion(rot.setFromUnitVectors(a,b));
      normals.setXYZ(i,n.x,n.y,n.z);
    }
    g.setAttribute('normal',normals);
    return g;
  }
  function relaxHands(g) { // parmaklar avuca doğru gevşekçe kıvrılır, yelpaze gibi açık kalmaz
    const p = g.attributes.position, n = g.attributes.normal, J = [.488, 1.082, .207], N = [-.6824, -.6787, -.2713], D0 = [.265, -.354, .897], q = D0[0] * N[0] + D0[1] * N[1] + D0[2] * N[2], D = D0.map((v, i) => v - q * N[i]), dl = Math.hypot(...D); D.forEach((v, i) => { D[i] = v / dl; });
    const S = [N[1] * D[2] - N[2] * D[1], N[2] * D[0] - N[0] * D[2], N[0] * D[1] - N[1] * D[0]], dot = (a, x, y, z) => a[0] * x + a[1] * y + a[2] * z, T0 = .088, K = 1.8 / .11, pc = new THREE.BufferAttribute(Float32Array.from(p.array), 3);
    for (let i = 0; i < p.count; i++) { const sx = p.getX(i) < 0 ? -1 : 1, x = p.getX(i) * sx - J[0], y = p.getY(i) - J[1], z = p.getZ(i) - J[2]; if (Math.hypot(x, y, z) > .24) continue; let t = dot(D, x, y, z), a = dot(S, x, y, z), h = dot(N, x, y, z); if (t < .04 || Math.abs(h) > .075) continue;
      const th = a > .012; if (th) { const e = ss(.04, .12, t); a -= (a - .012) * .38 * e; h += .026 * e; } else a = lerp(a, -.034 + (a + .034) * .66, ss(.07, .15, t));
      const u = Math.max(0, t - T0), an = K * u * (th ? .35 : 1), c = Math.cos(an), w = Math.sin(an); if (u > 0) { const k = K * (th ? .35 : 1), bt = T0 + Math.sin(an) / k, bh = (1 - c) / k; t = bt - h * w; h = bh + h * c; }
      pc.setXYZ(i, (J[0] + D[0] * t + S[0] * a + N[0] * h) * sx, J[1] + D[1] * t + S[1] * a + N[1] * h, J[2] + D[2] * t + S[2] * a + N[2] * h);
      if (an > 0) { const nx = n.getX(i) * sx, ny = n.getY(i), nz = n.getZ(i), nt = dot(D, nx, ny, nz), na = dot(S, nx, ny, nz), nh = dot(N, nx, ny, nz), t2 = nt * c - nh * w, h2 = nt * w + nh * c; n.setXYZ(i, (D[0] * t2 + S[0] * na + N[0] * h2) * sx, D[1] * t2 + S[1] * na + N[1] * h2, D[2] * t2 + S[2] * na + N[2] * h2); } }
    g.setAttribute('position', pc); return g;
  }
  function neckSkirt(g) { // açık boyun kenarı yakanın altına iner
    const p=g.attributes.position, I=g.index.array, key=i=>Math.round(p.getX(i)*1e4)+','+Math.round(p.getY(i)*1e4)+','+Math.round(p.getZ(i)*1e4), n=new Map();
    for(let i=0;i<I.length;i+=3) for(let k=0;k<3;k++){const a=key(I[i+k]),b=key(I[i+(k+1)%3]),e=a<b?a+'|'+b:b+'|'+a;n.set(e,(n.get(e)||0)+1);}
    const rim=new Set(); n.forEach((c,e)=>{if(c===1) e.split('|').forEach(x=>rim.add(x));});
    const pos=p.clone(); for(let i=0;i<p.count;i++) if(p.getY(i)>1.4&&p.getY(i)<1.56&&Math.abs(p.getX(i))<.12&&rim.has(key(i))) pos.setXYZ(i,p.getX(i)*.9,p.getY(i)-.05,.018+(p.getZ(i)-.018)*.8);
    g.setAttribute('position',pos); return g;
  }
  function physique(p,h) {
    const keeper = p.pos === 'KL', striker = p.pos === 'FV' || p.pos === 'ST';
    let cm = Number(p.heightCm || p.height);
    if (cm > 1 && cm < 2.2) cm *= 100;
    if (!(cm >= 150 && cm <= 215)) cm = (keeper ? 185 : striker ? 177 : 170) + (h >>> 4) % (keeper ? 13 : 17);
    const kg = Number(p.weightKg || p.weight), bmi = kg * 10000 / (cm*cm);
    const build = bmi >= 16 && bmi <= 35 ? (bmi < 21.7 ? 0 : bmi < 24 ? 1 : 2) : (h >>> 12) % 3;
    return { body:A.bodies[build], scale:cm / (100*A.hdr.height) };
  }
  const eyeSurface = () => canvas(128, 128, x => { let g = x.createRadialGradient(64, 64, 20, 64, 64, 64); g.addColorStop(0, '#cdc4ba'); g.addColorStop(.6, '#b5a89d'); g.addColorStop(1, '#7d6a60'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); x.strokeStyle = 'rgba(150,60,50,.16)'; for (let i = 0; i < 14; i++) { const a = i * .45 + 1; x.beginPath(); x.moveTo(64 + Math.cos(a) * 60, 64 + Math.sin(a) * 60); x.lineTo(64 + Math.cos(a + .1) * 36, 64 + Math.sin(a + .1) * 36); x.stroke(); }
    g = x.createRadialGradient(64, 64, 9, 64, 64, 28); g.addColorStop(0, '#5b3a20'); g.addColorStop(.7, '#3a2314'); g.addColorStop(1, '#120a06'); x.fillStyle = g; x.beginPath(); x.arc(64, 64, 27, 0, 7); x.fill(); x.fillStyle = '#060404'; x.beginPath(); x.arc(64, 64, 11, 0, 7); x.fill(); x.fillStyle = 'rgba(0,0,0,.38)'; x.fillRect(0, 0, 128, 40); x.fillStyle = 'rgba(0,0,0,.2)'; x.fillRect(0, 40, 128, 9); });
  function skinFinish(Noise) {
    const perlin = new Noise();
    return canvas(256,256,(ctx,w,h)=>{
      const pixels = ctx.createImageData(w,h);
      for(let y=0; y<h; y++) for(let x=0; x<w; x++) {
        const v = 218 + 30*perlin.noise(x/14,y/14,.4) + 24*perlin.noise(x/1.8,y/1.8,.7);
        pixels.data.set([v,v,v,255],4*(y*w+x));
      }
      ctx.putImageData(pixels,0,0);
    });
  }
  // Reduced-order cloth. Four relative shapes are shared per kit and build.
  // Displacements are in bind-space metres, before skinning and the shadow pass.
  const CLOTH = 4, SIM = 8; // SIM: açılma, ileri/geri, yan, etek zıplaması, adım evresi, hız, gövde burulması, dalga zamanı
  function tailor(g, keeper, build) {
    const p = g.attributes.position, uv = g.attributes.uv;
    // kol ağzı: kenar halkası bulunur, bütün kol boyunca düzgün bir hizaya (üst kolun %60'ı) uzatılır
    const KA=[.1671,-.1916,-.0022], kolT=(ax,y,z)=>((ax-.18818)*KA[0]+(y-1.3996)*KA[1]+(z-.02142)*KA[2])/.06464, kolA=(ax,y,z,t)=>Math.atan2(z-.02142+t*.00219,(ax-.18818-t*.16711)*.754+(y-1.3996+t*.19161)*.657), agiz=[];
    if(!keeper) { const I=g.index.array, key=i=>Math.round(p.getX(i)*2e3)+','+Math.round(p.getY(i)*2e3)+','+Math.round(p.getZ(i)*2e3), n=new Map(); for(let i=0;i<I.length;i+=3) for(let k=0;k<3;k++){ const a=I[i+k],b=I[i+(k+1)%3],A0=key(a),B0=key(b),e=A0<B0?A0+'|'+B0:B0+'|'+A0,q=n.get(e)||[0,a,b]; q[0]++; n.set(e,q); }
      n.forEach(([c,a,b])=>{ if(c!==1) return; for(const i of [a,b]) { const x=p.getX(i),y=p.getY(i),z=p.getZ(i); if(uv.getY(i)>.405&&x>.2&&y>1.12) { const t=kolT(x,y,z); if(t>.2) agiz.push([kolA(x,y,z,t),t]); } } }); }
    const agizT=an=>{ let w=0,s0=0; for(const [a,t] of agiz){ let d=Math.abs(a-an); if(d>Math.PI) d=2*Math.PI-d; const q=1/(d*d+.004); w+=q; s0+=q*t; } return w?s0/w:.5; };
    const shapes = Array.from({length:CLOTH}, () => new THREE.BufferAttribute(new Float32Array(p.count*3),3));
    for (let i=0; i<p.count; i++) {
      const x=p.getX(i), y=p.getY(i), z=p.getZ(i), ax=Math.abs(x), v=uv.getY(i);
      if (v<.158 && uv.getX(i)<.5 && y>.14 && y<.46) { // çorap altında tekmelik
        const t=(.507-y)/.435, cx=.153+t*.043, cz=.031-t*.012, qx=ax-cx, qz=z-cz, D=Math.hypot(qx,qz)||1, w=ss(.12,.2,t)*(1-ss(.62,.72,t))*ss(.35,.75,qz/D); if(w>0) p.setXYZ(i,Math.sign(x)*(ax+qx/D*.0045*w),y,z+qz/D*.0045*w); }
      if (v<.158 || y<.57 || y>1.42) continue; // gloves, boots, socks and collar
      const shirt=v>.405;
      if (shirt && ax>.17 && y>1.12) { // kol: kumaş omuzdan dirseğe kola oturur, balon gibi şişmez
        const t=((ax-.18818)*.16711-(y-1.3996)*.19161-(z-.02142)*.00219)/.06464, cx=.18818+t*.16711, cy=1.3996-t*.19161, cz=.02142-t*.00219;
        const qx=ax-cx, qy=y-cy, qz=z-cz, d=Math.hypot(qx,qy,qz), w=ss(-.42,.05,t)*(1-ss(.125,.15,d))*(keeper?1-ss(.5,.72,t):1), lim=(keeper?.060:lerp(.066,.0615,ss(0,.45,t)))+[0,.003,.0105][build||0], uz=keeper||t<.06||!agiz.length?0:(t-.06)*(.54/Math.max(.12,agizT(kolA(ax,y,z,t))-.06)-1)*ss(.06,.3,t);
        { const f=w>0 && d>lim ? lerp(1,(lim+(d-lim)*.22)/d,w) : 1; if (f<1 || uz) p.setXYZ(i,Math.sign(x)*(cx+qx*f+uz*.167),cy+qy*f-uz*.192,cz+qz*f); }
      }
      let dx=x, dz=z-.028, room, phase;
      if (shirt) {
        // Pin the shoulder seam and sleeve, open the lower hem over the waistband.
        room=.028*(1-ss(1.01,1.4,y))*(1-ss(.07,.111,ax));
        phase=31*(y-.94)+18*x;
      } else {
        // Each leg has its own axis. Leave the inner seam still to avoid crossing.
        dx-=Math.sign(x)*(.11+(.93-y)*.105);
        dz=z-.02;
        room=.021*(1-ss(.63,.93,y))*ss(.035,.095,ax);
        phase=29*(y-.6)+Math.sign(x)*1.57;
      }
      if (!room) continue;
      const r=Math.max(.03,Math.hypot(dx,dz)), nx=dx/r, nz=dz/r;
      const flare=room*(keeper && shirt ? .87 : 1);
      // All modes are radial. Their combined negative lobes cannot exceed opening.
      const factors=[1,nz,nx,Math.sin(phase+5*z)];
      for (let k=0;k<CLOTH;k++) {
        const d=flare*factors[k];
        shapes[k].setXYZ(i,nx*d,d*(shirt ? .19:.12),nz*d);
      }
    }
    // Compute changes, not absolute normals, preserving the imported seam shading.
    const tmp=new THREE.BufferGeometry();
    tmp.setIndex(g.index); tmp.setAttribute('position',p); tmp.computeVertexNormals();
    const baseNormals=tmp.attributes.normal.array.slice();
    const work=p.clone(); tmp.setAttribute('position',work);
    g.morphTargetsRelative=true;
    g.morphAttributes.position=shapes;
    g.morphAttributes.normal=shapes.map(shape=>{
      for(let j=0;j<work.array.length;j++) work.array[j]=p.array[j]+shape.array[j];
      tmp.computeVertexNormals();
      const n=tmp.attributes.normal.clone();
      for(let j=0;j<n.array.length;j++) n.array[j]-=baseNormals[j];
      return n;
    });
  }

  function newCloth(mesh) {
    return {weights:mesh.morphTargetInfluences, q:new Float32Array(CLOTH),
      velocity:new Float32Array(CLOTH), s:new Float32Array(SIM), sv:new Float32Array(3), ph:0, ready:false, vx:0, vz:0, yaw:0, vertical:0};
  }
  function clothStep(f,dt,vx,vz,yaw,phase,lift,wet,reset) {
    const q=f.q, vel=f.velocity, w=f.weights;
    if (reset || !f.ready) {
      q.fill(0); vel.fill(0); w.fill(0); f.sv.fill(0); f.s.fill(0); f.ph=phase; f.s[4]=phase;
      f.vx=vx; f.vz=vz; f.yaw=yaw; f.vertical=lift; f.ready=true;
      return;
    }
    if (!(dt>0)) return;
    const sn=Math.sin(yaw), cs=Math.cos(yaw);
    const turn=Math.atan2(Math.sin(yaw-f.yaw),Math.cos(yaw-f.yaw))/dt;
    const ax=(vx-f.vx)/dt, az=(vz-f.vz)/dt, vertical=(lift-f.vertical)/dt;
    f.vx=vx; f.vz=vz; f.yaw=yaw; f.vertical=lift;
    const speed=Math.min(1,Math.hypot(vx,vz)/8);
    const drag=.115*speed;
    const fore=clamp(-drag*(sn*vx+cs*vz)-.047*(sn*ax+cs*az),-1,1);
    const side=clamp(-drag*(cs*vx-sn*vz)-.047*(cs*ax-sn*az)-.105*turn,-1,1);
    const stride=Math.sin(phase*2*Math.PI);
    const open=clamp(speed*.76+Math.abs(vertical)*.16+.22*Math.abs(turn)+.12*speed*stride,0,1);
    const wave=clamp(speed*stride+.14*vertical+.07*turn,-1,1);
    // Etek ve sırt: az sönümlü yaylar. Rüzgâr geriye iter, frende öne savrulur, dönüşte dışa açılır, her adımda zıplar.
    { const S=f.s, sv=f.sv, wk=wet?.55:1, tg=[clamp(-(sn*vx+cs*vz)*.034-(sn*ax+cs*az)*.03,-.36,.45), clamp(-(cs*vx-sn*vz)*.045-(cs*ax-sn*az)*.04-turn*.09,-.5,.5), clamp(Math.cos(phase*4*Math.PI+.6)*speed*.9-vertical*.35,-1.2,1.2)];
      const n=Math.ceil(dt*120), g=dt/n, om=[13,12,26], ze=[.62,.55,.34]; for(let k=0;k<3;k++) for(let j=0;j<n;j++){ const o=om[k]*(wet?.8:1); sv[k]+=g*(o*o*(tg[k]*wk-S[k+1])-2*(wet?.8:ze[k])*o*sv[k]); S[k+1]+=g*sv[k]; }
      let dp=phase-f.ph; dp-=Math.round(dp); f.ph=phase; S[4]+=dp; S[5]+=(speed-S[5])*(1-Math.exp(-6*dt)); S[0]=S[5]; S[6]=Math.sin(phase*2*Math.PI)*S[5]+clamp(turn*.12,-.5,.5); S[7]+=dt*(1.2+S[5]*10)*(wet?.6:1); if(S[7]>500) S[7]-=500; }
    // Semi-implicit damped springs with bounded substeps, also at accelerated match speed.
    const steps=Math.ceil(dt*120), h=dt/steps;
    for(let k=0;k<CLOTH;k++) {
      const target=k===0?open:k===1?fore:k===2?side:wave;
      const omega=(k===3?32:k===0?18:22)*(wet ? .84:1);
      const damping=omega*(wet?1.7:1.06);
      for(let j=0;j<steps;j++) {
        vel[k]+=h*(omega*omega*(target-q[k])-damping*vel[k]);
        q[k]+=h*vel[k];
      }
    }
    const gain=wet ? .61:1;
    w[1]=gain*(q[1]<0?.2:.3)*clamp(q[1],-1,1); // koşarken kumaş gövdeye yakın kalır
    w[2]=gain*.31*clamp(q[2],-1,1);
    w[3]=gain*.22*clamp(q[3],-1,1);
    // Outward envelope: don't pull cloth inside its rest surface when braking.
    const radial=Math.hypot(w[1],w[2])+Math.abs(w[3]);
    w[0]=Math.max(radial,gain*.51*clamp(q[0],0,1));
  }

  function preload() {
    if (!supported) return Promise.reject(new Error('WebGL2 yok'));
    probeHz();
    return loading = loading || (async () => {
      const u = f => base + 'data/match3d/' + f + '?v=1';
      const get = async f => { const r = await fetch(u(f)); if (!r.ok) throw new Error(f + ' ' + r.status); return r; };
      const [three, hdr, bin, noise, mhd, mbin] = await Promise.all([import(base + 'js/vendor/three.module.min.js'), get('players.json').then(r => r.json()), get('players.bin').then(r => r.arrayBuffer()), import(base + 'js/vendor/ImprovedNoise.js'), get('moves.json').then(r => r.json()), get('moves.bin').then(r => r.arrayBuffer())]);
      THREE = three; if (document.fonts) await Promise.race([Promise.all([document.fonts.load('900 40px "Sofia XC"', 'AŞ9'), document.fonts.load('italic 900 40px "Sofia XC"', 'AŞ9')]).catch(() => {}), new Promise(z => setTimeout(z, 1500))]);
      const img = f => new Promise((res, rej) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = () => rej(new Error(f)); i.src = u(f); });
      const [s0, s1, s2, hair, cn, cgk, boot, ao, aog] = await Promise.all(['skin0.jpg', 'skin1.jpg', 'skin2.jpg', 'hair.webp', 'cloth-n.jpg', 'clothgk-n.jpg', 'boot.jpg', 'cloth-ao.jpg', 'clothgk-ao.jpg'].map(img));
      const bodies = [{},{},{}], geo = {}, view = (C, [o, n]) => new C(bin, o, n);
      for (const [k, m] of Object.entries(hdr.mesh)) {
        const mk = pos => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(view(Float32Array, pos), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(view(Int8Array, m.nor)), 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(view(Float32Array, m.uv), 2)); if (m.uv1) g.setAttribute('uv1', new THREE.BufferAttribute(view(Float32Array, m.uv1), 2)); g.setAttribute('skinIndex', new THREE.BufferAttribute(view(Uint8Array, m.si), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(view(Uint8Array, m.sw), 4, true)); g.setIndex(new THREE.BufferAttribute(view(Uint16Array, m.idx), 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .9, 0), 1.6); return g; };
        for (const [key, data] of [[k,m.pos],[k+'A',m.posA]]) {
          if (!data) continue;
          if (['skin','kit','kitgk'].includes(k)) {
            bodies.forEach((body,i)=>{
              body[key] = athlete(k==='skin' ? neckSkirt(relaxHands(mk(data))) : k==='kitgk' ? relaxHands(mk(data)) : mk(data),hdr,i);
              if (k==='kit' || k==='kitgk') tailor(body[key],k==='kitgk',i);
              addLod(body[key],.042);
            });
            geo[key] = bodies[1][key];
          } else {
            geo[key] = mk(data);
            addLod(geo[key],/^hair/.test(k) ? .05 : /^eye/.test(k) ? .012 : .042);
          }
        }
      }
      const clips = {}; for (const [src, B0] of [[hdr.clips, bin], [mhd, mbin]]) for (const [k, c] of Object.entries(src)) { const q = new Int16Array(B0, ...c.q), f = new Float32Array(q.length); for (let i = 0; i < q.length; i++) f[i] = q[i] / 32767; clips[k] = Object.assign({}, c, { q: f, h: new Float32Array(B0, ...c.h) }); }
      return A = { hdr, geo, bodies, clips, img: { finish:skinFinish(noise.ImprovedNoise), skin: [s0, s1, s2], hair, cn, cgk, boot, ao, aog } };
    })().catch(e => { loading = null; throw e; });
  }

  /* ---------- poz hesabı ---------- */
  const NB = 24, qn = (o, i) => { const l = 1 / Math.hypot(o[i], o[i + 1], o[i + 2], o[i + 3]); o[i] *= l; o[i + 1] *= l; o[i + 2] *= l; o[i + 3] *= l; };
  function mix(o, i, b, j, t) { const s = o[i] * b[j] + o[i + 1] * b[j + 1] + o[i + 2] * b[j + 2] + o[i + 3] * b[j + 3] < 0 ? -t : t, r = 1 - t; for (let k = 0; k < 4; k++) o[i + k] = o[i + k] * r + b[j + k] * s; qn(o, i); }
  function sample(c, f, mir, o) { // o: 24×4 + kalça (x,y,z)
    const n = c.n; f = c.loop ? ((f % n) + n) % n : clamp(f, 0, n - 1.001); const a = Math.floor(f), b = c.loop ? (a + 1) % n : Math.min(n - 1, a + 1), t = f - a, M = A.hdr.mirror;
    for (let i = 0; i < NB; i++) { const s = mir ? M[i] : i, x = (a * NB + s) * 4, y = (b * NB + s) * 4, k = i * 4; o[k] = c.q[x]; o[k + 1] = c.q[x + 1]; o[k + 2] = c.q[x + 2]; o[k + 3] = c.q[x + 3]; mix(o, k, c.q, y, t); if (mir) { o[k + 1] = -o[k + 1]; o[k + 2] = -o[k + 2]; } }
    for (let k = 0; k < 3; k++) o[96 + k] = lerp(c.h[a * 3 + k], c.h[b * 3 + k], t); if (mir) o[96] = -o[96];
  }
  const MB = new Float32Array(99); function blendM(o, b, t) { const M = A.hdr.mirror; for (let i = 0; i < NB; i++) { const j = M[i] * 4; MB[i * 4] = b[j]; MB[i * 4 + 1] = -b[j + 1]; MB[i * 4 + 2] = -b[j + 2]; MB[i * 4 + 3] = b[j + 3]; } MB[96] = -b[96]; MB[97] = b[97]; MB[98] = b[98]; blend(o, MB, t); } // sol-sağ aynalı poz
  function blend(o, b, t, leg) { if (t <= .001) return; for (let i = 0; i < NB; i++) { const w = leg == null ? t : t * leg[i]; if (w > .001) mix(o, i * 4, b, i * 4, w); } const w = leg == null ? t : t * leg[0]; for (let k = 96; k < 99; k++) o[k] = lerp(o[k], b[k], w); }
  const eul = (x, y, z) => { const e = new THREE.Euler(x * D2R, y * D2R, z * D2R, 'YXZ'), q = new THREE.Quaternion().setFromEuler(e); return [q.x, q.y, q.z, q.w]; };
  let POSE = null, BI = null;
  function poses() {
    if (POSE) return; BI = {}; A.hdr.bones.forEach((b, i) => { BI[b] = i; });
    const J = A.hdr.joints, PAR = A.hdr.parents;
    const mk = (d, hy) => { const o = new Float32Array(99); for (let i = 0; i < NB; i++) o[i * 4 + 3] = 1; for (const [b, e] of Object.entries(d)) (b[0] === '*' ? ['Left' + b.slice(1), 'Right' + b.slice(1)] : [b]).forEach((n, k) => { let q = eul(e[0], k ? -(e[1] || 0) : e[1] || 0, k ? -(e[2] || 0) : e[2] || 0); if (e[3]) { const a4 = new THREE.Quaternion(...q).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, e[3] * D2R, 0))); q = [a4.x, a4.y, a4.z, a4.w]; } o.set(q, BI[n] * 4); });
      if (hy == null) { const Q = [], P = []; let mn = 9; for (let i = 0; i < NB; i++) { const q = new THREE.Quaternion(o[i * 4], o[i * 4 + 1], o[i * 4 + 2], o[i * 4 + 3]); if (PAR[i] < 0) { Q[i] = q; P[i] = new THREE.Vector3(); } else { const p = PAR[i]; P[i] = new THREE.Vector3(J[i][0] - J[p][0], J[i][1] - J[p][1], J[i][2] - J[p][2]).applyQuaternion(Q[p]).add(P[p]); Q[i] = Q[p].clone().multiply(q); } if (/Foot|Toe/.test(A.hdr.bones[i])) mn = Math.min(mn, P[i].clone().add(new THREE.Vector3(0, -J[i][1], 0).applyQuaternion(Q[i])).y); } hy = -mn; }
      o[97] = hy; return o; };
    POSE = {
      ready: mk({ Hips: [16], LowerBack: [8], Spine: [8], Spine1: [4], Neck: [-14], Head: [-14], '*UpLeg': [-52, 8, 9], '*Leg': [62], '*Foot': [-25], '*Arm': [-28, 0, -14], '*ForeArm': [-62, -10, 0] }),
      crouch: mk({ Hips: [8], Spine: [6], Neck: [-6], '*UpLeg': [-26, 6, 5], '*Leg': [34], '*Foot': [-15], '*Arm': [-10, 0, -26], '*ForeArm': [-38, 0, 0] }),
      over: mk({ Spine: [-8], Spine1: [-10], '*Arm': [-25, 0, 128], '*ForeArm': [-34, 0, 0], LeftUpLeg: [-14], RightUpLeg: [10], '*Leg': [10] }),
      release: mk({ Hips: [8], Spine: [16], Spine1: [14], '*Arm': [-105, 0, 34], '*ForeArm': [-18, 0, 0], LeftUpLeg: [-26], RightUpLeg: [14], LeftLeg: [22], RightLeg: [12] }),
      dive: mk({ LowerBack: [-6], Spine1: [-6], Neck: [-10], '*Arm': [-22, 0, 122], '*ForeArm': [-8, 0, 0], LeftUpLeg: [-34, 0, 4], LeftLeg: [58], RightUpLeg: [6], RightLeg: [14] }, .93),
      slide: mk({ Hips: [-62], Spine: [18], Spine1: [14], Neck: [18], Head: [10], LeftUpLeg: [-26, 0, 8], LeftLeg: [6], RightUpLeg: [-54, -34, 0], RightLeg: [104], LeftArm: [40, 0, 20], RightArm: [50, 0, 10], '*ForeArm': [-30] }, .26),
      fall: mk({ Hips: [84], Spine: [-10], Neck: [-22], LeftUpLeg: [-30, 0, 6], LeftLeg: [70], RightUpLeg: [-6], RightLeg: [22], '*Arm': [-120, 0, 30], '*ForeArm': [-60] }, .2),
      trip: mk({ Hips: [26], Spine: [14], Spine1: [8], Neck: [-14], '*Arm': [-62, 0, 20], '*ForeArm': [-34, 0, 0], LeftUpLeg: [-62], LeftLeg: [74], RightUpLeg: [24], RightLeg: [50], RightFoot: [30] }),
      fly: mk({ Hips: [64], Spine: [6], Neck: [-30], Head: [-12], '*Arm': [-118, 0, 24], '*ForeArm': [-32, 0, 0], LeftUpLeg: [-14], LeftLeg: [48], RightUpLeg: [10], RightLeg: [34], '*Foot': [35] }),
      prone: mk({ Hips: [87], Spine: [-9], Spine1: [-4], Neck: [-30], Head: [-14, 20, 0], '*Arm': [-122, 0, 44], '*ForeArm': [-78, 0, 0], LeftUpLeg: [2, 0, 6], LeftLeg: [30], RightUpLeg: [-4, 0, 5], RightLeg: [10], '*Foot': [48] }),
      side: mk({ Hips: [88, 0, 0, 62], Spine: [18], Spine1: [12], Neck: [12], '*UpLeg': [-68, 0, 4], LeftLeg: [96], RightLeg: [78], '*Arm': [-64, 0, -6], '*ForeArm': [-46, 0, 0], '*Foot': [20] }),
      push: mk({ Hips: [56], Spine: [8], Neck: [-22], LeftUpLeg: [-108], LeftLeg: [98], RightUpLeg: [-46], RightLeg: [98], RightFoot: [34], '*Arm': [-64, 0, 6], '*ForeArm': [-10, 0, 0] }),
      lunge: mk({ Hips: [-8], Spine: [14], Neck: [-4], LeftUpLeg: [-74], LeftLeg: [16], RightUpLeg: [10], RightLeg: [86], RightFoot: [25], '*Arm': [8, 0, 48], '*ForeArm': [-28, 0, 0] }),
      sitroll: mk({ Hips: [-14, 0, 0, -18], Spine: [26], Spine1: [10], Neck: [6], LeftUpLeg: [-98], LeftLeg: [84], RightUpLeg: [-72, -26, 0], RightLeg: [122], RightArm: [42, 0, 18], LeftArm: [-30, 0, 14], '*ForeArm': [-22, 0, 0] }),
      jumpPrep: mk({ Hips: [16], Spine: [10], Neck: [-14], '*UpLeg': [-46, 0, 3], '*Leg': [70], '*Foot': [-22], '*Arm': [46, 0, 8], '*ForeArm': [-42, 0, 0] }),
      air: mk({ Hips: [-6], LowerBack: [-8], Spine: [-10], Spine1: [-10], Neck: [-6], '*UpLeg': [6, 0, 3], '*Leg': [52], '*Foot': [30], '*Arm': [-30, 0, 22], '*ForeArm': [-58, 0, 0] }),
      nod: mk({ Hips: [8], LowerBack: [10], Spine: [14], Spine1: [12], Neck: [20], Head: [8], '*UpLeg': [-24, 0, 3], '*Leg': [30], '*Foot': [22], '*Arm': [30, 0, 16], '*ForeArm': [-66, 0, 0] }),
      kneel: mk({ Hips: [28], Spine: [16], LeftUpLeg: [-98], LeftLeg: [92], RightUpLeg: [-22], RightLeg: [104], '*Arm': [-30, 0, -20], '*ForeArm': [-50] }, .56),
      catch: mk({ Spine: [8], '*Arm': [-38, 22, -34], '*ForeArm': [-88, 30, 0], '*UpLeg': [-12], '*Leg': [18], '*Foot': [-6] }),
      hero: mk({ Spine1: [-4], Neck: [4], Head: [4, 10, 0], '*Arm': [8, 0, 6], '*ForeArm': [14, 0, -84], '*Hand': [0, 0, -14], '*UpLeg': [0, 0, 5], '*Leg': [2] }),
      point: mk({ Spine1: [-10], Neck: [-8], Head: [-10], '*Arm': [-6, 0, 112], '*ForeArm': [-8, 0, 0], '*UpLeg': [0, 0, 5] }), knees: mk({ Hips: [-14], Spine: [-8], Spine1: [-10], Neck: [-10], '*UpLeg': [-16, 0, 12], '*Leg': [104], '*Foot': [30], '*Arm': [-6, 0, 74], '*ForeArm': [-14, 0, 8] }, .5),
      arms: mk({ Spine1: [-8], Neck: [-6], '*Arm': [-10, 0, 96], '*ForeArm': [-22, 0, 10] }),
      wings: mk({ '*Arm': [0, 0, 44], '*ForeArm': [-6] }), call: mk({ Spine1: [-4], '*Arm': [-14, 0, 92], '*ForeArm': [-6, 0, 0] }), trap: mk({ Hips: [6], Spine: [8], Neck: [4], LeftUpLeg: [-20, 0, 6], LeftLeg: [34], LeftFoot: [-14], RightUpLeg: [-34, -26, 0], RightLeg: [30], RightFoot: [-4, -24, 0], '*Arm': [4, 0, 40], '*ForeArm': [-40, 0, 0] }), punch: mk({ Spine1: [-6], '*Arm': [-60, 0, 78], '*ForeArm': [-18, 0, 0], '*UpLeg': [-18], '*Leg': [40], '*Foot': [26] }),
      gkhold: mk({ Hips: [4], Spine: [6], Neck: [-2], '*Arm': [-30, 20, -26], '*ForeArm': [-96, 26, 0], '*UpLeg': [-6, 0, 4], '*Leg': [10], '*Foot': [-4] }), gkback: mk({ Hips: [-4, -22, 0], Spine: [-6, -14, 0], Spine1: [-6, -14, 0], Neck: [0, 22, 0], Head: [0, 16, 0], RightArm: [46, 0, 96], RightForeArm: [-34, 0, 0], LeftArm: [-62, 0, 44], LeftForeArm: [-12, 0, 0], LeftUpLeg: [-28], LeftLeg: [20], RightUpLeg: [14], RightLeg: [22] }), gkfwd: mk({ Hips: [12, 18, 0], Spine: [12, 10, 0], Spine1: [10, 10, 0], Neck: [-12, -14, 0], RightArm: [-96, 0, 30], RightForeArm: [-8, 0, 0], LeftArm: [30, 0, 30], LeftForeArm: [-46, 0, 0], LeftUpLeg: [-34], LeftLeg: [30], RightUpLeg: [20], RightLeg: [26] }),
      punt: mk({ Hips: [-2], Spine: [8], Neck: [10], '*Arm': [-52, 0, -8], '*ForeArm': [-26, 0, 0], LeftUpLeg: [-18], LeftLeg: [18], RightUpLeg: [22], RightLeg: [48] }), address: mk({ Hips: [4], Spine: [4], Neck: [14], Head: [8], '*Arm': [2, 0, 12], '*ForeArm': [-14, 0, 0], '*UpLeg': [-4, 0, 7], '*Leg': [8], '*Foot': [-4] }), jostle: mk({ Spine: [6], LeftArm: [-6, 0, 46], LeftForeArm: [-72, 0, 0], RightArm: [-14, 0, 20], RightForeArm: [-70, 0, 0] }),
      tackle: mk({ Hips: [10], LowerBack: [6], Spine: [12], Neck: [-10], LeftUpLeg: [-26, 0, 4], LeftLeg: [44], LeftFoot: [-16], RightUpLeg: [-66, -6, 0], RightLeg: [22], RightFoot: [-8], LeftArm: [-34, 0, 30], RightArm: [30, 0, 36], '*ForeArm': [-40, 0, 0] }), shield: mk({ Hips: [14], LowerBack: [6], Spine: [6], Neck: [-10], '*UpLeg': [-34, 4, 8], '*Leg': [44], '*Foot': [-16], '*Arm': [10, 0, 52], '*ForeArm': [-46, 0, 0] }), chest: mk({ LowerBack: [-10], Spine: [-14], Spine1: [-12], Neck: [16], '*UpLeg': [-12, 0, 4], '*Leg': [26], '*Foot': [-8], '*Arm': [16, 0, 54], '*ForeArm': [-50, 0, 0] }), hips: mk({ Neck: [2], '*Arm': [22, 0, 26], '*ForeArm': [-30, 0, -60] }), flag: mk({ RightArm: [-20, 0, -132], RightForeArm: [-4] }), card: mk({ RightArm: [-66, 0, -96], RightForeArm: [-8] }),
      gkyere: mk({ Hips: [38], LowerBack: [14], Spine: [22], Spine1: [14], Neck: [-26], Head: [-14], '*UpLeg': [-92, 10, 16], '*Leg': [104], '*Foot': [-14], '*Arm': [-64, 0, -10], '*ForeArm': [-18, 0, 0] }), gkust: mk({ Spine: [-6], Spine1: [-8], Neck: [-14], Head: [-8], '*Arm': [-24, 0, 116], '*ForeArm': [-20, 0, 0], '*UpLeg': [-8, 0, 4], '*Leg': [14], '*Foot': [20] }),
      gkacil: mk({ Hips: [10], Spine: [10], Neck: [-12], '*Arm': [-26, 0, 34], '*ForeArm': [-10, 0, 0], '*UpLeg': [-44, 12, 34], '*Leg': [58], '*Foot': [-16] }), gkayak: mk({ Hips: [6], Spine: [12], Neck: [-6], RightUpLeg: [-52, -10, -38], RightLeg: [12], RightFoot: [-10], LeftUpLeg: [-58, 8, 8], LeftLeg: [92], LeftFoot: [-24], '*Arm': [-20, 0, 26], '*ForeArm': [-30, 0, 0] }),
      gkyuv: mk({ Hips: [34, -8, 0], LowerBack: [12], Spine: [20], Spine1: [10, -8, 0], Neck: [-24], LeftUpLeg: [-88], LeftLeg: [70], LeftFoot: [-6], RightUpLeg: [-6], RightLeg: [78], RightFoot: [30], RightArm: [-40, 0, -4], RightForeArm: [-8, 0, 0], LeftArm: [10, 0, 34], LeftForeArm: [-26, 0, 0] }), gkyuv0: mk({ Hips: [22, -16, 0], Spine: [12, -8, 0], Neck: [-14], LeftUpLeg: [-56], LeftLeg: [44], RightUpLeg: [8], RightLeg: [40], RightArm: [52, 0, 10], RightForeArm: [-6, 0, 0], LeftArm: [-34, 0, 16], LeftForeArm: [-30, 0, 0] }),
      wall: mk({ Hips: [3], Spine: [5], Spine1: [4], '*Shoulder': [6, 0, -3], '*Arm': [-6, 0, 6], '*ForeArm': [-46, 0, 0], '*UpLeg': [-10, 3, 3], '*Leg': [15], '*Foot': [-8] }), blok: mk({ Spine: [6], '*Arm': [24, 0, 2], '*ForeArm': [-30, 0, 0] }), sit: mk({ '*UpLeg': [-84, 6, 0], '*Leg': [82], '*Arm': [-20, 0, -32], '*ForeArm': [-52, 18, 0], Spine: [8] }, .5),
    };
  }
  /* ---------- iskelet çözücü: ileri kinematik + iki eklemli ters kinematik ----------
     Ayak yere değdiği noktada kalır, vuran ayak topa, kalecinin elleri topa ulaşır. Hesap oyuncunun kendi (ölçeksiz) uzayında. */
  const FP = new Float32Array(NB * 3), FQ = new Float32Array(NB * 4), T4 = new Float32Array(4), Q1 = new Float32Array(4), Q2 = new Float32Array(4), Qa = new Float32Array(4), Qb = new Float32Array(4), V1 = [0, 0, 0], V2 = [0, 0, 0], V3_ = [0, 0, 0], V4 = [0, 0, 0];
  const mulQ = (o, i, a, j, b, k) => { const x = a[j], y = a[j + 1], z = a[j + 2], w = a[j + 3], X = b[k], Y = b[k + 1], Z = b[k + 2], W1 = b[k + 3]; o[i] = w * X + x * W1 + y * Z - z * Y; o[i + 1] = w * Y - x * Z + y * W1 + z * X; o[i + 2] = w * Z + x * Y - y * X + z * W1; o[i + 3] = w * W1 - x * X - y * Y - z * Z; };
  const invMul = (o, i, a, j, b, k) => { T4[0] = -a[j]; T4[1] = -a[j + 1]; T4[2] = -a[j + 2]; T4[3] = a[j + 3]; mulQ(o, i, T4, 0, b, k); };
  const rotV = (o, q, i, x, y, z) => { const a = q[i], b = q[i + 1], c = q[i + 2], w = q[i + 3], tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x); o[0] = x + w * tx + b * tz - c * ty; o[1] = y + w * ty + c * tx - a * tz; o[2] = z + w * tz + a * ty - b * tx; return o; };
  const fromTo = (o, a, b) => { const la = Math.hypot(...a) || 1, lb = Math.hypot(...b) || 1; let x = (a[1] * b[2] - a[2] * b[1]) / la / lb, y = (a[2] * b[0] - a[0] * b[2]) / la / lb, z = (a[0] * b[1] - a[1] * b[0]) / la / lb, w = 1 + (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / la / lb; if (w < 1e-4) { x = 1; y = z = 0; w = 0; } const l = 1 / Math.hypot(x, y, z, w); o[0] = x * l; o[1] = y * l; o[2] = z * l; o[3] = w * l; };
  function fk(o) { const J = A.hdr.joints, P = A.hdr.parents; for (let i = 0; i < NB; i++) { const p = P[i]; if (p < 0) { for (let k = 0; k < 4; k++) FQ[k] = o[k]; FP[0] = o[96]; FP[1] = o[97]; FP[2] = o[98]; } else { rotV(V1, FQ, p * 4, J[i][0] - J[p][0], J[i][1] - J[p][1], J[i][2] - J[p][2]); FP[i * 3] = FP[p * 3] + V1[0]; FP[i * 3 + 1] = FP[p * 3 + 1] + V1[1]; FP[i * 3 + 2] = FP[p * 3 + 2] + V1[2]; mulQ(FQ, i * 4, FQ, p * 4, o, i * 4); } } }
  function reach(o, ia, tx, ty, tz) { // zincir: ia → ia+1 → ia+2; uç (tx,ty,tz) noktasına gider, ucun dünya yönü korunur
    const ib = ia + 1, ic = ia + 2, par = A.hdr.parents[ia], H = ia * 3, K = ib * 3, E = ic * 3, hx = FP[H], hy = FP[H + 1], hz_ = FP[H + 2], k1 = [FP[K] - hx, FP[K + 1] - hy, FP[K + 2] - hz_], e1 = [FP[E] - FP[K], FP[E + 1] - FP[K + 1], FP[E + 2] - FP[K + 2]], a = Math.hypot(...k1), b = Math.hypot(...e1), u = [tx - hx, ty - hy, tz - hz_], L = Math.hypot(...u) || 1e-4, d = clamp(L, Math.abs(a - b) + .02, (a + b) * .996); u[0] /= L; u[1] /= L; u[2] /= L;
    const old = [k1[0] + e1[0], k1[1] + e1[1], k1[2] + e1[2]]; fromTo(Q1, old, u); rotV(V2, Q1, 0, ...k1); let m = V2[0] * u[0] + V2[1] * u[1] + V2[2] * u[2]; V2[0] -= u[0] * m; V2[1] -= u[1] * m; V2[2] -= u[2] * m; let pl = Math.hypot(...V2); if (pl < .012) { V2[0] = -u[0] * u[2]; V2[1] = -u[1] * u[2]; V2[2] = 1 - u[2] * u[2]; pl = Math.hypot(...V2) || 1; }
    const ca = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1), sa = Math.sqrt(1 - ca * ca), k2 = [0, 1, 2].map(i => u[i] * a * ca + V2[i] / pl * a * sa), e2 = [0, 1, 2].map(i => u[i] * d - k2[i]);
    fromTo(Q1, k1, k2); mulQ(Qa, 0, Q1, 0, FQ, ia * 4); rotV(V3_, Q1, 0, ...e1); fromTo(Q2, V3_, e2); mulQ(Qb, 0, Q1, 0, FQ, ib * 4); mulQ(Q1, 0, Q2, 0, Qb, 0); // Q1: alt kemiğin yeni yönü
    invMul(o, ia * 4, FQ, par * 4, Qa, 0); qn(o, ia * 4); invMul(o, ib * 4, Qa, 0, Q1, 0); qn(o, ib * 4); invMul(o, ic * 4, Q1, 0, FQ, ic * 4); qn(o, ic * 4);
  }
  // zaman çizelgesi: [an, poz|null]; null = koşu/duruş pozu. Ara kareler yumuşak geçişle
  function poseSeq(o, tmp, K, u) { let i = 0; while (i < K.length - 1 && u >= K[i + 1][0]) i++; const a = K[i], b = K[Math.min(K.length - 1, i + 1)], k = b === a ? 1 : ss(a[0], b[0], u); if (u <= K[0][0]) return; if (!a[1] && !b[1]) return; if (!a[1]) blend(o, POSE[b[1]], k); else if (!b[1]) blend(o, POSE[a[1]], 1 - k); else { tmp.set(POSE[a[1]]); blend(tmp, POSE[b[1]], k); blend(o, tmp, 1); } }
  const RAD = [.115, .1, .11, .125, .07, .1, .07, .07, .05, .035, .02, .09, .062, .07, .026, .07, .07, .05, .035, .02, .09, .062, .07, .026]; // gövde yarıçapları: yere değme hesabı
  const lowest = (tilt, trunk) => { const s = Math.sin(tilt), c = Math.cos(tilt); let m = 9; for (let i = 0; i < (trunk ? 9 : NB); i++) if (!trunk || i < 6) m = Math.min(m, FP[i * 3] * s + FP[i * 3 + 1] * c - RAD[i]); return m; };
  const FALLK = [[.02, null], [.2, 'trip'], [.36, 'fly'], [.54, 'prone'], [.8, 'prone'], [1.15, 'side'], [1.55, 'side'], [1.9, 'push'], [2.15, 'kneel'], [2.55, null]], SLIDEK = [[-.26, null], [-.06, 'lunge'], [.12, 'slide'], [.72, 'slide'], [1.0, 'sitroll'], [1.3, 'kneel'], [1.7, null]];
  const UP = new Float32Array(NB), LARM = new Float32Array(NB).fill(1, 6, 11), RARM = new Float32Array(NB).fill(1, 15, 20), LEGOFF = new Float32Array(NB), KICKRUN = new Float32Array(NB);

  const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; };
  function kitCanvas(k, KS) { // k: {c1,c2,kit,num,name,short,sock,boot,gk,ref}
    return canvas(KS, KS, (x, w) => {
      x.scale(w / 1024, w / 1024); const Y = v => (1 - v) * 1024, c2 = k.c2, tx = lum(k.c1) > 150 ? '#14161a' : '#fbfbfb', ink = k.kit && k.kit !== 'duz' && !k.gk && cd(k.c1, c2) > 60 ? (lum(k.c1) + lum(c2) > 300 ? '#111' : '#fff') : tx;
      x.fillStyle = k.c1; x.fillRect(0, 0, 1024, Y(.405));
      for (const ox of [0, 512]) { const cx = ox + 256; x.save(); x.beginPath(); x.rect(ox, 0, 512, Y(.41)); x.clip(); x.fillStyle = c2; const h = Y(.41);
        if (k.kit === 'dikey') for (let i = -4; i <= 4; i += 2) x.fillRect(cx - 19 + i * 38, 0, 38, h); else if (k.kit === 'ince') for (let i = -9; i <= 9; i++) x.fillRect(cx + i * 27 - 3, 0, 6, h); else if (k.kit === 'yatay') for (let i = 0; i < 7; i++) x.fillRect(ox, 60 + i * 150, 512, 74); else if (k.kit === 'yarim') x.fillRect(ox ? ox : cx, 0, 256, h); else if (k.kit === 'bant') x.fillRect(ox, 235, 512, 96); else if (k.kit === 'kol') { x.fillRect(ox, 0, 128, h); x.fillRect(ox + 384, 0, 128, h); } else if (k.kit === 'capraz') { x.save(); x.translate(cx, 270); x.rotate(ox ? .72 : -.72); x.fillRect(-500, -48, 1000, 96); x.restore(); }
        // kumaşa işlenmiş ton-ton desen ve omuz parlaması
        x.save(); x.globalAlpha = lum(k.c1) > 150 ? .05 : .075; x.strokeStyle = lum(k.c1) > 150 ? '#000' : '#fff'; x.lineWidth = 5; for (let i = -6; i < 16; i++) { x.beginPath(); for (let j = 0; j <= 14; j++) x.lineTo(ox + i * 46 + (j & 1 ? 23 : 0) + j * 4, j * 46); x.stroke(); } x.restore(); { const gg = x.createLinearGradient(0, 0, 0, h); gg.addColorStop(0, 'rgba(255,255,255,.09)'); gg.addColorStop(.3, 'rgba(255,255,255,0)'); gg.addColorStop(1, 'rgba(0,0,0,.10)'); x.fillStyle = gg; x.fillRect(ox, 0, 512, h); }
        // dikişler, yaka, yan paneller
        x.strokeStyle = 'rgba(0,0,0,.16)'; x.lineWidth = 2; [-124, 124].forEach(a => { x.beginPath(); x.moveTo(cx + a, 0); x.quadraticCurveTo(cx + a * .82, 150, cx + a * 1.02, h); x.stroke(); }); x.fillStyle = c2; x.beginPath(); x.ellipse(cx, 0, 62, ox ? 17 : 40, 0, 0, 7); x.fill(); x.fillStyle = 'rgba(0,0,0,.10)'; x.fillRect(ox, h - 12, 512, 3);
        const g = x.createLinearGradient(ox, 0, ox + 512, 0); g.addColorStop(.2, 'rgba(0,0,0,.14)'); g.addColorStop(.38, 'rgba(0,0,0,0)'); g.addColorStop(.62, 'rgba(0,0,0,0)'); g.addColorStop(.8, 'rgba(0,0,0,.14)'); x.fillStyle = g; x.fillRect(ox, 0, 512, h); x.restore(); }
      x.textAlign = 'center'; x.textBaseline = 'middle'; const st = (t, X, y, f, ls) => { x.font = f; x.lineJoin = 'round'; if (ls) { x.lineWidth = ls; x.strokeStyle = lum(ink) > 150 ? 'rgba(0,0,0,.6)' : 'rgba(255,255,255,.65)'; x.strokeText(t, X, y); } x.fillStyle = ink; x.fillText(t, X, y); };
      if (k.num != null) { const nm = String(k.name || '').toLocaleUpperCase('tr-TR'); x.save(); x.beginPath(); x.rect(512, 0, 512, 620); x.clip(); let fs = 52; x.font = `900 ${fs}px "Sofia XC","Arial Narrow",Arial,sans-serif`; const wd = x.measureText(nm).width; if (wd > 188) fs *= 188 / wd; st(nm, 768, 98, `900 ${fs}px "Sofia XC","Arial Narrow",Arial,sans-serif`, 5); st(k.num, 768, 278, '900 252px "Sofia XC","Arial Narrow",Impact,Arial,sans-serif', 12); x.restore(); st(k.num, 312, 178, '900 54px Arial,sans-serif', 4); st('BABA.', 256, 262, '900 54px Arial,sans-serif', 5); { // arma: kalkan, çift çerçeve, iki renk ve kısa ad; karşısında küçük üretici işareti
          const X = 312, Y0 = 120, kal = r => { x.beginPath(); x.moveTo(X - 21 * r, Y0 - 24 * r); x.quadraticCurveTo(X, Y0 - 30 * r, X + 21 * r, Y0 - 24 * r); x.quadraticCurveTo(X + 23 * r, Y0 + 10 * r, X, Y0 + 28 * r); x.quadraticCurveTo(X - 23 * r, Y0 + 10 * r, X - 21 * r, Y0 - 24 * r); x.closePath(); }; kal(1.16); x.fillStyle = '#e8c65a'; x.fill(); kal(1.05); x.fillStyle = '#12151b'; x.fill(); x.save(); kal(.97); x.clip(); x.fillStyle = k.c1; x.fillRect(X - 30, Y0 - 34, 60, 70); x.fillStyle = c2; x.fillRect(X, Y0 - 34, 30, 70); x.fillStyle = '#fff'; x.fillRect(X - 30, Y0 - 9, 60, 17); x.fillStyle = '#12151b'; x.font = '900 16px Arial'; x.fillText(String(k.short || '').slice(0, 3), X, Y0 + 1); x.beginPath(); x.arc(X, Y0 + 16, 5, 0, 7); x.fillStyle = '#e8c65a'; x.fill(); x.restore();
          x.fillStyle = ink; x.font = '900 17px Arial'; x.fillText('BABA', 200, 118); x.beginPath(); x.moveTo(184, 130); x.lineTo(216, 126); x.lineTo(216, 131); x.lineTo(184, 135); x.fill(); } }
      const sh = k.shorts; x.fillStyle = sh; x.fillRect(0, Y(.405), 1024, Y(.155) - Y(.405)); x.fillStyle = cd(sh, k.c1) > 50 ? k.c1 : c2; [22, 466, 534, 978].forEach(a => x.fillRect(a, Y(.405), 12, 270)); x.fillStyle = 'rgba(0,0,0,.12)'; x.fillRect(0, Y(.17), 1024, 4); if (k.num != null) { x.fillStyle = lum(sh) > 150 ? '#14161a' : '#fff'; x.font = '900 52px Arial'; x.fillText(k.num, 368, Y(.225)); }
      x.fillStyle = k.sock; x.fillRect(0, Y(.156), 512, 170); x.fillStyle = cd(k.sock, c2) > 50 ? c2 : k.c1; x.fillRect(0, Y(.136), 512, 11); x.fillRect(0, Y(.121), 512, 6); x.fillStyle = 'rgba(0,0,0,.08)'; for (let i = 0; i < 512; i += 8) x.fillRect(i, Y(.156), 3, 170);
      x.drawImage(A.img.boot, 517, Y(.155), 502, 156); x.globalCompositeOperation = 'multiply'; x.fillStyle = k.boot; x.fillRect(512, Y(.156), 512, 170); x.globalCompositeOperation = 'source-over'; x.fillStyle = k.glove || '#f4f4f4'; x.fillRect(494, Y(.158), 16, 14);
    });
  }
  // oyuncunun forma / tozluk / krampon renkleri (saha ve poster aynı kaynaktan)
  function kitSpec(o, p) {
    const h = hash(p.name || 'x'), gk = p.pos === 'KL', tm = p.side === 'h' ? o.home : o.away, c1 = p.ref ? '#15171c' : gk ? (o.gk || {})[p.side] || '#f6d32d' : p.c1 || tm.c1, c2 = p.ref ? '#ffe14d' : gk ? (lum(c1) > 120 ? '#15181d' : '#f2f2f2') : (tm.c2 && cd(tm.c2, c1) > 40 ? tm.c2 : lum(c1) > 150 ? '#1b1e24' : '#f4f4f4');
    const shorts = p.ref ? '#111317' : gk ? c1 : (lum(c1) > 190 ? c2 : (hash(tm.short || 'x') & 1) ? c1 : c2), sock = p.ref ? '#111317' : gk ? c1 : cd(c1, '#2f6a2a') < 70 ? c2 : c1;
    return { c1, c2, kit: gk || p.ref ? 'duz' : tm.kit, num: p.ref ? null : p.num, name: p.label, short: tm.short, shorts, sock, gk, boot: ['#17181b', '#f6f6f2', '#ff5a1f', '#e8ff3a', '#2f7bff', '#ff3d7f', '#17181b', '#f6f6f2'][(h >>> 7) % 8] };
  }
  const person = p => { const h = hash(p.name || 'x'), tone = p.tone != null ? p.tone : h % 6, afr = tone > 3; return { h, tone, sfx: afr ? 'A' : '', hr: afr ? [3, 4, 3, 2][(h >>> 5) % 4] : [0, 1, 2, 0, 1, 4][(h >>> 5) % 6], hc: afr ? 5 : (h >>> 9) % 5 }; };
  const TONES = [[0, '#ffffff'], [0, '#f3ddca'], [1, '#f6e2cf'], [1, '#d9b08f'], [2, '#ffffff'], [2, '#d8c2b4']], HC = ['#2a211c', '#3b2a1e', '#5a402c', '#1a1614', '#8a6a42', '#16120f'];

  /* ---------- poster: oyuncuların arkadan 3D stüdyo görüntüsü (gerçek yüz taklidi yok; isim ve numara konuşur) ---------- */
  let studio = null, keep = false; // maç boyunca açık kalır: gol anında derleme takılması olmasın
  function still(o, list, w, h) { // list: [{...oyuncu, turn, x, pose}] → saydam canvas
    poses(); if (!studio) { const R = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); R.toneMapping = THREE.ACESFilmicToneMapping; studio = { R, off: 0 }; } clearTimeout(studio.off);
    const R = studio.R, S = new THREE.Scene(), bin = [], own = x => (bin.push(x), x); R.setPixelRatio(1); R.setSize(w, h, false); R.toneMappingExposure = 1.25; R.setClearColor(0, 0);
    const tx = (i, srgb, ch) => { const t = own(new THREE.Texture(i)); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8; if (ch) t.channel = 1; t.needsUpdate = true; return t; };
    const env = new THREE.Scene(), box = (c, i, x, y, z, a, b) => { const m = new THREE.Mesh(own(new THREE.BoxGeometry(a, b, .2)), own(new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i) }))); m.position.set(x, y, z); m.lookAt(0, 1, 0); env.add(m); }; env.background = new THREE.Color('#0b0f12'); box('#fff', 9, 0, 9, 3, 7, 3); box('#fff', 5, -8, 2, -2, 2, 8); box('#fff', 5, 8, 2, -2, 2, 8); const pg = new THREE.PMREMGenerator(R), rt = own(pg.fromScene(env, .02)); pg.dispose(); S.environment = rt.texture; S.environmentIntensity = .75;
    const L = (c, i, x, y, z) => { const l = new THREE.DirectionalLight(c, i); l.position.set(x, y, z); S.add(l); }; L('#fff', 2.1, 1.5, 5, 5); L('#fff', 4.2, -5, 3.5, -4); L('#fff', 4.2, 5, 3.5, -4);
    const JN = A.hdr.joints, PAR = A.hdr.parents, inv = JN.map(j => new THREE.Matrix4().makeTranslation(-j[0], -j[1], -j[2]));
    const finish = tx(A.img.finish,false), eyes = own(new THREE.MeshStandardMaterial({map:tx(eyeSurface(),true),roughness:.18}));
    let tallest = 0;
    list.forEach(p => { const q = person(p), {body,scale} = physique(p,q.h), k = kitSpec(o, p), P0 = POSE[p.pose || 'hero'], g = new THREE.Group(), bones = JN.map((j, i) => { const b = new THREE.Bone(), a = PAR[i]; if (a < 0) { b.position.set(0, P0[97], 0); g.add(b); } else b.position.set(j[0] - JN[a][0], j[1] - JN[a][1], j[2] - JN[a][2]); b.quaternion.set(P0[i * 4], P0[i * 4 + 1], P0[i * 4 + 2], P0[i * 4 + 3]); return b; }); bones.forEach((b, i) => { if (PAR[i] >= 0) bones[PAR[i]].add(b); }); tallest = Math.max(tallest,scale); g.scale.setScalar(scale); g.position.set(p.x || 0, 0, p.z || 0); g.rotation.y = (p.portrait ? 0 : Math.PI) + (p.turn || 0); S.add(g); g.updateMatrixWorld(true); const sk = own(new THREE.Skeleton(bones, inv));
      const kt = own(new THREE.CanvasTexture(kitCanvas(k, 1024))); kt.colorSpace = THREE.SRGBColorSpace; kt.anisotropy = 8; const km = own(new THREE.MeshStandardMaterial({ map: kt, normalMap: tx(k.gk ? A.img.cgk : A.img.cn, false, 1), normalScale: new THREE.Vector2(1.55, 1.55), aoMap: tx(k.gk ? A.img.aog : A.img.ao, false, 1), roughness: .8, side: THREE.DoubleSide })); km.onBeforeCompile = clothAO; const [si, sc] = TONES[q.tone];
      [[A.geo["eye"+q.sfx], eyes], [body['skin' + q.sfx], own(new THREE.MeshStandardMaterial({ map: tx(A.img.skin[si], true), color: sc, roughnessMap:finish, roughness: .64 }))], [body[k.gk ? 'kitgk' : 'kit'], km], [A.geo['hair' + q.hr + q.sfx], own(new THREE.MeshStandardMaterial({ map: tx(A.img.hair, true), color: new THREE.Color(HC[q.hc]).multiplyScalar(2.1), alphaTest: .42, side: THREE.DoubleSide, roughness: .7 }))]].forEach(([ge, m]) => { const x = new THREE.SkinnedMesh(ge, m); x.bind(sk, new THREE.Matrix4()); x.bindMode = 'detached'; x.bindMatrixInverse.identity(); x.frustumCulled = false; x.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 99); S.add(x); }); });
    const c = new THREE.PerspectiveCamera(20, w / h, .1, 50), frame = list.view || { y: 1.12, h: 1.62 }, zoom = Math.max(1,tallest), v = { y:frame.y*zoom, h:frame.h*zoom }, d = v.h / 2 / Math.tan(10 * D2R); c.position.set(0, v.y + .05, d); c.lookAt(0, v.y, 0); R.render(S, c); const out = canvas(w, h, x => x.drawImage(R.domElement, 0, 0)); bin.forEach(x => x.dispose()); if (!keep) studio.off = setTimeout(() => { if (studio && !keep) { studio.R.dispose(); studio.R.forceContextLoss && studio.R.forceContextLoss(); studio = null; } }, 6000); return out;
  }
  /* canlı kumaş: köşe gölgelendiricisi formayı bedenden ayırıp savurur, parça gölgelendiricisi hareketle yer değiştiren kıvrımları üretir (bağ pozu uzayında) */
  const U3 = { ter: { value: 0 } }; // ter: dakika ilerledikçe artar
  function clothLive(s, a, seed, noiseT) {
    s.uniforms.uS1 = a.uS1; s.uniforms.uS2 = a.uS2; s.uniforms.nT3 = { value: noiseT }; s.uniforms.uSd = { value: seed }; s.uniforms.uC2 = a.uC2; s.uniforms.uTer = U3.ter;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec4 uS1,uS2;uniform float uSd;varying vec3 vK;varying float vLee;').replace('#include <morphtarget_vertex>', `#include <morphtarget_vertex>
      vK=position;vLee=0.;{float y=position.y,ax=abs(position.x),sx=sign(position.x);
      if(uv.y>.405&&y>.86){float ar=smoothstep(.165,.215,ax)*smoothstep(1.08,1.16,y);
        float t=1.-smoothstep(.95,1.36,y);t*=1.-ar;vec2 n=normalize(vec2(position.x,position.z-.028)*vec2(1.,1.25)+1e-4),w=vec2(uS1.z,uS1.y);float lw=length(w),le=max(dot(n,w/max(lw,1e-3)),0.);vLee=le*min(lw,1.)*t;
        float am=min(lw,1.2)*le*(.35+.65*le)*t;float rp=sin(y*34.+uS2.w*1.25+atan(n.x,n.y)*2.+uSd)*.0085*am+sin(atan(n.x,n.y)*5.+uS2.w*.8+uSd*2.)*.006*t*t*(.25+uS2.y);
        transformed.xz+=n*(am*.105+rp*1.7+.008*t*uS2.y);{float tw=-uS2.z*.11*t*t;transformed.xz=mat2(cos(tw),-sin(tw),sin(tw),cos(tw))*(transformed.xz-vec2(0.,.028))+vec2(0.,.028);}transformed.y+=uS1.w*.019*t*t+am*.03*t; // etek gövdeyi gecikmeli izler

        float sl=ar*smoothstep(.20,.33,ax);transformed.z+=sl*(uS1.y*.012*step(.0,-(position.z-.02)*sign(uS1.y+1e-3)*-1.)+sin(uS2.w*1.6+y*40.+sx)*.004*uS2.y);transformed.y-=sl*abs(sin(uS2.x+sx))*.004*uS2.y;
      }else if(uv.y>.158&&y>.57&&y<=1.){float t=1.-smoothstep(.60,.90,y),lg=sx*cos(uS2.x+.5)*uS2.y;vec2 c=vec2(sx*(.11+(.93-y)*.105),.02),n=normalize(position.xz-c+1e-4);float in0=smoothstep(.02,.07,ax);
        float fz=uS1.y*.55-lg*.75,le=max(n.y*sign(fz),0.)*min(abs(fz),1.);vLee=le*t;float o=max(n.x*sx,0.);
        transformed.xz+=n*in0*t*(le*.060+o*.017*uS2.y+sin(y*42.+uS2.w*1.2+n.x*3.+uSd)*.009*(le+.25*uS2.y));transformed.y+=t*le*.014;}
      }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform vec4 uS1,uS2;uniform float uSd,uTer;uniform vec3 uC2;uniform sampler2D nT3;varying vec3 vK;varying float vLee;float gKn,gTer;
      float kn(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return texture2D(nT3,(i+f+.5)/256.).g;}
      float rg(float x){float s=.5+.5*sin(x);return s*s*(1.6-.6*s);}
      float folds(vec3 b,float v){float y=b.y,u=b.x,bk=step(b.z,.02),sx=sign(u),ax=abs(u);if(v<.158||y<.57)return 0.;float sp=uS2.y,tw=uS2.z*(1.-2.*bk);
        vec2 q=vec2(u*8.,y*6.)+uSd+bk*7.;float w1=kn(q)-.5,w2=kn(q*2.3+4.)-.5,mk=kn(q*.8+vec2(uS2.w*.05,uS2.w*.12));
        if(v>.405){float ar=smoothstep(.17,.21,ax)*smoothstep(1.06,1.14,y);float lo=1.-smoothstep(1.0,1.33,y);
          float d1=rg(u*24.+y*31.+w1*5.+w2*2.),d2=rg(-u*24.+y*31.+w1*5.-w2*2.+2.);
          float h=d1*(.16+.95*max(tw,0.))*smoothstep(-.17,.12,u+(y-1.1)*.4+.05)+d2*(.16+.95*max(-tw,0.))*smoothstep(-.17,.12,-u+(y-1.1)*.4+.05);
          h*=.35+.9*mk;h+=rg(y*62.+w1*9.+w2*4.+sin(u*13.+uSd)*1.2-uS1.w*1.1)*exp(-pow((y-1.03)/.085,2.))*(.42+.3*sp+.25*abs(uS1.w))*(.4+.8*kn(q*1.7));
          h+=rg(u*42.+w1*6.+uS1.z*3.+sin(y*9.)*1.)*lo*lo*(.34+.3*sp)*(1.-.5*vLee);
          h+=vLee*rg(y*40.+w1*7.+w2*3.+uS2.w*1.25+u*6.)*.85;
          h+=exp(-dot(vec2(ax-.15,(y-1.27)*.8),vec2(ax-.15,(y-1.27)*.8))/.0035)*rg((ax*.8+y)*95.+w2*5.)*.65;
          float al=dot(vec2(ax-.188,1.40-y),vec2(.66,.75));float s=rg(al*105.+w1*7.+w2*4.+sin(uS2.x+sx)*1.2*sp)*(.45+.35*mk);return mix(h,s,ar);}
        float t=1.-smoothstep(.62,.9,y),lg=sx*cos(uS2.x+.5)*sp;float h=rg((ax*1.1-(y-.86)*.75)*78.+w1*7.+w2*3.)*(1.-smoothstep(.02,.16,abs(y-.82)))*(.55+.5*max(lg,0.)); // kasıktan yelpaze
        h+=rg(ax*58.+w1*6.+lg*1.6)*t*(.45+.3*sp);h+=vLee*rg(y*46.+w1*6.+uS2.w*1.2)*.8;h+=rg(y*150.+w2*5.)*smoothstep(.93,.96,y)*.5;return h*(.55+.75*mk);}`)
      .replace('#include <lights_physical_fragment>', `{float fa=1.-smoothstep(45.,120.,length(vViewPosition)*1.);float H=folds(vK,vMapUv.y)*smoothstep(.0,.055,abs(vK.z-.02))+gKn*.045;vec3 sX=dFdx(vViewPosition),sY=dFdy(vViewPosition);vec2 dH=vec2(dFdx(H),dFdy(H))*.024;{float dm=length(vec2(length(sX.xy),length(sY.xy)))*.75+1e-6,dl=length(dH);if(dl>dm)dH*=dm/dl;}
        vec3 r1=cross(sY,normal),r2=cross(normal,sX);float dt0=dot(sX,r1)*faceDirection;vec3 gr=sign(dt0)*(dH.x*r1+dH.y*r2);vec3 nn=normalize(abs(dt0)*normal+gr);normal=normalize(mix(normal,nn,mix(.55,1.,fa)));
        diffuseColor.rgb*=mix(1.,mix(.56,1.12,smoothstep(.0,.8,H)),step(.158,vMapUv.y)*step(.57,vK.y));}
        #include <lights_physical_fragment>`);
  }
  function clothAO(s) { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', 'vec3 nk=normal;\n#include <normal_fragment_maps>\nnormal=normalize(mix(nk,normal,vMapUv.y<.41?.35:1.));').replace('#include <aomap_fragment>', '#include <aomap_fragment>\nfloat sa=vMapUv.y<.41?.12:.7;reflectedLight.directDiffuse*=mix(1.,ambientOcclusion*ambientOcclusion,sa);if(vMapUv.y<.41)reflectedLight.indirectDiffuse/=max(.35,ambientOcclusion);'); }

  /* ---------- sahne ---------- */
  function create(mount, o) {
    poses(); // o: {home:{c1,c2,kit,short}, away, gk:{h,a}, night, wet, players:[...22], important}
    UP.fill(0); for (const b in BI) if (/Spine|Shoulder|Arm|Hand|Neck|Head|LowerBack/.test(b)) UP[BI[b]] = 1;
    KICKRUN.fill(1); for (const b in BI) if (/^Left(UpLeg|Leg|Foot|Toe)/.test(b)) KICKRUN[BI[b]] = .12; KICKRUN[0] = .5;
    const coarse = matchMedia('(pointer:coarse)').matches, HI = !coarse && (navigator.hardwareConcurrency || 4) > 4, reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const root = document.createElement('div'); root.className = 'm3d'; mount.appendChild(root);
    const R3 = new THREE.WebGLRenderer({ antialias: false, alpha: false, stencil: false, depth: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!o.shot }); root.appendChild(R3.domElement);
    /* kalite merdiveni: s çözünürlük, ms kenar yumuşatma, ao ortam gölgesi, sh gölge yenileme aralığı (kare), glow ışıma/derinlik.
       Otomatik kip, ekranın yenileme hızını tutturana kadar iner; rahatsa geri çıkar. */
    const LAD = [{ s: 1, ms: 4, ao: 1, sh: 1, glow: 1 }, { s: 1, ms: 4, ao: 0, sh: 1, glow: 1 }, { s: .85, ms: 4, ao: 0, sh: 2, glow: 1 }, { s: .74, ms: 2, ao: 0, sh: 2, glow: 1 }, { s: .62, ms: 2, ao: 0, sh: 3, glow: 0 }, { s: .5, ms: 0, ao: 0, sh: 3, glow: 0 }];
    let q3 = 'oto'; try { q3 = localStorage.getItem('baba_match_quality') || 'oto'; } catch (e) {} if (o.shot) q3 = o.shot.q || 'sinema'; if (!['oto', 'akici', 'sinema'].includes(q3)) q3 = 'oto';
    const lvl0 = () => q3 === 'sinema' ? 0 : q3 === 'akici' ? 3 : coarse ? 2 : HI ? 0 : 2; let lvl = lvl0();
    let dpr = Math.min(devicePixelRatio || 1, coarse ? 2 : 2); R3.setPixelRatio(dpr); R3.toneMapping = THREE.AgXToneMapping; R3.toneMappingExposure = o.night ? 1.75 : o.wet ? 2.1 : 1.8; R3.shadowMap.enabled = true; R3.shadowMap.type = THREE.PCFSoftShadowMap;
    const S = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1.6, .3, 420), G = [], own = x => (G.push(x), x), tAn = R3.capabilities.getMaxAnisotropy();
    const V = (x, y, z) => new THREE.Vector3(x, y, z), C = c => new THREE.Color(c);
    const tex = (img, srgb = true, rep) => { const t = own(new THREE.Texture(img)); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = Math.min(8, tAn); if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return t; };
    const night = !!o.night, wet = !!o.wet, U = { t: { value: 0 }, cheerH: { value: 0 }, cheerA: { value: 0 }, tifo: { value: 0 }, tifoT: { value: null }, phone: { value: 0 }, flare: { value: 0 }, tez: { value: 0 }, tezA: { value: 0 }, mes: { value: [] }, mesR: { value: [] } };

    // gündüz: çatının sahaya ve oyunculara düşen gerçek gölgesi (güneş yönünden hesaplanır)
    const day = !night && !wet, RS = `float roofSh(vec3 w){${day ? 'vec2 h=w.xz+vec2(-.92,.68)*(30.-w.y);vec2 q=abs(h)-vec2(51.5,33.);float d=length(max(q,0.))+min(max(q.x,q.y),0.)-17.6;vec2 e=abs(h)-vec2(89.5,71.);return mix(.10,1.,1.-smoothstep(-.6,.6,d)*(1.-smoothstep(-.5,.5,max(e.x,e.y))));' : 'return 1.;'}}`;
    const litBy = (s, extra) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wQ;').replace('#include <project_vertex>', '#include <project_vertex>\nwQ=(modelMatrix*vec4(transformed,1.)).xyz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 wQ;' + RS).replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n{float rsh=roofSh(wQ);reflectedLight.directDiffuse*=rsh;reflectedLight.directSpecular*=rsh;' + (extra || '') + '}'); };
    /* gökyüzü + ışık */
    const skyM = own(new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { a: { value: C(night ? '#050a16' : wet ? '#8d99a5' : '#3f7fc4') }, b: { value: C(night ? '#1a2740' : wet ? '#c3cad0' : '#cfe2f2') }, n: { value: night ? 1 : 0 } }, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 p;uniform vec3 a,b;uniform float n;float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*45758.5);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
      void main(){float y=max(p.y,0.);vec3 c=mix(b,a,pow(y,.55));vec2 q=p.xz/(y+.12)*1.6;float cl=ns(q)*.5+ns(q*2.1)*.28+ns(q*4.3)*.15+ns(q*9.)*.07;c=mix(c,mix(vec3(1.),vec3(.09,.12,.2),n),smoothstep(.48,.85,cl)*(n>.5?.5:.75)*smoothstep(0.,.2,y));gl_FragColor=vec4(c,1.);#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`.replace('gl_FragColor=vec4(c,1.);', 'gl_FragColor=vec4(c,1.);\n') }));
    const sky = new THREE.Mesh(own(new THREE.SphereGeometry(300, 24, 16)), skyM); S.add(sky);
    { // ortam yansıması: gökyüzü + çim + projektör şeritleri
      const e = new THREE.Scene(); e.add(new THREE.Mesh(sky.geometry, skyM)); const gr = new THREE.Mesh(own(new THREE.CircleGeometry(200, 20)), own(new THREE.MeshBasicMaterial({ color: night ? '#1c3a16' : '#3c6a28' }))); gr.rotation.x = -Math.PI / 2; gr.position.y = -3; e.add(gr);
      if (night) { const lm = own(new THREE.MeshBasicMaterial({ color: C('#fff').multiplyScalar(14) })); [[-60, -40], [60, -40], [-60, 40], [60, 40]].forEach(([x, z]) => { const m = new THREE.Mesh(own(new THREE.BoxGeometry(34, 5, 3)), lm); m.position.set(x, 48, z); m.lookAt(0, 0, 0); e.add(m); }); }
      const pg = new THREE.PMREMGenerator(R3); S.environment = own(pg.fromScene(e, .03, 1, 400)).texture; pg.dispose(); S.environmentIntensity = night ? .55 : .5;
    }
    const hemi = new THREE.HemisphereLight(night ? '#c9d8ff' : '#cfe3ff', night ? '#2c4a20' : '#6f8a4c', night ? .62 : wet ? 1.45 : 1.15); S.add(hemi);
    const sun = new THREE.DirectionalLight(night ? '#fbfaf4' : wet ? '#f2f3ee' : '#ffe9c4', night ? 2.7 : wet ? 3.0 : 5.8), sunD = night ? V(-34, 52, 26).normalize() : V(-46, 50, 34).normalize(); S.add(sun, sun.target);
    sun.castShadow = true; sun.shadow.mapSize.set(HI ? 2048 : 1024, HI ? 2048 : 1024); sun.shadow.bias = -.0004; sun.shadow.normalBias = .03; sun.shadow.radius = night ? 4 : wet ? 7 : 2.2;
    S.fog = new THREE.FogExp2(night ? '#1a2436' : wet ? '#aab3ba' : '#b9cddd', night ? .0011 : wet ? .0021 : .0008); // hava perspektifi
    if (night) [[40, 48, 34, .95], [38, 50, -36, 1.5], [-40, 50, -34, 1.5]].forEach(([x, y, z, i]) => { const l = new THREE.DirectionalLight('#eaf0ff', i); l.position.set(x, y, z); S.add(l); });

    /* çim: yakında tek tek yapraklar (doku + 3B yaprak), uzakta öbek, biçme izi ve yıpranma; hepsi aynı renk işlevinden (TURF) beslenir */
    const GN = 1024, grassT = tex(canvas(GN, GN, (x, w, h) => { // 1,3 m'lik döşeme. kırmızı: ışık, yeşil: kuru uç, mavi: yükseklik
      const r = rng(5), k = w / 1024; x.fillStyle = 'rgb(26,60,0)'; x.fillRect(0, 0, w, h); x.lineCap = 'round'; const N = 21000;
      for (let i = 0; i < N; i++) { const q = i / N, px = r() * w, py = r() * h, l = (16 + r() * 34) * k, a = -Math.PI / 2 + (r() + r() + r() - 1.5) * 1.15, bend = (r() - .5) * .9, hi = q * q * .55 + q * .3, v = 34 + (hi * 165 + r() * 52) | 0, dry = r() < .05 ? 150 + r() * 80 : 20 + r() * 60 | 0, mx = Math.cos(a) * l * .55, my = Math.sin(a) * l * .55, ex = mx + Math.cos(a + bend) * l * .5, ey = my + Math.sin(a + bend) * l * .5;
        for (const ox of px < 52 * k ? [0, w] : px > w - 52 * k ? [0, -w] : [0]) for (const oy of py < 52 * k ? [0, h] : py > h - 52 * k ? [0, -h] : [0]) { const X = px + ox, Y = py + oy; x.strokeStyle = `rgb(${v * .62 | 0},${dry * .5 | 0},${hi * 200 | 0})`; x.lineWidth = (2.2 + r() * 1.7) * k; x.beginPath(); x.moveTo(X, Y); x.lineTo(X + mx, Y + my); x.stroke(); x.strokeStyle = `rgb(${v},${dry},${40 + hi * 215 | 0})`; x.lineWidth *= .72; x.beginPath(); x.moveTo(X + mx * .5, Y + my * .5); x.quadraticCurveTo(X + mx, Y + my, X + ex, Y + ey); x.stroke(); } } }), false, true); grassT.anisotropy = tAn; grassT.generateMipmaps = true;
    const macroT = (() => { // 10 m'lik döşeme. kırmızı: öbekler, yeşil: biçme yönünde uzayan izler, mavi: kuru/seyrek bölgeler
      const n = 512, a = new Uint8Array(n * n * 4), lay = (sd, fx, fy, oct, g) => { const o = new Float32Array(n * n); let am = 1, tot = 0; for (let q = 0; q < oct; q++) { const X = fx << q, Y = fy << q, r = rng(sd + q * 7), G = new Float32Array(X * Y); for (let i = 0; i < G.length; i++) G[i] = r(); for (let j = 0; j < n; j++) { const v = j * Y / n, j0 = v | 0, j1 = (j0 + 1) % Y; let e = v - j0; e = e * e * (3 - 2 * e); for (let i = 0; i < n; i++) { const u = i * X / n, i0 = u | 0, i1 = (i0 + 1) % X; let f = u - i0; f = f * f * (3 - 2 * f); const A0 = G[j0 * X + i0], B0 = G[j1 * X + i0]; o[j * n + i] += am * lerp(A0 + (G[j0 * X + i1] - A0) * f, B0 + (G[j1 * X + i1] - B0) * f, e); } } tot += am; am *= g; } for (let i = 0; i < o.length; i++) o[i] /= tot; return o; };
      const A1 = lay(3, 5, 5, 6, .8), A2 = lay(11, 24, 4, 4, .75), A3 = lay(23, 4, 4, 5, .55), sq = v => clamp((v - .5) * 2.1 + .5, 0, 1) * 255; for (let i = 0; i < n * n; i++) { a[i * 4] = sq(A1[i]); a[i * 4 + 1] = sq(A2[i]); a[i * 4 + 2] = sq(A3[i]); a[i * 4 + 3] = 255; }
      const t = own(new THREE.DataTexture(a, n, n)); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = tAn; t.needsUpdate = true; return t; })();
    const noiseT = own(new THREE.DataTexture((() => { const a = new Uint8Array(256 * 256 * 4), r = rng(41); for (let i = 0; i < a.length; i++) a[i] = r() * 256; return a; })(), 256, 256)); noiseT.wrapS = noiseT.wrapT = THREE.RepeatWrapping; noiseT.magFilter = noiseT.minFilter = THREE.LinearFilter; noiseT.needsUpdate = true;
    const TURF = `uniform sampler2D mT,nT2;
        float n2(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return texture2D(nT2,(i+f+.5)/256.).r;}
        float sg(vec2 p,vec2 a,vec2 b){vec2 d=b-a;return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.));}
        float bx(vec2 p,vec2 b){vec2 q=abs(p)-b;return abs(length(max(q,0.))+min(max(q.x,q.y),0.));}
        float stripe(vec2 p,float w){return smoothstep(-.035,.035,sin((p.x+52.5+w)/105.*3.14159*18.));}
        float lineD(vec2 p){vec2 q=vec2(abs(p.x),abs(p.y));float d=bx(p,vec2(52.44,33.94));d=min(d,abs(p.x)+1e3*step(34.,q.y));d=min(d,abs(length(p)-9.15));d=min(d,max(length(p)-.12,0.));
        d=min(d,min(sg(q,vec2(36.06,0.),vec2(36.06,20.1)),sg(q,vec2(36.06,20.1),vec2(52.5,20.1))));d=min(d,min(sg(q,vec2(47.06,0.),vec2(47.06,9.1)),sg(q,vec2(47.06,9.1),vec2(52.5,9.1))));
        d=min(d,max(length(q-vec2(41.5,0.))-.12,0.));d=min(d,abs(length(q-vec2(41.5,0.))-9.15)+1e3*step(36.,q.x));return min(d,abs(length(q-vec2(52.44,33.94))-1.)+1e3*step(52.5,q.x)+1e3*step(34.,q.y));}
        // biçme izi: kameradan uzağa yatan şerit açık, kameraya yatan koyu görünür. m: öbek, iz, kuruluk
        vec3 turf(vec2 p,vec3 vd,out vec3 m,out float wear){vec3 A=texture2D(mT,p*.1).rgb,B=texture2D(mT,p.yx*.0287+.31).rgb,D=texture2D(mT,p*.37+.13).rgb;m=vec3(A.r*.5+B.r*.28+D.r*.22,A.g*.6+D.g*.4,B.b*.6+A.b*.4);
        float wb=(D.g-.5)*.22+(A.r-.5)*.16,st=stripe(p,wb),st2=smoothstep(-.08,.08,sin((p.y+34.+wb)/68.*3.14159*10.)),inx=step(abs(p.x),56.5)*step(abs(p.y),38.);
        float a1=(st*2.-1.)*vd.z,a2=(st2*2.-1.)*vd.x,lean=clamp(.5+.5*(-a1*1.0-a2*.42)*mix(.55,1.,1.-vd.y),0.,1.);lean=mix(.45,lean,inx);
        vec3 g=mix(vec3(.0315,.071,.0165),vec3(.066,.127,.031),lean);
        g*=(.70+.60*m.r)*(.84+.32*m.g);
        g=mix(g,g*vec3(1.30,1.08,.84),smoothstep(.54,.90,m.b)*.42);g=mix(g,g*vec3(.70,.90,.92),(1.-smoothstep(.16,.52,m.b))*.32); // kuru ve gür bölgeler
        float gx=52.5-abs(p.x);wear=exp(-pow(gx/3.4,2.))*exp(-pow(p.y/3.2,2.))+.62*exp(-pow((gx-11.)/1.,2.))*exp(-pow(p.y/.8,2.))+.26*exp(-dot(p,p)/2.6)+.2*exp(-pow((abs(p.y)-34.9)/.5,2.))*step(abs(p.x),52.);
        wear=clamp(wear*smoothstep(.30,.72,A.r*.55+D.r*.45+.1)*step(gx,53.),0.,1.);return g;}`;
    const pitchM = own(new THREE.MeshStandardMaterial({ color: '#fff', roughness: wet ? .66 : .92, metalness: 0, envMapIntensity: wet ? .8 : .45 }));
    pitchM.onBeforeCompile = s => { s.uniforms.gT = { value: grassT }; s.uniforms.nT2 = { value: noiseT }; s.uniforms.mT = { value: macroT }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nwP=(modelMatrix*vec4(position,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 wP;uniform sampler2D gT;float gH;vec2 gU;${RS}
        ${TURF}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 p=wP.xz;float fw=fwidth(p.x)+fwidth(p.y),dc=length(cameraPosition-wP);vec3 vd=(cameraPosition-wP)/dc,m;float wear;
        // yaprak dokusu: şeridin yattığı yöne göre döner. Ölçek piksel boyuna göre iki kademe arasında kayar; her uzaklıkta keskin kalır
        float sg0=stripe(p,0.)*2.-1.;gU=vec2(p.x,p.y*sg0)*.77;vec2 pX=dFdx(p)*.77,pY=dFdy(p)*.77;float mn=min(length(pX),length(pY))*1024.,lv=clamp(log2(max(mn,1e-3)/3.4),0.,3.),l0=floor(lv),lf=lv-l0,s0=exp2(-l0),s1=s0*.5;
        vec3 t1=mix(textureGrad(gT,gU*s0+l0*.37,pX*s0*.55,pY*s0*.55).rgb,textureGrad(gT,gU*s1+(l0+1.)*.37,pX*s1*.55,pY*s1*.55).rgb,smoothstep(.0,1.,lf));
        mat2 R2=mat2(.866,.5,-.5,.866);vec3 t2=textureGrad(gT,R2*p*.531*s0+.21,R2*pX*.69*s0*.55,R2*pY*.69*s0*.55).rgb;gH=mix(t1.r,t2.r,.30);
        vec3 g=turf(p+vec2((gH-.4)*.55,0.),vd,m,wear);
        float nearK=1.-smoothstep(9.,48.,dc),lum=gH/.40,dk=1.-.34*smoothstep(0.,3.5,lv);g*=mix(1.,lum*lum*.62+lum*.42,dk);
        g=mix(g,g*vec3(1.75,1.28,.95),smoothstep(.35,.75,t1.g)*.75*dk);g=mix(g,vec3(.020,.022,.009),(1.-smoothstep(.07,.20,gH))*.6*dk); // kuru uçlar, dipte gölge
        g*=1.+(n2(p*2.7+3.)-.5)*.10*(1.-smoothstep(.4,1.2,fw*2.7));
        g=mix(g,mix(vec3(.105,.082,.043),vec3(.17,.142,.078),m.r)*(.45+1.1*gH/.5*.6),wear*(.80-.35*smoothstep(.3,.6,gH)));
        float d=lineD(p)+(gH-.4)*.035*dk;float ln=(1.-smoothstep(.055-fw*.35,.055+fw*.6+.006,d))*mix(.90,.55+.95*gH,dk*.7)*(.80+.28*m.r);g=mix(g,vec3(.72,.755,.70)*mix(1.,.55+.95*gH,dk*.7),clamp(ln,0.,1.)*.93);
        diffuseColor.rgb=g*${wet ? '.74' : '1.'};`)
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        {float rsh=roofSh(wP);reflectedLight.directDiffuse*=rsh;reflectedLight.directSpecular*=rsh*${wet ? '.32' : '.45'};reflectedLight.indirectSpecular*=${wet ? '.38' : '.5'};vec3 V2=normalize(cameraPosition-wP);reflectedLight.directDiffuse+=rsh*diffuseColor.rgb*vec3(1.05,1.08,.40)*pow(clamp(dot(-V2,vec3(-.6,.0,.44)),0.,1.),3.)*(1.-V2.y)*${day ? '1.' : '0.'};}`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {float k=clamp(1.-length(vViewPosition)/42.,0.,1.);if(k>0.){float e=.0022,h0=texture2D(gT,gU).b,a=texture2D(gT,gU+vec2(e,0.)).b-h0,b=(texture2D(gT,gU+vec2(0.,e)).b-h0)*(stripe(wP.xz,0.)*2.-1.);normal=normalize(normal+(viewMatrix*vec4(-a*k*1.5,0.,-b*k*1.5,0.)).xyz);}}`); };
    const pitch = new THREE.Mesh(own(new THREE.PlaneGeometry(190, 150)), pitchM); pitch.rotation.x = -Math.PI / 2; pitch.receiveShadow = true; S.add(pitch);
    // yakın plan kameralarda gerçek çim yaprakları: zeminle aynı renk, aynı ışık, aynı gölge; uzakta genişleyip seyrelerek dokuya karışır
    const BN = HI ? 90000 : 45000, bladeU = { c: { value: V(0, 0, 0) }, tm: U.t, mT: { value: macroT }, nT2: { value: noiseT } }; let blades = null; { const g = own(new THREE.InstancedBufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, -.8, .5, 0, .8, .5, 0, 0, 1, 0]), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(15).map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4]); const r = rng(9), a = new Float32Array(BN * 4); for (let i = 0; i < BN; i++) { a[i * 4] = r(); a[i * 4 + 1] = r(); a[i * 4 + 2] = r() * 6.28; a[i * 4 + 3] = r(); } g.setAttribute('ia', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = BN;
      const m = own(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide })); m.customProgramCacheKey = () => 'cim' + wet + day + HI; m.onBeforeCompile = s => { Object.assign(s.uniforms, bladeU);
        s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 ia;uniform vec3 c;uniform float tm;varying vec3 vc;varying vec3 wP;${TURF}`).replace('#include <begin_vertex>', `const float TL=${HI ? '14.' : '8.5'};vec2 b=mod(ia.xy*TL-c.xz,TL)-TL*.5,w=b+c.xz;float dc=length(vec3(w.x,0.,w.y)-cameraPosition),f=1.-smoothstep(TL*.22,TL*.5,length(b));
          vec3 m0;float wr;vec3 g=turf(w,normalize(cameraPosition-vec3(w.x,0.,w.y)),m0,wr);f*=1.-.85*wr;f*=step(fract(ia.w*31.7)*.9,f);float h=(.016+.017*ia.w)*(.75+.5*m0.r)*mix(.45,1.,f)*step(.02,f),wd=(.0013+.00062*dc)*step(.03,f)*(.7+.6*fract(ia.w*7.3));float sn=sin(ia.z),k=cos(ia.z),y=position.y,st=stripe(w,0.)*2.-1.;
          vec3 transformed=vec3(position.x*wd*k,y*h,position.x*wd*sn);transformed.xz+=y*y*h*vec2(cos(ia.z*3.)*.55+sin(tm*1.3+w.x*.9+w.y*.4)*.10,st*.5+sin(ia.z*5.)*.55);transformed.xz+=w;
          float ln=1.-smoothstep(.045,.062,lineD(w)+(ia.w-.5)*.02);vec3 tip=mix(g*vec3(1.85,1.8,1.4),g*vec3(2.8,2.15,1.5),step(.93,fract(ia.w*13.7)));tip=mix(tip,vec3(.80,.83,.77),ln);vc=mix(mix(g*.72,vec3(.36,.40,.32),ln),tip*(.62+.62*ia.w),y);wP=transformed;`);
        s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vc;varying vec3 wP;${RS}`).replace('#include <color_fragment>', `diffuseColor.rgb=vc*${wet ? '.8' : '1.'};`).replace('#include <normal_fragment_begin>', 'vec3 normal=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);vec3 nonPerturbedNormal=normal;').replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\nfloat rsh=roofSh(wP);reflectedLight.directDiffuse*=rsh;{vec3 V2=normalize(cameraPosition-wP);reflectedLight.directDiffuse+=rsh*diffuseColor.rgb*vec3(1.15,1.18,.42)*pow(clamp(dot(-V2,vec3(-.6,.0,.44)),0.,1.),3.)*(1.-V2.y)*${day ? '1.' : '0.'};}`); };
      blades = new THREE.Mesh(g, m); blades.receiveShadow = true; blades.frustumCulled = false; blades.visible = false; S.add(blades); }

    /* oyuncular */
    const skinT = A.img.skin.map(i => tex(i)), hairT = tex(A.img.hair), nT = tex(A.img.cn, false), nG = tex(A.img.cgk, false), aT = tex(A.img.ao, false), aG = tex(A.img.aog, false); nT.channel = nG.channel = aT.channel = aG.channel = 1; [nT, nG, aT, aG].forEach(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; });
    const eyeT = tex(eyeSurface());
    const eyeM = own(new THREE.MeshStandardMaterial({ map: eyeT, roughness: .12 }));
    const finishMap = tex(A.img.finish,false);
    const skinM = TONES.map(([i, c]) => own(new THREE.MeshPhysicalMaterial({ map: skinT[i], color: c, roughnessMap: finishMap, roughness: wet ? .44 : .64, sheen: .25, sheenRoughness: .5, sheenColor: C(i === 2 ? '#6a4433' : '#b57a66') }))); const sunC = night ? '1.1' : wet ? '.7' : '2.3';
    // ten: ışık sınırında deri altı kızarıklık, terli bölgelerde parlaklık değişimi
    skinM.forEach(m => { m.onBeforeCompile = s => { s.uniforms.nT2 = { value: noiseT }; litBy(s, `float nl=dot(normal,directionalLights[0].direction);reflectedLight.directDiffuse+=rsh*diffuseColor.rgb*vec3(.34,.085,.04)*${sunC}*smoothstep(-.45,.12,nl)*(1.-smoothstep(.0,.5,nl));`); s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform sampler2D nT2;\nvoid main() {').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor*=.72+.55*texture2D(nT2,vMapUv*3.1).r;'); }; });
    const KS = HI || o.shot ? 1024 : 768, hairM = HC.map(c => own(new THREE.MeshStandardMaterial({ map: hairT, color: C(c).multiplyScalar(1.7), alphaTest: .42, side: THREE.DoubleSide, roughness: .62 }))); hairM.forEach(m => { m.onBeforeCompile = s => litBy(s); });
    /* kişiye özel yüz, sakal ve saç kesimi. h: bağ pozundaki yükseklik (m). Yüz hatları köşe gölgelendiricisinde, sakal, kazınmış yan
       saç ve saç çizgisi parça gölgelendiricisinde üretilir; ek doku ya da model indirilmez. */
    const FACE = `uniform vec4 uA,uB,uC,uD;varying vec3 vB;
      float sq(float x){return x*x;}
      vec3 faceP(vec3 p){float h=p.y-uD.x,f=smoothstep(.05,.115,p.z),ax=abs(p.x);if(h<1.49)return p;
        p.x*=1.+uA.x*.13*exp(-sq((h-1.562)/.026))*smoothstep(.02,.05,ax);p.y-=uA.y*.007*exp(-sq((h-1.535)/.016)-sq(p.x/.026))*f;p.z+=uA.y*.005*exp(-sq((h-1.54)/.013)-sq(p.x/.024))*f;
        float n=exp(-sq((h-1.613)/.017)-sq(p.x/.017))*smoothstep(.138,.15,p.z);p.z+=uA.z*.007*n;p.x*=1.+uA.w*.3*n;p.y+=uB.w*.004*n;
        p.x+=sign(p.x)*uB.x*.0045*exp(-sq((h-1.612)/.016)-sq((ax-.05)/.018))*f;p.z+=uB.y*.004*exp(-sq((h-1.66)/.01))*f;p.y+=uB.z*.003*exp(-sq((h-1.566)/.01)-sq((ax-.024)/.012))*f;return p;}`,
      CUT = `float hN(vec2 q){return texture2D(nT2,q).r;}
      float hairLine(float ax){return uC.x-smoothstep(.03,.068,ax)*.05;}
      float isFace(vec3 b,float j,float W0){float h=b.y-uD.x;return smoothstep(.066,.09,b.z)*(1.-smoothstep(-W0,W0,h+j-hairLine(abs(b.x))));}`;
    const faceVS = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + FACE).replace('#include <begin_vertex>', 'vec3 transformed=faceP(position);vB=position;'); };
    const faceOf = p => { const q = person(p), kaz = hash('kes' + (p.name || '')) % 100 < 36; if (q.hr === 2) q.hr = q.sfx ? 3 : (q.h >>> 7) % 2; const r = rng(hash('yuz' + (p.name || '')) >>> 0), n = () => (r() + r() + r()) / 1.5 - 1, old = p.ref ? .3 : r(), afr = q.sfx === 'A'; return { ...q, u: { uA: { value: new THREE.Vector4(n(), n(), n(), n() + (afr ? .35 : 0)) }, uB: { value: new THREE.Vector4(n(), n(), n(), n()) }, uC: { value: new THREE.Vector4(1.704 + n() * .007, kaz ? (r(), 9) : q.hr === 2 ? (r(), 1.575) : [1.634, 1.648, 1.66, 1.672][r() * 4 | 0], kaz ? 1 : q.hr === 4 ? 1 : 0, r() * 9) }, uD: { value: new THREE.Vector4(afr ? .0635 : 0, old < .3 ? .14 + r() * .1 : old < .68 ? .38 + r() * .2 : .72 + r() * .2, r(), n()) }, nT2: { value: noiseT }, uH: { value: C(HC[q.hc]).multiplyScalar(.24) } } }; };
    function skinFor(q) { const m = skinM[q.tone].clone(); m.sheen = .12; m.onBeforeCompile = s => { Object.assign(s.uniforms, q.u); litBy(s, `float nl=dot(normal,directionalLights[0].direction);reflectedLight.directDiffuse+=rsh*diffuseColor.rgb*vec3(.11,.034,.02)*${sunC}*smoothstep(-.5,.1,nl)*(1.-smoothstep(-.05,.55,nl));`); faceVS(s);
        s.fragmentShader = s.fragmentShader.replace('void main() {', `uniform sampler2D nT2;uniform vec4 uC,uD;uniform vec3 uH;varying vec3 vB;float gHair,gKas;${CUT}
      float kc(vec3 b,vec3 p,vec3 q,float r){vec3 d=q-p,e=b-p;float t=clamp(dot(e,d)/dot(d,d),0.,1.);e-=d*t;return exp(-dot(e,e)/(r*r));}
      float kasH(vec3 b){b.x=abs(b.x);float h=0.;if(b.y<.75){h+=.0050*kc(b,vec3(.153,.522,.095),vec3(.154,.500,.095),.021);h+=.0050*kc(b,vec3(.112,.590,.070),vec3(.120,.560,.072),.021);h+=.0045*kc(b,vec3(.186,.660,.065),vec3(.180,.590,.070),.019);h+=.0040*kc(b,vec3(.138,.72,.110),vec3(.148,.585,.095),.016);h+=.0035*kc(b,vec3(.158,.470,.080),vec3(.160,.440,.074),.010);h-=.0016*kc(b,vec3(.152,.550,.098),vec3(.152,.548,.098),.012);h+=.0045*kc(b,vec3(.122,.640,-.075),vec3(.128,.520,-.045),.013)+.0045*kc(b,vec3(.176,.640,-.075),vec3(.184,.520,-.045),.013);h+=.0050*kc(b,vec3(.132,.440,-.050),vec3(.145,.350,-.058),.022)+.0050*kc(b,vec3(.186,.440,-.048),vec3(.190,.370,-.052),.020);}
        else if(b.x>.2){h+=.0050*kc(b,vec3(.245,1.330,.060),vec3(.325,1.240,.055),.021);h+=.0045*kc(b,vec3(.250,1.300,-.032),vec3(.320,1.215,-.026),.020);h+=.0045*kc(b,vec3(.350,1.245,.045),vec3(.420,1.150,.125),.016);h+=.0038*kc(b,vec3(.375,1.195,.0),vec3(.450,1.110,.125),.013);h+=.0038*kc(b,vec3(.335,1.185,.040),vec3(.405,1.105,.120),.014);h+=.0040*kc(b,vec3(.362,1.196,-.018),vec3(.364,1.194,-.018),.012);}
        else if(b.y<1.62)h+=.0050*kc(b,vec3(.066,1.600,.005),vec3(.016,1.470,.062),.0105)-.0030*kc(b,vec3(.0,1.475,.060),vec3(.0,1.465,.060),.012)+.0030*kc(b,vec3(.0,1.530,.075),vec3(.0,1.520,.075),.010)*1.4;return h;}
void main() {gHair=0.;gKas=vB.y<1.62?kasH(vB):0.;`).replace('#include <map_fragment>', `#include <map_fragment>
          if(vB.y<1.62){diffuseColor.rgb*=mix(vec3(.91,.87,.85),vec3(1.03),smoothstep(-.0010,.0040,gKas));float dz=exp(-dot(vec2(abs(vB.x)-.153,vB.y-.51),vec2(abs(vB.x)-.153,vB.y-.51))/.0011)*step(.03,vB.z);diffuseColor.rgb*=mix(vec3(1.),vec3(1.02,.86,.82),dz*.5);float dm=hN(vMapUv*2.3+uC.w);diffuseColor.rgb*=.93+.14*dm;}
          {float h=vB.y-uD.x,ax=abs(vB.x);if(h>1.495){float fn=hN(vMapUv*7.3+uC.w),f2=hN(vMapUv*2.1),px=clamp(1.-fwidth(vMapUv.x)*320.,0.,1.);
            diffuseColor.rgb*=1.+(fn-.5)*.16*px+(f2-.5)*.10;diffuseColor.rgb*=mix(vec3(1.),vec3(.80,.72,.70),exp(-dot(vec2((h-1.622)/.008,(ax-.033)/.017),vec2((h-1.622)/.008,(ax-.033)/.017)))*smoothstep(.1,.12,vB.z)*.45);diffuseColor.rgb*=mix(1.,.72,exp(-dot(vec2((h-1.597)/.005,(ax-.011)/.007),vec2((h-1.597)/.005,(ax-.011)/.007)))*step(.12,vB.z));
            float bl=exp(-dot(vec2((h-1.607)/.017,(ax-.036)/.02),vec2((h-1.607)/.017,(ax-.036)/.02)))*smoothstep(.08,.11,vB.z)+.7*exp(-dot(vec2((h-1.612)/.012,ax/.014),vec2((h-1.612)/.012,ax/.014)))*step(.13,vB.z);diffuseColor.rgb*=mix(vec3(1.),vec3(1.03,.87,.85),bl*(.55+.4*uD.z));
            float sock=exp(-dot(vec2((h-1.64)/.012,(ax-.031)/.017),vec2((h-1.64)/.012,(ax-.031)/.017)))*smoothstep(.1,.12,vB.z);diffuseColor.rgb*=1.-.2*sock;
            float lip=1.-smoothstep(.75,1.15,length((vMapUv-vec2(.9085,.5176))/vec2(.0145,.027))),ear=1.-smoothstep(.034,.046,min(distance(vMapUv,vec2(.848,.375)),distance(vMapUv,vec2(.848,.66))));
            float top=mix(1.5615,1.603,smoothstep(.05,.069,ax)),lo=(1.-smoothstep(top-.008,top+.007,h+(f2-.5)*.01))*smoothstep(1.505,1.532,h)*smoothstep(.028,.05,vB.z),mu=smoothstep(1.572,1.578,h)*(1.-smoothstep(1.588,1.594,h))*(1.-smoothstep(.024,.036,ax))*smoothstep(.11,.125,vB.z);
            float br=clamp(max(lo,mu),0.,1.)*(1.-lip)*(1.-ear)*uD.y*(.62+.62*fn*px);
            float sc=(1.-isFace(vB,(f2-.5)*.008+(fn-.5)*.006*px+.0035,.0055))*(1.-ear)*smoothstep(1.562,1.576,h+(f2-.5)*.012)*step(.001,1.-br);float dn=mix(smoothstep(uC.y-.085,uC.y-.002,h),.8,uC.z)*sc*(.7+.45*fn);
            gHair=clamp(max(1.-pow(1.-clamp(br*.9,0.,1.),1.35),1.-pow(1.-clamp(dn,0.,1.),2.6)),0.,.985);diffuseColor.rgb=mix(diffuseColor.rgb,uH*(.5+.5*fn),gHair);}}`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor*=.72+.55*texture2D(nT2,vMapUv*3.1).r;roughnessFactor=mix(roughnessFactor,.9,gHair);{float zn=exp(-dot(vec2((vB.y-uD.x-1.65)/.05,vB.x/.03),vec2((vB.y-uD.x-1.65)/.05,vB.x/.03)))*smoothstep(.1,.12,vB.z);roughnessFactor*=1.-.18*zn;}').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{float pp=clamp(1.-fwidth(vMapUv.x)*420.,0.,1.);if(pp>0.){vec2 pq=vMapUv*4.6;float e=.0016,a0=hN(pq),a1=hN(pq+vec2(e,0.)),a2=hN(pq+vec2(0.,e));normal=normalize(normal+vec3(a0-a1,a0-a2,0.)*.42*pp*(1.-gHair*.5));}}\nif(vB.y<1.62){vec3 sX=dFdx(vViewPosition),sY=dFdy(vViewPosition);vec2 dH=vec2(dFdx(gKas),dFdy(gKas))*2.0;vec3 r1=cross(sY,normal),r2=cross(normal,sX);float dt0=dot(sX,r1)*faceDirection;dH*=smoothstep(.12,.45,abs(dot(normal,normalize(vViewPosition))));{float dm=length(vec2(length(sX),length(sY)))*.8+1e-6,dl=length(dH);if(dl>dm)dH*=dm/dl;}normal=normalize(abs(dt0)*normal+sign(dt0)*(dH.x*r1+dH.y*r2));}'); }; m.customProgramCacheKey = () => 'ten7'; return m; }
    function hairFor(q) { const m = hairM[q.hc].clone(); m.alphaTest = .3; m.roughness = .78; m.onBeforeCompile = s => { Object.assign(s.uniforms, q.u); litBy(s, 'reflectedLight.directSpecular*=.34;reflectedLight.indirectSpecular*=.4;'); faceVS(s); s.vertexShader = s.vertexShader.replace('vB=position;', 'vB=position;{float hh=position.y-uD.x,sd=1.-smoothstep(1.69,1.765,hh);bool bw=hh<1.669&&position.z>.112&&abs(position.x)<.06;if(!bw)transformed.x*=mix(.955,.905,sd);if(position.z<.03)transformed.z=mix(transformed.z,.03+(transformed.z-.03)*.93,1.);transformed.y-=.010*smoothstep(1.73,1.81,hh);}');
        s.fragmentShader = s.fragmentShader.replace('void main() {', `uniform sampler2D nT2;uniform vec4 uC,uD;varying vec3 vB;float gS;${CUT}\nvoid main() {`).replace('#include <alphatest_fragment>', `
          {float h=vB.y-uD.x,ax=abs(vB.x),an=atan(vB.x,vB.z-.04),px=clamp(1.-(fwidth(vB.x)+fwidth(vB.y))*260.,0.,1.);gS=hN(vec2(an*.42+uC.w,h*.16+vB.z*.12));float s2=hN(vec2(an*.95+vB.z*.8,h*.42+uC.w));
            bool brow=h<1.669&&vB.z>.112&&ax<.06;if(!brow){float s3=hN(vec2(an*3.1,h*1.4+uC.w)),j=(gS-.5)*.008+(s2-.5)*.009+(s3-.5)*.012*px;if(isFace(vB,j,.001)>.5||h+j<uC.y)discard;float rim=abs(dot(normalize(vNormal),normalize(vViewPosition)));if(px>.0&&rim<.3*px*s2)discard;}
            diffuseColor.rgb*=mix(1.,.42+.62*gS+.52*s2,.35+.65*px);if(vB.z<=.112||h>1.669)diffuseColor.rgb*=mix(.55,1.12,smoothstep(uC.y,uC.y+.07,h))*mix(.7,1.,smoothstep(0.,.03,abs(h-hairLine(ax))));}
          #include <alphatest_fragment>`).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(normal+vec3((gS-.5)*.75,(gS-.5)*.12,0.));'); }; m.customProgramCacheKey = () => 'sac6'; return m; }
    const JN = A.hdr.joints, PAR = A.hdr.parents;
    function actor() {
      const g = new THREE.Group(), bones = JN.map((j, i) => { const b = new THREE.Bone(), p = PAR[i]; if (p < 0) { b.position.set(...j); g.add(b); } else b.position.set(j[0] - JN[p][0], j[1] - JN[p][1], j[2] - JN[p][2]); return b; });
      bones.forEach((b, i) => { if (PAR[i] >= 0) bones[PAR[i]].add(b); }); g.updateMatrixWorld(true); const sk = own(new THREE.Skeleton(bones)), id = new THREE.Matrix4();
      const add = (geo, mat, sh) => { const m = new THREE.SkinnedMesh(geo, mat); m.bind(sk, id); m.bindMode = 'detached'; m.bindMatrixInverse.identity(); m.frustumCulled = false; m.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 200); m.castShadow = sh; m.receiveShadow = true; m.matrixAutoUpdate = false; S.add(m); if (geo.lod) { const set = i => geo.setDrawRange(geo.lod[i][0], geo.lod[i][1]); m.onBeforeRender = () => set(m.far ? 1 : 0); m.onAfterRender = () => set(0); m.onBeforeShadow = () => set(1); m.onAfterShadow = () => set(0); } return m; };
      S.add(g); return { g, bones, add, out: new Float32Array(99), tmp: new Float32Array(99), ms: [], x: 0, z: 0, yaw: 0, ph: Math.random(), v: 0, lift: 0, tilt: 0, acts: [], seed: Math.random() * 9, w: 0, lx: 0, lz: 0, key: '', it: 9, inr: new Float32Array(99), last: new Float32Array(99), ft: [{ x: 0, z: 0, ox: 0, oz: 0, on: false }, { x: 0, z: 0, ox: 0, oz: 0, on: false }], hw: 0, stride: 2 };
    }
    function dress(a, p) {
      const lk = faceOf(p), { h, tone, sfx, hr, hc } = lk, gk = p.pos === 'KL'; a.name = p.name; a.num = p.num; a.gait = null;
      a.ms.forEach(m => S.remove(m)); if (a.kitTex) { a.kitTex.dispose(); a.kitMat.dispose(); a.skinMat.dispose(); a.hairMat.dispose(); } a.skinMat = skinFor(lk); a.hairMat = hairFor(lk);
      const t = new THREE.CanvasTexture(kitCanvas(kitSpec(o, p), KS)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; a.kitTex = t;
      { const K = kitSpec(o, p); a.uC2 = a.uC2 || { value: new THREE.Color() }; a.uC2.value.copy(C(K.gk || K.ref ? K.shorts || K.c2 : K.kit === 'dikey' || K.kit === 'kol' ? K.c1 : K.c2)); }
      a.kitMat = new THREE.MeshStandardMaterial({ map: t, normalMap: gk ? nG : nT, normalScale: new THREE.Vector2(1.45, 1.45), aoMap: gk ? aG : aT, roughness: wet ? .42 : .8, side: THREE.DoubleSide, envMapIntensity: wet ? 1. : .7 }); a.uS1 = a.uS1 || { value: new THREE.Vector4() }; a.uS2 = a.uS2 || { value: new THREE.Vector4() }; const seed = (h % 97) / 9.7; a.kitMat.onBeforeCompile = s => { clothAO(s); clothLive(s, a, seed, noiseT); s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      { // dokuma, file panel, manşet, yaka ribi, çift dikiş, çorap ribi, ter
        vec3 b=vK;float ax=abs(b.x),mp=fwidth(b.y)+fwidth(b.x)+fwidth(b.z),yk=1.-smoothstep(.0011,.0034,mp),y2=1.-smoothstep(.003,.009,mp);gKn=0.;gTer=0.;
        if(vMapUv.y>.158&&b.y>.57){vec2 k=vec2(b.x+b.z*.75,b.y)*vec2(980.,1150.);float il=sin(k.x)*sin(k.y+1.57*step(0.,sin(k.x*.5)));gKn=il*yk;diffuseColor.rgb*=1.+.055*gKn;
          bool ust=vMapUv.y>.405;float t=((ax-.188)*.1671-(b.y-1.4)*.1916)/.06464,kol=step(.205,ax)*step(1.12,b.y);
          if(ust){float yan=smoothstep(.128,.142,ax)*(1.-smoothstep(1.2,1.27,b.y))*(1.-kol);float fl=smoothstep(.25,.75,sin(k.x*.36)*sin(k.y*.36));diffuseColor.rgb*=1.-yan*(.05+.20*fl*y2);
            float mn=kol*smoothstep(.532,.538,t);diffuseColor.rgb=mix(diffuseColor.rgb,uC2*(.92+.08*sin(k.y*.5)*y2),mn);diffuseColor.rgb*=1.-.28*kol*y2*(1.-smoothstep(.004,.010,abs(t-.522)));
            float yr=length(vec2(b.x*.86,b.z-.012)),yka=smoothstep(1.462,1.468,b.y)*(1.-smoothstep(.108,.112,yr));diffuseColor.rgb=mix(diffuseColor.rgb,uC2*(.9+.12*sin(atan(b.x,b.z)*150.)*yk),yka);diffuseColor.rgb*=1.-.25*y2*(1.-kol)*smoothstep(1.44,1.45,b.y)*(1.-smoothstep(.0012,.0035,abs(yr-.1135)));
            float dk=step(.35,sin((b.x+b.z)*620.));diffuseColor.rgb*=1.-.22*yk*dk*(1.-kol)*(1.-smoothstep(.0008,.0018,min(abs(ax-.158),abs(ax-.1625))))*step(b.y,1.36);
            float n1=texture2D(nT3,b.xy*1.7+uSd).r,n2=texture2D(nT3,b.xy*5.+uSd*2.).r,bol=exp(-pow((b.y-1.31)/.10,2.)-pow(b.x/.085,2.))+.9*smoothstep(.13,.17,ax)*exp(-pow((b.y-1.31)/.055,2.))+.6*exp(-pow((b.y-1.12)/.12,2.)-pow(b.x/.05,2.))*step(b.z,0.);gTer=smoothstep(.42,.62,bol*uTer*1.15*(.55+.9*n1)+(n2-.5)*.18);diffuseColor.rgb*=1.-.24*gTer;}
          else{float dk=step(.3,sin((b.x+b.z)*620.));diffuseColor.rgb*=1.-.2*yk*dk*(1.-smoothstep(.0008,.0018,min(abs(b.y-.672+ax*.02),abs(b.y-.677+ax*.02))));}
        }else if(vMapUv.y<.158&&vMapUv.x<.5&&b.y>.1){float tt=(.507-b.y)/.435,an=atan(ax-.153-tt*.043,b.z-.031+tt*.012),rb=sin(an*46.);gKn=rb*yk*.8;diffuseColor.rgb*=1.+.085*rb*y2*(1.-smoothstep(.62,.75,tt)*.6);diffuseColor.rgb*=1.-.3*y2*(1.-smoothstep(.001,.004,abs(b.y-.405)));}
      }
      if(!gl_FrontFacing)diffuseColor.rgb=vec3(dot(diffuseColor.rgb,vec3(.3,.6,.1)))*.35;`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor-.26*gTer+.05*gKn,.2,1.);'); litBy(s, 'float bkl=clamp(-dot(normal,directionalLights[0].direction)*.8+.12,0.,1.);reflectedLight.directDiffuse+=rsh*directionalLights[0].color*diffuseColor.rgb*bkl*.055*(vMapUv.y>.158?1.:0.);float fz=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);reflectedLight.indirectDiffuse+=(diffuseColor.rgb*.8+.03)*fz*fz*fz*.6*(.35+.65*rsh);'); }; a.kitMat.customProgramCacheKey = () => 'kit6';
      const {body,scale} = physique(p,h);
      a.eye = a.add(A.geo['eye' + sfx], eyeM, false); a.ms = [a.add(body['skin' + sfx], a.skinMat, true), a.add(body[gk ? 'kitgk' : 'kit'], a.kitMat, true), a.add(A.geo['hair' + hr + sfx], a.hairMat, false), a.eye];
      a.g.scale.setScalar(scale); a.sc = scale; { const u = lk.u, hs = 1 + u.uD.value.w * .03; a.bones[BI.Head].scale.set(hs * (1 - u.uB.value.w * .012), hs * (1 + u.uA.value.y * .018), hs); }
      a.cloth = newCloth(a.ms[1]);
    }
    const act = o.players.map((p, ix) => { const a = actor(); a.ix = ix; dress(a, p); return a; }), refs = [0, 1, 2].map(i => { const a = actor(); dress(a, { name: 'ref' + i * 7, ref: true, pos: 'R', side: 'h', tone: [1, 3, 0][i] }); return a; }), ALL = act.concat(refs);
    [refs[1], refs[2]].forEach(a => { const g = new THREE.Group(), st = new THREE.Mesh(own(new THREE.CylinderGeometry(.008, .008, .55, 6)), own(new THREE.MeshStandardMaterial({ color: '#222' }))); st.position.y = -.2; const f = new THREE.Mesh(own(new THREE.PlaneGeometry(.32, .26)), own(new THREE.MeshStandardMaterial({ color: '#ff4a1c', side: THREE.DoubleSide }))); f.position.set(.16, -.36, 0); g.add(st, f); g.position.set(-.02, -.08, .03); a.bones[BI.RightHand].add(g); });
    // kart (hakem elinde)
    const cardM = own(new THREE.MeshBasicMaterial({ color: '#f8d000', side: THREE.DoubleSide })), card = new THREE.Mesh(own(new THREE.PlaneGeometry(.09, .125)), cardM); card.position.set(-.06, -.17, .04); card.visible = false; refs[0].bones[BI.RightHand].add(card);

    // top: 32 panelli desen, kendi dönüşüyle
    const ballT = tex(canvas(512, 256, (x, w, h) => { const im = x.createImageData(w, h), ph = (1 + Math.sqrt(5)) / 2, vs = []; for (const a of [-1, 1]) for (const b of [-ph, ph]) vs.push([0, a, b], [a, b, 0], [b, 0, a]); const L = Math.hypot(1, ph); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const th = (j + .5) / h * Math.PI, f = i / w * 6.28318, d = [Math.sin(th) * Math.cos(f), Math.cos(th), Math.sin(th) * Math.sin(f)]; let m = 0, m2 = 0; for (const v of vs) { const q = (d[0] * v[0] + d[1] * v[1] + d[2] * v[2]) / L; if (q > m) { m2 = m; m = q; } else if (q > m2) m2 = q; } const k = (j * w + i) * 4, seam = Math.abs(m - .925) < .006 || (m < .925 && m - m2 < .008); let c = m > .925 ? [24, 30, 44] : [246, 246, 242]; if (m <= .925 && m > .905) c = [255, 122, 61]; if (seam) c = c.map(q => q * .72); im.data.set([c[0], c[1], c[2], 255], k); } x.putImageData(im, 0, 0); }));
    const ball = new THREE.Mesh(own(new THREE.SphereGeometry(.112, 28, 20)), own(new THREE.MeshPhysicalMaterial({ map: ballT, roughness: .38, clearcoat: .4 }))); ball.castShadow = true; S.add(ball);

    // yumuşak temas gölgeleri + gece projektörlerinin çoklu gölgesi
    const nSh = (ALL.length) * (night ? 6 : 3) + 1, shT = tex(canvas(64, 64, x => { const g = x.createRadialGradient(32, 32, 1, 32, 32, 31); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(.45, 'rgba(0,0,0,.45)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }));
    const shM = new THREE.InstancedMesh(own(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), own(new THREE.MeshBasicMaterial({ map: shT, transparent: true, depthWrite: false, opacity: night ? .34 : .5, color: '#040a03', polygonOffset: true, polygonOffsetFactor: -2 })), nSh); shM.frustumCulled = false; shM.renderOrder = 1; S.add(shM);

    /* kaleler + file */
    const white = own(new THREE.MeshPhysicalMaterial({ color: '#f7f8f8', roughness: .3, clearcoat: .5 })), netT = tex(canvas(64, 64, x => { x.clearRect(0, 0, 64, 64); x.strokeStyle = '#fff'; x.lineWidth = 5; x.strokeRect(0, 0, 64, 64); }), true, true); netT.repeat.set(1, 1);
    const netM = own(new THREE.MeshStandardMaterial({ map: netT, transparent: true, side: THREE.DoubleSide, depthWrite: false, roughness: 1, opacity: .82 })), nets = {};
    for (const s of [-1, 1]) { const g = new THREE.Group(); g.position.x = s * 52.5; S.add(g); const cyl = (l, r = .06) => { const m = new THREE.Mesh(own(new THREE.CylinderGeometry(r, r, l, 14)), white); m.castShadow = true; g.add(m); return m; }; [-3.72, 3.72].forEach(z => { cyl(2.5).position.set(0, 1.25, z); const b = cyl(2.2, .025); b.rotation.z = Math.PI / 2; b.position.set(s * 1.1, .03, z); const k = cyl(2.62, .025); k.position.set(s * 1.9, 1.25, z); }); const cb = cyl(7.56); cb.rotation.x = Math.PI / 2; cb.position.y = 2.5; const bb = cyl(7.44, .025); bb.rotation.x = Math.PI / 2; bb.position.set(s * 2.2, .03, 0);
      const P = [], Uv = [], Ix = [], quad = (nu, nv, f, su, sv) => { const o0 = P.length / 3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { P.push(...f(i / nu, j / nv)); Uv.push(i / nu * su, j / nv * sv); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = o0 + j * (nu + 1) + i; Ix.push(a, a + 1, a + nu + 1, a + 1, a + nu + 2, a + nu + 1); } };
      quad(36, 12, (u, v) => [s * lerp(2.2, 1.7, v), v * 2.47, lerp(-3.7, 3.7, u)], 62, 21); quad(36, 8, (u, v) => [s * lerp(0, 1.7, v), 2.48 - Math.sin(v * Math.PI) * .07, lerp(-3.7, 3.7, u)], 62, 14); [-3.7, 3.7].forEach(z => quad(8, 12, (u, v) => [s * u * lerp(2.2, 1.7, v), v * 2.47, z], 17, 21));
      const ge = own(new THREE.BufferGeometry()); ge.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); ge.setAttribute('uv', new THREE.Float32BufferAttribute(Uv, 2)); ge.setIndex(Ix); ge.computeVertexNormals(); g.add(new THREE.Mesh(ge, netM)); nets[s] = { ge, rest: Float32Array.from(P), hit: null }; }
    const flagM = own(new THREE.MeshStandardMaterial({ color: '#ff7a3d', side: THREE.DoubleSide })); for (const x of [-52.5, 52.5]) for (const z of [-34, 34]) { const p = new THREE.Mesh(own(new THREE.CylinderGeometry(.02, .02, 1.5, 8)), white); p.position.set(x, .75, z); p.castShadow = true; const f = new THREE.Mesh(own(new THREE.PlaneGeometry(.42, .3)), flagM); f.position.set(x + .21, 1.34, z); S.add(p, f); }

    /* stadyum: yuvarlatılmış dikdörtgen çanak, iki kat, çatı, LED panolar */
    const HX = 60.5, HZ = 42, R0 = 9; // iç kenar
    const path = (d, n = 160) => { const hx = HX + d, hz = HZ + d, r = R0 + d, L1 = 2 * (hx - r), L2 = 2 * (hz - r), q = Math.PI * r / 2, tot = 2 * (L1 + L2) + 4 * q; return { tot, at(s) { s = ((s % tot) + tot) % tot; const seg = [[L1, 0], [q, 0], [L2, 1], [q, 1], [L1, 2], [q, 2], [L2, 3], [q, 3]]; for (let k = 0; k < 8; k++) { const [l] = seg[k]; if (s <= l || k === 7) { const side = k >> 1, a0 = Math.PI / 2 - side * Math.PI / 2; if (k & 1) { const a = a0 - s / r, cx = [hx - r, hx - r, -(hx - r), -(hx - r)][side], cz = [hz - r, -(hz - r), -(hz - r), hz - r][side]; return [cx + Math.cos(a) * r, cz + Math.sin(a) * r, a]; } return [[-(hx - r) + s, hz], [hx, hz - r - s], [hx - r - s, -hz], [-hx, -(hz - r) + s]][side].concat(a0); } s -= l; } } }; };
    function ring(prof, mat, n = 176, rep) { const P = [], Uv = [], Ix = [], m = prof.length; for (let i = 0; i <= n; i++) prof.forEach(([d, y], j) => { const p = path(d), a = p.at(i / n * p.tot); P.push(a[0], y, a[1]); Uv.push(i / n * (rep || 300), j ? prof[j][2] != null ? prof[j][2] : j : 0); }); for (let i = 0; i < n; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j; Ix.push(a, a + 1, a + m, a + 1, a + m + 1, a + m); } const g = own(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(Uv, 2)); g.setIndex(Ix); const ng = own(g.toNonIndexed()); ng.computeVertexNormals(); const x = new THREE.Mesh(ng, mat); S.add(x); return x; }
    const std = (c, r = .9, x) => own(new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: r, side: THREE.DoubleSide, envMapIntensity: .5 }, x)));
    const L1 = { d0: 1.2, y0: 1.3, n: 15, dd: .82, dy: .42 }, L2 = { d0: 14.6, y0: 10.4, n: 17, dd: .8, dy: .56 }, hc = o.home.c1, seat = lum(hc) < 40 ? '#3a4150' : hc;
    const seatT = tex(canvas(64, 64, x => { x.fillStyle = '#5d6168'; x.fillRect(0, 0, 64, 64); x.fillStyle = seat; x.beginPath(); x.roundRect ? x.roundRect(8, 6, 48, 34, 8) : x.rect(8, 6, 48, 34); x.fill(); x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(8, 34, 48, 6); }), true, true);
    const seatM = std('#fff', .8, { map: seatT }), conc = std('#8b8f94'), dark = std('#22262c');
    for (const t of [L1, L2]) { const pr = []; for (let i = 0; i < t.n; i++) { pr.push([t.d0 + i * t.dd, t.y0 + i * t.dy - .45, i], [t.d0 + (i + 1) * t.dd, t.y0 + i * t.dy - .3, i + 1]); } ring(pr, seatM, 144, 380); }
    ring([[0, 0], [0, 1.05], [1.2, .9]], conc); ring([[13.6, 6.8], [13.4, 10.6], [14.6, 10.1]], dark); ring([[28.6, 19], [28.6, 27.5]], dark); ring([[13.9, 6.9], [28, 6.9]], dark);
    const roofM = std(night ? '#1b2027' : '#cfd5da', .8, { envMapIntensity: 0, emissive: night ? '#000' : '#6f777d', emissiveIntensity: .55 }); ring([[29, 27.6], [9, 30.6], [8.6, 29.9], [9.6, 29.3], [28.6, 26.6]], roofM);
    { const tr = new THREE.InstancedMesh(own(new THREE.BoxGeometry(.28, .5, 20)), roofM, 46), m = new THREE.Matrix4(), p = path(19), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'); for (let i = 0; i < 46; i++) { const a = p.at(i / 46 * p.tot), dx = Math.cos(a[2]), dz = Math.sin(a[2]); e.set(.15, Math.atan2(dx, dz), 0); m.compose(V(a[0], 28, a[1]), q.setFromEuler(e), V(1, 1, 1)); tr.setMatrixAt(i, m); } S.add(tr); }
    { // çatı kenarı ışıkları
      const lit = own(new THREE.MeshBasicMaterial({ color: C(night ? '#f4f8ff' : '#dfe6ee').multiplyScalar(night ? 9 : 1.1) })), n = 60, im = new THREE.InstancedMesh(own(new THREE.BoxGeometry(2.6, .7, .3)), lit, n), m = new THREE.Matrix4(), p = path(8.6), ob = new THREE.Object3D(), pts = []; for (let i = 0; i < n; i++) { const a = p.at(i / n * p.tot); ob.position.set(a[0], 29.4, a[1]); ob.lookAt(0, 0, 0); ob.updateMatrix(); im.setMatrixAt(i, ob.matrix); pts.push(a[0], 29.4, a[1]); } S.add(im);
      if (night) { const g = own(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); S.add(new THREE.Points(g, own(new THREE.PointsMaterial({ map: tex(canvas(128, 128, x => { const r = x.createRadialGradient(64, 64, 2, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,.9)'); r.addColorStop(.12, 'rgba(220,232,255,.35)'); r.addColorStop(1, 'rgba(180,205,255,0)'); x.fillStyle = r; x.fillRect(0, 0, 128, 128); })), size: 11, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })))); }
    }
    /* LED panolar: BABA. oyunları ve bölümleri, her biri kendi rengiyle. Görselli sponsor (ör. Damen) SPONSOR_IMG'e dosya yolu verilince yayına girer;
       Damen kuralı: logo yalnız kullanıcının verdiği beyaz logo dosyasıyla, Damen Blue zeminde gösterilir, yazıyla üretilmez. */
    const SPONSOR_IMG = [/* { src: 'data/match3d/damen-logo-white.png', bg: '#2546B1' } */];
    const words = [['BABA.', '#0b1d3a', '#fff'], [String(o.home.name || '').toLocaleUpperCase('tr-TR'), hc, lum(hc) > 150 ? '#111' : '#fff'], ['DOKSAN.', '#f4f4f4', '#101418', 'dot'], ['APEX GP', '#c4121f', '#fff', 'flag'], ['KÖZ ile AYAZ', '#17110e', '#ff8a3c', 'split'], ['TOUCHLINE.', '#0a5c3a', '#eaffd8', 'line'], ['CBN.', '#fff', '#c43d1a'], ['PIRATE.', '#101820', '#e8c46a', 'dot'],
      ['BABA.', '#0b1d3a', '#fff'], ['SOLARIS.', '#1b1035', '#ffc94d', 'sun'], ['SİMİTÇİ.', '#f0b13a', '#40210a', 'ring'], ['RUNA’NIN İZİNDE.', '#23323a', '#dfe9ec'], ['ZEN.', '#eef3ee', '#22483c', 'ring'], ['TRABZON DRIVE', '#7a1f3d', '#8fd0f0', 'line'], ['AMSTERDAM.', '#e4572e', '#fff'], ['KAR.', '#dcecf7', '#17395c', 'peak']];
    const LW = Math.min(8192, R3.capabilities.maxTextureSize), ledT = tex(canvas(LW, 96, (x, w, h) => { const c = w / 16; x.textBaseline = 'middle'; words.forEach(([t, b, f, g], i) => { const X = i * c; x.fillStyle = b; x.fillRect(X, 0, c, h); const im = g ? c * .13 : 0; let fs = 84; x.font = `900 ${fs}px "Sofia XC",Arial`; let m = x.measureText(t).width; const mx = c * .9 - im; if (m > mx) { fs *= mx / m; x.font = `900 ${fs}px "Sofia XC",Arial`; m = mx; } const L = X + (c - m - im) / 2, y = h / 2, u = c * .045; x.fillStyle = f; x.textAlign = 'left'; x.fillText(t, L + im, y + 4); x.strokeStyle = f; x.lineWidth = u * .32; const G = L + u * 1.1; x.beginPath();
      if (g === 'dot') { x.arc(G, y, u, 0, 7); x.fill(); } else if (g === 'ring') { x.arc(G, y, u, 0, 7); x.stroke(); } else if (g === 'sun') { x.arc(G, y, u * .62, 0, 7); x.fill(); for (let k = 0; k < 8; k++) { const a = k * .785; x.moveTo(G + Math.cos(a) * u, y + Math.sin(a) * u); x.lineTo(G + Math.cos(a) * u * 1.45, y + Math.sin(a) * u * 1.45); } x.stroke(); } else if (g === 'peak') { x.moveTo(G - u * 1.3, y + u); x.lineTo(G - u * .1, y - u * 1.1); x.lineTo(G + u * 1.3, y + u); x.fill(); } else if (g === 'flag') { for (let a = 0; a < 3; a++) for (let q = 0; q < 3; q++) if ((a + q) % 2 === 0) x.fillRect(G - u * 1.1 + a * u * .75, y - u * 1.1 + q * u * .75, u * .75, u * .75); } else if (g === 'line') { for (let k = 0; k < 3; k++) x.fillRect(G - u * 1.1 + k * u * .3, y - u + k * u * .8, u * 1.7, u * .38); } else if (g === 'split') { x.arc(G, y, u, Math.PI * .5, Math.PI * 1.5); x.fill(); x.fillStyle = '#8fd8ff'; x.beginPath(); x.arc(G + u * .25, y, u, -Math.PI * .5, Math.PI * .5); x.fill(); } }); }), true, true);
    SPONSOR_IMG.forEach((q, i) => { const im = new Image(); im.onload = () => { if (closed) return; const c = ledT.image, x = c.getContext('2d'), w = c.width / 16; for (const k of [3 + i, 11 + i]) { x.fillStyle = q.bg; x.fillRect(k * w, 0, w, 96); const z = Math.min(w * .72 / im.width, 58 / im.height); x.drawImage(im, k * w + (w - im.width * z) / 2, 48 - im.height * z / 2, im.width * z, im.height * z); } ledT.needsUpdate = true; }; im.src = base + q.src; });
    const ledM = own(new THREE.MeshBasicMaterial({ map: ledT, side: THREE.DoubleSide, color: C('#fff').multiplyScalar(night ? 1.15 : .8) }));
    const board = (x, z, l, ry) => { const g = own(new THREE.PlaneGeometry(l, .92)), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, u.getX(i) * l / 88); const m = new THREE.Mesh(g, ledM); m.position.set(x, .48, z); m.rotation.y = ry; S.add(m); const b = new THREE.Mesh(own(new THREE.BoxGeometry(l, .94, .22)), dark); b.position.set(x - Math.sin(ry) * .13, .47, z - Math.cos(ry) * .13); b.rotation.y = ry; b.castShadow = true; S.add(b); };
    board(0, -38.2, 108, 0); [-1, 1].forEach(s => { board(s * 57.6, -20.5, 31, -s * Math.PI / 2); board(s * 57.6, 20.5, 31, -s * Math.PI / 2); board(s * 58.2, 0, 10, -s * Math.PI / 2); });
    const rib = ring([[13.38, 9.2, 0], [13.38, 10.3, 1]], ledM, 160, -5);
    // yedek kulübeleri
    [-1, 1].forEach(s => { const g = new THREE.Group(), m = std('#dfe8ee', .15, { transparent: true, opacity: .32 }), b = new THREE.Mesh(own(new THREE.CylinderGeometry(1.5, 1.5, 9, 16, 1, true, Math.PI * .5, Math.PI * .75)), m); b.rotation.z = Math.PI / 2; b.position.y = .6; const st = new THREE.Mesh(own(new THREE.BoxGeometry(9, .5, .6)), dark); st.position.set(0, .3, -.3); g.add(b, st); g.position.set(s * 13, 0, -40.3); S.add(g); });

    /* tribün: gerçek 3D insan modellerinden çekilmiş seyirci kartları (forma alanı alfa ile işaretli, rengini tribün alır) */
    const CV = 16, CR = 4, CW = 2048, CH = HI || o.shot ? 2048 : 1024, cw1 = CW / CV, ch1 = CH / CR, crowdRT = own(new THREE.WebGLRenderTarget(CW, CH, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, colorSpace: THREE.NoColorSpace }));
    function bakeCrowd() {
      const sc = new THREE.Scene(); sc.environment = S.environment; sc.environmentIntensity = 1; sc.add(new THREE.HemisphereLight('#fff', '#667', 2.2)); const dl = new THREE.DirectionalLight('#fff', 1.6); dl.position.set(-2, 4, 5); sc.add(dl);
      const oc = new THREE.OrthographicCamera(-.62, .62, 2.36, -.12, .1, 9); oc.position.set(0, 0, 5); const tm = R3.toneMapping, ac = R3.autoClear; R3.toneMapping = THREE.NoToneMapping; R3.setRenderTarget(crowdRT); R3.setClearColor(0, 0); R3.clear(); R3.autoClear = false;
      { const zg = new THREE.Mesh(own(new THREE.PlaneGeometry(4, 6)), own(new THREE.ShaderMaterial({ depthWrite: false, blending: THREE.NoBlending, vertexShader: 'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'void main(){gl_FragColor=vec4(.34,.25,.21,0.);}' }))); zg.position.set(0, 1, -3); zg.renderOrder = -9; sc.add(zg); } /* saydam kenarda siyah çizgi kalmasın */ const jean = ['#26324a', '#1c1e24', '#5b5a52', '#2c3b57'];
      const KISI = mk4(); function mk4() { // duruşlar: 0 oturur / ayakta izler, 1 alkış açık, 2 alkış kapalı, 3 kollar havada
        const don1 = ek => (q, b, r) => { const j = BI[b] * 4, v = [0, 0, 0, Math.cos(r / 2)]; v[ek] = Math.sin(r / 2); const w = new Float32Array(4); mulQ(w, 0, v, 0, q, j); q.set(w, j); }, eadd = don1(0), zadd = don1(2); const kol = (g, ax, az, fx, fz) => { const p = new Float32Array(g); for (const [n, y] of [['Left', 1], ['Right', -1]]) { eadd(p, n + 'Arm', ax); zadd(p, n + 'Arm', y * az); eadd(p, n + 'ForeArm', fx); zadd(p, n + 'ForeArm', y * fz); } return p; }, dik = POSE.address; return [i => i % 4 === 1 ? POSE.sit : i % 4 === 3 ? POSE.hips : i % 4 === 2 ? POSE.catch : dik, i => i % 2 ? POSE.gkhold : kol(POSE.catch, .1, .25, .1, .2), i => i % 2 ? POSE.catch : kol(POSE.catch, 0, -.12, 0, -.1), i => [POSE.arms, POSE.over, POSE.point, POSE.gkust][i % 4]]; }
      for (let row = 0; row < CR; row++) for (let i = 0; i < CV; i++) {
        const a = act[0], tone = [0, 1, 2, 3, 0, 5, 1, 4, 1, 0, 2, 1, 3, 0, 4, 2][i], sf = tone > 3 ? 'A' : '', P0 = KISI[row](i), grp = new THREE.Group();
        const bones = JN.map((j, k) => { const b = new THREE.Bone(), p = PAR[k]; if (p < 0) { b.position.set(0, P0[97] + 0, 0); grp.add(b); } else b.position.set(j[0] - JN[p][0], j[1] - JN[p][1], j[2] - JN[p][2]); b.quaternion.set(P0[k * 4], P0[k * 4 + 1], P0[k * 4 + 2], P0[k * 4 + 3]); return b; }); bones.forEach((b, k) => { if (PAR[k] >= 0) bones[PAR[k]].add(b); });
        grp.rotation.y = (i % 5 - 2) * .2; const by = [1, .94, 1.04, .97, 1.02, .92, 1, 1.05][i % 8]; grp.scale.set(by * (1 + (i % 3 - 1) * .05), by, by); sc.add(grp); grp.updateMatrixWorld(true); const inv = JN.map(j => new THREE.Matrix4().makeTranslation(-j[0], -j[1], -j[2])), sk = new THREE.Skeleton(bones, inv);
        const ct = new THREE.CanvasTexture(canvas(64, 64, x => { x.fillStyle = '#fff'; x.fillRect(0, 0, 64, 39); x.fillStyle = jean[i % 4]; x.fillRect(0, 38.6, 64, 26); })); ct.colorSpace = THREE.SRGBColorSpace; ct.magFilter = ct.minFilter = THREE.NearestFilter;
        const km = new THREE.MeshStandardMaterial({ map: ct, normalMap: nT, roughness: .9, side: THREE.DoubleSide }); km.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <dithering_fragment>', 'gl_FragColor.a=vMapUv.y>.4?.55:1.;'); }; const ek = []; { const col = new THREE.MeshStandardMaterial({ color: '#fff', roughness: .95, side: THREE.DoubleSide }); col.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <dithering_fragment>', 'gl_FragColor.a=.55;'); }; const tak = (g, b, x, y, z, rx, rz) => { const m = new THREE.Mesh(g, col); m.position.set(x, y, z); m.rotation.set(rx || 0, 0, rz || 0); bones[BI[b]].add(m); ek.push(g); }; if (i % 3 === 0) { const g = new THREE.TorusGeometry(.092, .034, 6, 14); g.scale(1, 1, .8); tak(g, 'Neck', 0, .045, .012, Math.PI / 2 - .2); tak(new THREE.BoxGeometry(.075, .34, .025), 'Spine1', .05, .03, .135, -.05, .06); } /* atkı */ if (i % 5 === 1) { const g = new THREE.SphereGeometry(.112, 14, 8, 0, 6.283, 0, 1.45); tak(g, 'Head', 0, .115, .012); } /* bere */ if (i % 8 === 4) { tak(new THREE.SphereGeometry(.108, 12, 7, 0, 6.283, 0, 1.4), 'Head', 0, .115, .012); tak(new THREE.BoxGeometry(.14, .012, .1), 'Head', 0, .14, .13, .15); } ek.push(col); }
        const ms = [[A.geo['skin' + sf], skinM[tone]], [A.geo.kit, km], [A.geo['hair' + [0, 1, 2, 4, 1, 3, 0, 3, 2, 4, 0, 1, 4, 2, 3, 0][i] + sf], hairM[i % 6]], [A.geo['eye' + sf], eyeM]].map(([g, m]) => { const x = new THREE.SkinnedMesh(g, m); x.bind(sk, new THREE.Matrix4()); x.bindMode = 'detached'; x.bindMatrixInverse.identity(); x.frustumCulled = false; sc.add(x); return x; });
        R3.setViewport(0, 0, CW, CH); crowdRT.viewport.set(i * cw1, row * ch1, cw1, ch1); crowdRT.scissor.set(i * cw1, row * ch1, cw1, ch1); crowdRT.scissorTest = true; R3.setRenderTarget(crowdRT); R3.render(sc, oc);
        ms.forEach(x => sc.remove(x)); sc.remove(grp); sk.dispose(); ct.dispose(); km.dispose(); ek.forEach(q => q.dispose());
      }
      crowdRT.viewport.set(0, 0, CW, CH); crowdRT.scissorTest = false; R3.setRenderTarget(null); R3.toneMapping = tm; R3.autoClear = ac; R3.setClearColor(0, 1);
    }
    bakeCrowd(); const tribun = { ma: 40 + Math.random() * 40, ka: 10 + Math.random() * 10 };
    { const r = rng(17), pos = [], col = [], dat = [], fill = o.important ? .97 : .88, cols = { h: [o.home.c1, o.home.c1, o.home.c2 || '#fff', o.home.c1], a: [o.away.c1, o.away.c1, o.away.c2 || '#fff'], n: ['#d9d9d6', '#23262c', '#5d6470', '#6d2f2f', '#2a3f66', '#a8946c', '#15171b', '#3d4a3a', '#7a5a3c'] }, c = C('#fff'), step = HI || o.shot ? .56 : .74;
      for (const t of [L1, L2]) for (let i = 0; i < t.n; i++) { const d = t.d0 + (i + .5) * t.dd, y = t.y0 + i * t.dy - .42, p = path(d), n = Math.floor(p.tot / step); for (let k = 0; k < n; k++) { const s = k / n * p.tot, a = p.at(s); if (k % 34 < 2 || r() > fill) continue; if (t === L2 && a[1] > 44 && Math.abs(a[0]) < 22 && i > 5 && i < 20) continue; const away = a[0] > 42 && a[1] < -18, own1 = away ? 'a' : 'h'; pos.push(a[0], y, a[1], Math.atan2(-Math.cos(a[2]), -Math.sin(a[2])) + (r() - .5) * .3); const list = r() < (away ? .85 : .62) ? cols[own1] : cols.n; c.set(list[r() * list.length | 0]).multiplyScalar(.75 + r() * .45); col.push(c.r, c.g, c.b); dat.push(r() * CV | 0, r(), away ? 1 : 0, a[1] < -HZ + 1 && Math.abs(a[0]) < 47 ? (t === L1 ? i / 15 * .2 : .205 + i / 17 * .795) : -1); } }
      const g = own(new THREE.InstancedBufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('ip', new THREE.InstancedBufferAttribute(new Float32Array(pos), 4)); g.setAttribute('ic', new THREE.InstancedBufferAttribute(new Float32Array(col), 3)); g.setAttribute('id', new THREE.InstancedBufferAttribute(new Float32Array(dat), 4)); g.instanceCount = pos.length / 4;
      const m = own(new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { m: { value: crowdRT.texture }, t: U.t, cH: U.cheerH, cA: U.cheerA, tf: U.tifo, tT: U.tifoT, ph: U.phone, tz: U.tez, tzA: U.tezA, mp: U.mes, mc: U.mesR, li: { value: night ? .5 : wet ? .62 : .86 }, hz: { value: S.fog.color } }, vertexShader: `${RS}attribute vec4 ip,id;attribute vec3 ic;uniform float t,cH,cA,tf,ph,tz,tzA;uniform vec4 mp[6];uniform vec3 mc[6];uniform sampler2D tT;varying vec2 vu,vl;varying vec3 vc,gl0;varying float sh,cd,sp,dk;void main(){float ch=mix(cH,cA,id.z);vl=position.xy;cd=step(0.,id.w)*step(id.y*.35+abs(ip.x)/47.*.6,tf);vec3 tc=pow(texture2D(tT,vec2((ip.x+47.)/94.,id.w)).rgb,vec3(2.2))*1.15;sp=step(1.-ph,fract(id.y*91.7+floor(t*.7+id.y*8.)*.317));
      float r2=fract(id.y*57.31),r3=fract(id.y*17.77),up=step(id.y,ch*1.15);
      // tribün korosu: çekirdek grup aynı ritimde zıplar, kenarlara doğru seyrelir; dalga biraz gecikmeli yayılır
      float ult=mix(max(1.-smoothstep(16.,36.,abs(ip.x)),step(ip.x,-50.)*(1.-smoothstep(14.,30.,abs(ip.z))))*(1.-smoothstep(9.,17.,ip.y)),1.,id.z),koro=mix(tz,tzA,id.z)*step(r2,ult*.96);
      float vr=t*2.15-abs(ip.x)*.006-ip.y*.012+(r3-.5)*.16,fz=fract(vr),zip=4.*fz*(1.-fz)*koro*(.20+.10*r2);
      float gol=abs(sin(t*(4.5+id.y*2.)+id.y*40.))*up*(.10+.26*ch),j=max(gol,zip);
      // duruş: izler → alkışlar → kollar havada
      float al=step(fract(r3*7.13+floor(t*.11+r2*9.)*.379),.10+.5*ch+.35*koro),ak=step(.5,fract(t*(2.6+r2*1.4)+r3)),satir=mix(0.,1.+ak,al);satir=mix(satir,3.,max(up*step(r3,.8),step(.5,koro)*step(.42,fract(vr*.5+r2*.3))*step(r3,.75)));
      float sw=sin(t*.8+id.y*30.)*.03+koro*sin(t*1.07*3.1416+ip.x*.05)*.10;vec3 p=position*vec3(1.24,2.48,1.);if(cd>.5){p=vec3(position.x*.66,.85+position.y*.92,.12);j=sin(t*2.+ip.x*.25)*.05;}float c=cos(ip.w),s=sin(ip.w);p.x*=step(.5,r2)*2.-1.;p.x+=sw*position.y;p.xy*=.93+.14*r3;vec3 w=vec3(p.x*c,p.y-.12+j,-p.x*s)+ip.xyz;vu=vec2((id.x+.5+position.x*.98)/16.,(satir+position.y*.985+.005)*.25);vc=cd>.5?tc:ic;
      gl0=vec3(0.);for(int i=0;i<6;i++){vec3 q=w-mp[i].xyz;gl0+=mc[i]*mp[i].w/(1.+dot(q,q)*.22);}sh=(.5+.62*fract(id.y*37.3))*mix(.72,1.05,position.y);dk=mix(1.,.62,smoothstep(8.,19.,ip.y))*mix(${night ? '1.' : '.42'},1.,roofSh(ip.xyz));gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`, fragmentShader: `uniform sampler2D m;uniform float li;uniform vec3 hz;varying vec2 vu,vl;varying vec3 vc,gl0;varying float sh,cd,sp,dk;void main(){if(cd>.5){vec3 k0=mix(vec3(dot(vc,vec3(.3,.6,.1))),vc,.86);gl_FragColor=vec4(mix(k0*li*dk*(.62+.42*sh)*(1.-.3*step(.93,max(abs(vl.x)*2.,vl.y))),hz,.02),1.);}else{vec4 q=texture2D(m,vu);float gl=sp*(1.-smoothstep(.0,.05,length((vl-vec2(.12,.62))*vec2(.5,1.))));if(q.a<.45&&gl<.02)discard;vec3 c=q.rgb/max(q.a>.75?1.:1.,.01);float k=1.-smoothstep(.565,.65,q.a);c=mix(c,c*vc,k);c=mix(vec3(dot(c,vec3(.3,.6,.1))),c,.74);gl_FragColor=vec4(mix(c*li*sh*dk*step(.3,q.a),hz,${wet ? '.16' : '.025'})+c*gl0+vec3(1.,.97,.9)*gl*5.,1.);}\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` })); const x = new THREE.Mesh(g, m); x.frustumCulled = false; S.add(x); }

    /* koreografi (tifo): karşı tribünün kartonlarla oluşturduğu dev resim */
    function tifoArt(txt, sub) { const a = o.home.c1, b = o.home.c2 || '#fff', f = lum(a) > 150 ? '#14161a' : '#fff'; const t = tex(canvas(512, 128, (x, w, h) => { x.fillStyle = a; x.fillRect(0, 0, w, h); x.fillStyle = b; for (let i = 0; i < 14; i++) { const g = i / 14 * Math.PI; x.beginPath(); x.moveTo(256, 150); x.lineTo(256 - Math.cos(g) * 520, 150 - Math.sin(g) * 520); x.lineTo(256 - Math.cos(g + .1) * 520, 150 - Math.sin(g + .1) * 520); x.fill(); } x.fillStyle = a; x.beginPath(); x.moveTo(0, 128); for (let i = 0; i <= 512; i += 8) x.lineTo(i, 116 + Math.sin(i / 20) * 7); x.lineTo(512, 128); x.fill(); x.textAlign = 'center'; x.textBaseline = 'middle'; let fs = 104; x.font = `900 ${fs}px "Sofia XC",Arial`; const m = x.measureText(txt).width; if (m > 440) x.font = `900 ${fs *= 440 / m}px "Sofia XC",Arial`; x.lineWidth = 16; x.lineJoin = 'round'; x.strokeStyle = a; x.strokeText(txt, 256, 55); x.fillStyle = f; x.fillText(txt, 256, 55); if (sub) { x.font = '900 26px "Sofia XC",Arial'; x.lineWidth = 7; x.strokeText(sub, 256, 117); x.fillText(sub, 256, 117); } }), false); t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t; }
    U.tifoT.value = tifoArt(String(o.home.name || '').toLocaleUpperCase('tr-TR')); let tifoOn = -1, tifo61 = false;

    /* taraftar bayrakları: iç saha tribününde dalgalanır */
    { const n = 16, g = own(new THREE.InstancedBufferGeometry()), pl = new THREE.PlaneGeometry(2.7, 1.7, 12, 6); g.index = pl.index; g.setAttribute('position', pl.attributes.position); g.setAttribute('uv', pl.attributes.uv); const a = new Float32Array(n * 4), r = rng(23); for (let i = 0; i < n; i++) { const left = i > 9, q = i - 4.5; a.set(left ? [-HX - 5.2 - (i % 3) * 1.7, 4.6 + (i % 3) * .85, (i - 12.5) * 8.5, r()] : [q * 9.4, 4.6 + (i % 3) * .85, -HZ - 5.2 - (i % 3) * 1.7, r()], i * 4); } g.setAttribute('ip', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
      const m = own(new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { t: U.t, ch: U.cheerH, a: { value: C(o.home.c1) }, b: { value: C(o.home.c2 || '#fff') }, li: { value: night ? .9 : 1.1 } }, vertexShader: 'attribute vec4 ip;uniform float t,ch;varying vec2 u;varying float s;varying float k;void main(){u=uv;k=ip.w;float w=t*(5.+ch*4.)+ip.w*20.;float f=uv.x;vec3 p=vec3(uv.x*2.7,position.y+2.3,0.);p.z=sin(f*7.-w)*.32*f;p.y-=f*f*.35+sin(f*5.-w)*.08;float a=sin(t*(1.3+ch*2.2)+ip.w*9.)*(.45+ch*.4);p.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xy;s=.72+.42*cos(f*7.-w);vec3 q=ip.x<-50.&&abs(ip.z)<40.?vec3(p.z,p.y,p.x):p;gl_Position=projectionMatrix*viewMatrix*vec4(q+ip.xyz,1.);}', fragmentShader: 'uniform vec3 a,b;uniform float li;varying vec2 u;varying float s,k;void main(){vec3 c=k<.33?mix(a,b,step(.5,fract(u.y*2.))):k<.66?mix(a,b,step(u.x,u.y)):mix(a,b,step(abs(u.y-.5),.17));gl_FragColor=vec4(c*s*li,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); const x = new THREE.Mesh(g, m); x.frustumCulled = false; S.add(x); }

    /* meşale dumanı, projektör huzmeleri, çim / su parçacıkları */
    const koyu = c => { const q = C(c), m = Math.max(q.r, q.g, q.b); if (m < .5) q.multiplyScalar(.5 / Math.max(m, .02)); return q; }, canli = (a, b) => { const s = c => { const q = C(c), M = Math.max(q.r, q.g, q.b), m = Math.min(q.r, q.g, q.b); return M ? (M - m) / M : 0; }; return s(b) > s(a) + .15 ? b : a; };
    { // meşaleler: takım renginde yanar; alev titrer, kıvılcım saçar, renkli duman yükselip rüzgârla dağılır, çevredeki taraftarı aydınlatır
      const E = [[-22, -HZ - 3, 0], [-7, -HZ - 6, 1], [9, -HZ - 3.4, 0], [24, -HZ - 6, 1], [-HX - 4, -9, 0], [-HX - 4, 11, 1]], c1 = koyu(canli(o.home.c1, o.home.c2 || o.home.c1)), c2 = koyu(o.home.c2 || o.home.c1), yk = (x, z) => { const u = Math.max(0, x < -HX ? -HX - x : -HZ - z); return 2.9 + u * .5; }, per = HI || o.shot ? 64 : 30, N = E.length * per, a = new Float32Array(N * 4), b = new Float32Array(N * 4), r = rng(31);
      E.forEach(([x, z, k], e) => { const y = yk(x, z), c = k ? c2 : c1; U.mes.value.push(new THREE.Vector4(x, y + .3, z, 0)); U.mesR.value.push(V(c.r, c.g, c.b)); for (let i = 0; i < per; i++) { const tur = i < 3 ? 0 : i < 3 + per * .2 ? 1 : 2; a.set([x, y, z, (i + r()) / per + e * 3], (e * per + i) * 4); b.set([c.r, c.g, c.b, tur + r() * .9], (e * per + i) * 4); } });
      const g = own(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('ip', new THREE.BufferAttribute(a, 4)); g.setAttribute('ic', new THREE.BufferAttribute(b, 4));
      const m = own(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { t: U.t, f: U.flare, v: { value: 700 }, li: { value: night ? .62 : .95 } }, vertexShader: `attribute vec4 ip,ic;uniform float t,f,v;varying float a,l,k,rn;varying vec3 c;void main(){float s=fract(ip.w);k=floor(ic.w);rn=s;c=ic.rgb;vec3 p=ip.xyz;float sal=sin(t*1.7+ip.x)*.35;p.x+=sal;p.y+=1.75+sin(t*2.9+ip.z)*.12;float z=1.;
        if(k<.5){l=0.;p.y+=.1*s;z=.62+.16*sin(t*31.+s*50.)+.1*sin(t*47.+s*20.);a=f;}
        else if(k<1.5){l=fract(t*(1.5+s)+s*7.);vec3 d=vec3(sin(s*91.),1.4+s,cos(s*57.));p+=d*l*1.1-vec3(0.,2.2*l*l,0.);z=.10*(1.-l);a=f;}
        else{l=fract(t*(.085+.05*s)+s*9.);float g=l*l;p+=vec3(sin(s*40.+t*.35)*l*1.8+g*7.+sin(l*9.+s*20.)*.5*l,l*11.-g*3.,sin(s*71.+t*.3)*l*1.8+g*3.);z=.7+l*6.8;a=f*smoothstep(0.,.05,l)*pow(1.-l,1.35);}
        vec4 q=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*q;gl_PointSize=min(z*v/-q.z,420.);}`, fragmentShader: `uniform float t,li;varying float a,l,k,rn;varying vec3 c;float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
        void main(){if(a<.003)discard;vec2 q=gl_PointCoord-.5;float d=length(q);if(k<.5){float o=exp(-d*d*150.),e=exp(-d*d*26.)*(1.-smoothstep(.4,.5,d));gl_FragColor=vec4((vec3(1.,.96,.9)*o*7.+(c*1.6+.12)*e*1.5)*a,0.);}
        else if(k<1.5){float e=1.-smoothstep(.1,.5,d);gl_FragColor=vec4((c+.5)*e*2.6*a,0.);}
        else{float an=rn*6.28+l*1.4;vec2 r=mat2(cos(an),-sin(an),sin(an),cos(an))*q;float w=n(r*5.+rn*30.)*.6+n(r*11.+rn*70.)*.4,dn=smoothstep(.5,.08,d+(w-.5)*.34);float al=a*dn*(.40+.25*w);vec3 k0=mix(c,vec3(dot(c,vec3(.3,.6,.1)))*.5+.35,.22+.25*l);k0*=(.62+.6*w+.25*-q.y)*li;k0+=(c*2.2+.2)*exp(-l*26.);gl_FragColor=vec4(k0*al,al);}
        \n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` })); const x = new THREE.Points(g, m); x.frustumCulled = false; x.renderOrder = 3; S.add(x); U.smokeV = m.uniforms.v; }
    if (night) { const g = own(new THREE.CylinderGeometry(1.6, 13, 34, 20, 1, true)); g.translate(0, -17, 0); const m = own(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying float y;varying vec3 n,v;void main(){y=uv.y;vec4 q=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-q.xyz);gl_Position=projectionMatrix*q;}', fragmentShader: `varying float y;varying vec3 n,v;void main(){float e=pow(clamp(abs(dot(normalize(n+1e-5),normalize(v+1e-5))),1e-3,1.),2.2);gl_FragColor=vec4(vec3(.75,.85,1.)*e*pow(clamp(y,1e-3,1.),2.4)*${wet ? '.12' : '.055'},1.);}` })); [[-46, -36], [46, -36], [-16, -40], [16, -40]].forEach(([x, z]) => { const k = new THREE.Mesh(g, m); k.position.set(x, 30, z); k.quaternion.setFromUnitVectors(V(0, -1, 0), V(-x * .55, -30, -z * .75).normalize()); S.add(k); }); }
    const bitN = 160, bitP = new Float32Array(bitN * 3), bitV = new Float32Array(bitN * 4).fill(-99), bitG = own(new THREE.BufferGeometry()); let bitI = 0; bitG.setAttribute('position', new THREE.BufferAttribute(bitP, 3)); bitG.setAttribute('v', new THREE.BufferAttribute(bitV, 4));
    const bits = new THREE.Points(bitG, own(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: U.t, v0: { value: 700 }, c: { value: C(wet ? '#cfe0ea' : '#3f6b22') } }, vertexShader: 'attribute vec4 v;uniform float t,v0;varying float a;void main(){float u=t-v.w;vec3 p=position+v.xyz*u;p.y=max(.01,p.y-4.9*u*u);a=u<0.||u>1.1?0.:1.-smoothstep(.6,1.1,u);vec4 q=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*q;gl_PointSize=a>0.?max(1.,.035*v0/-q.z):0.;}', fragmentShader: 'uniform vec3 c;varying float a;void main(){if(length(gl_PointCoord-.5)>.5)discard;gl_FragColor=vec4(c,a);\n#include <colorspace_fragment>\n}' }))); bits.frustumCulled = false; S.add(bits);
    function spray(x, z, dir, n, k) { for (let i = 0; i < n; i++) { const j = bitI = (bitI + 1) % bitN, a = dir + (Math.random() - .5) * 1.5, q = k * (.4 + Math.random()); bitP.set([x, .03, z], j * 3); bitV.set([Math.sin(a) * q, .8 + Math.random() * 1.9, Math.cos(a) * q, U.t.value], j * 4); } bitG.attributes.position.needsUpdate = bitG.attributes.v.needsUpdate = true; }

    /* köşe dev ekranları */
    const scrC = canvas(512, 224, () => {}), scrT = tex(scrC), scrM = own(new THREE.MeshBasicMaterial({ map: scrT, color: C('#fff').multiplyScalar(night ? 1.5 : 1) })), scr = { h: 0, a: 0, m: "0'" };
    function drawScr() { const x = scrC.getContext('2d'), hc1 = o.home.c1, ac1 = o.away.c1, ink = c => lum(c) > 150 ? '#111' : '#fff'; x.fillStyle = hc1; x.fillRect(0, 0, 512, 224); x.fillStyle = ac1; x.beginPath(); x.moveTo(300, 0); x.lineTo(512, 0); x.lineTo(512, 224); x.lineTo(212, 224); x.fill(); x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '900 60px "Sofia XC",Arial'; x.fillStyle = ink(hc1); x.fillText(String(o.home.short).slice(0, 4), 74, 44); x.fillStyle = ink(ac1); x.fillText(String(o.away.short).slice(0, 4), 438, 44); x.font = '900 170px "Sofia XC",Arial'; x.fillStyle = ink(hc1); x.fillText(scr.h, 118, 140); x.fillStyle = ink(ac1); x.fillText(scr.a, 394, 140); x.fillStyle = '#0a0f0c'; x.fillRect(204, 176, 104, 48); x.fillStyle = '#c6ff4f'; x.font = '900 44px "Sofia XC",Arial'; x.fillText(scr.m, 256, 202); scrT.needsUpdate = true; }
    drawScr(); [-1, 1].forEach(q => { const m = new THREE.Mesh(own(new THREE.PlaneGeometry(16, 7)), scrM); m.position.set(q * 57, 24.6, -44); m.lookAt(0, 6, 12); S.add(m); const b = new THREE.Mesh(own(new THREE.BoxGeometry(16.8, 7.8, .5)), dark); b.position.copy(m.position); b.quaternion.copy(m.quaternion); b.translateZ(-.35); S.add(b); });

    /* top izi: şutta kısa, tekrarda pozisyonun bütün yörüngesi */
    const tN = 64, tP = new Float32Array(tN * 6), tA = new Float32Array(tN * 2), trG = own(new THREE.BufferGeometry()), trI = []; for (let i = 0; i < tN - 1; i++) trI.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); trG.setAttribute('position', new THREE.BufferAttribute(tP, 3)); trG.setAttribute('al', new THREE.BufferAttribute(tA, 1)); trG.setIndex(trI); const trM = own(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: C('#ffffff') } }, vertexShader: 'attribute float al;varying float a;void main(){a=al;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 c;varying float a;void main(){gl_FragColor=vec4(c*a,a);}' })), trail = new THREE.Mesh(trG, trM); trail.frustumCulled = false; trail.visible = false; S.add(trail); let hot = -9; const tr = [];
    const v1 = V(0, 0, 0), v2 = V(0, 0, 0); function drawTrail(pts, w, al) { const n = pts.length; trail.visible = n > 2; if (!trail.visible) return; for (let i = 0; i < tN; i++) { const f = i / (tN - 1) * (n - 1), k = Math.min(n - 2, f | 0), u = f - k, p = pts[k], q = pts[k + 1], x = lerp(p[0], q[0], u), y = lerp(p[1], q[1], u), z = lerp(p[2], q[2], u); v1.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]); v2.set(cam.position.x - x, cam.position.y - y, cam.position.z - z); const d = v2.length(); v1.cross(v2).normalize().multiplyScalar(w * (.4 + .6 * i / tN) * Math.max(1, d / 26)); tP.set([x + v1.x, y + v1.y, z + v1.z, x - v1.x, y - v1.y, z - v1.z], i * 6); tA[i * 2] = tA[i * 2 + 1] = al * (i / tN) ** 1.3; } trG.attributes.position.needsUpdate = trG.attributes.al.needsUpdate = true; }

    /* yağmur + konfeti + kamera flaşları */
    // yağmur: hareket bulanıklığı olan, uçları sönen ince damla izleri. Kutu kenarında ve kameraya çok yakında söner; damla bir bütün olarak sarılır
    let rain = null; if (wet) { const n = HI ? 7000 : 4200, r = rng(3), a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set([r(), r(), r(), r()], i * 4); const g = own(new THREE.InstancedBufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0]), 3)); g.setIndex([0, 1, 2, 2, 1, 3]); g.setAttribute('ia', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
      rain = new THREE.Mesh(g, own(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: U.t, c: { value: V(0, 0, 0) }, px: { value: .001 } }, vertexShader: `attribute vec4 ia;uniform float t,px;uniform vec3 c;varying vec2 q;varying float a;void main(){const float B=56.,H=26.;float sp=15.+ia.w*5.;vec3 w=vec3(1.7+sin(t*.23)*.8,-sp,.6);vec3 p=vec3(ia.x*B,0.,ia.z*B)+vec3(w.x,0.,w.z)*t;vec2 b=mod(p.xz-c.xz,B)-B*.5;p.xz=b+c.xz;p.y=mod(ia.y*H-sp*t,H);
        vec3 e=normalize(p-cameraPosition);float d=length(p-cameraPosition);vec3 dr=normalize(w),sd=normalize(cross(dr,e));float wd=max(.0035,px*d*.62),l=.34+.22*ia.w;p+=sd*position.x*wd-dr*position.y*l;q=vec2(position.x,position.y);
        float ed=1.-smoothstep(B*.36,B*.5,max(abs(b.x),abs(b.y)));a=ed*smoothstep(2.5,9.,d)*smoothstep(0.,.8,p.y)*(1.-smoothstep(H*.8,H,p.y))*mix(.30,.13,smoothstep(8.,45.,d))*(.55+.6*ia.w);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`, fragmentShader: 'varying vec2 q;varying float a;void main(){float s=smoothstep(0.,.3,q.y)*(1.-smoothstep(.55,1.,q.y))*(1.-q.x*q.x);gl_FragColor=vec4(.80,.86,.95,a*s);}' }))); rain.frustumCulled = false; rain.renderOrder = 4; S.add(rain); }
    const cfN = 420, cf = new THREE.InstancedMesh(own(new THREE.PlaneGeometry(.09, .06)), own(new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), cfN), cfD = []; cf.frustumCulled = false; cf.visible = false; S.add(cf);
    function confetti(x, cols) { cfD.length = 0; for (let i = 0; i < cfN; i++) { cfD.push([x + (Math.random() - .5) * 10, 6 + Math.random() * 7, (Math.random() - .5) * 60, (Math.random() - .5) * 3 - Math.sign(x) * 2, Math.random() * 2, (Math.random() - .5) * 3, Math.random() * 6]); cf.setColorAt(i, C(cols[i % cols.length])); } cf.instanceColor.needsUpdate = true; cf.visible = true; }

    /* arayüz: skor bandı, isim etiketi, tekrar yazısı, kamera düğmeleri */
    const ui = document.createElement('div'); ui.className = 'm3d-ui'; const esc = x => String(x == null ? '' : x).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
    const QN = { oto: T('Otomatik', 'Auto'), akici: T('Akıcı', 'Smooth'), sinema: T('Sinema', 'Cinema') };
    const VN = { tv: T('TV', 'TV'), taktik: T('Taktik', 'Tactical'), kenar: T('Saha kenarı', 'Touchline'), kale: T('Kale arkası', 'Behind goal') };
    const ik = c => lum(c) > 150 ? '#10140f' : '#fff', H1 = o.home.c1, A1 = o.away.c1, big = t => String(t || '').toLocaleUpperCase('tr-TR'); ui.style.cssText = `--h:${H1};--hi:${ik(H1)};--h2:${o.home.c2 || '#fff'};--a:${A1};--ai:${ik(A1)};--a2:${o.away.c2 || '#fff'}`;
    ui.innerHTML = `<div class="m3d-bug"><b class="h">${esc(o.home.short || o.home.name)}</b><em><i>0</i><i>0</i></em><b class="a">${esc(o.away.short || o.away.name)}</b><span>0'</span></div><div class="m3d-name" hidden></div>
      <div class="m3d-title"><p class="h" style="--n:${Math.max(7, big(o.home.name).length)}"><span>${esc(big(o.home.name))}</span></p><p class="a" style="--n:${Math.max(7, big(o.away.name).length)}"><span>${esc(big(o.away.name))}</span></p></div>
      <div class="m3d-rep" hidden><i></i><i></i><i></i><i></i><b>${T('TEKRAR', 'REPLAY')}</b><p></p></div><div class="m3d-goal" hidden></div><div class="m3d-ev" hidden></div><div class="m3d-wipe" hidden><i></i><i></i><i></i></div><canvas class="m3d-radar" aria-hidden="true"></canvas>
      <span class="m3d-fps" hidden></span><div class="m3d-ctl"><button type="button" data-q aria-label="${T('Görüntü kalitesi', 'Graphics quality')}"><span>${QN[q3]}</span></button><button type="button" data-v aria-label="${T('Kamera açısını değiştir', 'Change camera')}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h11v10H3zM14 11l7-4v10l-7-4"/></svg><span>${VN.tv}</span></button><button type="button" data-f aria-label="${T('Tam ekran', 'Full screen')}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/></svg></button></div>`; root.appendChild(ui);
    const $ = s => ui.querySelector(s); $('.m3d-rep').hidden = true; let view = 'tv'; try { const v = localStorage.getItem('baba_match_cam'); if (VN[v]) view = v; } catch (e) {} $('[data-v] span').textContent = VN[view];
    const fpsEl = $('.m3d-fps'); fpsEl.hidden = !!o.shot; $('[data-q]').onclick = () => { const k = Object.keys(QN); q3 = k[(k.indexOf(q3) + 1) % k.length]; try { localStorage.setItem('baba_match_quality', q3); } catch (e) {} $('[data-q] span').textContent = QN[q3]; Q.block = Q.hold = 0; if (hz < 60) hz = 60; setLvl(lvl0()); };
    $('[data-v]').onclick = () => { const k = Object.keys(VN); view = k[(k.indexOf(view) + 1) % k.length]; try { localStorage.setItem('baba_match_cam', view); } catch (e) {} $('[data-v] span').textContent = VN[view]; cut = true; };
    $('[data-f]').onclick = () => { const on = mount.classList.toggle('m3d-full'); document.documentElement.classList.toggle('m3d-lock', on); setTimeout(resize, 30); };

    /* radar: 22 oyuncu ve top, yarı saydam küçük saha */
    const RD = (() => { const c = $('.m3d-radar'), x = c.getContext('2d'); let k = 1, on = true; return { fit() { on = vw > 330 && vh > 235; c.style.display = on ? '' : 'none'; const w = clamp(vw * .2, 104, 190); k = w / 113; const q = Math.min(2, devicePixelRatio || 1); c.width = w * q; c.height = 76 * k * q; c.style.width = w + 'px'; c.style.height = 76 * k + 'px'; k *= q; }, show(v) { c.classList.toggle('off', !v); }, draw() { if (!on) return; x.setTransform(k, 0, 0, k, 56.5 * k, 38 * k); x.clearRect(-57, -38, 114, 76); x.fillStyle = 'rgba(8,14,10,.5)'; x.beginPath(); x.moveTo(-50, -37); x.lineTo(50, -37); x.lineTo(56, 37); x.lineTo(-56, 37); x.fill(); const P = (X, Z) => [X * (1 + Z / 34 * .055), Z]; x.strokeStyle = 'rgba(255,255,255,.42)'; x.lineWidth = .7; x.beginPath(); [[[-52.5, -34], [52.5, -34], [52.5, 34], [-52.5, 34], [-52.5, -34]], [[0, -34], [0, 34]], [[-52.5, -20], [-36, -20], [-36, 20], [-52.5, 20]], [[52.5, -20], [36, -20], [36, 20], [52.5, 20]]].forEach(l => l.forEach(([a, b], i) => { const q = P(a, b); i ? x.lineTo(...q) : x.moveTo(...q); })); x.stroke(); x.beginPath(); x.arc(0, 0, 9.15, 0, 7); x.stroke(); act.forEach((a, i) => { if (!a.g.visible) return; const p = o.players[i], q = P(a.x, a.z); x.beginPath(); x.arc(q[0], q[1], 2.7, 0, 7); x.fillStyle = p.pos === 'KL' ? o.gk[p.side] : p.side === 'h' ? H1 : A1; x.fill(); x.lineWidth = .8; x.strokeStyle = p.side === 'h' ? 'rgba(255,255,255,.9)' : 'rgba(0,0,0,.75)'; x.stroke(); }); const b = P(B.x, B.z); x.beginPath(); x.arc(b[0], b[1], 1.9, 0, 7); x.fillStyle = '#c6ff4f'; x.fill(); x.lineWidth = .6; x.strokeStyle = '#000'; x.stroke(); } }; })();
    /* olay grafikleri */
    let evT = 0; const pop = (el, ms) => { el.hidden = true; void el.offsetWidth; el.hidden = false; clearTimeout(el._t); el._t = setTimeout(() => { el.hidden = true; }, ms); };
    function banner(side, kind, a, b) { const el = $('.m3d-ev'); el.dataset.k = kind; el.style.cssText = side === 'h' ? '--c:var(--h);--i:var(--hi)' : '--c:var(--a);--i:var(--ai)'; el.innerHTML = `<i></i><p><small>${esc(a)}</small><b>${esc(b)}</b></p>`; pop(el, 3600); }
    function goalCard(g) { // g: {side,num,name,min,sc,team}
      const el = $('.m3d-goal'), w = T('GOL', 'GOAL'); el.style.cssText = g.side === 'h' ? '--c:var(--h);--i:var(--hi);--c2:var(--h2)' : '--c:var(--a);--i:var(--ai);--c2:var(--a2)';
      el.innerHTML = `<div class="gs"><i></i><i></i><i></i></div><div class="gw" aria-hidden="true"><span>${(w + ' ').repeat(9)}</span></div><div class="gl"><div class="gp"></div><b>${esc(g.num || '')}</b><p><strong>${esc(g.name)}</strong><small>${esc(g.team)}  ${esc(g.min)}</small></p><em>${esc(g.sc)}</em></div>`;
      const i = o.players.findIndex(p => p.side === g.side && p.label === g.name); if (i >= 0) try { const c = still(o, Object.assign([Object.assign({}, o.players[i], { turn: .25, portrait:true })], { view: { y: 1.36, h: .98 } }), 260, 260); el.querySelector('.gp').appendChild(c); } catch (e) {}
      pop(el, 4700); $('.m3d-title').hidden = true; }

    /* ---------- sinematik son işlem: ışıma, yakın planda alan derinliği, renk tonu, kenar karartma, film greni ---------- */
    let FX = null;
    function makeFX() {
      if (!R3.extensions.has('EXT_color_buffer_float') && !R3.extensions.has('EXT_color_buffer_half_float')) return; const H16 = { type: THREE.HalfFloatType, depthBuffer: false }, rt = q => own(new THREE.WebGLRenderTarget(4, 4, q));
      const main = rt({ type: THREE.HalfFloatType, samples: LAD[lvl].ms }), a = rt(H16), b = rt(H16), c = rt(H16), d = rt(H16), ao = rt({ depthBuffer: false }), ao2 = rt({ depthBuffer: false }); main.depthTexture = own(new THREE.DepthTexture(4, 4));
      const vs = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', mk = (f, un) => own(new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: 'varying vec2 u;' + f, uniforms: un, depthTest: false, depthWrite: false })), P2 = { nr: { value: .3 }, fr: { value: 420 }, pj: { value: new THREE.Vector2() } };
      const blur = mk('uniform sampler2D t;uniform vec2 d;uniform float th;void main(){vec3 s=vec3(0.);float w=0.;for(int i=-4;i<=4;i++){float k=exp(-float(i*i)*.13);vec3 c=min(texture2D(t,u+d*float(i)).rgb,vec3(24.));c*=th>0.?smoothstep(th,th*2.2,max(c.r,max(c.g,c.b))):1.;s+=c*k;w+=k;}gl_FragColor=vec4(s/w,1.);}', { t: { value: null }, d: { value: new THREE.Vector2() }, th: { value: 0 } });
      // ortam gölgesi: derinlikten, yarı çözünürlükte; oyuncunun çimle ve kendi gövdesiyle buluştuğu yerleri koyultur
      const LZ = 'uniform sampler2D z;uniform float nr,fr;uniform vec2 pj;float lz(vec2 q){float e=texture2D(z,q).r*2.-1.;return 2.*nr*fr/(fr+nr-e*(fr-nr));}vec3 vp(vec2 q){float d=lz(q);return vec3((q*2.-1.)*pj*d,-d);}';
      const blurF = mk(LZ + 'uniform sampler2D t;uniform vec2 d;uniform float fo;void main(){vec3 s=vec3(0.);float w=0.;for(int i=-4;i<=4;i++){vec2 q=u+d*float(i);float k=exp(-float(i*i)*.13)*(smoothstep(fo*1.12,fo*1.5,lz(q))+.0005);s+=min(texture2D(t,q).rgb,vec3(24.))*k;w+=k;}gl_FragColor=vec4(s/w,1.);}', Object.assign({ z: { value: main.depthTexture }, t: { value: null }, d: { value: new THREE.Vector2() }, fo: { value: 6 } }, P2));
      const aoM = mk(LZ + `uniform vec2 px;void main(){vec3 p=vp(u);if(-p.z>110.){gl_FragColor=vec4(1.);return;}vec3 dx=dFdx(p),dy=dFdy(p);vec3 n=normalize(cross(dx,dy));float rn=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))*6.2831;float R=.55,o=0.;vec2 sr=min(R/(pj*-p.z)*.5,vec2(.09));
        for(int i=0;i<9;i++){float a=rn+float(i)*2.3999,k=sqrt((float(i)+.5)/9.);vec3 q=vp(u+vec2(cos(a),sin(a))*sr*k)-p;float l=length(q);o+=max(dot(q,n)/(l+1e-3)-.12,0.)*(1.-smoothstep(R*.6,R*1.6,l));}float A=clamp(1.-o/9.*2.6,0.,1.);gl_FragColor=vec4(vec3(A),1.);}`, Object.assign({ z: { value: main.depthTexture }, px: { value: new THREE.Vector2() } }, P2));
      const aoB = mk(LZ + 'uniform sampler2D t;uniform vec2 px;void main(){float s=0.,w=0.,d0=lz(u);for(int x=-2;x<2;x++)for(int y=-2;y<2;y++){vec2 q=u+(vec2(x,y)+.5)*px;float k=exp(-abs(lz(q)-d0)*3.);s+=texture2D(t,q).r*k;w+=k;}gl_FragColor=vec4(vec3(s/max(w,1e-3)),1.);}', Object.assign({ z: { value: main.depthTexture }, t: { value: ao.texture }, px: { value: new THREE.Vector2() } }, P2));
      const comp = mk(LZ + `uniform sampler2D t,b,g,o;uniform vec2 px;uniform float dof,fo,tm,rep,gw,aw,shp;void main(){vec3 c=texture2D(t,u).rgb;
        // çözünürlük düşse de ayrıntı kaybolmasın: kenara duyarlı keskinleştirme
        vec3 n1=texture2D(t,u+vec2(0.,px.y)).rgb,n2=texture2D(t,u-vec2(0.,px.y)).rgb,n3=texture2D(t,u+vec2(px.x,0.)).rgb,n4=texture2D(t,u-vec2(px.x,0.)).rgb;vec3 mn=min(c,min(min(n1,n2),min(n3,n4))),mx=max(c,max(max(n1,n2),max(n3,n4)));c=clamp(c+(c*4.-n1-n2-n3-n4)*shp,mn,mx);
        if(aw>0.){float A=texture2D(o,u).r;c*=mix(vec3(1.),mix(vec3(A),vec3(1.),c*.35),aw);}
        if(gw>0.){float dz=lz(u);float k=dof*clamp((dz-fo*1.25)/(fo*1.1),0.,1.);c=mix(c,texture2D(b,u).rgb,k);c+=texture2D(g,u).rgb*.5*gw;}
        vec2 q=u-.5;c*=1.-dot(q,q)*(.34+rep*.4);gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        c=gl_FragColor.rgb;c=pow(max(c,0.),vec3(${night ? '1.46' : '1.52'}));float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,1.27-rep*.12);c=mix(c*vec3(.965,1.,1.03),c*vec3(1.03,1.005,.965),smoothstep(.02,.5,l));gl_FragColor=vec4(max(c*1.20,0.),1.);
        #include <colorspace_fragment>
        gl_FragColor.rgb+=(fract(sin(dot(gl_FragCoord.xy+tm*61.,vec2(12.9898,78.233)))*43758.5)-.5)*(.016+rep*.02);}`, Object.assign({ z: { value: main.depthTexture }, t: { value: main.texture }, b: { value: b.texture }, g: { value: d.texture }, o: { value: ao2.texture }, px: { value: new THREE.Vector2() }, dof: { value: 0 }, fo: { value: 6 }, tm: { value: 0 }, rep: { value: 0 }, gw: { value: 1 }, aw: { value: 0 }, shp: { value: .1 } }, P2));
      const oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), qs = new THREE.Scene(), qm = new THREE.Mesh(own(new THREE.PlaneGeometry(2, 2)), blur); qm.frustumCulled = false; qs.add(qm); const pass = (m, to) => { qm.material = m; R3.setRenderTarget(to); R3.render(qs, oc); }, bl = (src, x, y, th, to) => { blur.uniforms.t.value = src.texture; blur.uniforms.d.value.set(x, y); blur.uniforms.th.value = th; pass(blur, to); };
      let n = 0;
      FX = { u: comp.uniforms, ms(k) { if (main.samples !== k) { main.samples = k; main.dispose(); } },
        size(w, h) { main.setSize(w, h); comp.uniforms.px.value.set(1 / w, 1 / h); const q = Math.max(2, w >> 2), k = Math.max(2, h >> 2), W2 = Math.max(2, w >> 1), H2 = Math.max(2, h >> 1); a.setSize(q, k); b.setSize(q, k); c.setSize(Math.max(2, q >> 2), Math.max(2, k >> 2)); d.setSize(Math.max(2, q >> 2), Math.max(2, k >> 2)); ao.setSize(W2, H2); ao2.setSize(W2, H2); aoB.uniforms.px.value.set(1 / W2, 1 / H2); },
        draw() { const L = LAD[lvl], cu = comp.uniforms, th = Math.tan(cam.fov * D2R / 2); P2.pj.value.set(th * cam.aspect, th); P2.nr.value = cam.near; P2.fr.value = cam.far;
          R3.shadowMap.autoUpdate = false; R3.shadowMap.needsUpdate = n++ % L.sh === 0; R3.setRenderTarget(main); R3.render(S, cam); R3.shadowMap.needsUpdate = false;
          if (L.ao) { pass(aoM, ao); pass(aoB, ao2); } cu.aw.value = L.ao ? .9 : 0; cu.gw.value = L.glow; cu.shp.value = L.s < .8 ? .2 : L.s < 1 ? .15 : .1;
          if (L.glow) { if (cu.dof.value > .02) { const q = blurF.uniforms; q.fo.value = cu.fo.value; q.t.value = main.texture; q.d.value.set(1.3 / a.width, 0); pass(blurF, a); q.t.value = a.texture; q.d.value.set(0, 1.3 / a.height); pass(blurF, b); } else { bl(main, 1.3 / a.width, 0, 0, a); bl(a, 0, 1.3 / a.height, 0, b); } bl(b, 1.2 / c.width, 0, night ? 1.5 : 2.6, c); bl(c, 0, 1.2 / c.height, 0, d); } pass(comp, null); } };
    }
    try { makeFX(); } catch (e) { FX = null; }

    /* ---------- zaman tamponu ---------- */
    let simT = 0, buf = [], ev = [], seq = 0, seen = 0, last = 0, cut = true, speed = 1, closed = false, frames = 0;
    const nP = act.length;
    function push(dt, s) { // s: {pl:[{x,y,off,leaving,wall}], ball, holder, refs, state, beat, ctl}
      simT += dt; const f = buf.length > 110 ? buf.shift() : { p: new Float32Array(nP * 2), off: new Uint8Array(nP), r: new Float32Array(6), b: new Float32Array(3) };
      f.t = simT; s.pl.forEach((p, i) => { f.p[i * 2] = p.x; f.p[i * 2 + 1] = p.y; f.off[i] = p.off ? 1 : p.leaving ? 2 : p.wall ? 3 : 0; if (p.name !== act[i].name) { act[i].pend = { name: p.name, label: p.label || p.name, num: p.num, pos: p.pos, side: p.side, c1: p.c1, at: simT }; act[i].name = p.name; } });
      s.refs.forEach((r, i) => { f.r[i * 2] = r.x; f.r[i * 2 + 1] = r.y; }); f.b[0] = s.ball.x; f.b[1] = s.ball.y; f.b[2] = s.ball.z; f.gm = s.gk || ''; f.h = s.holder; f.jk = s.jock == null ? -1 : s.jock; f.st = s.state; f.bk = s.beat; f.ctl = s.ctl; f.flag = s.flag || 0; buf.push(f);
    }
    function emit(k, d) { const e = Object.assign({ k, t: simT, id: ++seq }, d); if (k === 'kick' && !e.eylem) e.eylem = typeof Match2D !== 'undefined' && Match2D.eylemOf ? Match2D.eylemOf(e.type, e) : e.type; ev.push(e); if (ev.length > 60) ev.shift(); return e; }
    const fl = [0, 0], idxAt = t => { let a = 0, b = buf.length - 1; while (a < b) { const m = a + b + 1 >> 1; if (buf[m].t <= t) a = m; else b = m - 1; } return a; };
    function filt(get, t, w, out) { // ileri-geri bakan yumuşatma (gecikmesiz)
      let i0 = idxAt(t - w), i1 = Math.min(buf.length - 1, idxAt(t + w) + 1), s = 0, x = 0, y = 0; for (let i = i0; i <= i1; i++) { const u = (buf[i].t - t) / w; if (u <= -1 || u >= 1) continue; const k = (1 - u * u) ** 2 * (i ? Math.min(.05, buf[i].t - buf[i - 1].t) + 1e-4 : .016), g = get(buf[i]); x += g[0] * k; y += g[1] * k; s += k; } if (s < 1e-9) { const g = get(buf[idxAt(t)]); out[0] = g[0]; out[1] = g[1]; } else { out[0] = x / s; out[1] = y / s; } return out; }
    const raw = (k, t) => { const i = idxAt(t), a = buf[i], b = buf[Math.min(buf.length - 1, i + 1)], u = b.t > a.t ? clamp((t - a.t) / (b.t - a.t), 0, 1) : 0; return [lerp(a.b[0], b.b[0], u), lerp(a.b[1], b.b[1], u), lerp(a.b[2], b.b[2], u)]; };
    const B = { x: 0, y: .11, z: 0, px: 0, pz: 0, off: [0, 0] }, tmpA = [0, 0], tmpB = [0, 0], Qr = new THREE.Quaternion(), ax = V(0, 0, 0);
    let focus = V(0, 0, 0), look = V(0, 0, 0), cp = V(0, 17.6, 61), shotCam = null, celebrate = null, replay = null, catchBy = -1, caught = 0, cardT = -9;

    /* ---------- tekrar kaydı ---------- */
    const RN = 300, frameSize = 104 + CLOTH + SIM, rec = { q: new Float32Array(RN * ALL.length * frameSize), b: new Float32Array(RN * 3), t: new Float32Array(RN), i: 0, n: 0 };
    function record(t) { if (rec.n && t - rec.t[(rec.i + RN - 1) % RN] < 1 / 45) return; const k = rec.i; ALL.forEach((a, j) => { const o0 = (k * ALL.length + j) * frameSize; rec.q.set(a.out, o0); rec.q[o0 + 99] = a.g.visible ? a.g.position.x : 999; rec.q[o0 + 100] = a.g.position.y; rec.q[o0 + 101] = a.g.position.z; rec.q[o0 + 102] = a.yaw; rec.q[o0 + 103] = a.tilt; rec.q.set(a.cloth.weights, o0 + 104); rec.q.set(a.cloth.s, o0 + 104 + CLOTH); }); rec.b.set([B.x, B.y, B.z], k * 3); rec.t[k] = t; rec.i = (k + 1) % RN; rec.n = Math.min(RN, rec.n + 1); }
    function playRec(t) { let i = (rec.i + RN - rec.n) % RN, k = 0; while (k < rec.n - 2 && rec.t[(i + 1) % RN] <= t) { i = (i + 1) % RN; k++; } const j = (i + 1) % RN, u = clamp((t - rec.t[i]) / Math.max(1e-4, rec.t[j] - rec.t[i]), 0, 1);
      ALL.forEach((a, m) => { const x = (i * ALL.length + m) * frameSize, y = (j * ALL.length + m) * frameSize; for (let q = 0; q < 99; q++) a.out[q] = rec.q[x + q]; for (let b = 0; b < NB; b++) mix(a.out, b * 4, rec.q, y + b * 4, u); for (let q = 96; q < 99; q++) a.out[q] = lerp(rec.q[x + q], rec.q[y + q], u); const v = rec.q[x + 99] < 900 && rec.q[y + 99] < 900; show(a, v); if (!v) return; let dy = rec.q[y + 102] - rec.q[x + 102]; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); a.yaw = rec.q[x + 102] + dy * u; a.tilt = lerp(rec.q[x + 103], rec.q[y + 103], u); a.g.position.set(lerp(rec.q[x + 99], rec.q[y + 99], u), lerp(rec.q[x + 100], rec.q[y + 100], u), lerp(rec.q[x + 101], rec.q[y + 101], u)); for(let k=0;k<CLOTH;k++) a.cloth.weights[k]=lerp(rec.q[x+104+k], rec.q[y+104+k], u); for(let k=0,z=104+CLOTH;k<SIM;k++) a.cloth.s[k]=lerp(rec.q[x+z+k], rec.q[y+z+k], u); apply(a); });
      const n = [0, 1, 2].map(q => lerp(rec.b[i * 3 + q], rec.b[j * 3 + q], u)); spin(n[0], n[1], n[2]); }
    const show = (a, v) => { a.g.visible = v; a.ms.forEach(m => { m.visible = v; }); }, fr = new THREE.Frustum(), frM = new THREE.Matrix4(), bs = new THREE.Sphere(V(0, 0, 0), 4.2);
    // kare dışındaki oyuncu çizilmez; ekranda küçük kalan sade modelle çizilir
    function cull() { fr.setFromProjectionMatrix(frM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); ALL.forEach(a => { if (!a.g.visible) return; bs.center.copy(a.g.position); bs.center.y += .9; const on = fr.intersectsSphere(bs) && !(celebrate && celebrate.on && !replay && a.g.position.distanceTo(cam.position) < 3.4) /* sevinç kamerasının önünü kapatan oyuncu çizilmez */, px = 1.8 / (a.g.position.distanceTo(cam.position) * 2 * Math.tan(cam.fov * D2R / 2)) * vh * dpr * LAD[lvl].s, far = px < 150; a.ms.forEach(m => { m.visible = on && (m !== a.eye || px > 130); m.far = far; }); }); }
    function apply(a) { const b = a.bones, q = a.out; for (let i = 0; i < NB; i++) b[i].quaternion.set(q[i * 4], q[i * 4 + 1], q[i * 4 + 2], q[i * 4 + 3]); b[0].position.set(q[96], q[97], q[98]); a.g.rotation.set(0, a.yaw, a.tilt, 'YXZ'); const q1 = a.cloth.s, U1 = a.uS1.value, U2 = a.uS2.value; U1.set(q1[0], q1[1], q1[2], q1[3]); U2.set(q1[4] % 1 * 6.28318, q1[5], q1[6], q1[7]); }
    function spin(x, y, z) { const dx = x - B.x, dz = z - B.z, d = Math.hypot(dx, dz); if (d > 1e-4 && d < 3) { ax.set(dz / d, 0, -dx / d); Qr.setFromAxisAngle(ax, d / .112 * (y > .3 ? .35 : 1)); ball.quaternion.premultiply(Qr); if (B.sp) { ax.set(0, 1, 0); Qr.setFromAxisAngle(ax, -B.sp * Math.min(d, .6) * 2.4); ball.quaternion.premultiply(Qr); } } B.x = x; B.y = y; B.z = z; ball.position.set(x, y, z); }

    /* ---------- oyuncu canlandırma ---------- */
    const LOCO = [['idle', 0], ['walk', 1.49], ['jog', 3.16], ['run', 4.13], ['run5', 5.06], ['sprint', 7]], IDLES = ['idle', 'idle1', 'idle2'], SHOTS = ['shot', 'kick2', 'kick6', 'kick11', 'kick3'], TMP3 = new Float32Array(99), HANDS = ['LeftHand', 'RightHand'].map(n => A.hdr.bones.indexOf(n)), FC = window.FC ?? .25; // hepsi gerçek sporcu kaydı
    // her oyuncunun adına bağlı koşu tarzı: adım boyu, kol salınımı, dirsek açısı, omuz açıklığı, gövde eğimi
    const gaitOf = a => { const g = rng(hash('kosu' + (a.name || a.seed))); return [.94 + g() * .12, .82 + g() * .42, .03 + g() * .13, -.18 + g() * .4, .22 + g() * .3, (g() - .5) * .24, -.02 + g() * .09]; };
    const zadd = (q, b, r) => { const j = BI[b] * 4, s = Math.sin(r / 2), c = Math.cos(r / 2), x = q[j], y = q[j + 1], z = q[j + 2], w = q[j + 3]; q[j] = c * x - s * y; q[j + 1] = c * y + s * x; q[j + 2] = c * z + s * w; q[j + 3] = c * w - s * z; };
    // kayıttaki basış: her ayağın çevrim içinde yerde olduğu aralık ve o sırada gövdeye göre geriye akış hızı (metre / çevrim)
    const BM = 64; function izle(c, mir) { const T = new Float32Array(99), iz = []; for (let m = 0; m < BM; m++) { sample(c, m / BM * c.n, mir, T); T[96] *= .6; T[98] = 0; fk(T); iz.push([13, 22].map(k => [FP[k * 3], FP[k * 3 + 1], FP[k * 3 + 2], FP[k * 3 + 3], FP[k * 3 + 4], FP[k * 3 + 5]])); } return iz; }
    const BAS = {}, modf = x => x - Math.floor(x); // basış aralığı içinde mi: a → b (1'de sarar)
    function basis(n, mir) { const id = n + (mir ? '-' : ''); if (BAS[id]) return BAS[id]; const Z = izle(A.clips[n], mir), r = { td: [0, 0], to: [0, 0], G: 0, yer: 0, h: 0, sure: A.clips[n].n / A.clips[n].fps }; const T = new Float32Array(99); for (let m = 0; m < BM; m++) { sample(A.clips[n], m / BM * A.clips[n].n, mir, T); r.h += T[97] / BM; }
      for (let j = 0; j < 2; j++) { const alt = Z.map(q => Math.min(q[j][4] - .016, q[j][1] - .078)); let m0 = 0; alt.forEach((y, m) => { if (y < alt[m0]) m0 = m; }); const at = m => Z[(m + BM * 2) % BM][j], hiz = m => { const p = at(m - 1), q = at(m + 1); return [(q[3] - p[3]) * BM / 2, (q[5] - p[5]) * BM / 2]; }; let dx = 0, dz = 0; for (let m = -4; m <= 4; m++) { const h = hiz(m0 + m); dx += h[0]; dz += h[1]; } const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L; const sv = m => { const h = hiz(m); return h[0] * dx + h[1] * dz; }, tepe = L / 9, iyi = m => alt[(m + BM * 2) % BM] < alt[m0] + (/run|sprint/.test(n) ? .074 : .046) && sv(m) > tepe * .3; let b = m0, e = m0; while (b > m0 - BM * .6 && iyi(b - 1)) b--; while (e < b + BM * .66 && iyi(e + 1)) e++;
        r.td[j] = modf(b / BM); r.to[j] = modf(e / BM); const p = at(b), q = at(e); r.G += Math.hypot(q[3] - p[3], q[5] - p[5]) / Math.max(.04, (e - b) / BM) / 2; r.yer += alt[m0] / 2; }
      return BAS[id] = r; }
    // canlı harmanın basış çizelgesi: ağırlıklı kayıtlar → tek td/to/G
    const GWx = (a, list) => { const g = a.cizel || (a.cizel = { td: [0, 0], to: [0, 0], G: 1, yer: 0, tfk: .1 }); let W0 = 0, first = null; g.G = g.yer = 0; let sr = 0; for (const [b, w, k, of] of list) { if (!b || w <= .001) continue; g.G += b.G * w * k; g.yer += b.yer * w; sr += b.sure * w; const td = b.td.map(q => q - (of || 0)), to = b.to.map(q => q - (of || 0)); if (!first) { first = 1; for (let j = 0; j < 2; j++) { g.td[j] = td[j]; g.to[j] = to[j]; } W0 = w; } else { const u = w / (W0 + w); for (let j = 0; j < 2; j++) for (const [G0, q] of [[g.td, td], [g.to, to]]) { let d = modf(q[j] - G0[j]); if (d > .5) d -= 1; G0[j] += d * u; } W0 += w; } } for (let j = 0; j < 2; j++) { g.td[j] = modf(g.td[j]); g.to[j] = modf(g.to[j]); } g.sure = sr / Math.max(.01, W0); return g; };
    const yerde = (g, j, ph) => modf(ph - g.td[j]) < modf(g.to[j] - g.td[j]);
    // adım sıklığı (adım/sn): yürüyüş 1–1,9 m/sn ölçümleri; koşuda futbolcu sprint ölçümleri (8,3 m/sn ≈ 4,5; ilk hızlanma ≈ 4,4–4,6)
    const SIKLIK = (v, kis) => (v < 2 ? 1 + .72 * v : 2.44 + (v - 2) * .33) + .85 * kis * ss(1.2, 3, v);
    function locomotion(a, v, rel, dt) { // rel: hız yönü − gövde yönü
      const K = A.clips, o1 = a.out, o2 = a.tmp, I0 = K[a.idc || (a.idc = IDLES[hash('durus' + (a.name || a.seed)) % 3])]; let stride = 1.5;
      if (v < (a.gk ? 6.5 : a.jk ? 5.4 : 3) && Math.abs(rel) > (a.mode ? .9 : 1.15) && v > .25) { a.mode = Math.abs(rel) > (a.mode === 2 ? 2.05 : 2.35) ? 2 : rel < 0 ? -1 : 1; const back = a.mode === 2, c = back ? K.back : K.left; sample(I0, a.idle || 0, false, o1); sample(c, a.ph * c.n, !back && rel < 0, o2);
        if (back) { const q = clamp(v / .8, 0, 1); blend(o1, o2, q); blend(o1, POSE.crouch, .3); GWx(a, [[basis('back', false), 1, q * .7]]); }
        else { const w = ss(.7, 1.9, v); if (w > .01) { sample(K.jockey, (a.ph + .5) * K.jockey.n, rel > 0, TMP3); blend(o2, TMP3, w); } const q = clamp(v / .8, 0, 1); blend(o1, o2, q); blend(o1, POSE.crouch, .3 * (1 - w)); GWx(a, [[basis('left', rel < 0), 1 - w, q * (1 - .3 * (1 - w))], [basis('jockey', rel > 0), w, q, .5]]); } }
      else { a.mode = 0; let i = 0; while (i < LOCO.length - 2 && v > LOCO[i + 1][1]) i++; const [n0, v0] = LOCO[i], [n1, v1] = LOCO[i + 1], u = clamp((v - v0) / (v1 - v0), 0, 1), c0 = i ? K[n0] : I0, c1 = K[n1]; sample(c0, i ? a.ph * c0.n : a.idle || 0, false, o1); sample(c1, a.ph * c1.n, false, o2); blend(o1, o2, u); GWx(a, [[i ? basis(n0, false) : null, 1 - u, 1], [basis(n1, false), i ? u : Math.max(.02, u), 1]]); const hm = lerp(i ? basis(n0, false).h : o1[97], basis(n1, false).h, u); a.hm = hm; }
      { // kayıt neyse o: yalnız küçük kişisel farklar eklenir (adım boyu, dirsek, omuz açıklığı, eğim)
        const G = a.gait || (a.gait = gaitOf(a)), e = clamp(v / 2.2, 0, 1); if (e > .01 && !a.mode) { zadd(o1, 'LeftArm', G[2] * .5 * e); zadd(o1, 'RightArm', -G[2] * .5 * e); eadd(o1, 'LeftForeArm', G[3] * .45 * e); eadd(o1, 'RightForeArm', (G[3] + G[5]) * .45 * e); eadd(o1, 'Spine', G[6] * .7 * e); } }
      { const iv = a.lx * Math.sin(a.yaw) + a.lz * Math.cos(a.yaw); a.kis = (a.kis || 0) + (clamp(iv > 0 ? iv / .34 * (1 - ss(2.2, 4.6, v)) : -iv / .4, 0, 1) - (a.kis || 0)) * (1 - Math.exp(-8 * dt)); }
      // faz: ayak yerdeyken gövdenin yeri ayağın geriye akışına eşittir (kaymaz); havada kalma süresi gerçek adım sıklığından gelir
      const g = a.cizel; { const h0 = 2 * v / Math.max(.12, g.G * (a.sc || 1) * (a.gc || 1)), hd = (a.mode === 2 ? 1.75 : 1.95) + .55 * v, ws = a.mode ? clamp(h0 / hd, 1, a.mode === 2 ? 3.3 : 2.4) : 1; a.ws = lerp(a.ws || 1, ws, 1 - Math.exp(-7 * dt)); a.wd = rel; } /* geri ve yan adım: kayıt yavaşsa adım boyu açılır, ayaklar titrek titrek atılmaz */ const G = Math.max(.12, g.G * (a.sc || 1) * (a.gc || 1) * a.ws), sik = SIKLIK(v, a.mode ? 0 : a.kis || 0), lS = (modf(g.to[0] - g.td[0]) + modf(g.to[1] - g.td[1])) / 2, bas = yerde(g, 0, a.ph) || yerde(g, 1, a.ph), hS = Math.min(3.4, v / G); a.stride = 2 * Math.max(.3, v) / sik; let hz = hS;
      if (!bas && lS < .5) { const tf = clamp(1 / sik - lS / Math.max(.2, hS), .04, .24); hz = clamp((.5 - lS) / tf, hS * .55, 4.2); if (!a.mode && v > 2) a.tz = clamp(tf / Math.max(.04, (.5 - lS) * g.sure), .3, 1); }
      if (!a.mode && v > 2 && a.hm) o1[97] = a.hm + (o1[97] - a.hm) * lerp(1, a.tz || 1, .7); // kısa uçuşta gövde az zıplar
      o1[97] -= g.yer * clamp(v / 1.2, 0, 1);
      let adv = hz * dt; if (a.fix > 0) { const q = Math.min(1, dt / a.fix); adv = Math.max(adv * .35, adv + a.cor * q); a.cor -= a.cor * q; a.fix -= dt; } a.ph = (a.ph + adv) % 1; a.idle = ((a.idle || a.seed * 7) + dt * I0.fps) % I0.n;
    }
    // temas noktası: top önde ise ayak ucu, yanda ise iç/dış yüz, arkada ise taban topa değer → bileğin gitmesi gereken yer (dünya, gövdeye göre)
    const TM = [0, 0]; function TEMAS(dx, dz, yaw) { const c = Math.cos(yaw), n = Math.sin(yaw), D = Math.hypot(dx, dz) || 1, sx = (dx * c - dz * n) / D, fz = (dx * n + dz * c) / D, ox = sx * .125, oz = fz > 0 ? .06 + .15 * fz : .06 + .12 * fz; TM[0] = dx - ox * c - oz * n; TM[1] = dz + ox * n - oz * c; return TM; }
    /* Baş ve bakış: baş gövdeyle birlikte savrulmaz. Bakış hedefi dünyada seçilir (top, koşu yönü, omuz kontrolü), yay ile döner,
       boyun sınırlarında durur; gövdenin öne eğilmesi ve koşu sallantısı boyunda karşılanır. */
    const QC = new Float32Array(4), QH = new Float32Array(4), QR = new Float32Array(4), QB = new Float32Array(4), FW = new Float32Array(3), sar = r => Math.atan2(Math.sin(r), Math.cos(r));
    const kisalt = (o, q, k) => { const n = q[3] < 0 ? -1 : 1, an = 2 * Math.acos(Math.min(1, Math.abs(q[3]))), s = Math.sin(an / 2), g = s > 1e-4 ? Math.sin(an * k / 2) / s : k; o[0] = q[0] * n * g; o[1] = q[1] * n * g; o[2] = q[2] * n * g; o[3] = Math.cos(an * k / 2); };
    function bakis(a, i, t, dt, isRef, c, o1) {
      const { A0, TO, TR, bak, v, mv, near, x, z, f, gk } = c, sahip = !isRef && f.h === i, sc = a.sc || 1;
      Q1[0] = Q1[2] = 0; Q1[1] = Math.sin(a.yaw / 2); Q1[3] = Math.cos(a.yaw / 2); mulQ(QC, 0, Q1, 0, o1, 0); for (const b of ['LowerBack', 'Spine', 'Spine1']) { mulQ(Q2, 0, QC, 0, o1, BI[b] * 4); QC.set(Q2); }
      rotV(FW, QC, 0, 0, 0, 1); const cy = Math.atan2(FW[0], FW[2]), cp = Math.asin(clamp(FW[1], -1, 1)), top = Math.atan2(B.x - x, B.z - z), topP = Math.atan2(B.y - 1.6 * sc, Math.max(.45, near));
      let hy = top, hp = topP * .72, hiz = 8; const ileri = v > 1.2 ? mv : a.yaw, tr = sar(top - a.yaw), vur = A0 && A0.k === 'kick', ku = A0 ? t - A0.t : 9;
      const pn = t / 1.7 + a.seed * 3, n = Math.floor(pn), u = (pn - n) * 1.7, h = hash('b' + n + i);
      if (vur && ku < .1) { hiz = 11; hp = Math.max(topP * .8, -.72); } // vuruşta gözler topta, sonra top izlenir
      else if (sahip && !gk && !(TR && Math.abs(t - TR.t) < .3)) { // top sürerken: çoğunlukla ileri bakar, dokunuşta kısaca topa iner
        const asagi = h % 100 < 55 && u < .5; hy = a.yaw + clamp(sar((asagi ? top : ileri) - a.yaw), -.8, .8); hp = asagi ? -.5 : -.13; if (!asagi && h % 100 > 62) hy = ileri + (h >> 7 & 1 ? 1 : -1) * .5; }
      else {
        // arkada kalan topa boyun zorlanarak bakılmaz: ileri bakar, arada omuz üstünden kontrol eder
        a.gr = Math.abs(tr) > (a.gr ? 1.35 : 1.65); if (a.gr) { const om = h % 100 < 45 && u > .2 && u < .85; hy = om ? a.yaw + Math.sign(tr) * 1.2 : ileri; hp = om ? -.06 : -.08; if (!om && v < 1.2) hy = a.yaw + Math.sign(tr) * .7; }
        else if (bak && v < 7) { hy = a.yaw + bak * 1.15; hp = -.04; hiz = 10; }
        else if (!isRef && !gk && !A0 && near > 11 && f.st === 'PLAYING' && h % 100 < 34 && u > .3 && u < .85) { hy = top + (h >> 7 & 1 ? 1 : -1) * .85; hp = -.05; } }
      if (a.bz > .01) { hy += (a.seed > 4.5 ? 1 : -1) * .3 * a.bz; hp = lerp(hp, -.3, a.bz); hiz = 13; } // barajda çene içeri, yüz hafif yana
      hy += Math.sin(t * .9 + a.seed * 7) * .025; hp = clamp(hp + Math.sin(t * .7 + a.seed * 5) * .015, -.75, .6);
      const w1 = c.sevinc && c.head === 0 ? 0 : vur && A0.type !== 'head' && A0.type !== 'throw' && A0.type !== 'gkthrow' && A0.type !== 'tackle' ? 1 : c.head >= .3 ? 1 : c.head > 0 ? .6 : 0; if (a.gW == null || cut0) { a.gW = w1; a.gY = a.yaw + clamp(sar(hy - a.yaw), -1.1, 1.1); a.gP = hp; a.gyv = a.gpv = 0; } a.gW += (w1 - a.gW) * (1 - Math.exp(-9 * dt));
      // hedef boyun sınırına alınır, yay dünyada çalışır
      const LY = v > 5 ? .95 : 1.15; hy = a.yaw + clamp(sar(hy - a.yaw), -LY, LY);
      { let e = -sar(hy - a.gY), m = (a.gyv + hiz * e) * dt, ex = Math.exp(-hiz * dt), yv = clamp((a.gyv - hiz * m) * ex, -6, 6), y1 = clamp((e + m) * ex - e, -6 * dt, 6 * dt); a.gyv = yv; a.gY = sar(a.gY + y1); e = a.gP - hp; m = (a.gpv + hiz * e) * dt; a.gpv = clamp((a.gpv - hiz * m) * ex, -4, 4); a.gP = hp + (e + m) * ex; }
      { const r = sar(a.gY - cy); if (Math.abs(r) > 1.3) { a.gY = sar(cy + Math.sign(r) * 1.3); a.gyv *= .8; } }
      if (a.gW < .01) return;
      const p = -clamp(a.gP + cp * .1, cp - .6, cp + .95), y = a.gY, sy = Math.sin(y / 2), ky = Math.cos(y / 2), sp = Math.sin(p / 2), kp = Math.cos(p / 2); QH[0] = ky * sp; QH[1] = sy * kp; QH[2] = -sy * sp; QH[3] = ky * kp;
      { rotV(FW, QC, 0, 1, 0, 0); const r = Math.asin(clamp(FW[1], -1, 1)) * .16 / 2; Q1[0] = Q1[1] = 0; Q1[2] = Math.sin(r); Q1[3] = Math.cos(r); mulQ(Q2, 0, QH, 0, Q1, 0); QH.set(Q2); } // gövde yatınca baş çok az yatar
      Q1[0] = -QC[0]; Q1[1] = -QC[1]; Q1[2] = -QC[2]; Q1[3] = QC[3]; mulQ(QR, 0, Q1, 0, QH, 0); kisalt(QB, QR, .45); Q1[0] = -QB[0]; Q1[1] = -QB[1]; Q1[2] = -QB[2]; Q1[3] = QB[3]; mulQ(Q2, 0, Q1, 0, QR, 0); mix(o1, BI.Neck * 4, QB, 0, a.gW); mix(o1, BI.Head * 4, Q2, 0, a.gW);
    }
    function stepActor(a, i, t, dt, isRef) {
      const get = isRef ? f => [f.r[i * 2], f.r[i * 2 + 1]] : f => [f.p[i * 2], f.p[i * 2 + 1]]; const w = isRef ? .4 : .3;
      filt(get, t, w, tmpA); const x = tmpA[0] - W / 2, z = tmpA[1] - H / 2; filt(get, t + .05, w, tmpB); const x2 = tmpB[0] - W / 2, z2 = tmpB[1] - H / 2; filt(get, t - .05, w, tmpB); let vx = (x2 - tmpB[0] + W / 2) / .1, vz = (z2 - tmpB[1] + H / 2) / .1, v = Math.hypot(vx, vz); if (v > 13) v = 8;
      a.v += (v - a.v) * (1 - Math.exp(-14 * dt)); if (cut0) a.v = v; v = a.v; a.gk = !isRef && o.players[i].pos === 'KL';
      // ivme (m/s²): gövde hızlanırken öne, frenlerken geriye, dönerken içe yatar
      { const h = .11; filt(get, t + h, w, tmpA); const ax0 = tmpA[0], az0 = tmpA[1]; filt(get, t - h, w, tmpA); let lx = (ax0 + tmpA[0] - 2 * (x + W / 2)) / (h * h) / 9.81, lz = (az0 + tmpA[1] - 2 * (z + H / 2)) / (h * h) / 9.81; const l = Math.hypot(lx, lz), m = l > .42 ? .42 / l : 1, k = 1 - Math.exp(-9 * dt); a.lx += (lx * m - a.lx) * k; a.lz += (lz * m - a.lz) * k; if (cut0) a.lx = a.lz = 0; } const f = buf[idxAt(t)], fb = Math.atan2(B.x - x, B.z - z), mv = Math.atan2(vx, vz); let want = v > 3 || (f.h === i && v > .7) ? mv : fb; const relb = Math.atan2(Math.sin(mv - fb), Math.cos(mv - fb)); if (v > .9 && v <= 3 && Math.abs(relb) < 1.0) want = mv; if (!isRef && f.off[i] === 2) want = mv; if (a.gk && v < 6.5 && Math.hypot(B.x - x, B.z - z) < 32 && f.h !== i) want = fb; a.jk = !isRef && f.jk === i && Math.hypot(B.x - x, B.z - z) < 7 && v < 5.2; if (a.jk) want = fb;
      // olaylar (gelecekteki vuruşlar dâhil)
      let A0 = null, TO = null, TR = null, CL = null, BJ = null, TX = 0, TZ = 0, bak = 0; const E = isRef ? [] : ev; for (const e of E) { if (e.k === 'kick' && e.to === i && t - e.t > -.35 && t - e.t < .4) bak = Math.sin(Math.PI * clamp((t - e.t + .35) / .75, 0, 1)) * (e.id & 1 ? 1 : -1); if (e.k === 'kick' && e.type === 'shot' && !isRef && f.off[i] === 3 && t - e.t > -.1 && t - e.t < 1.3) BJ = e; if (e.p !== i) continue; const u = t - e.t; if (e.k === 'kick' && u > (e.type === 'head' ? -.48 : -.42) && u < .75) A0 = e; else if (e.k === 'dive' && u > e.at - .12 && u < e.at + e.dur + 1.5) A0 = e; else if (e.k === 'kurtar' && u > Math.min(-.02, e.at - .34) && u < e.at + (e.tur === 'yere' ? .75 : .55)) A0 = e; else if (e.k === 'slide' && u > -.26 && u < 1.7) A0 = e; else if (e.k === 'blok' && u > -.16 && u < .4 && !A0) A0 = e; else if (e.k === 'fall' && u > .02 && u < 2.55) A0 = e; else if (e.k === 'stumble' && u > 0 && u < .8 && !A0) A0 = e; else if (e.k === 'jump' && u > -.45 && u < .7 && !A0) A0 = e; else if (e.k === 'calim' && u > -.12 && u < (e.sure || .35) + .3) CL = e; if (e.k === 'touch' && e.first && u > -.36 && u < .42) TR = e; else if (e.k === 'touch' && u > (e.z > .75 ? -.18 : -.2) && u < .16 && (!TO || Math.abs(u) < Math.abs(t - TO.t))) TO = e; if (e.k === 'touch' && u > -.3 && u < .32) { if (!e.o) { filt(get, e.t, w, tmpB); const dx = e.bx - tmpB[0], dz = e.by - tmpB[1], H = TEMAS(dx, dz, a.yaw), D = Math.hypot(H[0], H[1]) || 1, m = clamp(D - .28, 0, .6) / D; e.o = [H[0] * m, H[1] * m]; } const q = ss(-.3, -.02, u) * (1 - ss(.03, .32, u)); TX += e.o[0] * q; TZ += e.o[1] * q; } }
      if (A0 && A0.k === 'kick' && A0.dir != null && t - A0.t < .12) { if (a.kyid !== A0.id) { a.kyid = A0.id; const q = Math.atan2(Math.sin(A0.dir - a.yaw), Math.cos(A0.dir - a.yaw)); a.ky = a.yaw + clamp(q, -.85, .85); a.kq = q - clamp(q, -.85, .85); } want = A0.pk === 'topuk' ? a.yaw : a.ky; } else if (A0 && A0.k === 'kick' && a.kyid === A0.id) want = v > 1.6 ? mv : a.ky; if (A0 && (A0.k === 'dive' || (A0.k === 'kurtar' && A0.face != null))) want = A0.face; if (A0 && A0.k === 'slide' && A0.dir != null) want = A0.dir;
      let d = Math.atan2(Math.sin(want - a.yaw), Math.cos(want - a.yaw)); { const om = A0 ? (A0.k === 'kick' ? 9 : 15) : v > 3 ? 8.5 : 5.5, x0 = -d, m = (a.w + om * x0) * dt, ex = Math.exp(-om * dt); a.w = clamp((a.w - om * m) * ex, -11, 11); a.yaw += (x0 + m) * ex - x0; } if (cut0) { a.yaw = want; a.w = 0; }
      // vuruş koşusu: adım döngüsü, destek ayağı tam vuruş anında yerde olacak biçimde ayarlanır
      if (A0 && A0.k === 'kick' && A0.type !== 'throw' && A0.type !== 'gkthrow' && A0.type !== 'head' && a.kid !== A0.id) { a.kid = A0.id; const u = A0.t - t; if (u > .1 && v > 1.2) { const c = (A0.left ? .66 : .17) - (a.ph + v * u / a.stride); a.cor = c - Math.round(c); a.fix = u - .04; } }
      // top sürerken: yaklaşan dokunuşu öne salınan ayak yapar; adım döngüsü ona göre çok az uzar ya da kısalır
      if (!A0 && !isRef && v > 1.4 && !a.mode && a.cizel && !cut0) for (const e of ev) { const u = e.t - t; if (e.k !== 'touch' || e.p !== i || e.z > .42 || u < .09 || u > .46 || a.dkid === e.id) continue; a.dkid = e.id; const tc = [Math.cos(a.yaw), Math.sin(a.yaw)]; filt(get, e.t, w, tmpB); const yn = (e.bx - tmpB[0]) * tc[0] - (e.by - tmpB[1]) * tc[1]; let en = 9, bl = 0; for (const s of yn > .16 ? [0] : yn < -.16 ? [1] : [0, 1]) { let c = a.cizel.td[s] - .10 - (a.ph + v * u / a.stride); c -= Math.round(c); if (Math.abs(c) < Math.abs(en)) { en = c; bl = s; } } a.dbac = bl; if (Math.abs(en) < .34) { a.cor = en; a.fix = u - .02; } break; }
      const rel = Math.atan2(Math.sin(mv - a.yaw), Math.cos(mv - a.yaw)); locomotion(a, v, rel, dt); const o1 = a.out, o2 = a.tmp; o1[96] *= .6; o1[98] = 0;
      let airy = false, lift = 0, tilt = 0, sx = 0, head = 1, ox = 0, oz = 0; const gk = !isRef && o.players[i].pos === 'KL', near = Math.hypot(B.x - x, B.z - z);
      const gkBall = gk && f.h === i, dead = f.st !== 'PLAYING' && f.st !== 'PENALTY' && f.st !== 'FREEKICK' && f.st !== 'CORNER', mine = gk && f.h >= 0 && o.players[f.h] && o.players[f.h].side === o.players[i].side; a.gb = (a.gb || 0) + ((gkBall && f.gm && f.gm !== 'birak' ? 1 : 0) - (a.gb || 0)) * (1 - Math.exp(-7 * dt));
      if (gk && near < 45 && !gkBall && !dead && !mine && (v < 2.6 || a.mode)) { const e = ss(48, 22, near) * lerp(.92, a.mode ? .4 : 0, ss(1, 2.6, v)); if (!a.mode) { sample(A.clips.jockey, 2, a.seed > 2, o2); o2[96] = o2[98] = 0; blend(o1, o2, e * .6); } blend(o1, POSE.ready, e * (a.mode ? 1 : .62)); } else if (gk && dead && near < 6 && v < 2.2) blend(o1, POSE.address, .85 * (1 - ss(1, 2.2, v))); else if (!isRef && !gk && v < 2 && near < 16 && f.h !== i && f.st === 'PLAYING') blend(o1, POSE.crouch, .5 * (1 - ss(.8, 2, v)));
      { const br = !isRef && !A0 && !a.mode ? clamp((-(a.lx * Math.sin(a.yaw) + a.lz * Math.cos(a.yaw)) - .16) / .24, 0, 1) * ss(.8, 2.4, v) : 0; a.br = (a.br || 0) + (br - (a.br || 0)) * (1 - Math.exp(-7 * dt)); if (cut0) a.br = 0; if (a.br > .02) { sample(A.clips.stop, 42, false, o2); o2[96] = o2[98] = 0; blend(o1, o2, a.br * .42); } }
      // keskin dönüş: kalça alçalır, dış bacak açılıp yere basar, gövde içeri döner
      if (!isRef && !A0 && !a.mode && !gk) { const ly = a.lx * Math.cos(a.yaw) - a.lz * Math.sin(a.yaw), k = clamp((Math.abs(ly) - .2) / .26, 0, 1) * ss(1.6, 3.4, v); a.dn = (a.dn || 0) + (k * Math.sign(ly) - (a.dn || 0)) * (1 - Math.exp(-8 * dt)); if (cut0) a.dn = 0; const w0 = Math.abs(a.dn); if (w0 > .03) { const sol = a.dn < 0; zadd(o1, sol ? 'LeftUpLeg' : 'RightUpLeg', (sol ? 1 : -1) * .26 * w0); o1[97] -= .055 * w0; eadd(o1, 'Spine', .1 * w0); yadd(o1, 'Spine1', a.dn * .16); zadd(o1, sol ? 'LeftArm' : 'RightArm', (sol ? 1 : -1) * .3 * w0); } } else a.dn = 0;
      // baraj: omuz omuza, dizler hafif kırık, eller önde kavuşuk; vuruşla birlikte topuklar yerden kesilir
      { const bj = !isRef && f.off[i] === 3 && !A0 ? 1 - ss(.35, 1.1, v) : 0; a.bj = (a.bj || 0) + (bj - (a.bj || 0)) * (1 - Math.exp(-6 * dt)); if (cut0) a.bj = bj; a.bz = 0; if (a.bj > .01) {
        const q = hash('b' + i + o.players[i].name), ge = ((q >> 3) % 9 - 4) / 4, w0 = a.bj; blend(o1, POSE.wall, .96 * w0); const nf = Math.sin(t * 1.9 + a.seed) * .012, sal = Math.sin(t * .8 + a.seed * 3) * .02; eadd(o1, 'Spine1', nf + ge * .03); zadd(o1, 'Hips', sal + ge * .02); zadd(o1, 'Spine', -sal * 1.4 - ge * .02); zadd(o1, 'LeftUpLeg', (.03 + ge * .03) * w0); zadd(o1, 'RightUpLeg', -(.03 - ge * .02) * w0); yadd(o1, 'LeftUpLeg', .12 * w0); yadd(o1, 'RightUpLeg', -.12 * w0);
        if (BJ) { const u = t - BJ.t - .05 - (q >> 7) % 5 * .012, h = .13 + (q >> 5) % 6 * .012, Ty = Math.sqrt(8 * h / 9.81), ck = ss(-.06, .05, u) * (1 - ss(.06, .13, u)) + ss(.12 + Ty - .02, .12 + Ty + .08, u) * (1 - ss(.2 + Ty, .5 + Ty, u)) * .8, uc = u > .12 && u < .12 + Ty ? 1 : 0, hv = ss(.1, .2, u) * (1 - ss(.02 + Ty, .12 + Ty, u));
          for (const y of ['Left', 'Right']) { eadd(o1, y + 'UpLeg', -.42 * ck - .06 * hv); eadd(o1, y + 'Leg', .8 * ck + .22 * hv); eadd(o1, y + 'Foot', -.36 * ck + .55 * hv); } eadd(o1, 'Spine', .12 * ck); if (uc) { const y = u - .12; lift = Math.max(0, 4.905 * y * (Ty - y)); } a.bz = ss(-.06, 0, u) * (1 - ss(.45 + Ty, .6 + Ty, u)) * w0; } } }
      { let sh = 0; if (!isRef && !A0 && !a.gk && f.st === 'PLAYING') { if (a.jk) sh = .55; else if (f.h === i) for (const q of act) { if (q === a || !q.g.visible || o.players[q.ix].side === o.players[i].side) continue; const d = Math.hypot(q.x - x, q.z - z); if (d < 2.1) sh = Math.max(sh, (1 - ss(1, 2.1, d)) * .8); } } a.sh = (a.sh || 0) + (sh - (a.sh || 0)) * (1 - Math.exp(-8 * dt)); if (cut0) a.sh = 0; if (a.sh > .02) blend(o1, POSE.shield, a.sh * (v > 3.4 ? .75 : 1), v > 1.4 ? UP : null); }
      if (TO && TO.z > .75 && !A0) { const u = t - TO.t; blend(o1, POSE.chest, ss(-.16, -.02, u) * (1 - ss(.04, .16, u)) * .8, UP); } // göğüsle kontrol
      if (a.gb > .02) {  blend(o1, POSE.gkhold, a.gb * .95, UP); a.gw = f.gm === 'hand' || f.gm === 'punt' || f.gm === 'yarim' || f.gm === 'yuvarla' ? Math.min(1, (a.gw || 0) + dt * 3.4) : 0; if (a.gw > 0 && f.gm === 'yuvarla') blend(o1, POSE.gkyuv0, ss(.2, 1, a.gw) * .55 * a.gb); else if (a.gw > 0) { if (f.gm === 'hand') { const c = A.clips.throw; sample(c, (c.key - .62 + .3 * a.gw) * c.fps, false, o2); o2[96] = o2[98] = 0; blend(o1, o2, ss(0, 1, a.gw) * a.gb); } else blend(o1, POSE.punt, ss(0, 1, a.gw) * a.gb, UP); } }
      // ikili mücadele: yan yana koşan rakipler omuz omuza yaslanır, yakın kol araya girer
      { let dj = 0, dc = 9; if (!isRef && !gk && !A0 && f.st === 'PLAYING' && v > 1.8) for (const q of act) { if (q === a || !q.g.visible || q.v < 1.5 || o.players[q.ix].side === o.players[i].side || q.gk) continue; const dx = q.x - x, dz = q.z - z, d = Math.hypot(dx, dz); if (d > 1.55 || d > dc || Math.min(near, Math.hypot(B.x - q.x, B.z - q.z)) > 6) continue; const s0 = (dx * Math.cos(a.yaw) - dz * Math.sin(a.yaw)) / (d || 1); if (Math.abs(s0) < .45) continue; dc = d; dj = Math.sign(s0) * (1 - ss(.95, 1.55, d)); }
        a.dj = (a.dj || 0) + (dj - (a.dj || 0)) * (1 - Math.exp(-7 * dt)); if (cut0) a.dj = 0; const w0 = Math.abs(a.dj); if (w0 > .03) { const L = a.dj > 0, bump = 1 + .35 * Math.sin(t * 9 + a.seed); blend(o1, POSE.jostle, w0 * .8, L ? LARM : RARM); zadd(o1, L ? 'LeftArm' : 'RightArm', (L ? 1 : -1) * .35 * w0 * bump); zadd(o1, 'Hips', -a.dj * .10 * bump); zadd(o1, 'Spine', -a.dj * .13 * bump); zadd(o1, 'Neck', a.dj * .14); } }
      let don = 0; if (CL && (!A0 || t - A0.t < -.3)) { const u = t - CL.t, T0 = CL.sure || .3, q = CL.s, sag = q > 0, son = 1 - ss(T0 * .8, T0 + .22, u), gir = ss(-.12, .06, u); // çalımlar: q = aldatma yönü (+ sol taraf), çıkış ters yöne
        const yk = (k, at) => { zadd(o1, 'Hips', k * .1); zadd(o1, 'Spine', k * .2); yadd(o1, 'Spine1', k * .32); o1[97] -= .055 * Math.abs(at); }, kol = e => { zadd(o1, 'LeftArm', .55 * e); zadd(o1, 'RightArm', -.55 * e); };
        if (CL.tur === 'makas') { const n = T0 > .6 ? 2 : 1, D0 = T0 / n; for (let m = 0; m < n; m++) { const p = clamp((u - m * D0) / (D0 * .92), 0, 1); if (p <= 0 || p >= 1) continue; const L = m & 1 ? !sag : sag, y = L ? 1 : -1, kl = L ? 'Left' : 'Right', yn = Math.sin(p * Math.PI), ac = Math.sin(p * 2 * Math.PI); eadd(o1, kl + 'UpLeg', -.95 * yn); eadd(o1, kl + 'Leg', .62 * yn); zadd(o1, kl + 'UpLeg', y * (-.42 * ac + .16 * yn)); yadd(o1, kl + 'UpLeg', y * .3 * ac); eadd(o1, kl + 'Foot', .25 * yn); yk(y * (ss(.25, .8, p) - .35) * .9 * yn, yn); } kol(gir * son * .9); }
        else if (CL.tur === 'kroke') { const p = clamp(u / T0, 0, 1), y1 = Math.sin(Math.PI * clamp(p * 1.9, 0, 1)), y2 = Math.sin(Math.PI * clamp((p - .45) * 1.9, 0, 1)), A1 = sag ? 'Right' : 'Left', A2 = sag ? 'Left' : 'Right', w = sag ? 1 : -1; zadd(o1, A1 + 'UpLeg', w * .42 * y1); yadd(o1, A1 + 'UpLeg', -w * .4 * y1); eadd(o1, A1 + 'Leg', .3 * y1); zadd(o1, A2 + 'UpLeg', -w * .5 * y2); eadd(o1, A2 + 'Leg', .35 * y2); yk(q * (y1 * .8 - y2 * .7), y1 + y2); kol(gir * son * .7); }
        else if (CL.tur === 'marsilya') { const p = clamp(u / T0, 0, 1), e = p * p * (3 - 2 * p); don = -q * 2 * Math.PI * e; const b = Math.sin(Math.PI * p), L = sag ? 'Right' : 'Left', A2 = sag ? 'Left' : 'Right', t1 = Math.sin(Math.PI * clamp(p * 2.4, 0, 1)), t2 = Math.sin(Math.PI * clamp((p - .42) * 2.2, 0, 1)); eadd(o1, L + 'UpLeg', -.62 * t1); eadd(o1, L + 'Leg', .7 * t1); eadd(o1, A2 + 'UpLeg', -.55 * t2); eadd(o1, A2 + 'Leg', .65 * t2); o1[97] -= .06 * b; eadd(o1, 'Spine', .14 * b); kol(b * 1.1); }
        else if (CL.tur === 'cek') { const p = clamp(u / T0, 0, 1), b = Math.sin(Math.PI * clamp(p * 1.5, 0, 1)), L = sag ? 'Right' : 'Left'; eadd(o1, L + 'UpLeg', -.75 * b); eadd(o1, L + 'Leg', .85 * b); eadd(o1, L + 'Foot', -.3 * b); yk(-q * ss(.2, .8, p) * son, b); eadd(o1, 'Spine', .16 * b); kol(b); }
        else if (CL.tur === 'dur') { const p = clamp(u / T0, 0, 1), b = ss(0, .25, p) * (1 - ss(.55, .8, p)), z = ss(.6, .8, p) * son; o1[97] -= .07 * b; eadd(o1, 'Hips', -.1 * b + .14 * z); eadd(o1, 'Spine', -.06 * b + .14 * z); eadd(o1, 'LeftLeg', .24 * b); eadd(o1, 'RightLeg', .24 * b); eadd(o1, 'LeftUpLeg', -.13 * b); eadd(o1, 'RightUpLeg', -.13 * b); kol(b * .8); }
        else { const e = gir * (1 - ss(.24, .55, u)), k = q * (ss(-.12, .1, u) - ss(.18, .38, u) * 1.4); yk(k, e); zadd(o1, sag ? 'LeftUpLeg' : 'RightUpLeg', q * .34 * e * (1 - ss(.2, .34, u))); eadd(o1, sag ? 'LeftLeg' : 'RightLeg', .22 * e); kol(e * .6); } }
      if (TR && TR.tur === 'uyluk' && !A0) { const u = t - TR.t, e = ss(-.24, -.02, u) * (1 - ss(.05, .3, u)), kl = TR.left ? 'Left' : 'Right'; eadd(o1, kl + 'UpLeg', -1.15 * e); eadd(o1, kl + 'Leg', 1.25 * e); eadd(o1, 'Spine', -.1 * e); }
      // topu karşılama: diz kırılır, ayak içi topa döner, kollar dengeler
      if (TR && !A0 && !gk) { const u = t - TR.t, e = ss(-.36, -.04, u) * (1 - ss(.08, .42, u)); blend(o1, POSE.trap, e * (v < 2.5 ? .8 : .38)); eadd(o1, 'Neck', .2 * e); eadd(o1, 'Head', .12 * e); }
      if (A0) { const u = t - A0.t;
        if (A0.k === 'kick') {
          if (A0.type === 'head') { // sıçrama yüksekliği topa göre; yerçekimiyle yükselir, tepe noktasında alın topa vurur
            const L0 = clamp((A0.z || 1.9) - 1.44 * (a.sc || 1), .03, .82), Tj = Math.sqrt(2 * L0 / 9.81); lift = Math.max(0, L0 * (1 - (u / Tj) ** 2)); poseSeq(o1, o2, [[-Tj - .3, null], [-Tj - .06, 'jumpPrep'], [-Tj * .45, 'air'], [-.12, 'air'], [-.01, 'nod'], [Tj, 'nod'], [Tj + .1, 'crouch'], [Tj + .32, null]], u); { const al = clamp(1.46 * (a.sc || 1) - (A0.z || 1.9), 0, .3) * .7 * ss(-.25, -.02, u) * (1 - ss(.05, .3, u)); eadd(o1, 'Spine', al * 1.5); eadd(o1, 'LowerBack', al * 1.2); eadd(o1, 'LeftUpLeg', -al * 2); eadd(o1, 'RightUpLeg', -al * 2); eadd(o1, 'LeftLeg', al * 3.6); eadd(o1, 'RightLeg', al * 3.6); } head = 0; airy = true; }
          else if (A0.type === 'throw') { const e = ss(-.42, -.25, u) * (1 - ss(.35, .7, u)); blend(o1, POSE.over, e); blend(o1, POSE.release, ss(-.1, .06, u) * (1 - ss(.25, .6, u))); head = .3; }
          else if (A0.type === 'tackle') { poseSeq(o1, o2, [[-.3, null], [-.03, 'tackle'], [.12, 'tackle'], [.5, null]], u); head = .3; }
          else if (A0.type === 'gkthrow' && A0.pk === 'yuvarla') { poseSeq(o1, o2, [[-.5, null], [-.24, 'gkyuv0'], [-.02, 'gkyuv'], [.16, 'gkyuv'], [.6, null]], u); head = .4; }
          else if (A0.type === 'gkthrow') { const c = A.clips.throw; sample(c, (c.key + u) * c.fps, false, o2); o2[96] = o2[98] = 0; blend(o1, o2, ss(-.5, -.3, u) * (1 - ss(.45, .85, u))); head = .3; }
          else { // ayak içi kısa pas, sert pas, dış ayak, havadan pas, orta, degaj: hız, genlik ve gövde ayrı
            const m = A0.left, L = A0.L || (A0.L = Math.hypot((A0.tx ?? A0.bx) - A0.bx, (A0.ty ?? A0.by) - A0.by)), pk = A0.pk || (A0.type === 'shot' ? 'sut' : 'pass'), kisa = A0.type === 'pass' && L < 13, tk = A0.tek, sert = A0.type === 'pass' && L > 21, hava = pk === 'lob' || pk === 'cross' || pk === 'clear' || pk === 'degaj', dis = A0.how === 'dış', guc = A0.type === 'shot' && !(pk === 'lob' && L < 28) || sert || hava, c = guc ? A.clips[SHOTS[A0.id % 5]] : A0.id % 3 || kisa ? A.clips.pass : A.clips.kick3, sg = m ? 1 : -1, amp = tk === 'asirtma' ? .7 : tk === 'burun' ? .62 : tk === 'plase' ? .9 : A0.pk === 'topuk' ? .3 : kisa ? .74 : pk === 'sut' || pk === 'degaj' ? 1.06 : 1, t0 = kisa || tk === 'burun' ? .3 : tk === 'gelisine' || tk === 'vole' ? .34 : pk === 'sut' ? .42 : .38;
            sample(c, (c.key + .035 + u * (kisa ? 1.55 : pk === 'sut' ? 1.12 : 1.28)) * c.fps, m, o2); const e = ss(-t0, -t0 * .5, u) * (1 - ss(kisa ? .16 : .32, kisa ? .42 : .64, u)) * Math.min(1, amp); let M = null; if (v > 2.2) { M = m ? KRL : KICKRUN; } blend(o1, o2, e, M); const nat = guc ? .35 : .7, hit = ss(-.2, -.02, u) * (1 - ss(.1, .4, u)), kl = m ? 'LeftUpLeg' : 'RightUpLeg', kf = m ? 'LeftFoot' : 'RightFoot', back = ss(-t0, -.14, u) * (1 - ss(-.12, 0, u));
            if (A0.type === 'pass' && !sert && !dis) { yadd(o1, kl, -sg * .55 * hit); yadd(o1, kf, -sg * .35 * hit); } // ayak içi: bacak dışa döner
            if (dis) { yadd(o1, kl, sg * .5 * hit); yadd(o1, kf, sg * .4 * hit); } if (a.kq) yadd(o1, kl, clamp(a.kq, -.7, .7) * hit); // yana pas kalçadan verilir
            if (hava) { eadd(o1, 'LowerBack', -.16 * hit); eadd(o1, 'Spine', -.2 * hit); } else if (pk === 'sut' || sert) { eadd(o1, 'Spine', .16 * hit); } yadd(o1, 'Spine', sg * (.24 * back - .3 * hit) * amp * nat); yadd(o1, 'Spine1', sg * (.18 * back - .24 * hit) * amp * nat); // gövde burulup açılır
            const ba = m ? 'RightArm' : 'LeftArm', bs = m ? -1 : 1; if (!guc) { zadd(o1, ba, bs * (.55 * back + .4 * hit) * .5); eadd(o1, ba, (.45 * back - .5 * hit) * .5); } // karşı kol dengeler
            }
        } else if (A0.k === 'dive') { // uçuş gerçek fırlatma eğrisidir: yan adım ve yüklenme → itiş → balistik uçuş → temas → düşüş → kayma → doğrulma. Havada durma yok
          const sc = a.sc || 1, G = 9.81, R = 1.98 * sc, cy = Math.cos(A0.face == null ? a.yaw : A0.face), sy = Math.sin(A0.face == null ? a.yaw : A0.face), X = A0.sx != null ? (A0.sx - W / 2 - x) * cy - (A0.sy - H / 2 - z) * sy : -A0.s * 2.3;
          if (!A0.uc) { const sd = Math.sign(X) || 1, Y = clamp((A0.z || .5) + .06, .2, 2.5), f0 = clamp(Math.atan2(Math.abs(X) * 1.5 + .25, Math.max(.12, Y - .45)), .5, 1.5), H0 = clamp(Y - R * Math.cos(f0), 0, .72), Tf = clamp(Math.sqrt(2 * H0 / G) + .15, .2, Math.max(.24, A0.dur)), Hy = Math.min(H0, 3.7 * Tf - 4.9 * Tf * Tf), fi = Math.min(f0, Math.acos(clamp((Y - Hy) / R, .07, .97))), v0 = (Hy + .5 * G * Tf * Tf) / Tf, xc = clamp(X - sd * R * Math.sin(fi), -1.6, 1.6); A0.uc = { b: [x, z], sd, fi, Tf, v0, xc, tc: A0.at + A0.dur, t0: A0.at + A0.dur - Tf, adim: clamp(Math.abs(xc) * .3, .05, .3) * sd }; const c = A0.uc; c.vh = (c.xc - c.adim) / Tf; c.tL = c.t0 + Math.max(Tf + .05, 2 * v0 / G); }
          const c = A0.uc, sd = c.sd, yuk = ss(c.t0 - .3, c.t0 - .04, u), uc = clamp((u - c.t0) / c.Tf, 0, 1), yat = ss(c.tc, c.tL + .04, u), kay = Math.max(0, u - c.tL), dn = 1 - ss(c.tL + .5, c.tL + 1.3, u), T1 = u - c.t0;
          blend(o1, POSE.jumpPrep, yuk * (1 - ss(c.t0 - .02, c.t0 + .1, u)) * .75); { const e = ss(c.t0 - .1, c.t0 + c.Tf * .7, u); blend(o1, POSE.dive, e * dn); const g = -.95 * Math.sin(Math.PI * e); eadd(o1, 'LeftArm', g); eadd(o1, 'RightArm', g); }
          tilt = -sd * lerp(lerp(.34 * yuk, c.fi, uc * uc * (3 - 2 * uc) * .5 + uc * .5), 1.53, yat) * dn;
          const top = u < c.t0 ? c.adim * yuk : u < c.tL ? c.adim + c.vh * (u - c.t0) * (u > c.tc ? 1 - .25 * clamp((u - c.tc) / .3, 0, 1) : 1) : c.adim + c.vh * (c.tL - c.t0) * (1 - .25 * clamp((c.tL - c.tc) / .3, 0, 1)) + c.vh * .16 * (1 - Math.exp(-kay * 5)), dx = x - c.b[0], dz = z - c.b[1];
          sx = (top - (dx * cy - dz * sy)) * (u < c.t0 ? 1 : dn); lift = T1 > 0 && u < c.tL + .1 ? c.v0 * T1 - .5 * G * T1 * T1 : -9; head = 0;
          { const it = ss(c.t0 - .05, c.t0 + .06, u) * (1 - ss(c.t0 + .1, c.t0 + .34, u)), al = sd > 0 ? 'Right' : 'Left', us = sd > 0 ? 'Left' : 'Right'; eadd(o1, al + 'UpLeg', .5 * it); eadd(o1, al + 'Leg', -.45 * it); /* iten bacak uzar */ eadd(o1, us + 'UpLeg', -.55 * ss(c.t0, c.tc, u) * dn); eadd(o1, us + 'Leg', .5 * ss(c.t0, c.tc, u) * dn); const ez = ss(c.tL - .02, c.tL + .1, u) * (1 - ss(c.tL + .15, c.tL + .5, u)); eadd(o1, 'Spine', .22 * ez); eadd(o1, 'LeftUpLeg', -.3 * ez); eadd(o1, 'RightUpLeg', -.3 * ez); eadd(o1, 'LeftLeg', .4 * ez); eadd(o1, 'RightLeg', .4 * ez); }
          o1[97] = lerp(o1[97], .93, ss(c.t0, c.tc, u) * dn); if (dn < 1 && dn > 0) blend(o1, POSE.kneel, Math.sin(dn * Math.PI) * .7); }
        else if (A0.k === 'kurtar') { const h = A0.at, e = ss(h - .3, h - .04, u) * (1 - ss(h + (A0.tur === 'yere' ? .45 : .22), h + (A0.tur === 'yere' ? .75 : .55), u)), P1 = { yere: 'gkyere', gogus: 'catch', ust: 'gkust', asir: 'gkust', yumruk: 'gkust', ayak: 'gkayak', acil: 'gkacil' }[A0.tur] || 'catch'; blend(o1, POSE.jumpPrep, ss(h - .34, h - .2, u) * (1 - ss(h - .18, h - .06, u)) * (A0.tur === 'asir' || A0.tur === 'yumruk' ? .8 : .3)); if (A0.tur === 'ayak' && A0.s > 0) { blendM(o1, POSE.gkayak, e); } else blend(o1, POSE[P1], e); if (P1 === 'gkust') { const g = -1.25 * Math.sin(Math.PI * e); eadd(o1, 'LeftArm', g); eadd(o1, 'RightArm', g); } // kollar önden yukarı kalkar
          if (A0.tur === 'asir' || A0.tur === 'yumruk' || A0.tur === 'ust') { const L0 = clamp(A0.z - 1.95 * (a.sc || 1), 0, .82), Tj = Math.sqrt(2 * L0 / 9.81) || .01; lift = Math.max(0, L0 * (1 - ((u - h) / Tj) ** 2)); airy = lift > .01; }
          if (A0.sx != null) { const q = ss(h - .28, h - .02, u) * (1 - ss(h + .15, h + .5, u)), dx = A0.sx - W / 2 - x, dz = A0.sy - H / 2 - z, D = Math.hypot(dx, dz) || 1, m = clamp(D - (A0.tur === 'ayak' ? .62 : .32), 0, .55) / D; ox += dx * m * q; oz += dz * m * q; } head = .8; }
        else if (A0.k === 'blok') { const e = ss(-.14, 0, u) * (1 - ss(.12, .4, u)); blend(o1, POSE.blok, e * .7, UP); eadd(o1, 'Spine', .16 * e); head = .5; }
        else if (A0.k === 'slide') { poseSeq(o1, o2, SLIDEK, u); head = 0; }
        else if (A0.k === 'jump') { const L0 = .34, Tj = Math.sqrt(2 * L0 / 9.81), q = u - .04; lift = Math.max(0, L0 * (1 - (q / Tj) ** 2)); poseSeq(o1, o2, [[-Tj - .24, null], [-Tj - .04, 'jumpPrep'], [-Tj * .4, 'air'], [.08, 'air'], [Tj + .06, 'crouch'], [Tj + .32, null]], u); airy = true; head = .5; }
        else if (A0.k === 'stumble') { const e = ss(0, .14, u) * (1 - ss(.3, .78, u)); blend(o1, POSE.trip, e * (A0.hafif ? .26 : .62)); head = .2; }
        else if (A0.k === 'fall') { poseSeq(o1, o2, FALLK, u); lift = Math.sin(ss(.16, .5, u) * Math.PI) * .16; head = 0; } }
      if (!celebrate) a.kn = 0; if (celebrate && !isRef && t > celebrate.t && t < celebrate.t + 5) { const u = t - celebrate.t, me = celebrate.who.indexOf(i); if (me >= 0) { const e = ss(.2, .6, u); const kn = me === 0 && celebrate.kn && v < 2.6; const J0 = A.clips[me % 2 ? 'joy2' : 'joy1']; head = 0; const jl = (me % 2 ? J0.n - 2 : 96) / J0.fps, jt = (u * .96 + (me >> 1) * .55) % (2 * jl); sample(J0, (jt > jl ? 2 * jl - jt : jt) * J0.fps, me % 4 > 1, o2); o2[96] = o2[98] = 0; eadd(o2, 'Neck', -.2); a.fist = t + .1; blend(o1, o2, e * (1 - ss(1, 2.2, v))); blend(o1, o2, e * ss(1, 2.2, v), UP); if (kn) { a.kn = Math.min(1, (a.kn || 0) + dt * 3.2); blend(o1, POSE.knees, ss(0, 1, a.kn) * (1 - ss(4.2, 4.9, u))); } } else if (o.players[i].side !== celebrate.side && v < 2) { eadd(o1, 'Neck', .35); eadd(o1, 'Head', .25); head = 0; } }
      // topsuz oyuncu: boştayken el kaldırıp top ister, oyun durunca elini beline koyar, çevresini kolaçan eder
      if (!isRef && !celebrate) { const pl = o.players, hs = f.h >= 0 && pl[f.h] && pl[f.h].side === pl[i].side && f.h !== i, w3 = Math.floor(t / 2.6 + a.seed), hh = hash(w3 + '|' + i), can = hs && !A0 && !gk && f.st === 'PLAYING' && near > 7 && near < 30 && hh % 100 < 9 && v < 4.5, rest = !A0 && !gk && f.st !== 'PLAYING' && f.off[i] !== 3 && v < .5 && hh % 10 < 6;
        a.cl = (a.cl || 0) + ((can ? 1 : 0) - (a.cl || 0)) * (1 - Math.exp(-7 * dt)); a.rs = (a.rs || 0) + ((rest ? 1 : 0) - (a.rs || 0)) * (1 - Math.exp(-3.2 * dt)); if (cut0) a.cl = a.rs = 0;
        if (can && a.cl < .3) a.cs = hh >> 8 & 1; if (a.cl > .01) blend(o1, POSE.call, a.cl * .9, a.cs ? LARM : RARM); if (a.rs > .01) { const c = A.clips.hips; sample(c, t * c.fps + a.seed * 5, false, o2); blend(o1, o2, a.rs * .95, UP); }
      }
      if (i === catchBy && !isRef && t < caught) blend(o1, POSE.catch, .95, UP);
      if (isRef && i > 0 && f.flag === i) blend(o1, POSE.flag, 1, UP); if (isRef && i === 0) { const u = t - cardT, e = ss(0, .3, u) * (1 - ss(1.5, 1.9, u)); card.visible = e > .3; if (e > 0) blend(o1, POSE.card, e, UP); }
      if (A0 && A0.k === 'kick' && A0.dir != null && A0.type !== 'throw' && A0.type !== 'gkthrow' && A0.type !== 'head') { // destek ayağı: vuruş anında top tam ayağın ucunda olsun
        if (!A0.o || t < A0.t) { filt(get, A0.t, w, tmpB); const q = A0.left ? 1 : -1, dx = A0.bx - tmpB[0] - Math.sin(A0.dir) * .44 - q * Math.cos(A0.dir) * .26, dz = A0.by - tmpB[1] - Math.cos(A0.dir) * .44 + q * Math.sin(A0.dir) * .26, L = Math.max(1, Math.hypot(dx, dz) / 1.7); A0.o = [dx / L, dz / L]; }
        const u = t - A0.t, e = ss(-.45, -.04, u) * (1 - ss(.08, .75, u)); ox = A0.o[0] * e; oz = A0.o[1] * e; }
      { const l = Math.max(1, Math.hypot(TX, TZ) / .5); ox += TX / l; oz += TZ / l; } // dokunuşta gövde topa uzanır
      // eller rahat: parmaklar hafif kıvrık; gövde dönüşe önden girer
      { const free = !(a.gk && A0 && A0.k === 'dive'); for (const b of HANDS) { const j = b * 4, w = Math.abs(o1[j + 3]), an = 2 * Math.acos(Math.min(1, w)), k = an > .01 ? Math.min(.45, .3 / an) : 0; for (let q = 0; q < 3; q++) o1[j + q] *= (o1[j + 3] < 0 ? -1 : 1) * k; o1[j + 3] = 1 - (1 - w) * k * k; qn(o1, j); /* bilek kolun devamı gibi durur */ const n = j + 4; o1[n] = o1[n + 1] = o1[n + 2] = 0; o1[n + 3] = 1; if (free) { yadd(o1, b < 12 ? 'LeftHandFinger1' : 'RightHandFinger1', (b < 12 ? -1 : 1) * (a.fist > t ? .95 : FC)); } } } yadd(o1, 'Spine', clamp(a.w * .035, -.22, .22));
      if (don) yadd(o1, 'Hips', don); const flat = !A0 || A0.k === 'kick' || A0.k === 'stumble' || A0.k === 'blok' || (A0.k === 'kurtar' && !airy); if (flat) { const cs = Math.cos(a.yaw), sn = Math.sin(a.yaw), lx = a.lx * cs - a.lz * sn, lz = a.lx * sn + a.lz * cs, l = Math.hypot(lx, lz); if (l > .004) { const an = Math.min(.24, l * .5), S0 = Math.sin(an / 2) / l; Q1[0] = lz * S0; Q1[1] = 0; Q1[2] = -lx * S0; Q1[3] = Math.cos(an / 2); mulQ(Q2, 0, Q1, 0, o1, 0); for (let k = 0; k < 4; k++) o1[k] = Q2[k]; rotV(V4, Q1, 0, o1[96], o1[97], o1[98]); o1[96] = V4[0]; o1[97] = V4[1]; o1[98] = V4[2]; } }
      // eylemsizlikli geçiş: hareket türü değişince eski poz farkı yumuşakça söner, sıçrama olmaz
      { const key = (A0 ? A0.k + A0.id : '') + '|' + a.mode + '|' + (isRef ? 0 : f.off[i]) + (celebrate && !isRef && t > celebrate.t ? 'c' : '') + (i === catchBy && t < caught ? 'k' : ''); if (cut0) { a.it = 9; a.key = key; } else if (key !== a.key) { a.key = key; a.it = 0; for (let b = 0; b < 96; b += 4) { const j = b; T4[0] = -o1[j]; T4[1] = -o1[j + 1]; T4[2] = -o1[j + 2]; T4[3] = o1[j + 3]; Q2.set(T4); mulQ(a.inr, j, a.last, j, Q2, 0); if (a.inr[j + 3] < 0) for (let k = 0; k < 4; k++) a.inr[j + k] *= -1; } for (let k = 96; k < 99; k++) a.inr[k] = a.last[k] - o1[k]; }
        a.it += dt; const T0 = .3; if (a.it < T0) { const e = 1 - ss(0, T0, a.it); for (let b = 0; b < 96; b += 4) { Q1[0] = a.inr[b] * e; Q1[1] = a.inr[b + 1] * e; Q1[2] = a.inr[b + 2] * e; Q1[3] = 1 + (a.inr[b + 3] - 1) * e; qn(Q1, 0); mulQ(Q2, 0, Q1, 0, o1, b); for (let k = 0; k < 4; k++) o1[b + k] = Q2[k]; } for (let k = 96; k < 99; k++) o1[k] += a.inr[k] * e; } a.last.set(o1); }
      bakis(a, i, t, dt, isRef, { A0, TO, TR, bak, head, v, mv, near, x, z, f, gk, sevinc: celebrate && t > celebrate.t }, o1);
      if (A0 && A0.k === 'kick' && A0.type === 'head') { // alın topun gerçek yerine gelir: son pozdaki baş konumundan geriye hesaplanır
        fk(o1); const sc = a.sc || 1, h = BI.Head * 3, c = Math.cos(a.yaw), n = Math.sin(a.yaw), hx = (FP[h] * c + FP[h + 2] * n) * sc, hz = (-FP[h] * n + FP[h + 2] * c) * sc; if (!A0.p0 || t < A0.t) { /* oyuncu koşarken yer her karede yenilenir */ filt(get, A0.t, w, tmpB); A0.p0 = [A0.bx - tmpB[0], A0.by - tmpB[1]]; } const dx = A0.p0[0] - hx - n * .15, dz = A0.p0[1] - hz - c * .15, L = Math.max(1, Math.hypot(dx, dz) / 1.1), u = t - A0.t, e = ss(-.48, -.03, u) * (1 - ss(.1, .75, u)); ox = dx / L * e; oz = dz / L * e; }
      // yere temas: en alçak gövde noktası çime oturur; ne gömülür ne havada asılı kalır
      if (A0 && (A0.k === 'slide' || A0.k === 'fall' || A0.k === 'dive' || airy)) { fk(o1); let m = -lowest(tilt) * (a.sc || 1); const uu = t - A0.t, tr0 = A0.k === 'slide' ? ss(-.1, .1, uu) * (1 - ss(1.0, 1.25, uu)) : A0.k === 'fall' ? ss(.4, .56, uu) * (1 - ss(1.6, 1.88, uu)) : 0; if (tr0 > 0) m = lerp(m, -lowest(tilt, true) * (a.sc || 1), tr0); if (A0.k === 'dive') lift = Math.max(lift, m); else lift += m; }
      if (a.bz > 0) { fk(o1); lift += -lowest(0) * (a.sc || 1) * a.bz; }
      if (A0 && A0.k === 'kick' && A0.type === 'head' && A0.z) { const u = t - A0.t, e = ss(-.22, -.02, u) * (1 - ss(.03, .26, u)); if (e > 0) { fk(o1); lift += clamp(A0.z - .20 - (FP[BI.Head * 3 + 1] * (a.sc || 1) + lift), -.28, .28) * e; } } // alın topun yüksekliğine gelir
      if (!cut0 && dt > 0 && a.lf > .04 && Math.abs(tilt) < .1 && Math.abs(a.tilt) < .1) { const v0 = Math.min(a.lv, 0), en = a.lf + v0 * dt - 4.905 * dt * dt; if (lift < en - .004) { lift = en; a.lv = v0 - 9.81 * dt; a.lf = lift; } else { a.lv = clamp((lift - a.lf) / dt, -8, 5); a.lf = lift; } } else if (dt > 0) { a.lv = cut0 || a.lf == null ? 0 : clamp((lift - a.lf) / dt, -8, 5); a.lf = lift; } // yerçekiminden hızlı inilmez
      a.tilt = tilt; const cs = Math.cos(a.yaw), sn = Math.sin(a.yaw), vis = isRef || f.off[i] !== 1, P0 = a.sep || (a.sep = [0, 0]); let qx = 0, qz = 0; // gövdeler iç içe geçmez: yakın iki oyuncu omuz mesafesine yumuşakça ayrılır
      if (vis && flat) for (const q of ALL) { if (q === a || !q.g.visible || (!isRef && f.off[i] === 3 && f.off[q.ix] === 3)) continue; const dx = x - q.x, dz = z - q.z, d2 = dx * dx + dz * dz; if (d2 < .81 && d2 > 1e-6 && Math.abs(q.tilt) < .1) { const l = Math.sqrt(d2), m = (.9 - l) * .5 / l; qx += dx * m; qz += dz * m; } }
      { const k = 1 - Math.exp(-10 * dt), h = (!isRef && f.off[i] === 3) || (A0 && A0.k === 'kick' && A0.type === 'head') ? 0 : A0 && A0.k === 'kick' ? .35 : 1; P0[0] += (clamp(qx, -.4, .4) * h - P0[0]) * k; P0[1] += (clamp(qz, -.4, .4) * h - P0[1]) * k; }
      const gx = x + sx * cs + ox + P0[0], gz = z - sx * sn + oz + P0[1]; a.g.position.set(gx, lift, gz); a.x = x; a.z = z; show(a, vis);
      if (vis) {
        const sc = a.sc || 1; fk(o1);
        // yerdeyken eller çime dayanır, uzuvlar toprağa girmez
        if (A0 && (A0.k === 'fall' || A0.k === 'slide')) { const u = t - A0.t, F = A0.k === 'fall', wh = F ? Math.max(ss(.3, .52, u) * (1 - ss(.85, 1.1, u)), ss(1.62, 1.85, u) * (1 - ss(1.98, 2.2, u))) : ss(-.02, .16, u) * (1 - ss(.95, 1.2, u));
          for (const [sh, q] of [[7, 1], [16, -1]]) { const e = (sh + 2) * 3, S3 = sh * 3, k = F ? wh : q < 0 ? wh : 0, gy0 = (.045 - lift) / sc, tx = FP[S3] + q * .13, tz = FP[S3 + 2] + (F ? .16 : -.16); if (k > .01) reach(o1, sh, lerp(FP[e], tx, k), lerp(FP[e + 1], gy0, k), lerp(FP[e + 2], tz, k)); else if (FP[e + 1] < gy0) reach(o1, sh, FP[e], gy0, FP[e + 2]); }
          for (const lg of [11, 20]) { const e = (lg + 2) * 3, gy1 = (.075 - lift) / sc; if (FP[e + 1] < gy1) reach(o1, lg, FP[e], gy1, FP[e + 2]); } fk(o1); }
        // ayak kilidi: parmak ucu yere değdiği sürece dünyada aynı noktada kalır
        const kickLeg = A0 && A0.k === 'kick' && A0.type !== 'throw' && A0.type !== 'gkthrow' && A0.type !== 'head' ? (A0.left ? 0 : 1) : -1, ku = A0 ? t - A0.t : 0, kw = kickLeg < 0 ? 0 : ss(-.1, -.008, ku) * (1 - ss(.025, .13, ku));
        let tl = -1, tw = 0; if (!TO && A0 && A0.k === 'kurtar' && A0.tur === 'ayak') TO = A0.top || (A0.top = { id: 'k' + A0.id, t: A0.t + A0.at, bx: A0.sx, by: A0.sy, z: Math.min(A0.z, .4), tur: 'ayak' }); if (!TO && TR) TO = TR; if (TO && TO.z > .42) TO = null; if (TO && (kickLeg < 0 || ku < -.2 || ku > .3)) { if (a.tid !== TO.id) { a.tid = TO.id; const dx = TO.bx - W / 2 - gx, dz = TO.by - H / 2 - gz, yn = dx * cs - dz * sn; a.tl = a.dkid === TO.id ? a.dbac : TO.tur === 'dis' && Math.abs(yn) > .05 ? (yn > 0 ? 0 : 1) : Math.abs(yn) > .14 ? (yn > 0 ? 0 : 1) : FP[13 * 3 + 2] > FP[22 * 3 + 2] ? 0 : 1; } const u = t - TO.t; tl = a.tl; tw = ss(-.2, -.02, u) * (1 - ss(.02, .15, u)); }
        // ADIM SİSTEMİ: basan ayak dünyada sabitlenir, gövde üstünden geçer; salınan ayak havada yetişir. Yerinde dururken fark büyüyünce küçük bir adım atılır, ayak asla sürünmez.
        const AY = a.ay || (a.ay = [{}, {}]), gw = a.cizel, saf = flat && !don && lift < .02 && Math.abs(tilt) < .05 && (!A0 || (A0.k === 'kick' && (ku < -.4 || ku > .6)) || A0.k === 'stumble'), dur = v < .3; let dus = 0, taban = .02;
        for (let s = 0; s < 2; s++) { const an = s ? 22 : 13, to = s ? 23 : 14, F = a.ft[s], O = a.ft[1 - s], R = AY[s], wm = [Math.sin(a.wd || 0), Math.cos(a.wd || 0)], ac = saf && a.ws > 1.02 ? (a.ws - 1) * ((FP[an * 3] - FP[an * 3 - 6]) * wm[0] + (FP[an * 3 + 2] - FP[an * 3 - 4]) * wm[1]) : 0, px = (FP[to * 3] + ac * wm[0]) * sc, py = FP[to * 3 + 1] * sc + lift, pz = (FP[to * 3 + 2] + ac * wm[1]) * sc, wx = gx + px * cs + pz * sn, wz = gz - px * sn + pz * cs, w = s === kickLeg && kw > 0 ? kw : s === tl ? tw : 0;
          const wv = F.px == null || dt <= 0 ? 0 : Math.hypot(wx - F.px, wz - F.pz) / dt; if (dt > 0) { F.px = wx; F.pz = wz; } F.wv = (F.wv || 0) + (Math.min(wv, 14) - (F.wv || 0)) * .5;
          const alt = Math.min(py - .016, FP[an * 3 + 1] * sc + lift - .078), vurac = s === kickLeg && ku > -.34 && ku < .45; let bas = false, ky = 0;
          if (!vurac && w < .02 && flat && !don && lift < .02 && Math.abs(tilt) < .05) { if (saf) { if (dur) { bas = true; ky = 1; } else { bas = yerde(gw, s, a.ph); const d1 = modf(gw.td[s] - a.ph), d2 = modf(a.ph - gw.to[s]); const e1 = Math.max(0, 1 - d1 / .05), e2 = Math.max(0, 1 - d2 / .05); ky = bas ? 1 : Math.max(e1 * e1 * .7, e2 * e2 * .6); } } else { bas = (F.on || F.wv < Math.max(1.1, v * .42)) && alt < (F.on ? .056 : .042); ky = bas ? 1 : 0; } }
          F.ky = saf && !dur ? ky : (F.ky || 0) + clamp(ky - (F.ky || 0), -dt * 16, dt * 24); if (cut0) { F.ky = ky; F.on = false; F.st = 0; F.ox = F.oz = F.dl = 0; }
          let zip = 0; if (F.st > 0) { F.st += dt / F.sd; if (F.st >= 1) { F.st = 0; F.ox = F.oz = F.dl = 0; } else { const k = 1 - ss(0, 1, F.st); F.ox = F.sx * k; F.oz = F.sz * k; F.dl = F.sl * k; zip = Math.sin(Math.PI * F.st) * (.035 + .16 * Math.min(.35, Math.hypot(F.sx, F.sz))); } }
          const adimAt = sd => { F.on = false; F.st = 1e-4; F.sd = sd; F.sx = F.ox; F.sz = F.oz; F.sl = F.dl || 0; };
          if (!F.st) { if (bas) { if (!F.on) { F.on = true; F.x = wx + F.ox; F.z = wz + F.oz; F.yaw = a.yaw + (F.dl || 0); F.nx = px; F.nz = pz; F.gx = gx; F.gz = gz; F.t0 = t; }
              F.ox = F.x - wx; F.oz = F.z - wz; let q = F.yaw - a.yaw; q = Math.atan2(Math.sin(q), Math.cos(q)); F.dl = clamp(q, -.6, .6); const L = Math.hypot(F.ox, F.oz), yan = O.st > 0; if (saf && dur ? !yan && (L > .12 || Math.abs(q) > .5) && L + Math.abs(q) * .25 >= Math.hypot(O.ox || 0, O.oz || 0) : L > .5) adimAt(dur ? .27 : .17); }
            else { if (F.on) { F.on = false; if (saf && !dur && t - F.t0 > .05) { const yol = Math.hypot(gx - F.gx, gz - F.gz), geri = Math.hypot(px - F.nx, pz - F.nz); if (yol > .15 && geri > .05) a.gc = clamp((a.gc || 1) * lerp(1, geri / yol, .35), .45, 1.35); } } const k = Math.exp(-13 * dt); F.ox *= k; F.oz *= k; F.dl = (F.dl || 0) * k; } }
          const dl = F.dl || 0, rx = FP[to * 3] - FP[an * 3], rz = FP[to * 3 + 2] - FP[an * 3 + 2], cd = Math.cos(dl), sd = Math.sin(dl), sal = !bas && !F.st && flat && v > .3 && w < .02 && (saf || F.wv > .7) ? 1 : 0; let dy = -alt * F.ky * (F.st ? 0 : 1) + zip; { const mn = saf && !dur ? sal * (.02 + (.02 + .045 * ((a.ws || 1) - 1)) * (1 - F.ky)) : lerp(0, .034, sal * (1 - F.ky)); if (flat && alt + dy < mn) dy = mn - alt; } dy = clamp(dy, -.14, .3);
          R.w = w; R.vur = s === kickLeg && kw > 0; R.dl = dl; R.x = FP[an * 3] + ac * wm[0] + (F.ox * cs - F.oz * sn) / sc + rx - (rx * cd + rz * sd); R.y = FP[an * 3 + 1] + dy / sc; R.z = FP[an * 3 + 2] + ac * wm[1] + (F.ox * sn + F.oz * cs) / sc + rz - (rz * cd - rx * sd);
          { const hp = (an - 2) * 3, kp = hp + 3, ap = an * 3, lm = (Math.hypot(FP[kp] - FP[hp], FP[kp + 1] - FP[hp + 1], FP[kp + 2] - FP[hp + 2]) + Math.hypot(FP[ap] - FP[kp], FP[ap + 1] - FP[kp + 1], FP[ap + 2] - FP[kp + 2])) * .988, yy = Math.hypot(R.x - FP[hp], R.z - FP[hp + 2]), izin = yy < lm ? Math.sqrt(lm * lm - yy * yy) : 0, gerek = FP[hp + 1] - R.y - izin; if (F.on && gerek > 0) dus = Math.max(dus, gerek); if (F.on && gerek > .13) adimAt(.16); } }
        // bacak yetişmiyorsa kalça alçalır (diz kırılır), ayak sürüklenmez
        a.dus = (a.dus || 0) + (Math.min(dus, .13) - (a.dus || 0)) * (1 - Math.exp(-(dus > (a.dus || 0) ? 38 : 9) * dt)); if (cut0) a.dus = dus; if (a.dus > .001) { o1[97] -= a.dus; fk(o1); }
        for (let s = 0; s < 2; s++) { const an = s ? 22 : 13, R = AY[s], w = R.w, vur = R.vur; let ax1 = R.x, ay1 = R.y, az1 = R.z; if (Math.abs(R.dl) > .002) { Q1[0] = Q1[2] = 0; Q1[1] = Math.sin(R.dl / 2); Q1[3] = Math.cos(R.dl / 2); mulQ(Q2, 0, Q1, 0, FQ, an * 4); FQ.set(Q2, an * 4); }
          if (w > 0) { const E = vur ? A0 : TO, D0 = A0 ? A0.dir : 0, ar = A0 && A0.z > .25 ? .15 : A0 && A0.type === 'shot' ? .19 : .175, h0 = vur ? null : TEMAS(E.bx - W / 2 - gx, E.by - H / 2 - gz, a.yaw), bx = vur ? E.bx - W / 2 - Math.sin(D0) * ar - gx : h0[0], bz = vur ? E.by - H / 2 - Math.cos(D0) * ar - gz : h0[1], lx = (bx * cs - bz * sn) / sc, lz = (bx * sn + bz * cs) / sc, R = Math.hypot(lx - ax1, lz - az1), g = w * (1 - ss(.85, 1.25, R)); ax1 = lerp(ax1, lx, g); az1 = lerp(az1, lz, g); ay1 = lerp(ay1, (E.z > .08 ? Math.max(.13, Math.min(E.z + .04, .9)) : .13) / sc, g); }
          if (Math.abs(ax1 - FP[an * 3]) + Math.abs(az1 - FP[an * 3 + 2]) + Math.abs(ay1 - FP[an * 3 + 1]) > .0015 || Math.abs(R.dl) > .002) reach(o1, an - 2, ax1, ay1, az1); }
        if (a.rs > .02 && !isRef) for (const [sh, q, hp] of [[7, 1, 11], [16, -1, 20]]) { const e = (sh + 2) * 3, k = a.rs; reach(o1, sh, lerp(FP[e], FP[hp * 3] + q * .1, k), lerp(FP[e + 1], FP[hp * 3 + 1] + .1, k), lerp(FP[e + 2], FP[hp * 3 + 2] - .005, k)); }
        if (a.cl > .02 && !isRef) { const sh = a.cs ? 7 : 16, q = a.cs ? 1 : -1, e = (sh + 2) * 3, S3 = sh * 3, wv = Math.sin(t * 7 + a.seed) * .05, hj = (sh + 2) * 4, h0 = o1[hj], h1 = o1[hj + 1], h2 = o1[hj + 2], h3 = o1[hj + 3]; reach(o1, sh, lerp(FP[e], FP[S3] + q * (.2 + wv), a.cl), lerp(FP[e + 1], FP[S3 + 1] + .44, a.cl), lerp(FP[e + 2], FP[S3 + 2] + .13, a.cl)); o1[hj] = h0; o1[hj + 1] = h1; o1[hj + 2] = h2; o1[hj + 3] = h3; /* el kolla birlikte döner */ }
        if (a.bj > .02 && !isRef) { // eller kasık önünde üst üste; bazı oyuncular bir koluyla göğsünü korur
          const q = hash('b' + i + o.players[i].name), us = q & 1 ? 1 : -1, gog = q % 4 === 0, mx = (FP[33] + FP[60]) / 2, my = (FP[34] + FP[61]) / 2, mz = (FP[35] + FP[62]) / 2;
          for (const [sh, y] of [[7, 1], [16, -1]]) { const e = (sh + 2) * 3, S3 = sh * 3, hj = (sh + 2) * 4, h0 = o1[hj], h1 = o1[hj + 1], h2 = o1[hj + 2], h3 = o1[hj + 3], ust = y === us, k = a.bj; if (gog && ust) reach(o1, sh, lerp(FP[e], mx - y * .03, k), lerp(FP[e + 1], FP[S3 + 1] - .16, k), lerp(FP[e + 2], FP[S3 + 2] + .24, k)); else reach(o1, sh, lerp(FP[e], mx + y * .055, k), lerp(FP[e + 1], my + (ust ? .045 : .015), k), lerp(FP[e + 2], mz + (ust ? .205 : .165), k)); o1[hj] = h0; o1[hj + 1] = h1; o1[hj + 2] = h2; o1[hj + 3] = h3; } }
        // eller topa: uzanışta, topu tutarken ve taç atışında
        { const hold = !isRef && ((i === catchBy && t < caught) || (a.gb > .4 && f.gm !== 'birak' && !(A0 && A0.k === 'kick'))), tk1 = A0 && A0.type === 'gkthrow' && ku < .02, tr0 = tk1 || A0 && A0.k === 'kick' && A0.type === 'throw' && ku < .03, dv = A0 && ((A0.k === 'dive' && ku > A0.at - .05) || (A0.k === 'kurtar' && A0.tur !== 'ayak' && ku > A0.at - .16 && ku < A0.at + .1)); let g = 0; if (hold || tr0 || dv) { const d = Math.hypot(B.x - gx, B.y - lift - (dv && A0.k === 'dive' ? .6 : 1.2), B.z - gz); g = hold || (tk1 && ku > -.4) ? 1 : 1 - ss(1.1, 1.9, d); if (dv && ku > A0.at + (A0.dur || 0) + .5 && !hold) g = 0; } a.hw += (g - a.hw) * (1 - Math.exp(-(dv ? 22 : 12) * dt)); if (cut0) a.hw = g;
          if (a.hw > .01) { ax.set(B.x - gx, B.y - lift, B.z - gz); const ct = Math.cos(tilt), st = Math.sin(tilt), X = ax.x * cs - ax.z * sn, Z = (ax.x * sn + ax.z * cs) / sc, lx = (X * ct + ax.y * st) / sc, ly = (-X * st + ax.y * ct) / sc; for (const [sh, q] of tk1 ? [[16, -1]] : [[7, 1], [16, -1]]) { const tx = lx + q * (tk1 ? .02 : .1), dx = tx - FP[sh * 3], dy = ly - FP[sh * 3 + 1], dz = Z - FP[sh * 3 + 2], L = Math.hypot(dx, dy, dz) || 1, m = Math.max(.1, L - .13) / L, e = (sh + 2) * 3; reach(o1, sh, lerp(FP[e], FP[sh * 3] + dx * m, a.hw), lerp(FP[e + 1], FP[sh * 3 + 1] + dy * m, a.hw), lerp(FP[e + 2], FP[sh * 3 + 2] + dz * m, a.hw)); } } }
        if (!reduce) clothStep(a.cloth,dt,v*Math.sin(mv),v*Math.cos(mv),a.yaw,a.ph,lift,wet,cut0);
        apply(a);
      } else { a.cloth.ready=false; a.ft[0].on = a.ft[1].on = false; }
    }
    const KRL = new Float32Array(NB); A.hdr.mirror.forEach((m, i) => { KRL[i] = KICKRUN[m]; });
    const eadd = (q, b, r) => { const j = BI[b] * 4, s = Math.sin(r / 2), c = Math.cos(r / 2), x = q[j], y = q[j + 1], z = q[j + 2], w = q[j + 3]; q[j] = s * w + c * x; q[j + 1] = c * y - s * z; q[j + 2] = c * z + s * y; q[j + 3] = c * w - s * x; };
    const yadd = (q, b, r) => { const j = BI[b] * 4, s = Math.sin(r / 2), c = Math.cos(r / 2), x = q[j], y = q[j + 1], z = q[j + 2], w = q[j + 3]; q[j] = c * x + s * z; q[j + 1] = c * y + s * w; q[j + 2] = c * z - s * x; q[j + 3] = c * w - s * y; };
    let cut0 = true;

    /* ---------- kamera ---------- */
    let asp = 1.6, vw = 1, vh = 1;
    const fovFor = w => clamp(2 * Math.atan(Math.tan(w * D2R / 2) / asp) / D2R, 8, 62); // yatay açıdan dikey açı
    // kritik sönümlü yay: kamera hızlanıp yavaşlarken de kesintisiz
    const cpV = V(0, 0, 0), lkV = V(0, 0, 0); let fvV = 0; const spring = (p, vel, to, om, dt) => { const ex = Math.exp(-om * dt); for (const c of ['x', 'y', 'z']) { const d0 = p[c] - to[c], m = (vel[c] + om * d0) * dt; vel[c] = (vel[c] - om * m) * ex; p[c] = to[c] + (d0 + m) * ex; } };
    // oyun durunca (taç, aut, korner, ofsayt) ve gol sevincinin sonunda kısa tribün planı
    function tribunPlani(t, f) {
      const Z = tribun, P = Z.plan, olu = f.st === 'THROWIN' || f.st === 'GOALKICK' || f.st === 'CORNER' || f.st === 'OFFSIDE'; if (reduce) return false; if (P && P.t > t + .1) Z.plan = null;
      if (Z.st !== f.st) { Z.st = f.st; Z.sT = t; Z.bak = 0; } const yakin = ev.some(e => e.k === 'kick' && e.t > t - .3), son = buf[buf.length - 1];
      if (P && t < P.t + P.d) { if (P.gol ? true : olu && !yakin && son.st === f.st) return true; P.d = 0; }
      if (olu && !Z.bak && !yakin && t - Z.sT > .55) { Z.bak = 1; if (t - (Z.sonP == null ? -30 : Z.sonP) > 28) { tribunKes(t, Math.random() < .2, 2.3, 0); return true; } }
      return false; }
    function tribunKes(t, dep, d, gol) { const Z = tribun, T1 = U.t.value; Z.sonP = t; Z.plan = { t, d, dep, gol, x: -16 + Math.random() * 30, yon: Math.random() < .5 ? 1 : -1 }; if (!gol) { Z.ev = !dep; if (T1 >= Z.k1 || T1 < Z.k0) Z.k0 = T1; Z.k1 = Math.max(Z.k1, T1 + 6); U[dep ? 'tezA' : 'tez'].value = 1; if (!dep && Math.random() < .5) { Z.m0 = Math.min(Z.m0, T1 - 1); Z.m1 = Math.max(Z.m1, T1 + 12); U.flare.value = Math.max(U.flare.value, .85); } } }
    function camera(t, dt) {
      const f = buf[idxAt(t)], now = t; let pos = null, tgt = null, fov = 24, k = 3.2, hard = cut; const sm = asp < 1.15 ? .8 : 1;
      const dirX = B.x >= 0 ? 1 : -1;
      if (replay) { const g = replay.g, ph = replay.cam; if (ph === 0) { pos = V(g * 60.5, 3.4, replay.z > 0 ? 9 : -9); tgt = V(lerp(B.x, g * 50, .25), Math.max(.9, B.y * .8), B.z * .9); fov = fovFor(44 * sm); } else { pos = V(g * 38, 1.5, replay.z > 0 ? 38.5 : -36.8); tgt = V(B.x, 1.1 + B.y * .5, B.z); fov = fovFor(27 * sm); } k = 9; }
      else if (celebrate && t > celebrate.t + .75 && t < celebrate.t + 3.5) { const a = act[celebrate.who[0]], u = t - celebrate.t, an = celebrate.a0 + u * .13; tgt = V(a.g.position.x, 1.25, a.g.position.z); pos = V(tgt.x + Math.sin(an) * 6.4, 1.55 + u * .12, tgt.z + Math.cos(an) * 6.4); fov = fovFor(40 * sm); k = 5; if (!celebrate.on) { celebrate.on = hard = true; } }
      else if (view === 'tv' && tribunPlani(t, f)) { const P = tribun.plan, u = t - P.t, g = P.dep; if (g) { pos = V(29 + u * .5, 6.4, -15 - u * .3); tgt = V(51, 6.6, -37); } else { pos = V(P.x + u * .7 * P.yon, 6.2, -25.5); tgt = V(P.x + u * .5 * P.yon, 6.9, -48); } fov = fovFor(37 * sm); k = 8; if (!P.on) P.on = hard = true; mode = 'trb'; }
      else if (view === 'taktik') { tgt = V(focus.x * .55, 0, focus.z * .2 + 2); pos = V(focus.x * .55, 68, 46); fov = fovFor(58 * sm); k = 2; }
      else if (view === 'kenar') { tgt = V(focus.x, 1.0, focus.z); pos = V(clamp(focus.x * .8, -44, 44), 2.2, 39.6); fov = fovFor(clamp(1500 / (Math.abs(focus.z - 39.6) + 14), 30, 52) * sm); k = 4; }
      else if (view === 'kale') { const g = f.dir || dirX; pos = V(g * 66, 9.5, focus.z * .25); tgt = V(lerp(focus.x, g * 40, .35), .5, focus.z * .8); fov = fovFor(44 * sm); k = 3; }
      else if ((f.st === 'PENALTY' || (f.st === 'FREEKICK' && Math.abs(B.x) > 22)) && (spT = t) || (mode === 'sp' && t - spT < 1.5)) { if (t > spT) { pos = V(cp.x, cp.y, cp.z); tgt = V(B.x, .8 + B.y * .5, B.z); fov = fovFor(42 * sm); k = 4; } else { const g = B.x >= 0 ? 1 : -1, dx = g * 52.5 - B.x, dz = -B.z, L = Math.hypot(dx, dz) || 1; pos = V(B.x - dx / L * 10.5, 3.1, B.z - dz / L * 10.5 + 1.6); tgt = V(lerp(B.x, g * 52.5, .6), 1.2, lerp(B.z, 0, .6)); fov = fovFor(42 * sm); k = 4; if (mode !== 'sp') hard = true; mode = 'sp'; } }
      if (!pos) { if (mode === 'sp' || mode === 'trb') hard = true; mode = 'tv'; const ax2 = Math.abs(focus.x), box = ss(24, 44, ax2); // pas yönüne bakış payı, merkezde ölü bölge, uzun topta genişleme, ceza alanında top + kaleci birlikte
        let on = 0, uz = 0; for (const e of ev) if (e.k === 'kick' && e.tx != null && t > e.t - .1 && t < e.t + 2) { const L = Math.hypot(e.tx - e.bx, e.ty - e.by), g = ss(12, 34, L) * (1 - ss(1.2, 2, t - e.t)) * ss(-.1, .35, t - e.t); on = (e.tx - W / 2 - focus.x) * .34 * g; uz = g; }
        const hx = clamp(focus.x + on + dirX * box * 2.2, -46, 46); if (kX == null || hard || t < 6) kX = hx; const fk = hx - kX, olu = 1.6; if (Math.abs(fk) > olu) kX += fk - Math.sign(fk) * olu; tgt = V(kX, .6 + Math.min(3, B.y * .16), focus.z * .62 - 1.5); pos = V(tgt.x * .80, 17.6, 61); fov = fovFor((lerp(28, 25, box) + 4.5 * uz + Math.min(2.5, B.y * .2)) * sm * (vw < 560 ? .84 : 1)); const it = t < 5.2 && !reduce ? 1 - ss(2.6, 5.2, t) : 0; if (it) { const g = clamp(t / 4, 0, 1); pos.lerp(V(-26 + g * 20, 8.5 + g * 3, 20 + g * 7), it); tgt.lerp(V(-5 + g * 5, 9.5, -46), it); fov = lerp(fov, fovFor(74 * sm), it); k = 30; } }
      if (celebrate && !replay && view === 'tv' && !reduce && t >= celebrate.t + 3.5 && !celebrate.trb) { celebrate.trb = 1; tribunKes(t, celebrate.side !== 'h', 1.75, 1); }
      if (replay) mode = 'rep';
      if (celebrate && celebrate.on && t >= celebrate.t + 5.2) { celebrate = null; hard = true; }
      if (view !== lastV) { hard = true; lastV = view; }
      if (hard) { cp.copy(pos); look.copy(tgt); cpV.set(0, 0, 0); lkV.set(0, 0, 0); fvV = 0; cam.fov = fov; } else { spring(cp, cpV, pos, k * 1.7, dt); spring(look, lkV, tgt, k * 2, dt); const om = 4.4, d0 = cam.fov - fov, m = (fvV + om * d0) * dt, ex = Math.exp(-om * dt); fvV = (fvV - om * m) * ex; cam.fov = fov + (d0 + m) * ex; } const wob = reduce ? 0 : .012; cam.position.set(cp.x + Math.sin(U.t.value * .7) * wob * 3, cp.y + Math.sin(U.t.value * .9 + 1) * wob * 2, cp.z); cam.lookAt(look.x + Math.sin(U.t.value * 1.1) * wob * 4, look.y + Math.cos(U.t.value * 1.3) * wob * 3, look.z); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); cut = false;
      const cx = clamp(look.x, -40, 40), cz = clamp(look.z, -26, 26), cr = mode === 'tv' && view === 'tv' || view === 'taktik' ? 34 : 24, sc = sun.shadow.camera, tq = cr * 2 / sun.shadow.mapSize.x; sun.target.position.set(Math.round(cx / tq) * tq, 0, Math.round(cz / tq) * tq); sun.position.copy(sun.target.position).addScaledVector(sunD, 80); if (sc.right !== cr) { sc.left = -cr; sc.right = cr; sc.top = cr; sc.bottom = -cr; sc.near = 20; sc.far = 140; sc.updateProjectionMatrix(); }
      { const C0 = cam.position; blades.visible = C0.y < 4.5; if (blades.visible) { const d = cam.getWorldDirection(V(0, 0, 0)); d.y = 0; d.normalize(); const e = HI ? 5.5 : 3.4; bladeU.c.value.set(C0.x + d.x * e, 0, C0.z + d.z * e); blades.geometry.instanceCount = BN * [1, .8, .5, .3][Math.min(3, lvl)] | 0; } } if (rain) { rain.material.uniforms.px.value = 2 * Math.tan(cam.fov * D2R / 2) / (vh * dpr * LAD[lvl].s); const d = cam.getWorldDirection(V(0, 0, 0)), g = d.y < -.05 ? Math.min(60, cam.position.y / -d.y) : 24; rain.material.uniforms.c.value.set(cam.position.x + d.x * g * .8, 0, cam.position.z + d.z * g * .8); }
    }
    let mode = 'tv', lastV = view, spT = -9, kX = null; const mI = new THREE.Matrix4(), ob = new THREE.Object3D();
    function shadows() { let k = 0; ALL.forEach(a => { const p = a.g.position, v = a.g.visible, h = 1 / (1 + p.y * 1.5); if (night) for (let i = 0; i < 4; i++) { const an = [.62, 2.45, 3.8, 5.6][i], l = 1.75; ob.position.set(p.x + Math.sin(an) * l * .46, .012 + i * .001, p.z + Math.cos(an) * l * .46); ob.rotation.set(0, an, 0); ob.scale.set(v ? .62 * h : 0, 1, v ? l * h : 0); ob.updateMatrix(); shM.setMatrixAt(k++, ob.matrix); } else { ob.position.set(p.x, .012, p.z); ob.rotation.set(0, 0, 0); ob.scale.set(v ? 1.0 * h : 0, 1, v ? 1.0 * h : 0); ob.updateMatrix(); shM.setMatrixAt(k++, ob.matrix); }
      // her ayağın altında dar temas gölgesi: ayak kalkınca söner
      const up = Math.abs(a.tilt) < .3 && v, sc = a.sc || 1, cs = Math.cos(a.yaw), sn = Math.sin(a.yaw); if (up) fk(a.out); for (const an of [13, 22]) { const q = an * 3, X = (FP[q] + FP[q + 3]) / 2 * sc, Z = (FP[q + 2] + FP[q + 5]) / 2 * sc, y = Math.min(FP[q + 1] - .07, FP[q + 4] - .02) * sc + p.y, e = up ? 1 - ss(.02, .24, y) : 0; ob.position.set(p.x + X * cs + Z * sn, .017, p.z - X * sn + Z * cs); ob.rotation.set(0, a.yaw + Math.atan2(FP[q + 3] - FP[q], FP[q + 5] - FP[q + 2]), 0); ob.scale.set(.27 * e, 1, .5 * e); ob.updateMatrix(); shM.setMatrixAt(k++, ob.matrix); } }); ob.position.set(B.x, .018, B.z); const s = clamp(.42 + B.y * .12, .42, .9); ob.scale.set(s, 1, s); ob.rotation.set(0, 0, 0); ob.updateMatrix(); shM.setMatrixAt(k, ob.matrix); shM.instanceMatrix.needsUpdate = true; }
    function netStep(t) { for (const s of [-1, 1]) { const n = nets[s]; if (!n.hit) continue; const u = t - n.hit.t; if (u < 0) continue; const p = n.ge.attributes.position, amp = u > 2.6 ? 0 : n.hit.v * .75 * Math.exp(-2.2 * u) * Math.cos(u * 9) * ss(0, .05, u); for (let i = 0; i < p.count; i++) { const x = n.rest[i * 3], y = n.rest[i * 3 + 1], z = n.rest[i * 3 + 2], g = Math.exp(-((z - n.hit.z) ** 2 + (y - n.hit.y) ** 2) / 2.2) * Math.min(1, Math.abs(x)) + .12 * Math.sin(z * 2.1 + u * 11) * Math.min(1, Math.abs(x)) * Math.sin(y * 1.27); p.setXYZ(i, x + s * amp * g, y, z); } p.needsUpdate = true; if (!amp) n.hit = null; } }

    /* ---------- ana kare ---------- */
    let tR = 0, trT = 0, crawl = 0, lastShot = null;
    /* akıcılık denetimi: hedef ekran hızıdır. Kaçan kare oranı yükselince bir basamak iner, uzun süre rahatsa çıkar;
       çıkınca yine takılan basamak bir süre denenmez. */
    const Q = { n: 0, miss: 0, good: 0, block: 0, wait: 40, fps: 0, acc: 0, k: 0, fast: 0, up: -1e9 };
    function setLvl(i) { i = clamp(i, 0, LAD.length - 1); if (i === lvl) return; lvl = i; if (FX) FX.ms(LAD[i].ms); resize(); Q.n = Q.miss = Q.good = 0; Q.wait = 20; }
    function pace(wall, now) {
      if (wall > .5) { Q.wait = 20; return; } Q.acc += wall; Q.k++; if (Q.acc > .5) { Q.fps = Math.round(Q.k / Q.acc); Q.acc = Q.k = 0; fpsEl.textContent = Q.fps + ' FPS'; }
      if (Q.wait-- > 0) return; const tgt = 1 / (q3 === 'sinema' ? Math.min(60, hz) : hz); if (wall < tgt * .7 && hz < 240) { if (++Q.fast > 30) { hz = hz < 90 ? 120 : hz; Q.fast = 0; } } else Q.fast = 0;
      Q.n++; if (wall > tgt * 1.4) Q.miss++; Q.sum = (Q.sum || 0) + wall; if (Q.n < 45) return; const m = Q.miss / Q.n, av = Q.sum / Q.n; Q.n = Q.miss = Q.sum = 0;
      if (m > .9 && lvl === LAD.length - 1 && hz > 30 && av > .029 && av < .037) { hz = 30; setLvl(lvl0()); return; } // düşük güç modu ekranı 30'a kilitlemiş: kaliteyi boşuna düşürme
      if (m > .22) { Q.good = 0; if (now < Q.up + 9000) Q.block = now + (Q.hold = Math.min(240000, (Q.hold || 20000) * 2)); setLvl(lvl + 1); } else if (m < .04 && ++Q.good * 45 > hz * 5 && now > Q.block && lvl > (q3 === 'akici' ? 2 : 0)) { Q.good = 0; Q.up = now; setLvl(lvl - 1); }
    }
    // her olay görüntü saatinde yalnız bir kez ve tek yerden işlenir: falso, yakalama bırakma, iz, çim, tekrar kaydı
    let sonra = [];
    function olayIsle(e, t) {
      switch (e.k) {
        case 'kick': { B.sp = e.spin || 0; if (e.p === catchBy) { caught = Math.min(caught, e.t); catchBy = -1; }
          const sut = e.eylem === 'sut' || (e.eylem === 'kafa' && e.kmh); if (sut || e.eylem === 'degaj' || e.eylem === 'orta') { hot = t + (sut ? 1.3 : .5); tr.length = 0; } if (sut) lastShot = e;
          if (e.uzuv !== 'bas' && e.uzuv !== 'el' && (e.type === 'shot' || e.v > 17)) spray(B.x, B.z, e.dir, sut ? 14 : 8, 2.6); break; }
        case 'touch': B.sp = 0; break;
        case 'catch': B.sp = 0; catchBy = e.p; caught = e.t + 6; break;
        case 'goal': { celebrate = { t: e.t, side: e.side, who: e.who, kn: (hash(o.players[e.who[0]].name) & 3) < 2, a0: Math.atan2(Math.sign(e.x - 52.5), act[e.who[0]].z > 0 ? 1.1 : -1.1) - .3 }; U.goal = { side: e.side, t: U.t.value }; confetti(Math.sign(e.x - 52.5) * 57, e.side === 'h' ? [o.home.c1, o.home.c2 || '#fff', '#fff'] : [o.away.c1, o.away.c2 || '#fff', '#fff']); U.flareT = U.t.value; if (speed <= 1 && !reduce && view !== 'taktik') pendR = { shot: lastShot, at: e.t + 4.6, g: Math.sign(e.x - 52.5), from: lastShot && e.t - lastShot.t < 4 ? Math.min(e.t - 1.6, lastShot.t - 1.1) : e.t - 2.0, to: e.t + .55, z: e.y - 34 };  break; }
        case 'net': nets[e.s].hit = { t: e.t, z: e.y - 34, y: clamp(e.z, .3, 2.2), v: e.v }; break;
        case 'slide': case 'fall': { const a = act[e.p]; if (a) spray(a.x, a.z, e.dir || a.yaw, 22, 2); break; }
        case 'dive': { const a = act[e.p]; if (a) sonra.push({ t: e.t + e.at + e.dur, f: () => spray(a.g.position.x, a.g.position.z, a.yaw, 16, 1.6) }); break; }
        case 'card': cardT = e.t; cardM.color.set(e.red ? '#e0102a' : '#f8d000'); break;
        case 'cut': cut = true; catchBy = -1; if (e.sahne) { pendR = null; celebrate = null; replay = null; hot = 0; mount.classList.remove('m3d-isrep'); $('.m3d-rep').hidden = true; $('.m3d-goal').hidden = true; } break;
      }
    }
    function render(now, lead) { // lead: son simülasyon adımından bu yana geçen süre; ekran hızı ne olursa olsun hareket kesintisiz
      if (closed || buf.length < 2) return; const wall = last ? (now - last) / 1000 : .016, dtR = Math.min(.06, wall); if ((!o.shot || o.shot.pace) && frames > 12 && wall < 2) { crawl = Math.max(0, crawl + (wall > .1 ? 1 : -1)); if (crawl > 14 && lvl < LAD.length - 1) { setLvl(LAD.length - 1); crawl = 0; }
        if (crawl > 22) { crawl = -1e9; o.onSlow && o.onSlow(); return; } pace(wall, now); } last = now; const t = Math.max(buf[0].t + .001, simT - DELAY + (lead || 0)), dt = clamp(t - tR, 0, .12); tR = t; U.t.value += dtR;
      for (const e of ev) { if (e.id <= seen || e.t > t) continue; seen = e.id; olayIsle(e, t); }
      if (sonra.length) sonra = sonra.filter(q => t < q.t || (q.f(), false));
      act.forEach((a, i) => { if (a.pend && t >= a.pend.at) { const p = a.pend; a.pend = null; Object.assign(o.players[i], p); dress(a, p); } });
      const g = U.goal, gu = g ? U.t.value - g.t : 99, ch = gu < 9 ? 1 - ss(5, 9, gu) : 0, press = ss(20, 48, Math.abs(B.x)) * .16; U.cheerH.value += ((g && g.side === 'h' ? ch : 0) + press + .05 - U.cheerH.value) * Math.min(1, dtR * 3); U.cheerA.value += ((g && g.side === 'a' ? ch : 0) + press * .7 + .05 - U.cheerA.value) * Math.min(1, dtR * 3); ledT.offset.x = (ledT.offset.x + dtR * .012) % 1;
      if (pendR && t >= pendR.at) { pendQ = pendR.shot; replay = { g: pendR.g, z: pendR.z, t: pendR.from, from: pendR.from, to: pendR.to, cam: 0 }; pendR = null; celebrate = null; cf.visible = false; mount.classList.add('m3d-isrep'); wipe(); cut = true; const rp = $('.m3d-rep'); rp.hidden = false; rp.querySelector('p').innerHTML = pendQ ? `<span><b>${pendQ.kmh}</b> ${T('km/sa', 'km/h')}</span><span><b>${pendQ.m}</b> m</span>` : ''; $('.m3d-goal').hidden = true; }
      if (replay) { replay.t += dtR * (replay.t > replay.to - 1.15 ? .42 : .8); if (replay.t >= replay.to || speed > 1) { replay = null; cut = true; cut0 = true; mount.classList.remove('m3d-isrep'); wipe(); $('.m3d-rep').hidden = true; } else playRec(replay.t); }
      if (!replay) {
        const f = buf[idxAt(t)], r = raw(0, t); let bx = r[0] - W / 2, bz = r[1] - H / 2, by = r[2] + .112;
        if (f.ctl) { filt(q => [q.b[0], q.b[1]], t, .09, tmpA); B.off[0] = tmpA[0] - W / 2 - bx; B.off[1] = tmpA[1] - H / 2 - bz; } else { B.off[0] *= Math.exp(-dt * 22); B.off[1] *= Math.exp(-dt * 22); } bx += B.off[0]; bz += B.off[1];
        if (catchBy >= 0 && t < caught && act[catchBy]) { const a = act[catchBy]; const g0 = a.g.position, up = 1.2 * (a.sc || 1), cy = Math.cos(a.yaw), sy = Math.sin(a.yaw), X = -Math.sin(a.tilt) * up, hk = ss(0, .24, t - caught + 6); bx = lerp(bx, g0.x + X * cy + sy * .34, hk); bz = lerp(bz, g0.z - X * sy + cy * .34, hk); by = lerp(by, Math.max(.12, g0.y + Math.cos(a.tilt) * up), hk); }
        spin(bx, by, bz); ALL.forEach((a, i) => i < nP ? stepActor(a, i, t, dt, false) : stepActor(a, i - nP, t, dt, true)); cut0 = false;
        // oyuncu / hakem çakışması ve odak: biraz ilerideki top konumu
        filt(q => [q.b[0], q.b[1]], Math.min(simT - .12, t + .3), .3, tmpA); focus.set(tmpA[0] - W / 2, 0, tmpA[1] - H / 2); if (dt > 0) record(t);
        const nm = $('.m3d-name'), h = f.h; if (h >= 0 && mode === 'tv' && !celebrate && act[h].g.visible) { const p = act[h].g.position; ax.set(p.x, 2.15, p.z).project(cam); if (h !== nameI) { nameI = h; nm.dataset.s = o.players[h].side; nm.textContent = (o.players[h].num != null ? o.players[h].num + '  ' : '') + (o.players[h].label || o.players[h].name); } nm.hidden = ax.z > 1; nm.style.transform = `translate(${((ax.x + 1) / 2 * vw).toFixed(1)}px,${((1 - ax.y) / 2 * vh).toFixed(1)}px) translate(-50%,-100%)`; } else nm.hidden = true;
      } else $('.m3d-name').hidden = true;
      if (cf.visible) { let al = 0; cfD.forEach((c, i) => { if (c[1] > .02) { al++; c[4] -= dtR * 2.6; c[4] = Math.max(c[4], -1.3); c[0] += c[3] * dtR; c[1] += c[4] * dtR; c[2] += c[5] * dtR + Math.sin(c[6] + c[1] * 2) * dtR; c[6] += dtR * 5; } ob.position.set(c[0], Math.max(.02, c[1]), c[2]); ob.rotation.set(c[6], c[6] * .7, 0); ob.scale.set(1, 1, 1); ob.updateMatrix(); cf.setMatrixAt(i, ob.matrix); }); cf.instanceMatrix.needsUpdate = true; if (!al) cf.visible = false; }
      if (tifoOn < 0 && U.t.value > .2) tifoOn = U.t.value; { const u = U.t.value - tifoOn, on = tifoOn >= 0 ? ss(0, 1.6, u) * (1 - ss(tifo61 ? 11 : 9, tifo61 ? 13 : 11, u)) : 0; U.tifo.value = reduce ? (u < 9 ? on : 0) : on * 1.02; } U.phone.value += ((night ? (gu < 9 ? .05 : tifo61 && U.t.value - tifoOn < 14 ? .3 : .004) : 0) - U.phone.value) * Math.min(1, dtR * 2);
      { // tribün akışı: açılışta, golde ve arada bir meşale; atakta ve arada bir zıplayarak tezahürat
        const T1 = U.t.value, Z = tribun; if (Z.m0 == null) { Z.m0 = 0; Z.m1 = o.important ? 26 : 15; Z.k0 = 5; Z.k1 = 21; Z.y0 = 1e9; Z.y1 = 0; }
        if (T1 > Z.m1 + Z.ma) { Z.m0 = T1; Z.m1 = T1 + 16 + Math.random() * 9; Z.ma = 45 + Math.random() * 65; } if (T1 > Z.k1 + Z.ka) { const ev = Math.random() < .74; Z.ev = ev; Z.k0 = T1; Z.k1 = T1 + 12 + Math.random() * 11; Z.ka = 9 + Math.random() * 17; }
        const gol = g && gu < 12, evG = gol && g.side === 'h', mes = (T1 >= Z.m0 && T1 < Z.m1) || evG ? 1 : 0, kor = T1 >= Z.k0 && T1 < Z.k1 ? 1 : 0; U.flare.value += (mes - U.flare.value) * Math.min(1, dtR * (mes ? 1.3 : .5)); const kh = reduce ? 0 : gol ? +evG : kor && Z.ev !== false ? 1 : 0, ka = reduce ? 0 : gol ? +!evG : kor && Z.ev === false ? 1 : 0; U.tez.value += (kh - U.tez.value) * Math.min(1, dtR * 1.4); U.tezA.value += (ka - U.tezA.value) * Math.min(1, dtR * 1.4);
        U.mes.value.forEach((q, n) => { q.w = U.flare.value * (night ? 1.9 : .9) * (.8 + .14 * Math.sin(T1 * 29 + n * 5) + .1 * Math.sin(T1 * 43 + n * 9)); }); }
      if (U.t.value > 5 && !$('.m3d-title').hidden) $('.m3d-title').hidden = true;
      if (replay) { const pts = []; for (let i = 0; i < rec.n; i++) { const k = (rec.i + RN - rec.n + i) % RN; if (rec.t[k] > replay.t) break; if (rec.t[k] > (pendQ ? pendQ.t - .02 : replay.to - 1)) pts.push([rec.b[k * 3], rec.b[k * 3 + 1], rec.b[k * 3 + 2]]); } trM.uniforms.c.value.set('#c6ff4f'); drawTrail(pts, .075, .85); }
      else if (t < hot) { if (!tr.length || t - trT > 1 / 62) { tr.push([B.x, B.y, B.z]); trT = t; } else tr[tr.length - 1] = [B.x, B.y, B.z]; if (tr.length > 22) tr.shift(); trM.uniforms.c.value.set('#ffffff'); drawTrail(tr, .07, .42); } else trail.visible = false;
      RD.show(!replay && !celebrate && mode === 'tv' && view !== 'taktik' && t > 5); if (!(frames % Math.max(2, Math.round(hz / 20)))) RD.draw();
      U3.ter.value = clamp((parseInt(scr.m) || 0) / 70, 0, 1) * (wet ? 0 : .95);
      camera(replay ? replay.t : t, dtR); gozlemKamera(); gozlemKare(t); cull(); shadows(); netStep(replay ? replay.t : t); if (!o.shot || o.shot.draw) { if (FX) { const q = FX.u; q.tm.value = U.t.value % 7; q.fo.value = cam.position.distanceTo(look); q.dof.value += ((q.fo.value < 13 ? 1 : mode === 'tv' ? .16 : .3) - q.dof.value) * (1 - Math.exp(-14 * dtR)); q.rep.value = replay ? 1 : 0; FX.draw(); } else R3.render(S, cam); } frames++;
    }
    let pendR = null, nameI = -1, pendQ = null;
    /* ---------- gözlem araçları (yalnız o.gozlem): takip kamerası, temas noktaları, top yörüngesi, son pozdan uzuv konumları ---------- */
    const gz = o.gozlem ? { izle: -1, on: false, n: 0, m: [], yol: [] } : null, pv = V(0, 0, 0);
    if (gz) { const g = new THREE.SphereGeometry(.035, 10, 8); for (let i = 0; i < 24; i++) { const x = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#ff2d55', depthTest: false })); x.visible = false; x.renderOrder = 9; S.add(x); gz.m.push(x); } const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(240 * 3), 3)); gz.line = new THREE.Line(lg, new THREE.LineBasicMaterial({ color: '#ffe14d', depthTest: false })); gz.line.frustumCulled = false; gz.line.visible = false; gz.line.renderOrder = 8; S.add(gz.line); }
    function gozlemKare(t) { if (!gz || !gz.on) return; for (const e of ev) if ((e.k === 'kick' || e.k === 'touch' || e.k === 'catch') && e.id > gz.n && e.t <= t) { gz.n = e.id; const x = gz.m.shift(); x.position.set(B.x, B.y, B.z); x.material.color.set(e.k === 'kick' ? '#ff2d55' : e.k === 'touch' ? '#35d07f' : '#36a3ff'); x.visible = true; gz.m.push(x); }
      gz.yol.push([B.x, B.y, B.z]); if (gz.yol.length > 240) gz.yol.shift(); const p = gz.line.geometry.attributes.position; gz.yol.forEach((q, i) => p.setXYZ(i, q[0], q[1], q[2])); p.needsUpdate = true; gz.line.geometry.setDrawRange(0, gz.yol.length); gz.line.visible = true; }
    function gozlemKamera() { if (!gz || gz.izle < 0) return; const a = act[gz.izle]; if (!a) return; const p = a.g.position, y = a.yaw + 1.3; cam.position.set(p.x + Math.sin(y) * 5.2, 1.7, p.z + Math.cos(y) * 5.2); cam.fov = 32; look.set(p.x, .95, p.z); cam.lookAt(look); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); }
    // iki eksen düzeni tek yerde: saha (x, y, yükseklik) ↔ sahne (x, yükseklik, z)
    const uzuv = { sagAyak: [22, 23], solAyak: [13, 14], bas: ['Head'], sagEl: ['RightHand'], solEl: ['LeftHand'] };
    function probe(i) { const a = act[i]; if (!a || !a.g.visible) return null; a.g.updateMatrixWorld(true); const c = {}; for (const k in uzuv) c[k] = uzuv[k].map(b => { a.bones[typeof b === 'string' ? BI[b] : b].getWorldPosition(pv); return [pv.x + W / 2, pv.z + H / 2, pv.y]; }); return { t: tR, x: a.g.position.x + W / 2, y: a.g.position.z + H / 2, z: a.g.position.y, yaw: a.yaw, v: a.v, faz: a.ph, mod: a.mode, adim: a.stride, kilit: [a.ft[0].on, a.ft[1].on], tilt: a.tilt, uz: c, ball: [B.x + W / 2, B.z + H / 2, B.y] }; }
    function wipe() { const w = $('.m3d-wipe'); w.hidden = true; void w.offsetWidth; w.hidden = false; setTimeout(() => { w.hidden = true; }, 900); }
    function resize() { vw = root.clientWidth || 640; vh = root.clientHeight || 360; asp = vw / vh; cam.aspect = asp; R3.setSize(vw, vh, false); if (FX) FX.size(Math.round(vw * dpr * LAD[lvl].s), Math.round(vh * dpr * LAD[lvl].s)); else R3.setPixelRatio(dpr * LAD[lvl].s); U.smokeV.value = bits.material.uniforms.v0.value = vh * dpr / 2 / Math.tan(cam.fov * D2R / 2); if (RD) RD.fit(); cam.updateProjectionMatrix(); if (frames > 2 && !closed) { clearTimeout(resize.z); resize.z = setTimeout(() => { if (!closed && performance.now() - last > 200) render(performance.now(), 0); }, 60); } }
    const ro = new ResizeObserver(resize); ro.observe(root); resize(); keep = true; if (!studio) setTimeout(() => { if (!closed) try { still(o, [o.players[9] || o.players[0]], 64, 64); } catch (e) {} }, 900);
    return {
      push, emit, render, DELAY, resize,
      setScore(h, a) { const q = ui.querySelectorAll('.m3d-bug em i'); [h, a].forEach((v, i) => { if (q[i].textContent !== String(v)) { q[i].textContent = v; q[i].className = ''; void q[i].offsetWidth; q[i].className = 'up'; } }); scr.h = h; scr.a = a; drawScr(); },
      setMin(m) { $('.m3d-bug span').textContent = m; if (scr.m !== m) { scr.m = m; drawScr(); } if (!tifo61 && parseInt(m, 10) === 61 && /trabzon/i.test(o.home.name)) { tifo61 = true; const z = U.tifoT.value; U.tifoT.value = tifoArt('61', big(o.home.name)); z.dispose(); tifoOn = U.t.value; } },
      goalCard, banner, probe, isaret(v) { if (gz) { gz.on = !!v; gz.m.forEach(x => { x.visible = false; }); gz.yol = []; gz.n = seq; gz.line.visible = false; } }, izle(i) { if (gz) gz.izle = i; }, setSpeed(v) { speed = v; }, setView(v) { if (VN[v]) { view = v; cut = true; } }, inReplay: () => !!replay,
      hold(v) { last = 0; }, quality: () => ({ mode: q3, level: lvl, hz, fps: Q.fps }), setLevel: setLvl, dbg: { setHz: v => { hz = v; Q.block = Q.hold = Q.good = 0; Q.up = -1e9; }, cam, cp, look, act, refs, B, S, R3, THREE, get mode() { return mode; }, izle: n => izle(A.clips[n]), klip: n => { const c = A.clips[n]; return { n: c.n, fps: c.fps, stride: c.stride, loop: c.loop }; } },
      dispose() { if (closed) return; closed = true; keep = false; if (studio) { clearTimeout(studio.off); studio.R.dispose(); studio.R.forceContextLoss && studio.R.forceContextLoss(); studio = null; } ro.disconnect(); mount.classList.remove('m3d-full'); document.documentElement.classList.remove('m3d-lock'); act.concat(refs).forEach(a => { a.kitTex.dispose(); a.kitMat.dispose(); }); G.forEach(x => x.dispose && x.dispose()); [shM, cf].forEach(x => x.dispose()); sun.shadow.map && sun.shadow.map.dispose(); R3.dispose(); R3.forceContextLoss && R3.forceContextLoss(); root.remove(); },
    };
  }
  return { supported, preload, create, still, pref, DELAY, get ready() { return !!A; } };
})();
window.Match3D = Match3D;
