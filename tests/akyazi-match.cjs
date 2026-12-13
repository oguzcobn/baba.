const assert = require('node:assert/strict')
const fs = require('node:fs')
const simulate = require('node:vm').runInNewContext(fs.readFileSync(require.resolve('../games/akyazi/football.js'),'utf8')+';simulate',{Math,Float32Array})
const match=simulate(42,2)
assert.deepEqual(match.frames,simulate(42,2).frames)
assert.equal(match.frames.length,21601*47)
assert.ok(match.frames.every(Number.isFinite))
assert.equal(match.events.filter(e=>e.kind==='shot').length,match.shots[0]+match.shots[1])
assert.ok(match.events.some(e=>e.time===2700&&e.label==='İkinci yarı'))
for(const g of match.goals){
 const i=g.time*4*47
 assert.equal(Math.abs(match.frames[i]),52.5)
 assert.ok(Math.abs(match.frames[i+2])<3.66&&match.frames[i+1]<2.44)
}
console.log(match.shots,match.goals.length)
