const fs=require('node:fs'),assert=require('node:assert/strict')
const base=fs.existsSync('docs')?'docs':'dist'
const {readFont,noteNumber,catalog}=new Function(['soundfont','catalog'].map(f=>fs.readFileSync(base+'/'+f+'.js','utf8')).join('\n')+';return {readFont,noteNumber,catalog}')()
assert.equal(noteNumber('test-C#4.wav'),61)
assert.equal(noteNumber('B♭3.mp3'),58)
assert.equal(noteNumber('60.flac'),60)
assert.ok(Number.isNaN(noteNumber('sample.wav')))
let count=0
for(const [id,notes] of Object.entries(catalog))for(const [name,n,gain] of notes){
 assert.equal(noteNumber(name+'.mp3'),n)
 assert.ok(gain>0&&gain<=1.25)
 assert.ok(fs.statSync(base+'/samples/'+id+'/'+name+'.mp3').size>2000)
 count++
}
assert.equal(count,83)
const chunk=(name,buf)=>{
 const len=Buffer.alloc(4);len.writeUInt32LE(buf.length)
 return Buffer.concat([Buffer.from(name),len,buf])
}
const list=(name,...parts)=>chunk('LIST',Buffer.concat([Buffer.from(name),...parts]))
const bag=Buffer.alloc(8);bag.writeUInt16LE(1,4)
const ph=Buffer.alloc(76);ph.write('Test');ph.writeUInt16LE(1,62)
const inst=Buffer.alloc(44);inst.writeUInt16LE(1,42)
const sh=Buffer.alloc(92);sh.writeUInt32LE(48,24);sh.writeUInt32LE(44100,36);sh[40]=62
const bytes=chunk('RIFF',Buffer.concat([Buffer.from('sfbk'),list('sdta',chunk('smpl',Buffer.alloc(192))),
 list('pdta',chunk('phdr',ph),chunk('pbag',bag),chunk('pgen',Buffer.from([41,0,0,0])),chunk('inst',inst),chunk('ibag',bag),chunk('igen',Buffer.from([53,0,0,0])),chunk('shdr',sh))]))
const font=readFont(Uint8Array.from(bytes).buffer)
assert.deepEqual(font.names,['0 · 0  Test'])
assert.equal(font.program(0)[0].root,62)
assert.throws(()=>readFont(new ArrayBuffer(24)))
console.log('Checked 83 multisamples, pitch recognition and PCM SoundFont zones')
