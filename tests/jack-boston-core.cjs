// Jack Boston — fizik ve kayıt biçimi regresyon testleri (Node, tarayıcısız).
// Çalıştır: node tests/jack-boston-core.cjs
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');

const SRC = path.join(__dirname, '../games/jack-boston/src');
const load = (rel) => import(pathToFileURL(path.join(SRC, rel)).href);
const near = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;
const tests = [];
const test = (name, fn) => tests.push([name, fn]);

// --- küçük JSON Schema alt kümesi doğrulayıcısı (type/required/properties/const/enum/minimum/maximum/items/additionalProperties)
function validate(schema, v, at = '$', errs = []) {
  const type = Array.isArray(v) ? 'array' : v === null ? 'null' : Number.isInteger(v) ? 'integer' : typeof v;
  if (schema.const !== undefined && v !== schema.const) errs.push(`${at}: ${JSON.stringify(schema.const)} olmalı`);
  if (schema.enum && !schema.enum.includes(v)) errs.push(`${at}: ${schema.enum.join('|')} değerlerinden biri olmalı`);
  if (schema.type && !(schema.type === type || (schema.type === 'number' && type === 'integer'))) { errs.push(`${at}: tip ${schema.type} olmalı (${type})`); return errs; }
  if (typeof v === 'number') {
    if (schema.minimum !== undefined && v < schema.minimum) errs.push(`${at}: ≥${schema.minimum} olmalı`);
    if (schema.maximum !== undefined && v > schema.maximum) errs.push(`${at}: ≤${schema.maximum} olmalı`);
  }
  if (type === 'object') {
    for (const k of schema.required || []) if (!(k in v)) errs.push(`${at}.${k}: zorunlu`);
    for (const [k, sub] of Object.entries(schema.properties || {})) if (k in v) validate(sub, v[k], `${at}.${k}`, errs);
    if (schema.additionalProperties && typeof schema.additionalProperties === 'object')
      for (const [k, x] of Object.entries(v)) if (!(schema.properties || {})[k]) validate(schema.additionalProperties, x, `${at}.${k}`, errs);
  }
  if (type === 'array' && schema.items) v.forEach((x, i) => validate(schema.items, x, `${at}[${i}]`, errs));
  return errs;
}

// ---------------- fizik
test('circleVsCircle: çakışık merkezlerde sıfır olmayan birim normal ve tam derinlik', async () => {
  const { circleVsCircle } = await load('physics/collide.js');
  const h = circleVsCircle(5, 5, 0.4, 5, 5, 0.6);
  assert.ok(h, 'çarpışma bulunmalı');
  assert.ok(near(Math.hypot(h.nx, h.nz), 1), `normal birim olmalı (${h.nx},${h.nz})`);
  assert.ok(near(h.depth, 1.0), `derinlik r1+r2 olmalı (${h.depth})`);
  for (const k of ['nx', 'nz', 'depth', 'cx', 'cz']) assert.ok(Number.isFinite(h[k]), k + ' sonlu olmalı');
});

test('circleVsCircle: neredeyse çakışık merkezlerde sonlu, birim normal (NaN yok)', async () => {
  const { circleVsCircle } = await load('physics/collide.js');
  for (const e of [1e-12, 1e-7, 1e-4]) {
    const h = circleVsCircle(0, 0, 0.5, e, 0, 0.5);
    assert.ok(h && near(Math.hypot(h.nx, h.nz), 1, 1e-6), `ofset ${e}: birim normal`);
    assert.ok(h.depth > 0 && h.depth <= 1 + 1e-9, `ofset ${e}: derinlik (0,1] aralığında`);
  }
});

test('circleVsCircle: normal A→B yönünde, ayrık daireler null', async () => {
  const { circleVsCircle } = await load('physics/collide.js');
  const h = circleVsCircle(0, 0, 1, 1.5, 0, 1);
  assert.ok(near(h.nx, 1) && near(h.nz, 0) && near(h.depth, 0.5));
  assert.equal(circleVsCircle(0, 0, 1, 3, 0, 1), null);
});

test('çakışık iki dairenin ayrıştırılması tek adımda üst üsteliği giderir', async () => {
  const { circleVsCircle } = await load('physics/collide.js');
  const A = { x: 2, z: 3, r: 0.5 }, B = { x: 2, z: 3, r: 0.5 };
  const h = circleVsCircle(A.x, A.z, A.r, B.x, B.z, B.r);
  A.x -= h.nx * h.depth / 2; A.z -= h.nz * h.depth / 2; B.x += h.nx * h.depth / 2; B.z += h.nz * h.depth / 2;
  assert.equal(circleVsCircle(A.x, A.z, A.r, B.x, B.z, B.r), null, 'ayrıştırma sonrası çarpışma kalmamalı');
});

test('obbVsObb: çakışık merkezlerde sonlu birim normal; ayrık kutular null', async () => {
  const { obbVsObb } = await load('physics/collide.js');
  const A = { x: 0, z: 0, hx: 1, hz: 2, a: 0.3 }, B = { x: 0, z: 0, hx: 1, hz: 2, a: 1.1 };
  const h = obbVsObb(A, B);
  assert.ok(h && near(Math.hypot(h.nx, h.nz), 1, 1e-9) && h.depth > 0);
  assert.equal(obbVsObb(A, { x: 10, z: 0, hx: 1, hz: 1, a: 0 }), null);
});

test('circleVsObb: merkez kutunun içindeyken en kısa çıkış yönü', async () => {
  const { circleVsObb } = await load('physics/collide.js');
  const h = circleVsObb(0.9, 0, 0.3, { x: 0, z: 0, hx: 1, hz: 2, a: 0 });
  assert.ok(near(h.nx, 1) && near(h.nz, 0, 1e-9), 'sağa itilmeli');
  assert.ok(near(h.depth, 0.1 + 0.3, 1e-9));
});

test('StaticGrid.raycast: önündeki engele mesafe', async () => {
  const { StaticGrid } = await load('physics/collide.js');
  const g = new StaticGrid(); g.add({ type: 'circle', x: 10, z: 0, r: 1 });
  assert.ok(near(g.raycast(0, 0, 1, 0, 50), 9, 1e-9));
  assert.equal(g.raycast(0, 0, -1, 0, 50), 50);
});

// ---------------- kayıt biçimi
const sampleV2 = () => ({
  version: 2, savedAt: 1733390000000, world: 'boston',
  story: { queued: false, act: 3, missionIndex: 4, missionId: 'ch3_m05', extra: { doneMissions: ['a'] }, choices: { vinceFate: null } },
  player: { name: 'Jack', age: 18, mag: {}, money: 420, hp: 100, peaceRep: 55, streetRep: 12, wantedStars: 0, hasSimenaPhoto: true, simenaPhotoInBox: false, weapons: ['fists', 'pistol'], ammo: { pistol9mm: 24 }, owned: { fists: true, pistol: true } },
  properties: {}, side: {}, tz: {}, memories: ['📸'],
});

test('save_schema.json sürümü SAVE_VER ile aynı ve örnek v2 kaydı şemaya uyuyor', async () => {
  const { SAVE_VER, checkSave } = await load('systems/savefmt.js');
  const schema = JSON.parse(fs.readFileSync(path.join(SRC, '../config/save_schema.json'), 'utf8'));
  assert.equal(schema.properties.version.const, SAVE_VER);
  assert.deepEqual(validate(schema, sampleV2()), []);
  assert.deepEqual(checkSave(sampleV2()), []);
});

test('v1 kaydı v2ye göç eder; sonuç hem şemaya hem checkSave e uyar', async () => {
  const { migrate, checkSave } = await load('systems/savefmt.js');
  const schema = JSON.parse(fs.readFileSync(path.join(SRC, '../config/save_schema.json'), 'utf8'));
  const v1 = { savedAt: 1, story: { act: '2', missionIndex: '3' }, player: { money: '150', weapons: ['fists', 'bat'], ammo: { shotgun: -4 } } };
  const d = migrate(v1);
  assert.equal(d.version, 2); assert.equal(d.story.act, 2); assert.equal(d.story.missionIndex, 3);
  assert.equal(d.player.money, 150); assert.equal(d.player.age, 16);
  assert.deepEqual(d.player.owned, { fists: true, bat: true });
  assert.equal(d.player.ammo.shotgun, 0, 'negatif mermi sıfırlanmalı');
  assert.deepEqual(validate(schema, d), []); assert.deepEqual(checkSave(d), []);
  assert.equal(v1.version, undefined, 'migrate girdiyi değiştirmemeli');
});

test('geçersiz/bozuk kayıtlar reddedilir', async () => {
  const { migrate, validSave } = await load('systems/savefmt.js');
  for (const bad of [null, 0, 'x', [], {}, { story: {} }, { story: { act: 0 } }, { story: { act: 99 } }, { story: { act: 2.5 } }, { story: { act: 'abc' } }])
    { assert.equal(validSave(bad), false, JSON.stringify(bad)); assert.equal(migrate(bad), null); }
});

test('checkSave şemadan sapmaları yakalar', async () => {
  const { checkSave } = await load('systems/savefmt.js');
  const d = sampleV2(); d.player.money = -5; d.story.missionIndex = 1.5; d.memories = 'x';
  const e = checkSave(d);
  assert.ok(e.some(x => x.includes('money')) && e.some(x => x.includes('missionIndex')) && e.some(x => x.includes('memories')), e.join('; '));
});

test('freshStory önceki seçim/itibar taşımaz', async () => {
  const { freshStory } = await load('systems/savefmt.js');
  const s = freshStory();
  assert.deepEqual(s.choices, { oakridgeNightRace: null, tommyRevenge: null, vinceFate: null });
  assert.equal(s.peaceRep, 50); assert.equal(s.streetRep, 10); assert.equal(s.hasSimenaPhoto, false); assert.deepEqual(s.memories, []);
  assert.notEqual(freshStory().choices, s.choices, 'her çağrı yeni nesne vermeli');
});

(async () => {
  let fail = 0;
  for (const [name, fn] of tests) {
    try { await fn(); console.log('✔', name); }
    catch (e) { fail++; console.error('✘', name, '\n   ', e.message); }
  }
  console.log(`\n${tests.length - fail}/${tests.length} test geçti`);
  process.exit(fail ? 1 : 0);
})();
