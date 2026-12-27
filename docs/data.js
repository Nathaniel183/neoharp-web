const roots='G♭ D♭ A♭ E♭ B♭ F C G D A E B F♯ C♯'.split(' ')
const minors='E♭ B♭ F C G D A E B F♯ C♯ G♯ D♯ A♯'.split(' ')
const flat='C D♭ D E♭ E F G♭ G A♭ A B♭ B'.split(' '),sharp='C C♯ D D♯ E F F♯ G G♯ A A♯ B'.split(' ')
const types={'':[0,4,7],m:[0,3,7],'7':[0,4,7,10],sus2:[0,2,7],dim7:[0,3,6,9],maj7:[0,4,7,11],m7:[0,3,7,10],sus4:[0,5,7],'m7-5':[0,3,6,10],'6':[0,4,7,9],'7sus2':[0,2,7,10],'7sus4':[0,5,7,10],madd4:[0,3,5,7],'m+6':[0,3,7,9],dim:[0,3,6],aug:[0,4,8],add9:[0,4,7,14],madd9:[0,3,7,14],mMaj7:[0,3,7,11],9:[0,4,7,10,14],m9:[0,3,7,10,14],maj9:[0,4,7,11,14],11:[0,4,7,10,14,17],13:[0,4,7,10,14,21],'7♭9':[0,4,7,10,13],'7♯9':[0,4,7,10,15],'7♯5':[0,4,8,10],'7♭5':[0,4,6,10],'6/9':[0,4,7,9,14]}
const masks=[3,12,9,6,5,10,7,11,13,14,15]
const defaults={chord:true,bass:true,walk:false,volC:72,volB:74,volT:88,volM:45,susC:1,susB:0,susT:1,mode:0,shift:0,invert:false,low:48,root:true,mono:false,plus:false,sensitivity:75,scale:0,tonic:0,anchor:0,scaleMode:0,bpm:90,meter:2,pattern:0,rate:1,slots:['sus2','dim7','maj7','m7','sus4','m7-5','6','7sus2','7sus4','madd4','m+6']}
const scales=`大调|Major|024579B
自然小调|Natural minor|023578A
大调五声|Major pentatonic|02479
小调五声|Minor pentatonic|0357A
小调布鲁斯|Minor blues|03567A
大调布鲁斯|Major blues|023479
多利亚|Dorian|023579A
弗里几亚|Phrygian|013578A
利底亚|Lydian|024679B
混合利底亚|Mixolydian|024579A
洛克里亚|Locrian|013568A
和声小调|Harmonic minor|023578B
旋律小调|Melodic minor|023579B
和声大调|Harmonic major|024578B
全音|Whole tone|02468A
半音|Chromatic|0123456789AB
半全减|Half–whole|0134679A
全半减|Whole–half|0235689B
增音阶|Augmented|03478B
比博普属|Dominant bebop|024579AB
比博普大调|Major bebop|0245789B
比博普多利亚|Dorian bebop|0234579A
变化属|Altered|013468A
利底亚属|Lydian dominant|024679A
利底亚增|Lydian augmented|024689B
多利亚降二|Dorian ♭2|013579A
混合利底亚降六|Mixolydian ♭6|024578A
洛克里亚升二|Locrian ♮2|023568A
洛克里亚升六|Locrian ♮6|013569A
爱奥尼亚增|Ionian augmented|024589B
多利亚升四|Dorian ♯4|023679A
弗里几亚属|Phrygian dominant|014578A
利底亚升二|Lydian ♯2|034679B
超洛克里亚重降七|Ultralocrian|0134689
匈牙利小调|Hungarian minor|023678B
匈牙利大调|Hungarian major|034679A
双和声大调|Double harmonic|014578B
那不勒斯大调|Neapolitan major|013579B
那不勒斯小调|Neapolitan minor|013578B
波斯|Persian|014568B
阿拉伯|Arabian|024568A
东方|Oriental|014569A
谜语|Enigmatic|01468AB
普罗米修斯|Prometheus|02469A
三全音|Tritone|01467A
主音六声|Major hexatonic|024579
小调六声|Minor hexatonic|02357A
商调式|Shang|0257A
角调式|Jue|0358A
徵调式|Zhi|02579
平调子|Hirajoshi|02378
阴旋法|Insen|0157A
岩户|Iwato|0156A
熊井|Kumoi|02578
琉球|Ryukyu|0457B
巴厘|Pelog|01378
埃塞俄比亚|Ethiopian|02458
苏格兰六声|Scottish hexatonic|02579A
日本阳调|Yo|0257A
利底亚五声|Lydian pentatonic|0467B
属五声|Dominant pentatonic|0247A
小六五声|Minor 6 pentatonic|03579
半减五声|Half-diminished pentatonic|0356A
印度五声|Hindolam|0358A
拉格托迪|Todi|013678B
拉格马尔瓦|Marwa|014679B
拉格普尔维|Purvi|014678B
弗拉门戈|Flamenco|0134578A
西班牙八声|Spanish eight-tone|0134568A`.split('\n').map(line=>{let [zh,en,num]=line.split('|');return {zh,en,steps:[...num].map(x=>parseInt(x,16))}})
const patterns=['0123','3210','012321','321012','0212','2010','0312','3021','0102','2120','012','210','0121','2101','0132','2310','0203','3132','012345','543210','024531','135420','0321','1230','01234321','43210123','013542','245310','0242','4202','03020102','01213542']
const mod=(n,m=12)=>((n%m)+m)%m
function chordAt(col,row,mask,slots){
 const minor=row%2 && !masks.includes(mask), label=(minor?minors:roots)[col]
 const type=slots[masks.indexOf(mask)]??['','m','7','7'][row]
 return {pc:mod((col-6)*7-(minor?3:0)),label,type,col,mask}
}
function sequence(arr,i){return arr[mod(i,arr.length)]+12*Math.floor(i/arr.length)}
function voicing(c,s){
 let notes=types[c.type].map(x=>s.invert?s.low+mod(x+c.pc-s.low):s.low+mod(c.pc-s.low)+x).sort((a,b)=>a-b)
 for(let i=0;i<s.shift;i++)notes.push(notes.shift()+12)
 return notes.sort((a,b)=>a-b).filter(n=>s.root||mod(n)!==c.pc)
}
function toneNotes(c,s,oct){
 const scale=scales[s.scale].steps,smart=!s.scaleMode
 const intervals=smart?types[c.type].map(x=>mod(x)).sort((a,b)=>a-b):scale
 const base=(smart?48+c.pc:60+s.tonic)+12*(oct+Number(s.plus))
 return Array.from({length:12},(_,i)=>!i&&c.slash!=null?36+c.slash:base+sequence(intervals,i-(smart?0:s.anchor)))
}
function spell(c,n){
 const letters='CDEFGAB'
 const degree=({0:0,2:1,3:2,4:2,5:3,6:4,7:4,8:4,9:c.type==='dim7'?6:5,10:6,11:6,13:1,14:1,15:1,17:3,21:5})[n]
 const letter=letters[(letters.indexOf(c.label[0])+degree)%7]
 const delta=mod(c.pc+n-flat.indexOf(letter)+6)-6
 return letter+(delta<0?'♭':'♯').repeat(Math.abs(delta))
}
