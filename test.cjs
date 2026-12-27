const assert=require('node:assert/strict')
const fs=require('node:fs')
eval(fs.readFileSync('docs/data.js','utf8')+`
assert.equal(scales.length,69)
assert.equal(patterns.length,32)
for(let col=0;col<14;col++){
 for(let row=0;row<4;row++){
  let c=chordAt(col,row,1<<row,defaults.slots)
  assert.ok([flat[c.pc],sharp[c.pc]].includes(c.label))
  assert.equal(voicing(c,defaults).length,row<2?3:4)
 }
 for(let mask of masks){
  let c=chordAt(col,0,mask,defaults.slots)
  assert.equal(c.type,defaults.slots[masks.indexOf(mask)])
  for(let shift of [0,1,2])for(let invert of [true,false]){
   let ns=voicing(c,{...defaults,shift,invert,root:false})
   assert.ok(ns.length>=2&&ns.every(n=>mod(n)!==c.pc))
  }
 }
}
let c=chordAt(6,0,1,defaults.slots)
assert.deepEqual(voicing(c,defaults),[48,52,55])
assert.equal(toneNotes({...c,slash:7},defaults,0)[0],43)
scales.forEach(({steps},scale)=>{
 for(let anchor=0;anchor<12;anchor++){
  let a=toneNotes(c,{...defaults,scaleMode:1,anchor,scale},0)
  assert.equal(a[anchor],60)
  assert.ok(a.every((n,i)=>!i||n>a[i-1]))
 }
})
console.log('56 keys, 154 combinations, 828 scale positions passed')
`)

