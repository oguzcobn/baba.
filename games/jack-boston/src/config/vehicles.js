// Merkezî araç kaydı (veri odaklı). Lisans: gerçek marka/model adları ve logolar KULLANILMAZ —
// her araç gerçek bir modelin yayımlanmış teknik verilerini mühendislik REFERANSI olarak kullanan kurgusal bir eşdeğerdir.
// Değerler üreticilerin kamuya açık yaklaşık rakamlarıdır (model yılı/konfigürasyona göre değişir); doğrulanmış resmi veri olarak sunulmaz.
// Oyundaki ölçümler docs/TEST_REPORT.md'de ayrıca kayıtlıdır.
// Alanlar: hp(kW değil PS), tq(Nm), kg, drive(RWD|AWD|FWD|4WD), gears[], fd(son aktarma), red/idle(rpm), curve(tork eğrisi tipi),
// cd*A(m²) aero, mu(lastik), top(km/sa), ref0100(sn, referans), fromCh(ilk görülebileceği bölüm — tarih tutarlılığı), shape, eng(ses profili), price
export const VEHICLES = {
  volta_v: { name: 'Volta V-Tri', ref: 'Tesla Model S Plaid (2021) referanslı', fromCh: 6, shape: 'coupe', eng: 'ev', ev: true,
    hp: 1034, tq: 1420, kg: 2162, drive: 'AWD', gears: [9.0], fd: 1, red: 20000, idle: 0, curve: 'ev', cdA: 0.208 * 2.34, mu: 1.32, top: 322, ref0100: 2.1, wheelR: 0.36, w: 1.96, l: 4.97, price: 62000, color: '#d8dbe0' },
  falcon_gt: { name: 'Falcon 5.0 GT', ref: 'Ford Mustang GT (2018, 10AT) referanslı', fromCh: 6, shape: 'muscle', eng: 'v8',
    hp: 466, tq: 569, kg: 1740, drive: 'RWD', gears: [4.70, 2.99, 2.15, 1.80, 1.52, 1.28, 1.00, 0.85, 0.69, 0.64], fd: 3.55, red: 7500, idle: 700, curve: 'na', cdA: 0.35 * 2.2, mu: 0.97, top: 250, ref0100: 4.3, wheelR: 0.35, w: 1.92, l: 4.79, price: 38000, color: '#c21f1f' },
  stellar_c63: { name: 'Stellar C-63R', ref: 'Mercedes-AMG C63 S W205 (2015) referanslı', fromCh: 6, shape: 'sedan', eng: 'v8tt',
    hp: 510, tq: 700, kg: 1725, drive: 'RWD', gears: [4.38, 2.86, 1.92, 1.37, 1.00, 0.82, 0.73], fd: 2.82, red: 7000, idle: 750, curve: 'tt', cdA: 0.32 * 2.2, mu: 1.03, top: 290, ref0100: 4.0, wheelR: 0.34, w: 1.84, l: 4.75, price: 52000, color: '#2a2d33' },
  bavaria_m5c: { name: 'Bavaria M-Five Comp', ref: 'BMW M5 Competition F90 (2018) referanslı', fromCh: 6, shape: 'sedan', eng: 'v8tt',
    hp: 625, tq: 750, kg: 1940, drive: 'AWD', gears: [5.0, 3.2, 2.143, 1.72, 1.314, 1.0, 0.822, 0.64], fd: 3.154, red: 7200, idle: 700, curve: 'tt', cdA: 0.31 * 2.35, mu: 0.97, top: 305, ref0100: 3.3, wheelR: 0.35, w: 1.9, l: 4.97, price: 68000, color: '#1d4f91' },
  quadra_rs: { name: 'Quadra RS-Avant', ref: 'Audi RS6 Avant C8 (2020) referanslı', fromCh: 6, shape: 'wagon', eng: 'v8tt',
    hp: 600, tq: 800, kg: 2075, drive: 'AWD', gears: [4.71, 3.14, 2.10, 1.67, 1.29, 1.00, 0.84, 0.67], fd: 3.204, red: 6800, idle: 700, curve: 'tt', cdA: 0.33 * 2.45, mu: 0.9, top: 305, ref0100: 3.6, wheelR: 0.36, w: 1.95, l: 4.99, price: 72000, color: '#5d6168' },
};

// Tork eğrisi: rpm oranı (0–1, kırmızı çizgiye göre) → tepe torkun oranı
const CURVES = {
  na: (r) => r < 0.15 ? 0.55 : r < 0.62 ? 0.55 + (r - 0.15) * 0.95 : Math.max(0.6, 1 - (r - 0.62) * 0.9),   // atmosferik: geç gelen tepe
  tt: (r) => r < 0.12 ? 0.5 : r < 0.25 ? 0.5 + (r - 0.12) * 3.8 : r < 0.75 ? 1 : Math.max(0.55, 1 - (r - 0.75) * 1.7), // çift turbo: geniş düz bölge
  ev: () => 1,
};
const G = 9.81, RHO = 1.225, CRR = 0.012, ETA = 0.9;

// Bir fizik adımı: gerçek birimler (m/s, N). Dönüş: ivme (m/s²), seçili vites, rpm, motor yükü. st = araç durum nesnesi (vites hafızası)
export function driveStep(S, v, throttle, st) {
  v = Math.max(0, v); const r = S.wheelR, Pmax = S.hp * 735.5;
  let gear = st.gear || 1, ratio, rpm;
  if (S.ev) { ratio = S.gears[0]; rpm = v / r * ratio * 60 / (2 * Math.PI); gear = 1; }
  else {
    const rpmAt = (g) => v / r * S.gears[g - 1] * S.fd * 60 / (2 * Math.PI);
    if (rpmAt(gear) > S.red * 0.95 && gear < S.gears.length) gear++;                       // otomatik vites: kırmızı çizgiye yakın yukarı
    else if (gear > 1 && rpmAt(gear - 1) < S.red * (throttle > 0.6 ? 0.78 : 0.55)) gear--; // gaza basınca daha geç, rahat sürüşte erken aşağı
    ratio = S.gears[gear - 1] * S.fd; rpm = Math.max(S.idle, rpmAt(gear));
  }
  const rN = Math.min(1, rpm / S.red);
  let Feng = S.tq * CURVES[S.curve](rN) * ratio * ETA / r;
  if (S.ev) Feng = Math.min(Feng, Pmax * ETA / Math.max(v, 1));            // EV: sabit tork → güç sınırı
  else Feng = Math.min(Feng, Pmax * ETA / Math.max(v, 3) * 1.15);
  if (rN >= 1) Feng *= 0.1;                                                  // devir kesici
  const share = S.drive === 'AWD' || S.drive === '4WD' ? 1 : 0.6;           // çekişli aksın ağırlık payı (hızlanırken arka/ön)
  const Ftrac = S.mu * S.kg * G * share * (S.drive === 'RWD' ? 1.1 : 1);    // RWD'de ağırlık aktarımı arkaya
  let Fd = Math.min(Feng * throttle, Ftrac); if (v >= S.top / 3.6) Fd = 0; // elektronik hız sınırlayıcı
  const Fres = 0.5 * RHO * S.cdA * v * v + CRR * S.kg * G + (throttle ? 0 : (S.ev ? 0.12 : 0.06) * S.kg * G * Math.min(1, v / 8)); // aero + yuvarlanma + motor freni / rejenerasyon
  st.gear = gear; st.rpm = rpm; st.slip = Feng * throttle > Ftrac * 1.02;
  return (Fd - Fres) / S.kg;
}

// Oyun KINDS girdisine dönüştür (mevcut araç sistemiyle uyum): maxV m/s, grip/turn/rg sürüş karakterine göre
export function kindFromSpec(id) {
  const S = VEHICLES[id];
  return { w: S.w, l: S.l, mass: S.kg, maxV: S.top / 3.6, acc: 10, grip: 8 + S.mu * 2.6, name: S.name, eng: S.eng, spec: S, shape: S.shape, wr: S.wheelR,
    turn: S.drive === 'RWD' ? 1.05 : S.drive === 'FWD' ? 0.92 : 1.0, rg: S.drive === 'RWD' ? 0.72 : S.drive === 'FWD' ? 1.1 : 0.95, roll: 0.75, brk: 1.35, color: S.color };
}
