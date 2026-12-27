const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const path = require('node:path')
const read = file => fs.readFileSync(path.join(__dirname, 'docs', file), 'utf8')
const sources = [...read('index.html').matchAll(/<script src="([^"?]+)/g)].map(m => m[1])
const decoded = []
class AudioContext {
  createDynamicsCompressor() { return {threshold:{}, connect(){}} }
  async decodeAudioData(bytes) {
    assert.ok(bytes.byteLength > 10000)
    assert.equal(Buffer.from(bytes).subarray(0,3).toString(), 'ID3')
    decoded.push(bytes)
    return {bytes}
  }
}
async function test() {
  // Classic scripts share a global scope. Loading each file as a module hides collisions.
  const scope = vm.createContext({AudioContext, structuredClone, atob, console, localStorage:{getItem:()=>null}})
  scope.window = scope
  for (const file of sources) {
    const code = read(file)
    vm.runInContext(file === 'app.js' ? code.split('const icons=')[0] : code, scope, {filename:file})
  }
  assert.equal(decoded.length, 13, 'piano sample count after loading all scripts')
  for (const n of [36,48,51,54,57,60,63,66,69,72,75,78,81,84,96]) {
    const zone = await scope.sampleFor('piano',n,1)
    assert.equal(zone.root, Math.min(84, Math.max(48,n)))
    assert.equal(zone.buffer.bytes, decoded[(zone.root-48)/3])
  }
  console.log('Piano script order, 13 samples and bass/treble mapping passed')
}
test().catch(e=>{console.error(e);process.exitCode=1})

