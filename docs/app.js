const $=id=>document.getElementById(id), all=q=>[...document.querySelectorAll(q)]
let saved=JSON.parse(localStorage.getItem('neoPiano')||'{}'),s={...structuredClone(defaults),...saved.s},en=!!saved.en,presets=saved.presets||[],favorites=saved.favorites||[],presetName=saved.presetName||''
function save(){localStorage.setItem('neoPiano',JSON.stringify({s,en,presets,favorites,presetName}))}
const L=(zh,eng)=>en?eng:zh
let ctx,master,buffers={},voices=new Set(),pedal=false,latched=false,midi=false,oct=0
let current=chordAt(6,0,1,s.slots),armed=false,active=new Map(),arpTimer,metroTimer,beat=0,metro=false,toastTimer
function message(t){let o=document.querySelector('output');o.textContent=t;o.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>o.hidden=true,2400)}
async function warm(){
 if(ctx)return
 ctx=new AudioContext({latencyHint:'interactive'})
 master=ctx.createDynamicsCompressor();master.threshold.value=-12;master.connect(ctx.destination)
 for(let k of Object.keys(window.bank)){
  let raw=atob(window.bank[k].split(',')[1])
  buffers[k]=ctx.decodeAudioData(Uint8Array.from(raw,x=>x.charCodeAt(0)).buffer)
 }
}
warm().catch(()=>message(L('音频初始化失败','Audio unavailable')))
function unlock(){if(!ctx)warm();if(ctx.state!=='running')ctx.resume()}
function stop(v){
 if(!voices.delete(v)||!v.g)return
 let time=Math.max(ctx.currentTime,v.start+.055)
 v.g.gain.setTargetAtTime(0,time,.045);v.src.stop(time+.27)
}
function mute(channel){for(let v of voices)if(!channel||v.channel===channel)stop(v)}
function release(id){
 for(let v of voices)if(v.id===id){
  v.up=true
  if(v.sustained&&s['sus'+v.channel]===1)setTimeout(()=>stop(v),850)
  let sustain=s['sus'+v.channel]
  if(sustain!==1&&!(sustain===2&&(pedal||latched)))stop(v)
 }
}
function updatePedal(){
 if(!pedal&&!latched)for(let v of voices)if(v.up&&s['sus'+v.channel]===2)stop(v)
 chromeUI()
}
async function play(n,channel,id,velocity=1,dur,instrument=selectedSound(channel==='demo'?'C':channel)){
 for(let v of voices)if(v.channel===channel&&(v.n===n||channel==='T'&&s.mono))stop(v)
 if(voices.size>=56)stop(voices.values().next().value)
 const v={n,channel,id};voices.add(v)
 let zone
 try{zone=await sampleFor(instrument,n,velocity)}catch{
  voices.delete(v)
  const warning=L('音源加载失败，请重试','Sound unavailable. Please retry.')
  if(dialog.open){$('title').textContent=warning}else message(warning)
  return
 }
 if(!voices.has(v))return
 const src=v.src=ctx.createBufferSource(),g=v.g=ctx.createGain()
 src.buffer=zone.buffer;src.playbackRate.value=2**((n-zone.root)/12)
 if(zone.loop){src.loop=true;src.loopStart=zone.loopA;src.loopEnd=zone.loopB}
 g.gain.value=zone.gain*velocity*(s['vol'+channel]??75)/100
 src.connect(g).connect(master);v.start=ctx.currentTime;src.onended=()=>voices.delete(v);src.start(0,zone.offset)
 if(zone.loop&&!dur)src.stop(ctx.currentTime+30)
 v.sustained=zone.loop||['violin','flute'].includes(instrument)
 if(v.sustained&&v.up&&s['sus'+channel]===1)dur=850
 if(dur)setTimeout(()=>stop(v),dur)
}
function accompany(id){
 clearTimeout(arpTimer);mute('C');mute('B')
 if(s.bass)play(36+(current.slash??current.pc),'B',id)
 if(!s.chord)return
 let ns=voicing(current,s)
 if(!s.mode){ns.forEach(n=>play(n,'C',id,.79));return}
 let i=0,at=performance.now()
 function step(){
  const seq=patterns[s.pattern],t=60000/s.bpm/[1,2,3,4][s.rate]
  play(sequence(ns,+seq[i++%seq.length]),'C',id,.88,s.susC===1?t*2.4:t*.92)
  at+=t;arpTimer=setTimeout(step,Math.max(0,at-performance.now()))
 }
 step()
}
function metronome(){
 clearTimeout(metroTimer);beat=0
 if(!metro)return
 let next=performance.now()
 function pulse(){
  const [count,unit]=meters[s.meter].split('/').map(Number)
  let o=ctx.createOscillator(),g=ctx.createGain()
  o.frequency.value=beat?950:1470;g.gain.value=s.volM*.0025;g.gain.exponentialRampToValueAtTime(.0001,ctx.currentTime+.048)
  o.connect(g).connect(master);o.start();o.stop(ctx.currentTime+.05)
  $('tick').animate([{transform:'scale(1.24)',color:'#da713f'},{transform:'scale(1)'}],{duration:170})
  beat=(beat+1)%count;next+=60000/s.bpm*4/unit;metroTimer=setTimeout(pulse,Math.max(0,next-performance.now()))
 }
 pulse()
}
const icons={
 chord:'M5 8a3 3 0 1 0 0-.01M13 8a3 3 0 1 0 0-.01M5 16a3 3 0 1 0 0-.01M13 16a3 3 0 1 0 0-.01',
 bass:'M3 12v2m4-9v14m5-11v8m5-13v18m4-11v4',
 tone:'M4 19V6Q4 4 6 4H18Q20 4 20 6V19ZM9 4V12M15 4V12M9 15V19M15 15V19',
 walk:'M3 17h5v-5h6V7h7M5 6h.1M20 16h.1',
 sustain:'M3 16l15-8q2-1 3 2v6q0 2-2 2H4Z',
 tick:'M4 20L9 4h6l5 16ZM10 16L20 5M8 16h8',
 settings:'M3 7h4m5 0h9M3 17h10m5 0h3M7 7a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M13 17a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0',
 full:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
 close:'M6 6l12 12M6 18L18 6',back:'M15 5l-7 7 7 7',down:'M6 9l6 6 6-6',next:'M9 5l7 7-7 7',play:'M7 4v16l12-8Z'
}
const icon=n=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[n]+'"/></svg>'
const dialog=document.querySelector('dialog'),article=document.querySelector('article')
const meters=['2/4','3/4','4/4','5/4','6/8','7/8','9/8','12/8']
function chromeUI(){
 document.documentElement.lang=en?'en':'zh-CN'
 $('locale').textContent=en?'中':'EN'
 $('preset').innerHTML='<span></span>'+icon('down');$('preset').firstChild.textContent=soundLabel();$('preset').setAttribute('aria-label',L('音源','Sounds')+' · '+soundLabel())
 $('speed').textContent=s.bpm+' BPM'
 for(const [id,label] of Object.entries({tick:L('节拍器','Metronome'),settings:L('设置','Settings'),full:L('全屏','Fullscreen'),back:L('返回','Back'),close:L('关闭','Close')})){
  $(id).innerHTML=icon(id);$(id).setAttribute('aria-label',label)
 }
 $('tick').classList.toggle('on',metro)
 document.querySelector('footer').innerHTML=['chord','bass','tone','walk','sustain'].map((k,i)=>'<button data-action="'+k+'" class="'+([s.chord,s.bass,true,s.walk,latched||pedal][i]?'on':'')+'">'+icon(k)+L(['和弦','低音','触键','行走低音','踏板'][i],['Chords','Bass','Tone keys','Walking bass','Pedal'][i])+'</button>').join('')
}
const portrait=matchMedia('(max-aspect-ratio:1/1)')
function board(){
 let html=''
 for(let row=0;row<4;row++)for(let col=0;col<14;col++){
  let c=chordAt(col,row,1<<row,s.slots)
  let area=portrait.matches?[row+1+(col>=8?4:0),col%8+1]:[row+1,col+1]
  html+='<div class="key" role="button" tabindex="0" data-key="c'+row+'-'+col+'" style="grid-area:'+area.join('/')+'"><div class="cap">'+c.label[0]+'<small>'+c.label.slice(1)+c.type+'</small></div></div>'
 }
 $('chords').innerHTML=html+'<div role="button" tabindex="0" class="key" style="grid-area:'+(portrait.matches?'5/7':'1/15')+'" data-key="slash"><div class="cap">/</div></div>'
 render()
}
function pads(){
 let svg='',i=0
 for(let j=0;j<16;j++){
  let short=j%4===3,a=(-73+j*5.28)*Math.PI/180
  const pt=(r,t)=>[435+r*Math.sin(t),463-r*Math.cos(t)]
  let [x,y]=pt(433,a),[u,v]=pt(373,(-72+i*6.86)*Math.PI/180)
  let angle=short?a*180/Math.PI:Math.atan2(x-u,v-y)*180/Math.PI
  let len=short?9:Math.hypot(u-x,v-y),key=short?'o'+Math.floor(j/4):'t'+i++
  svg+='<g class="pad" data-key="'+key+'" tabindex="0" role="button" transform="translate('+x+' '+y+') rotate('+angle+')"><g class="face"><rect x="-17" y="-18" width="34" height="'+(len+36)+'" rx="15" fill="url(#gold)" stroke="#ffe2ab" stroke-width="1.2"/><ellipse rx="12" ry="14" cy="'+(short?4:0)+'" fill="url(#well)"/>'+(short?'<text text-anchor="middle" y="9" fill="white" font-size="14">+'+key[1]+'</text>':'<ellipse cy="'+len+'" rx="12" ry="14" fill="url(#well)"/>')+'</g></g>'
 }
 $('tones').insertAdjacentHTML('beforeend',svg)
}
function render(){
 let c=current,ns=types[c.type].map(n=>mod(n+c.pc)),names=c.label.includes("♯")||["D","A","E","B"].includes(c.label)&&!c.type.startsWith("m")?sharp:flat
 let title=c.label+c.type+(c.slash==null?'':'/'+names[c.slash])
 if($('name').textContent!==title){$('name').textContent=title;$('name').animate([{opacity:.45,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:180})}
 $('notes').textContent=types[c.type].map(n=>spell(c,n)).join(' ')
 const tones=toneNotes(c,s,oct),pressed=[...active.values()].map(o=>o.key)
 for(let el of all('[data-key]')){
  let k=el.dataset.key
  el.classList.toggle('down',pressed.includes(k))
  el.classList.toggle('sel',k==='slash'?armed:k[0]==='o'?+k[1]===oct:k[0]==='c'&&+k.slice(3)===c.col&&(c.mask&(1<<+k[1])))
  if(k[0]==='t'){let n=tones[+k.slice(1)];el.setAttribute('aria-label',names[mod(n)]+(Math.floor(n/12)-1))}
 }
 let white='',black='',x=0
 const live=[...active.values()].filter(o=>o.key?.startsWith('t')).map(o=>mod(o.n))
 for(let i=0;i<24;i++){
  let b=[1,3,6,8,10].includes(i%12),color=live.includes(i%12)?'#fa9050':ns.includes(i%12)?'#e6b875':b?'#241b16':'#ede3d1'
  let rect='<rect x="'+(x-(b?5:0))+'" width="'+(b?10:16)+'" height="'+(b?39:63)+'" rx="2" fill="'+color+'" stroke="#35271e"/>'
  if(b)black+=rect;else{white+=rect;x+=17.1}
 }
 $('piano').innerHTML=white+black
}
function press(id,key,pressure=.5){
 unlock()
 let held=[...active.values()].filter(o=>o.key?.startsWith('c'))
 let o={key};active.set(id,o)
 if(key==='slash')armed=!armed
 else if(key[0]==='o')oct=+key[1]
 else if(key[0]==='t'){
  o.n=toneNotes(current,s,oct)[+key.slice(1)]
  play(o.n,'T',id,Math.min(1.35,(.65+pressure*.7)*(.4+s.sensitivity*.008)))
 }else{
  let col=+key.slice(3),row=+key[1],mask=1<<row
  for(let h of held)if(+h.key.slice(3)===col)mask|=1<<+h.key[1]
  let c=chordAt(col,row,mask,s.slots)
  if(armed||s.walk&&held.length&&col!==current.col){
   current.slash=c.pc;armed=false;mute('B');if(s.bass)play(36+c.pc,'B',id)
  }else{current=c;accompany(id)}
 }
 render()
}
function lift(id){
 let o=active.get(id);if(!o)return
 active.delete(id);release(id)
 if(o.key?.startsWith('c')&&![...active.values()].some(a=>a.key?.startsWith('c')))clearTimeout(arpTimer)
 render()
}
const surface=document.querySelector('section')
surface.oncontextmenu=e=>e.preventDefault()
surface.onpointerdown=e=>{
 let key=e.target.closest('[data-key]')?.dataset.key
 if(!key||e.button!==0)return
 e.preventDefault();surface.setPointerCapture(e.pointerId);press(e.pointerId,key,e.pressure)
}
surface.onpointermove=e=>{
 let id=e.pointerId,o=active.get(id)
 if(!o)return
 let k=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-key]')?.dataset.key
 if(!k||k===o.key||k[0]!==o.key[0]||!['c','t'].includes(k[0]))return
 const start=+o.key.slice(1),end=+k.slice(1)
 lift(id)
 if(k[0]==='t'&&!s.mono)for(let i=start+Math.sign(end-start);i!==end;i+=Math.sign(end-start))play(toneNotes(current,s,oct)[i],'T','slide',.86,350)
 press(id,k,e.pressure)
}
surface.onlostpointercapture=surface.onpointercancel=surface.onpointerup=e=>lift(e.pointerId)
function panic(){active.clear();clearTimeout(arpTimer);mute();pedal=false;latched=false;armed=false;chromeUI();render()}
window.onblur=panic
document.onvisibilitychange=()=>{if(document.hidden){metro=false;metronome();panic()}}
portrait.onchange=()=>{panic();board()}
window.onkeydown=e=>{
 if(dialog.open||e.altKey||e.ctrlKey||e.metaKey||e.repeat)return
 const i='1234567890-='.indexOf(e.key)
 if(e.code==='Space'){e.preventDefault();pedal=true;updatePedal()}
 else if(i>=0)press(e.code,'t'+i)
 else if(['Enter'].includes(e.key)&&e.target.dataset.key)press(e.code,e.target.dataset.key)
 else{let j='qwertyuiopasdfghjkl;zxcvbnm,./'.indexOf(e.key.toLowerCase());if(j>=0)press(e.code,'c'+Math.floor(j/10)+'-'+(j%10+2))}
}
window.onkeyup=e=>{if(e.code==='Space'){pedal=false;updatePedal()}lift(e.code)}

let page='main',onlyFav=false
const labels=()=>({sounds:L('音源','Sounds'),import:L('导入音源','Import sounds'),main:L('设置','Settings'),chord:L('和弦','Chords'),bass:L('低音','Bass'),tone:L('触键','Tone keys'),time:L('节拍器','Metronome'),preset:L('预设','Presets'),slots:L('扩展和弦','Extended chords'),patterns:L('琶音音型','Arpeggio patterns'),mixer:L('混音','Mixer'),help:L('演奏指南','Playing guide')})
const escapeHTML=str=>String(str).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
function openPage(p){
 page=p
 if(!dialog.open)dialog.showModal()
 $('back').style.visibility=p==='main'?'hidden':'visible'
 $('title').textContent=labels()[p]
 const nav=(k,t='')=>'<button data-page="'+k+'">'+labels()[k]+'<span>'+escapeHTML(t)+'</span>'+icon('next')+'</button>'
 const action=(k,t)=>'<button data-do="'+k+'">'+t+'</button>'
 const check=(k,t)=>'<label>'+t+'<input type="checkbox" data-field="'+k+'" '+(s[k]?'checked':'')+'></label>'
 const range=(k,t,min=0,max=100)=>'<label>'+t+' <span>'+s[k]+'</span><input type="range" min="'+min+'" max="'+max+'" value="'+s[k]+'" data-field="'+k+'"></label>'
 const select=(k,t,opts)=>'<label>'+t+'<select data-field="'+k+'">'+opts.map((x,i)=>'<option value="'+i+'" '+(+s[k]===i?'selected':'')+'>'+x+'</option>').join('')+'</select></label>'
 const sus=k=>select('sus'+k,L('延音','Sustain'),L(['松手即止','始终开启','跟随踏板'],['Off','Always','Pedal']))
 const volume=k=>range('vol'+k,L('音量','Volume'))
 let html=''
 if(p==='sounds')html=libraryView()
 if(p==='import')html=importView()
 if(p==='main')html=nav('sounds',soundLabel())+nav('preset',presetName)+nav('mixer')+nav('chord')+nav('bass')+nav('tone')+nav('slots')+nav('time',s.bpm+' BPM')+action('midi',midi?'MIDI ✓':L('连接 MIDI 延音踏板','Connect MIDI pedal'))+nav('help')
 if(p==='main'&&getComputedStyle($('full')).display==='none')html+=action('fullscreen',L('全屏','Fullscreen'))
 if(p==='mixer')html=['chord','bass','tone','time'].map((k,i)=>range('vol'+'CBTM'[i],labels()[k])).join('')
 if(p==='chord')html=check('chord',L('播放和弦','Play chords'))+select('mode',L('演奏方式','Mode'),L(['齐奏','琶音'],['Chord','Arpeggio']))+(s.mode?nav('patterns',patternName(s.pattern))+select('rate',L('音符时值','Division'),['1/4','1/8','1/8 T','1/16'])+range('bpm','BPM',30,240):'')+select('shift',L('和弦排列','Chord shift'),L(['低','中','高'],['Lower','Middle','Higher']))+check('root',L('弹奏根音','Play root note'))+check('invert',L('自动转位','Chord inversion'))+range('low',L('最低音','Lowest note')+' · '+sharp[s.low%12]+(Math.floor(s.low/12)-1),36,65)+sus('C')+volume('C')
 if(p==='bass')html=check('bass',L('播放低音','Play bass'))+check('walk',L('行走低音','Walking bass'))+sus('B')+volume('B')
 if(p==='tone')html=select('scaleMode',L('模式','Mode'),L(['智能和弦音','音阶'],['Smart notes','Scale']))+(s.scaleMode?select('tonic',L('主音','Key'),sharp)+select('scale',L('音阶','Scale'),scales.map(x=>en?x.en:x.zh))+select('anchor',L('主音触键','Root key'),Array.from({length:12},(_,i)=>i+1)):'')+check('plus',L('升一个八度','+1 octave'))+check('mono',L('单音模式','Monophonic'))+sus('T')+range('sensitivity',L('触键灵敏度','Sensitivity'))+volume('T')
 if(p==='time')html=action('metro',metro?L('停止','Stop'):L('开始','Start'))+range('bpm','BPM',30,240)+select('meter',L('拍号','Meter'),meters)+volume('M')
 if(p==='slots')html=masks.map((m,i)=>'<div class="row"><span style="line-height:12px;color:#a25231">'+[1,2,4,8].map(b=>b&m?'●':'○').join('<br>')+'</span><select data-slot="'+i+'">'+Object.keys(types).map(x=>'<option value="'+x+'" '+(s.slots[i]===x?'selected':'')+'>'+ (x||L('大三','Major'))+'</option>').join('')+'</select><button data-preview="'+i+'" aria-label="'+L('试听','Preview')+'">'+icon('play')+'</button></div>').join('')
 if(p==='patterns')html=action('filter',onlyFav?L('显示全部','Show all'):L('只看收藏','Favorites only'))+patterns.map((seq,i)=>onlyFav&&!favorites.includes(i)?'':'<div class="row"><button data-pattern="'+i+'" class="'+(s.pattern===i?'on':'')+'">'+patternName(i)+' '+[...seq].map(n=>'▁▂▃▄▅▆'[n]).join('')+'</button><button data-fav="'+i+'">'+(favorites.includes(i)?'★':'☆')+'</button></div>').join('')
 if(p==='preset')html='<div class="row"><input type="text" maxlength="24" placeholder="'+L('预设名称','Preset name')+'"><button data-do="save">'+L('保存当前','Save current')+'</button></div>'+action('reset',L('三角钢琴 · 默认','Grand Piano · Default'))+presets.map((x,i)=>'<div class="row"><button data-load="'+i+'">'+escapeHTML(x.name)+'</button><button data-delete="'+i+'">'+L('删除','Delete')+'</button></div>').join('')
 if(p==='help')html=L('<p>点圆键选择和弦。在同一列同时按下多个键，可触发扩展和弦。点 / 再选一个圆键指定低音。</p><p>沿金色长键滑奏。短键切换八度。打开行走低音后，按住和弦，再点另一列改变低音。</p><p>各声部可设置延音方式。跟随踏板时，轻点踏板锁定，或按住空格。数字行弹触键，Q、A、Z 三行弹和弦。</p>','<p>Tap a circle for a chord. Combine keys in one column for extensions. Tap / then a chord to set the bass.</p><p>Glide over long gold keys. Short keys change octaves. With Walking bass on, hold a chord and tap another column to move the bass.</p><p>Choose Pedal sustain per channel. Tap Pedal to latch or hold Space. Number keys play tones. Q, A and Z rows play chords.</p>')+'<a href="samples/CREDITS.txt" target="_blank">Salamander Grand Piano · CC BY 3.0</a>'
 if(['chord','tone','bass'].includes(p))html=nav('sounds',instrumentName(selectedSound(p[0].toUpperCase())))+html
 article.innerHTML=html;article.scrollTop=0;article.animate([{opacity:.35,transform:'translateX(6px)'},{opacity:1,transform:'none'}],{duration:190})
}
function patternName(i){
 const seq=[...patterns[i]].map(Number),up=seq.every((n,j)=>!j||n>seq[j-1]),down=seq.every((n,j)=>!j||n<seq[j-1])
 const shape=up?0:down?1:seq[0]===seq.at(-1)?(seq[0]<seq[1]?2:3):seq[0]<seq[1]?4:5
 return L(['上行','下行','往返','回旋','跳进','折返'],['Rise','Fall','Arch','Turn','Leap','Echo'])[shape]+' '+(i+1)
}
function toggleMetro(){unlock();metro=!metro;metronome();chromeUI()}
$('tick').onclick=toggleMetro
$('speed').onclick=()=>openPage('time')
$('preset').onclick=()=>{libraryTab='all';openPage('sounds')}
$('locale').onclick=()=>{en=!en;chromeUI();save()}
$('settings').onclick=()=>openPage('main')
$('back').onclick=()=>openPage(page==='patterns'?'chord':page==='import'?'sounds':'main')
$('close').onclick=()=>dialog.close()
dialog.onclick=e=>{if(e.target===dialog)dialog.close()}
$('full').onclick=async()=>{
 try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
 catch{message(L('请用浏览器「添加到主屏幕」打开','Use Add to Home Screen in your browser'))}
}
document.querySelector('footer').onclick=e=>{
 let k=e.target.closest('button')?.dataset.action
 if(!k)return
 if(k==='tone')return openPage('tone')
 if(k==='sustain'){
  latched=!latched
  if(latched&&![s.susC,s.susB,s.susT].includes(2)){s.susT=2;message(L('触键延音已跟随踏板','Tone keys now follow pedal'))}
  updatePedal()
 }else{s[k]=!s[k];if(!s[k]&&k==='chord'){clearTimeout(arpTimer);mute('C')}if(!s[k]&&k==='bass')mute('B')}
 save();chromeUI()
}
article.oninput=e=>{
 let t=e.target,k=t.dataset.field
 if(t.dataset.slot!=null){s.slots[t.dataset.slot]=t.value;save();return}
 if(!k)return
 s[k]=t.type==='checkbox'?t.checked:+t.value
 if(t.type==='range')t.previousElementSibling.textContent=t.value
 if(['meter','bpm'].includes(k)&&metro)metronome()
 if(k==='mode'||k==='scaleMode')openPage(page)
 if(k==='chord'||k==='bass'||k.startsWith('sus')){clearTimeout(arpTimer);mute()}
 chromeUI();render();save()
}
article.onchange=e=>{if(e.target.id==='files')return prepareFiles([...e.target.files]);if(e.target.dataset.field==='low')openPage(page)}
article.onclick=async e=>{
 let btn=e.target.closest('button');if(!btn)return
 let d=btn.dataset,pos=article.scrollTop
 if(d.page==='sounds')libraryTab=({chord:'C',bass:'B',tone:'T'})[page]||'all'
 if(d.page)return openPage(d.page)
 if(page==='sounds'||page==='import')return soundClick(d,btn)
 if(d.preview!=null){unlock();mute('demo');for(let n of types[s.slots[d.preview]])play(48+n,'demo',0,.6,1250);return}
 if(d.pattern!=null){
  unlock();s.pattern=+d.pattern;clearTimeout(arpTimer);mute('demo')
  let i=0,seq=patterns[s.pattern]
  function preview(){play(sequence(voicing(current,s),+seq[i++]),'demo',0,.68,370);if(i<seq.length)arpTimer=setTimeout(preview,240)}
  preview()
 }
 if(d.fav!=null){let i=+d.fav;favorites=favorites.includes(i)?favorites.filter(x=>x!==i):[...favorites,i]}
 if(d.do==='fullscreen'){dialog.close();$('full').click();return}
 if(d.do==='filter')onlyFav=!onlyFav
 if(d.do==='metro')toggleMetro()
 if(d.do==='midi'){
  try{
   const access=await navigator.requestMIDIAccess()
   function bind(){midi=access.inputs.size>0;for(let dev of access.inputs.values())dev.onmidimessage=({data:[cmd,cc,val]})=>{if((cmd&240)===176&&cc===64){pedal=val>=64;updatePedal()}}}
   bind();access.onstatechange=bind
   if(!midi)alert(L('未发现 MIDI 输入','No MIDI input'))
  }catch{alert(L('此浏览器无法访问 MIDI','MIDI unavailable in this browser'))}
 }
 if(d.do==='save'){
  let name=article.querySelector('input').value.trim();if(!name)return
  presetName=name;presets=presets.filter(x=>x.name!==name);presets.push({name,s:structuredClone(s)})
 }
 if(d.delete!=null){let item=presets[d.delete];if(!confirm(L('删除预设 ','Delete preset ')+item.name+'?'))return;presets.splice(+d.delete,1);if(presetName===item.name)presetName=''}
 if(d.load!=null||d.do==='reset'){
  let item=presets[d.load];s=structuredClone(item?.s||defaults);presetName=item?.name||'';current=chordAt(6,0,1,s.slots);oct=0;panic();preheat();metronome();dialog.close()
 }
 save();chromeUI();if(dialog.open){openPage(page);article.scrollTop=pos}
}
dialog.onclose=()=>{draft=null;clearTimeout(arpTimer);mute('demo')}
pads();board();chromeUI()
libraryReady.then(()=>{chromeUI();preheat()})


