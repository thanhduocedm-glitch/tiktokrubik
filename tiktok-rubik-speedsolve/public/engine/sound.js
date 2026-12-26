'use strict'
class AudioDesk{
 constructor(muted=true){this.muted=muted;this.song=new Audio();this.slot=0;this.job=0;this.n=-1;this.last=0}
 start(){
  if(this.ctx)return this.ctx.resume().catch(()=>{})
  const a=this.ctx=new AudioContext({latencyHint:'interactive'})
  this.master=a.createGain();this.master.gain.value=.6
  this.master.connect(a.destination)
  if(a.createMediaStreamDestination){this.record=a.createMediaStreamDestination();this.master.connect(this.record)}
  this.bus=a.createGain();this.guard=a.createDynamicsCompressor()
  this.voices=new Set()
  this.guard.threshold.value=-10;this.guard.knee.value=6;this.guard.ratio.value=5
  this.guard.attack.value=.002;this.guard.release.value=.105
  this.bus.connect(this.guard);this.guard.connect(this.master)
  this.songBus=a.createMediaElementSource(this.song);this.songBus.connect(this.master)
  this.ready=this.load().catch(err=>{console.warn('Không tải được tiếng mẫu',err)})
  this.change(this.p)
 }
 change(p){
  if(!p)return
  this.p=p
  if(this.muted||!this.ctx){this.song.pause();if(this.master)this.master.gain.value=0;return}
  this.master.gain.value=.7;this.bus.gain.value=p.volume/100
  if(!p.track){this.song.pause();this.lastSong='';return}
  this.song.volume=p.music/100
  const play=id=>{if(this.lastSong!==id){this.song.src='/song/'+id;this.lastSong=id}this.song.play().catch(()=>{})}
  this.song.onended=()=>!this.muted&&play(p.tracks?.[++this.slot%p.tracks.length]||p.track)
  play(p.track)
 }
 mute(m){
  if(m)this.flush()
  this.muted=m
  if(m)this.paused=true
  if(!m)this.start()
  this.change(this.p)
 }
 async load(){
  const index={"turn0": [0, 4444], "turn1": [4574, 4444], "turn2": [9148, 4444], "turn3": [13722, 4444], "turn4": [18296, 4444], "turn5": [22870, 4444], "turn6": [27444, 4444], "turn7": [32018, 4444], "turn8": [36592, 4444], "turn9": [41166, 4444], "turn10": [45740, 4444], "turn11": [50314, 4444], "slide0": [54888, 4368], "slide1": [59386, 4368], "slide2": [63884, 4368], "slide3": [68382, 4368], "slide4": [72880, 4368], "slide5": [77378, 4367], "hit0": [81875, 3168], "hit1": [85173, 2400], "hit2": [87703, 3168], "hit3": [91001, 4320], "hit4": [95451, 6528], "hit5": [102109, 4704], "hit6": [106943, 3840], "hit7": [110913, 6048], "hit8": [117091, 6144], "hit9": [123365, 4896], "hit10": [128391, 2784], "hit11": [131305, 3552], "hit12": [134987, 1056], "hit13": [136173, 3264], "hit14": [139567, 9120], "hit15": [148817, 4032], "wood": [152979, 4009], "swing": [157118, 5381], "small": [162629, 2961], "bubble": [165720, 9035], "prism": [174885, 25380], "ice": [200395, 35249], "bell": [235774, 96978], "gliss": [332882, 84922], "coin": [417934, 19931], "charge": [437995, 24688], "quake": [462813, 39257], "win": [502200, 83166], "magic": [585496, 30945], "flame": [616571, 15496], "star": [632197, 28235], "iris": [660562, 51934], "servo": [712626, 6608], "ripple": [719364, 25198], "shimmer": [744692, 61920], "orbit": [806742, 225178], "heart": [1032050, 199507], "cold": [1231687, 118109], "blaze": [1349926, 128000], "motor": [1478056, 91476], "void": [1569662, 178199], "divine": [1747991, 95448], "rush": [1843569, 35040], "wind": [1878739, 8160], "soft": [1887029, 5616], "mallet": [1892775, 14880], "plume": [1907785, 34560], "nova": [1942475, 32640], "halo": [1975245, 35520], "lock": [2010895, 5952]}
  const res=await fetch('audio/cube-voices.wav')
  if(!res.ok)throw Error('PCM '+res.status)
  const a=this.ctx,src=await a.decodeAudioData(await res.arrayBuffer()),scale=src.sampleRate/48000
  const samples=src.getChannelData(0),bank=Object.create(null)
  for(const [key,[offset,length]] of Object.entries(index)){
   const start=Math.round(offset*scale),end=Math.round((offset+length)*scale)
   if(end>samples.length)throw Error('Missing cue '+key)
   const buf=a.createBuffer(1,end-start,src.sampleRate)
   buf.copyToChannel(samples.subarray(start,end),0)
   bank[key]=buf
  }
  this.bank=bank
  try{await this.loadPower(bank)}catch(e){console.warn('Không tải được tiếng năng lượng',e)}
 }
async loadPower(bank){
  const r=await fetch('audio/rubik-power.wav')
  if(!r.ok)throw Error('Power bank '+r.status)
  const data=await this.ctx.decodeAudioData(await r.arrayBuffer()),ratio=data.sampleRate/24000
  const pcm=data.getChannelData(0)
  for(const [k,[offset,len]] of Object.entries({"facet":[0,5136],"edge":[5264,3030],"dew":[8422,2520],"metal":[11070,7393],"petal":[18591,10032],"mist":[28751,11520],"zap":[40399,9792],"twist":[50319,9119],"glow":[59566,34224],"dust":[93918,30000],"bubble":[124046,18360],"drop":[142534,15360],"flare":[158022,33889],"prism":[192039,32880],"seal":[225047,20400],"rift":[245575,41952],"blast":[287655,33144],"draw":[320927,17184],"warp":[338239,15840],"spark":[354207,592],"toy0":[354927,6312],"toy1":[361367,6624],"toy2":[368119,4680],"toy3":[372927,4080],"toy4":[377135,6552],"toy5":[383815,4944],"toy6":[388887,4417],"toy7":[393432,4848],"toy8":[398408,4344],"toy9":[402880,8160],"toy10":[411168,6936]})){
   const lo=Math.round(offset*ratio),hi=Math.round((offset+len)*ratio)
   if(hi>pcm.length)throw Error(k)
   const buf=this.ctx.createBuffer(1,hi-lo,data.sampleRate)
   buf.copyToChannel(pcm.subarray(lo,hi),0)
   bank[k]=buf
  }
 }
 // The visual energy track only counts a sticker on its first correct position AND orientation.
 energySound(j,m,fx,total){
  const tier=fx.i,tempo=this.tempo,scale=(this.p.powerVolume??68)/100
  if(!scale||!this.p.confetti||j.slip||j.kind!=='gift'||typeof GripStudio==='undefined'||!this.bank?.prism)return
  const a=GripStudio.energy(j,m),now=m.cut+m.show
  if(!a.total)return
  const speed=Math.max(.85,Math.min(1.32,Math.sqrt(tempo)))
  const play=(k,gain,rate=1,delay=0,pan=0)=>this.play(k,gain*scale,rate,delay,pan)
  // Coalesce simultaneous glints, skip missed ones when seeking and leave room between consecutive clicks.
  const latest=a.live.at(-1)
  if(latest&&latest.q.cut>this.sparkCut){
   const {q,age}=latest
   this.sparkCut=q.cut
   if(age/tempo<.105&&(now-this.sparkAt)/tempo>.116){
    this.sparkAt=now
    const amount=q.total/a.total
    const weight=Math.min(1,Math.sqrt(q.gain/Math.max(1,a.total*.18)))
    const side=this.plan[q.cut-1]?.view?.hand||0
    const key=['edge','dew','facet','edge','facet','mist','spark','dew','spark','edge'][tier]
    play(key,(key==='mist'?.109:.208)*(.69+.38*weight),(.91+.25*amount)*(q.cut%2?1.018:.982),0,side*.21)
    if(amount<.995&&Math.floor(amount*4)>Math.floor(q.before/a.total*4)&&(now-this.chargedAt)/tempo>.42&&m.show<-.83){
     this.chargedAt=now
     const collect=['petal','petal','drop','metal','dust','zap','twist','bubble','warp','metal'][tier]
     play(collect,tier===4?.092:.152,1.13+.18*amount,Math.min(.29,.253/tempo),-side*.13)
    }
   }
  }
  if(a.full&&!this.inhale&&m.show>=-.065){
   this.inhale=true
   if(m.show<.12){
    const dark=[5,7,8,9].includes(tier)
    play(dark?'warp':'draw',tier===0?.12:.245,Math.max(.82,Math.min(2.45,(dark?.42:.56)*tempo/Math.max(.19,.335-m.show))))
   }
  }
  if(!a.full||this.flared||m.show<.301)return
  this.flared=true
  if(m.show>.53)return
  // A compact impact at the bright core, a second texture as the particles spread.
  const layers=[
   [['mist',.23,1],['edge',.20,.96,.047]],
   [['petal',.34,.96],['dust',.25,1.06,.028],['dew',.12,.89,.14]],
   [['drop',.27,.96],['glow',.29,1.14,.03],['mist',.15,1.18,.089]],
   [['mist',.26,.84],['metal',.25,.82,.034],['glow',.26,.98,.073]],
   [['prism',.39,.96],['edge',.23,1,.037],['dust',.116,1.19,.091]],
   [['flare',.42,1.01],['zap',.168,.72,.065]],
   [['seal',.34,.97],['twist',.20,.89,.032],['spark',.24,1.09,.052]],
   [['rift',.315,1.17],['prism',.28,.93,.012],['bubble',.18,.89,.045]],
   [['rift',.39,1.01],['zap',.17,.86,.04]],
   [['blast',.37,.95],['metal',.19,.93,.054],['glow',.24,1.04,.07]]
  ][tier]
  for(const [key,g,r,d=0] of layers)play(key,g,r*speed,d/tempo,0)
 }
 dockPan(total){
  const p=this.p
  if(typeof Arena!=='undefined'&&Arena.plans){
   const plan=p.standPlan>=0?p.standPlan:Arena.studios[this.currentRoom??p.roomId]?.plan
   const x=Arena.plans[plan]?.[total%4]?.[0]
   if(x!=null)return (x-360)/770
  }
  return total%2?.24:-.24
 }

 async loadRooms(){
  if(!this.bank||this.loadingRooms||this.p?.layout!=='room')return
  this.loadingRooms=true
  try{
   for(let i=0;i<5;i++){
    if(this.bank['room'+i])continue
    const file=await fetch('audio/room'+i+'.wav')
    if(file.ok)this.bank['room'+i]=await this.ctx.decodeAudioData(await file.arrayBuffer())
   }
  }catch{}finally{this.loadingRooms=false}
 }
 stopVoice(){
  if(this.utterance&&window.speechSynthesis)speechSynthesis.cancel()
  this.utterance=null
 }
 release(node,dt=.017){
  if(!node)return
  const t=this.ctx.currentTime
  node.gain.gain.cancelScheduledValues(t)
  node.gain.gain.setTargetAtTime(0,t,dt*.24)
  try{node.src.stop(t+dt)}catch{}
 }
 flush(){
  if(!this.ctx)return
  for(const v of this.voices)this.release(v)
  this.voices.clear()
  this.bed=null
  this.stopVoice()
 }
 play(key,level,rate=1,delay=0,pan=0,loop=false,mechanical=false){
  const a=this.ctx,buf=this.bank?.[key]
  if(!buf||this.muted||!this.p?.volume)return
  if(this.voices.size>18)return
  const start=a.currentTime+Math.max(0,delay),src=a.createBufferSource(),gain=a.createGain()
  src.buffer=buf;src.playbackRate.value=rate;src.loop=loop
  if(!mechanical&&this.bank.toy0&&!loop&&!key.startsWith('room'))level*=3.35
  const vol=gain.gain
  vol.value=loop?0:level
  if(loop)vol.setTargetAtTime(level,start,.028)
  src.connect(gain)
  const route=a.createStereoPanner();route.pan.value=pan;gain.connect(route);route.connect(this.bus)
  const track={src,gain,route,loop}
  this.voices.add(track)
  src.onended=()=>{this.voices.delete(track);src.disconnect();gain.disconnect();route.disconnect()}
  src.start(start)
  return track
 }
 underlay(fx,m){}
 // Avatar Cube LIVE 1.0.7 gain staging. Keep the separate power-bank boost off mechanical cues.
 mechanical(key,level,rate,delay,pan=0){
  return this.play(key,level,rate,delay,pan,false,true)
 }
 beats(j,m,fx){
  const seq=Cut.schedule(j.n),now=m.show+m.reveal,tempo=this.tempo,id=fx.i
  // Only schedule up to 105 ms ahead. The entire layer approaches the same 90-degree stop.
  while(this.n<seq.length){
   const q=seq[this.n]
   // The hand starts recovering at the 90-degree stop, before the end of this step.
   const lock=q.begin+(q.until-q.begin)*(q.pivot+(1-q.pivot)*.608)
   const until=(m.land+lock*(m.cut-.428)-now)/tempo
   if(until>.105)break
   const i=this.n++,last=i===seq.length-1,s=this.plan[i-1]
   if(until<-.034||(!last&&now-this.last<.055*tempo))continue
   this.last=now
   const time=(q.until-q.begin)*(m.cut-.428)/tempo,pos=(s.layer+s.width*.5)/j.n-.5
   const pan=s.axis===0?pos*.92:s.dir*(s.axis===2?.24:.13)
   const rate=(last?.9:1+.027*(i%5-2))*(s.axis===1?.97:1.04)*Math.min(1.25,Math.max(.88,tempo))
   const trueClick=Math.max(0,until-.012)
   const slow=Cut.ease(.09,.23,time)
   const volume=[.60,.52,.42,.57,.46,.51,.48,.38,.42,.48][id]
   this.mechanical('turn'+((i*7+j.seq+s.axis)%12),volume*(.89+.19*slow),rate,Math.max(0,trueClick-.048/rate),pan)
   const hard=[i%3,10,11,9,i%2?6:15,3,5,13,13,8][id]
   this.mechanical('hit'+hard,last?.58:[.3,.24,.22,.26,.165,.34,.29,.27,.32,.15][id],rate*(id===4?1.11:id===9?.76:1),trueClick,pan)
   if(last){this.mechanical('lock',.48,.95,trueClick);this.mechanical('hit4',.46,1.16,trueClick+.009)}
  }
  // Speed and pan of the sliding sound follow the face being rotated.
  const idx=m.grid.cuts,s=this.plan[idx],q=seq[idx+1]
  if(!s||this.rub===idx||m.enter<1||m.swing<.105||m.swing>.608)return
  this.rub=idx
  const span=(m.cut-.428)*(q.until-q.begin)*(1-q.pivot)/tempo,rem=(.608-m.swing)*span
  if(rem<.074)return
  const side=s.view?.hand!=null?.37*s.view.hand:s.axis===0?(s.layer/j.n-.5)*.72:.34*s.dir
  const swing=span>.196||s.width>1
  const k=id===6?'servo':swing?'wind':id===0?'slide'+idx%6:'soft'
  const speed=Math.max(.53,Math.min(1.58,(this.bank?.[k]?.duration||.09)/rem))
  const node=this.mechanical(k,(swing?.16:id===0?.12:.08),speed,0,-side)
  if(node)node.route.pan.linearRampToValueAtTime(side,this.ctx.currentTime+rem*.86)
 }
 arrive(fx){this.play('wood',.28,1);this.play(this.bank?.toy9?'toy9':'hit3',.135,.92,.016)}
 reward(fx){this.play('wood',.21,.84);this.play('lock',.09,1,.022)}
 event(j,m,paused,manualOnly=false,total=0){
  if(!this.ctx||this.muted||!this.p)return
  if(!j){
   if(this.job){
    if((manualOnly&&!total)||!this.landed)this.flush()
    else if(this.bed){this.release(this.bed);this.bed=null}
   }
   if(!total&&this.voices.size&&this.job)this.flush()
   this.job=0
   return
  }
  if(paused){
   if(!this.paused){this.flush();this.paused=true}
   return
  }
  const fx=Themes.get(j,'sound')
  const tool=j.mix?.sound?fx:Themes.get(j,'tool')
  const tempo=this.p.speed*(j.pace||1)*(this.previewRate||1)
  const time=m.show+m.reveal
  const fresh=this.job!==j.seq||this.seed!==(j.seed||j.seq)||this.size!==j.n||time<this.time-.085
  this.time=time
  if(fresh){
   if(this.job&&!this.landed)this.flush()
   this.job=j.seq;this.seed=j.seed||j.seq;this.size=j.n
   this.sparkCut=0;this.sparkAt=this.chargedAt=-20;this.inhale=this.flared=false
   this.hit=false;this.applause=false;this.out=false;this.landed=false
   this.plan=Puzzle.plan(j.n,j.seed||j.seq);this.rub=-1;this.accent=0
  }
  if(fresh||this.paused||tempo!==this.tempo){
   if(!fresh&&!this.paused)this.flush()
   this.tempo=tempo;this.paused=false
   this.n=Math.max(1,m.grid.cuts+(m.hitAge<.033?0:1))
   this.last=-1;this.rub=-1
  }
  if(m.enter>=.83&&!this.hit){
   this.hit=true
   if(m.progress<.09){
    this.arrive(tool)
   }
  }
  this.underlay(tool,m)
  this.energySound(j,m,fx,total)
  if(m.show<.045)this.beats(j,m,tool)
  if(m.show>=0&&!this.applause){
   this.applause=true
   if(m.show<.24){
    this.reward(fx)
    if(this.p.voice>0&&window.speechSynthesis){
     const vi=this.p.lang==='vi'
     const say=new SpeechSynthesisUtterance((j.kind==='warm'?(vi?'Đáp án là ':'It is '):j.id?(vi?'Cảm ơn ':'Thank you '):(vi?'Chào bạn ':'Welcome '))+j.nick)
     say.lang=vi?'vi-VN':'en-US';say.volume=this.p.voice/100
     const voice=speechSynthesis.getVoices().find(v=>v.name===this.p.voiceName&&v.lang.startsWith(this.p.lang))
     if(voice)say.voice=voice
     if(!speechSynthesis.speaking){this.utterance=say;speechSynthesis.speak(say)}
    }
   }
  }

  if(m.push>(this.p.shelf?.224:.045)&&!this.out){
   this.out=true
   if(m.push<.42){
    const rate=Math.max(.83,Math.min(1.67,tempo))
    this.play('rush',.086,rate*(fx.i===8?.86:1.07),0,this.dockPan(total)*.45)
   }
  }
  if(m.push>=(this.p.shelf?.682:.845)&&!this.landed){
   this.landed=true
   if(this.p.shelf&&m.push<.78){
    const pan=this.dockPan(total)
    this.play(this.bank?.toy10?'toy10':'hit3',.246,.83,0,pan)
    this.play('wood',.28,.84,.016,pan)
   }
  }
 }
}

