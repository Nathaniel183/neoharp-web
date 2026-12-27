// PCM SoundFont 2 reader. Resolve key, velocity and tuning zones for a single preset.
function readFont(bytes){
 const view=new DataView(bytes),chunks={},decoder=new TextDecoder()
 const u16=i=>view.getUint16(i,true),u32=i=>view.getUint32(i,true)
 const text=(i,n)=>decoder.decode(new Uint8Array(bytes,i,n)).split('\0')[0].trim()
 if(text(0,4)!=='RIFF'||text(8,4)!=='sfbk')throw Error('SF2')
 function scan(i,end,level){
  while(i+8<=end){
   let id=text(i,4),len=u32(i+4),p=i+8
   if(p+len>end)throw Error('SF2')
   if(id==='LIST'&&level===0)scan(p+4,p+len,1)
   else chunks[id]={p,len}
   i=p+len+(len%2)
  }
 }
 scan(12,bytes.byteLength,0)
 const record=(key,i,size)=>{
  if(!chunks[key]||i<0||(i+1)*size>chunks[key].len)throw Error('SF2')
  return chunks[key].p+i*size
 }
 const names=[]
 for(let i=0;i+1<chunks.phdr.len/38;i++){
  let p=record('phdr',i,38)
  names.push(u16(p+22)+' · '+u16(p+20)+'  '+text(p,20))
 }
 if(!names.length||!chunks.smpl)throw Error('SF2')
 function zones(preset,index){
  let key=preset?'phdr':'inst',size=preset?38:22,prefix=preset?'p':'i'
  const offset=preset?24:20
  let start=u16(record(key,index,size)+offset),end=u16(record(key,index+1,size)+offset)
  let result=[],global={}
  for(let i=start;i<end;i++){
   let a=u16(record(prefix+'bag',i,4)),b=u16(record(prefix+'bag',i+1,4)),g={}
   for(let j=a;j<b;j++){
    let p=record(prefix+'gen',j,4),id=u16(p)
    g[id]=id===41||id===53?u16(p+2):view.getInt16(p+2,true)
   }
   if(g[preset?41:53]==null)global=g
   else result.push({...global,...g})
  }
  return result
 }
 function program(index){
  const list=[],cache=new Map()
  for(const p of zones(true,index)){
   if(!cache.has(p[41]))cache.set(p[41],zones(false,p[41]))
   for(let z of cache.get(p[41])){
    if(list.length>=16384)throw Error('SF2')
    let h=record('shdr',z[53],46),rate=u32(h+36)
    let start=u32(h+20)+(z[0]||0)+(z[4]||0)*32768,end=u32(h+24)+(z[1]||0)+(z[12]||0)*32768
    if(start<0||end<=start||end>chunks.smpl.len/2||rate<8000||rate>96000||end-start>rate*60)continue
    let sum=k=>(z[k]||0)+(p[k]||0)
    let root=(z[58]??view.getUint8(h+40))-sum(51)-(sum(52)+view.getInt8(h+41))/100
    let low=k=>Math.max((p[k]??0)&255,(z[k]??0)&255),high=k=>Math.min((p[k]??32512)>>8,(z[k]??32512)>>8)
    let loopA=(u32(h+28)+(z[2]||0)-start)/rate,loopB=(u32(h+32)+(z[3]||0)-start)/rate
    let loop=(z[54]&1)&&loopA>=0&&loopB>loopA&&loopB<=(end-start)/rate
    list.push({root,low:low(43),high:high(43),min:low(44),max:high(44),gain:Math.min(1,10**(-sum(48)/200)),loop,loopA,loopB,
     decode(ctx){
      const b=ctx.createBuffer(1,end-start,rate),out=b.getChannelData(0)
      const pcm=new Int16Array(bytes,chunks.smpl.p+start*2,end-start)
      for(let i=0;i<out.length;i++)out[i]=pcm[i]/32768
      return b
     }})
   }
  }
  if(!list.length)throw Error('SF2')
  return list
 }
 return {names,program}
}
function noteNumber(filename){
 const stem=filename.replace(/\.[^.]+$/,'')
 let m=stem.match(/(?:^|[\s_.-])([a-g])([#s♯b♭]?)(-?\d)(?=$|[\s_.-])/i)
 let n=m?12*(Number(m[3])+1)+'C D EF G A B'.indexOf(m[1].toUpperCase())+(m[2]?/[b♭]/i.test(m[2])?-1:1:0):/^\d{1,3}$/.test(stem)?Number(stem):NaN
 return n>=0&&n<=127?n:NaN
}
