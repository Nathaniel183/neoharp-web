const instruments={
 piano:['三角钢琴','Grand Piano'],harp:['竖琴','Concert Harp'],'guitar-acoustic':['原声吉他','Acoustic Guitar'],
 'bass-electric':['电贝司','Electric Bass'],violin:['小提琴','Solo Violin'],flute:['长笛','Concert Flute'],xylophone:['木琴','Xylophone']
}
const layers=['B','C','T'],banks=new Map(),cache=new Map(),locals=new Map()
let libraryTab='all',draft=null,cacheSize=0
const instrumentName=id=>locals.get(id)?.name||L(...(instruments[id]||instruments.piano))
const selectedSound=ch=>s['sound'+ch]||'piano'
function soundLabel(){
 const ids=new Set(layers.map(selectedSound))
 return ids.size>1?L('混合音色','Mixed sounds'):instrumentName(selectedSound('T'))
}
function transaction(method,value){
 return new Promise((resolve,reject)=>{
  const request=indexedDB.open('neoharp-audio',1)
  request.onupgradeneeded=()=>request.result.createObjectStore('library',{keyPath:'id'})
  request.onerror=()=>reject(request.error)
  request.onsuccess=()=>{
   const db=request.result,tx=db.transaction('library',method==='getAll'?'readonly':'readwrite')
   const store=tx.objectStore('library'),op=method==='getAll'?store.getAll():store[method](value)
   tx.oncomplete=()=>{db.close();resolve(op.result)}
   tx.onabort=()=>{db.close();reject(tx.error)}
  }
 })
}
const libraryReady=transaction('getAll').then(items=>{
 for(let item of items)locals.set(item.id,item)
}).catch(()=>{})
function forget(id){
 banks.delete(id)
 for(let [key,val] of cache)if(key.startsWith(id+':')){cache.delete(key);cacheSize-=val.size}
}
async function loadInstrumentZones(id){
 if(id==='piano')return Object.keys(buffers).map(k=>({root:+k,buffer:buffers[k],gain:1}))
 if(catalog[id])return catalog[id].map(([name,root,gain])=>({root,gain,url:'samples/'+id+'/'+name+'.mp3'}))
 await libraryReady
 const item=locals.get(id)
 if(!item)throw Error('missing')
 if(!item.font)return item.notes
 return readFont(await item.font.arrayBuffer()).program(item.program)
}
async function sampleFor(id,n,velocity){
 if(!banks.has(id))banks.set(id,loadInstrumentZones(id))
 const zones=await banks.get(id),vel=Math.max(1,Math.min(127,Math.round(velocity*95)))
 const score=z=>Math.abs(n-z.root)+10000*Math.max(0,(z.low??0)-n,n-(z.high??127))+100*Math.max(0,(z.min??0)-vel,vel-(z.max??127))
 let best=0,cost=Infinity
 for(let i=0;i<zones.length;i++){let x=score(zones[i]);if(x<cost){cost=x;best=i}}
 const z=zones[best],key=id+':'+best
 if(z.buffer)return {buffer:await z.buffer,root:z.root,gain:1,offset:0}
 if(cache.has(key)){
  const entry=cache.get(key);cache.delete(key);cache.set(key,entry);return entry.promise
 }
 const entry={size:0}
 entry.promise=(async()=>{
  let buffer
  if(z.decode)buffer=z.decode(ctx)
  else{
   const file=z.file||await fetch(z.url)
   if(file.ok===false)throw Error('download')
   buffer=await ctx.decodeAudioData(await file.arrayBuffer())
  }
  let offset=0
  if(z.url){
   const pcm=buffer.getChannelData(0)
   const onset=pcm.subarray(0,Math.floor(buffer.sampleRate*.25)).findIndex(v=>Math.abs(v)>.017)
   offset=Math.max(0,onset/buffer.sampleRate-.006)
  }
  if(cache.get(key)===entry){
   entry.size=buffer.length*buffer.numberOfChannels*4;cacheSize+=entry.size
   for(const [k,val] of cache){
    if(cacheSize<72*1024*1024)break
    if(val.size&&k!==key){cache.delete(k);cacheSize-=val.size}
   }
  }
  return {...z,buffer,offset}
 })().catch(err=>{cache.delete(key);throw err})
 cache.set(key,entry)
 return entry.promise
}
function preheat(){
 const chosen=new Set(layers.map(selectedSound))
 for(let id of banks.keys())if(!chosen.has(id))forget(id)
 for(let id of chosen){
  if(id==='piano')continue
  let notes=layers.filter(ch=>selectedSound(ch)===id).flatMap(ch=>({B:[36,43],C:[48,52,55,60],T:[60,64,67,72]})[ch])
  for(const n of new Set(notes))sampleFor(id,n,1).catch(()=>{})
 }
}
function assign(id){
 for(let ch of layers)if(libraryTab==='all'||ch===libraryTab)s['sound'+ch]=id
 mute();preheat();save();chromeUI()
}
function libraryView(){
 const channels=['all','C','B','T']
 const tabs=channels.map((k,i)=>'<button data-tab="'+k+'" class="'+(k===libraryTab?'on':'')+'">'+L(['全部','和弦','低音','触键'][i],['All','Chords','Bass','Tone'][i])+'</button>').join('')
 let rows=''
 for(let id of [...Object.keys(instruments),...locals.keys()]){
  let selected=layers.filter(c=>selectedSound(c)===id)
  let checked=libraryTab==='all'?selected.length===3:selected.includes(libraryTab)
  const detail=libraryTab==='all'&&!checked?selected.map(c=>labels()[{C:'chord',B:'bass',T:'tone'}[c]]).join(' · '):''
  rows+='<div class="sound-row"><button data-audition="'+id+'" aria-label="'+L('试听','Preview')+'">'+icon('play')+'</button><button class="choice '+(checked?'chosen':'')+'" data-choose="'+id+'"><span>'+escapeHTML(instrumentName(id))+'</span><small>'+(checked?'✓':detail)+'</small></button>'+(locals.has(id)?'<button data-remove="'+id+'" aria-label="'+L('移除','Remove')+'">'+icon('close')+'</button>':'')+'</div>'
 }
 return '<div class="tabs">'+tabs+'</div>'+rows+'<button class="import" data-do="import">＋ '+L('导入本地音源','Import sounds')+'</button><button data-page="preset">'+L('演奏预设','Performance presets')+icon('next')+'</button><a class="credits" href="samples/CREDITS.txt" target="_blank">'+L('采样来源与授权','Sample credits')+'</a>'
}
function importView(){
 let form='<p>'+L('可选择一个 SF2 音色库，或一组 WAV、MP3 等音频。多采样请按 C4、F#3 或 MIDI 音高编号命名。','Choose an SF2 bank or audio files like WAV and MP3. Name multisamples C4, F#3 or by MIDI note number.')+'</p><input id="files" type="file" multiple accept="audio/*,.wav,.mp3,.flac,.ogg,.m4a,.sf2"><p>'+L('音源仅保存在本机浏览器。','Sounds stay in this browser.')+'</p>'
 if(draft){
  form+='<label>'+L('名称','Name')+'<input type="text" maxlength="48" id="customName" value="'+escapeHTML(draft.name)+'"></label>'
  if(draft.font)form+='<label>'+L('音色','Program')+'<select id="program">'+draft.names.map((n,i)=>'<option value="'+i+'">'+escapeHTML(n)+'</option>').join('')+'</select></label>'
  else if(draft.notes.length===1)form+='<label>'+L('原始音高','Original pitch')+'<select id="pitch">'+Array.from({length:128},(_,i)=>'<option value="'+i+'" '+(draft.notes[0].root===i?'selected':'')+'>'+sharp[i%12]+(Math.floor(i/12)-1)+'</option>').join('')+'</select></label>'
  else form+='<p>'+draft.notes.length+L(' 个单音',' samples')+'</p>'
  form+='<button class="import" data-do="install">'+L('保存并使用','Save and use')+'</button>'
 }
 return form+'<p role="status" id="feedback"></p>'
}
async function prepareFiles(files){
 if(!files.length)return
 unlock();draft=null
 const status=$('feedback')
 status.textContent=L('正在检查…','Checking…')
 try{
  if(files.reduce((n,f)=>n+f.size,0)>128*1024*1024)throw Error('size')
  let name=files[0].name.replace(/\.[^.]*$/,'').slice(0,48)
  if(files.length===1&&/\.sf2$/i.test(files[0].name)){
   let {names}=readFont(await files[0].arrayBuffer())
   draft={name,font:files[0],names}
  }else{
   let notes=files.map(file=>({file,root:noteNumber(file.name),gain:.8}))
   if(notes.length===1&&!Number.isFinite(notes[0].root))notes[0].root=60
   if(notes.some(z=>!Number.isFinite(z.root))||new Set(notes.map(z=>z.root)).size!==notes.length)throw Error('name')
   for(let note of notes)await ctx.decodeAudioData(await note.file.arrayBuffer())
   draft={name:notes.length===1?name:L('自定义音色','Custom sound'),notes}
  }
  if(status.isConnected)openPage('import')
 }catch(err){
  status.textContent=err.message==='size'?L('文件总量上限 128 MB','128 MB total limit'):err.message==='name'?L('请为每个文件标注不同音高','Each file needs a distinct pitch'):L('无法解码。请使用 PCM SF2 或浏览器支持的音频。','Use PCM SF2 or browser-supported audio.')
 }
}
async function soundClick(d,btn){
 if(d.tab){libraryTab=d.tab;openPage('sounds')}
 else if(d.do==='import'){draft=null;openPage('import')}
 else if(d.do==='install'){
  btn.disabled=true
  const {names,...item}=draft
  item.name=$('customName').value.trim()||item.name
  item.id=crypto.randomUUID()
  if(item.font)item.program=+$('program').value
  if($('pitch'))item.notes[0].root=+$('pitch').value
  try{
   if(item.font)readFont(await item.font.arrayBuffer()).program(item.program)
   await transaction('put',item)
   locals.set(item.id,item);assign(item.id);draft=null;openPage('sounds')
  }catch{btn.disabled=false;$('feedback').textContent=L('无法保存，请检查音源格式和浏览器存储空间。','Check file format and available browser storage.')}
 }
 else if(d.remove){
  if(!confirm(L('从本机移除该音源？','Remove this sound from this browser?')))return true
  await transaction('delete',d.remove);locals.delete(d.remove);forget(d.remove)
  for(let cfg of [s,...presets.map(p=>p.s)])for(let ch of layers)if(cfg['sound'+ch]===d.remove)cfg['sound'+ch]='piano'
  mute();save();chromeUI();openPage('sounds')
 }
 else if(d.audition||d.choose){
  const id=d.choose||d.audition
  unlock();mute('demo')
  if(d.choose){assign(id);openPage('sounds')}
  const n=libraryTab==='B'||id==='bass-electric'?40:id==='xylophone'?72:60
  play(n,'demo','sample',.9,1250,id)
 }else return false
 return true
}
