'use strict'
const Arena=(()=>{
const {sin,cos,PI,min,max,round,abs}=Math,{unit,ease}=Cut
const tau=2*PI,mix=(a,b,t)=>a+(b-a)*t
const {picture,face}=Tray,{box,grad}=Model
const ink='#071b23',amber='#ffd07b',cyan='#73ffe4',white='#f6fff9'
let web,gl,disabled=false,active3D=false,table,rev=0
const rack=new Map()
function path(g,pts,fill,stroke,l=1){
 g.beginPath();for(let i=0;i<pts.length;i+=2)g.lineTo(pts[i],pts[i+1]);g.closePath()
 if(fill){g.fillStyle=fill;g.fill()}
 if(stroke){g.lineWidth=l;g.strokeStyle=stroke;g.stroke()}
}
function band(g,x,y,w,h,r,stroke,l=1){
 g.beginPath();g.roundRect(x,y,w,h,r);g.strokeStyle=stroke;g.lineWidth=l;g.stroke()
}
function text(g,s,x,y,sz,maxW,col=white,w=700,align='center'){
 g.textAlign=align;g.textBaseline='middle';g.font=w+' '+sz+'px "Segoe UI",Arial,sans-serif'
 g.fillStyle=col;g.fillText(s,x,y,maxW)
}
function disk(g,x,y,r,col){
 g.beginPath();g.arc(x,y,r,0,tau);g.fillStyle=col;g.fill()
}
function pool(g,x,y,w,h,c){
 g.save();g.translate(x,y);g.scale(w,h)
 const f=g.createRadialGradient(0,0,0,0,0,1);f.addColorStop(0,c);f.addColorStop(1,c.slice(0,7)+'00')
 g.fillStyle=f;g.fillRect(-1,-1,2,2);g.restore()
}
function photo(g,im,x,y,d,col){
 disk(g,x,y,d*.5+2,col)
 if(!im){disk(g,x,y,d*.5,ink);return}
 g.save();g.beginPath();g.arc(x,y,d*.5,0,tau);g.clip()
 let m=min(im.width,im.height);g.drawImage(im,(im.width-m)/2,(im.height-m)/2,m,m,x-d/2,y-d/2,d,d);g.restore()
}
function bolt(g,x,y,col){
 disk(g,x,y,3.3,'#000a');disk(g,x,y-.7,2.55,col)
 path(g,[x-1,y+1,x+1,y-1],null,'#050f1b',.9)
}
const forms=[0x3f,6,0x5b,0x4f,0x66,0x6d,0x7d,7,0x7f,0x6f]
function digits(g,s,x,y,height,col,dim='#182d31',maxW=226,glow=0){
 const scale=min(height/64,maxW/((s.length-1)*40+12));g.save();g.translate(x,y);g.scale(scale,scale);g.transform(1,0,-.058,1,0,0)
 g.translate(-((s.length-1)*40+12)/2,-32)
 function bar(x,y,a,c){
  g.save();g.translate(x,y);g.rotate(a)
  path(g,[-13,0,-9,-3.35,9,-3.35,13,0,9,3.35,-9,3.35],c);g.restore()
 }
 for(let ch of s){
  if(ch==='.'){disk(g,4,59,3.9,col);g.translate(12,0);continue}
  let mask=forms[+ch]||0
  for(let i=0;i<7;i++){
   const on=mask&(1<<i),vert=![0,3,6].includes(i)
   g.shadowBlur=on?glow:0;g.shadowColor=col
   bar([17,31,31,17,3,3,17][i],[3,17.5,46.5,61,46.5,17.5,32][i],vert?PI/2:0,on?col:dim)
  }
  g.translate(40,0)
 }
 g.restore()
}
function emblem(g,x,y,s,col){
 g.save();g.translate(x,y);g.scale(s,s)
 for(let i=0;i<3;i++){
  path(g,[-14,-21,14,-21,10,-15,-10,-15],col)
  path(g,[-14,-21,-18,-15,-4,-3,0,-9],col)
  g.rotate(tau/3)
 }
 g.restore()
}
function board(g,j,m,s,p,t,timer,best,o){
 const vi=p.lang==='vi',n=j?.n||3,k=j?.kind,clr=o.tint
 g.save()
 const y=146-o.large*14
 g.translate(360,y+12);g.scale(.91,.91);g.translate(-360,0)
 for(const x of [119,589]){
  box(g,x,48,15,316,5,grad(g,x,0,x+15,0,'#020508','#617679','#18212a','#07090d'))
  box(g,x+4,111,2,117,0,clr+'9f')
 }
 pool(g,360,63,335,117,'#000711ce')
 panelFrame(g,studio)
 text(g,n+'×'+n,147,59,n>=100?26:43,102,studio.accent,850)
 text(g,vi?'CỠ KHỐI':'GRID',140,88,13,92,'#d2e5ed',700)
 for(let x of [214,489]){box(g,x,29,1.5,56,1,'#315459');disk(g,x,20,1.6,'#567e83')}
 digits(g,timer,350,57,67,o.done?studio.accent:'#fff6da','#16292b',233,8)
 const rx=568
 path(g,[512,24,519,29,524,21,529,29,536,24,533,35,515,35],amber)
 text(g,vi?'KỶ LỤC':'BEST',585,30,16,85,amber,800)
 if(best)digits(g,best.seconds.toFixed(2),rx,59,32,amber,'#2b2b20',106,3)
 else text(g,'–.––',rx,54,32,114,'#c3a76f',650)
 text(g,best?'@'+best.nick:(vi?'Chưa có':'No time'),rx,87,16,132,'#e1e9dc',600)
 const phase=o.done?1:(m?.progress||0)
 box(g,110,108,500,4,1,'#183f46');if(phase)box(g,110,108,500*phase,4,2,clr)
 const row=115
 path(g,[158,row+1,562,row+1,549,row+47,172,row+47],grad(g,0,row,0,row+46,studio.felt,studio.deep,'#0a161c'),clr,1.3)
 const badge=giftStyle(j,'card')
 if(badge)orbitPhoto(g,j,198,row+24,15.5,t,badge)
 else photo(g,face(j),198,row+24,33,clr)
 const extra=j?.series>1?' '+j.ordinal+'/'+j.series:''
 const label=j?(k==='warm'?'':'@')+j.nick+extra:(vi?'Sẵn sàng':'Ready')
 text(g,label,badge?339:345,row+23,24,badge?213:238,badge?.light||white,750)
 if(badge)seal(g,badge,462,row+24,15,t)
 const hit=j?.id&&picture(j.giftPic||'icons/'+j.id+'.webp')
 if(hit)g.drawImage(hit,485,row+4,38,38)
 else emblem(g,508,row+24,.68,clr)
 if(j?.count>1)text(g,'×'+Cut.compactCount(j.count),531,row+30,15,34,amber,900)
 g.restore()
}
function cloth(){
 const c=document.createElement('canvas');c.width=1440;c.height=1600
 const g=c.getContext('2d');g.scale(2,2);g.translate(0,-430)
 let seed=7124
 const rand=()=>{seed=Math.imul(seed,1664525)+1013904223|0;return (seed>>>0)/4294967296}
 g.fillStyle=grad(g,0,440,0,1210,studio.deep,studio.wood,studio.deep,'#151623','#10121a');g.fillRect(0,430,720,800)
 for(let i=0;i<1080;i++){
  const y=430+rand()*770,x=rand()*880-210
  g.beginPath();g.moveTo(x,y);g.bezierCurveTo(x+59,y-1,x+190,y-2,x+250+rand()*180,y+rand()*1.4)
  g.strokeStyle=rand()>.46?'#f1cd8810':'#310a0c21';g.lineWidth=.25+rand()*.92;g.stroke()
 }
 pool(g,173,466,263,115,'#eead6c55');pool(g,606,511,174,135,'#80bbff39')
 const pad=[114,508,606,508,914,1119,-194,1119]
 path(g,pad,grad(g,0,495,0,1070,studio.felt,studio.deep,studio.deep,'#0d121a'),'#010e13',9)
 path(g,pad,null,studio.accent+'ce',2.6)
 g.save();g.setLineDash([4,4]);path(g,[121,515,599,515,901,1112,-181,1112],null,'#89e9d698',1.5);g.restore()
 g.save();g.clip()
 for(let i=-1000;i<1020;i+=3){
  path(g,[i,490,i+641,1100],null,'#dcf2ff09',.56);path(g,[i+641,490,i,1100],null,'#1128336a',.64)
 }
 weave(g,studio)
 g.restore()
 pool(g,360,635,343,211,'#88674935')
 pool(g,360,850,405,104,'#020917ef')
 for(let y of [20,11,0]){
  const frame=[77,781+y,643,781+y,670,812+y,672,868+y,645,892+y,75,892+y,48,868+y,50,812+y]
  path(g,frame,y?y===11?'#13262e':'#061118':grad(g,0,781,0,894,'#43525a','#1e2f3b','#0b1722','#1d3842'),y?'#0a101b':'#518789',y?1:1.8)
 }
 for(let x of [75,645])for(let y of [802,872])bolt(g,x,y,'#96aeaf')
 for(let x of [168,552]){
  box(g,x-77,790,154,93,38,'#061219')
  band(g,x-72,795,144,83,35,'#1b3b43',1.9)
  for(let i=0;i<12;i++)box(g,x-51+i*9,810,1.4,54,1,'#213139')
 }
 box(g,261,792,198,88,14,'#06141a');band(g,261,792,198,88,14,'#517076',2)
 box(g,275,804,170,63,7,grad(g,0,800,0,870,'#819e95','#c9dbc0','#aec7ae'))
 box(g,281,809,158,51,4,'#d5e8c550')
 return c
}
function desk(g,t,o,timer,channel){
 if(!table||table.studio!==studio.id){table=cloth();table.studio=studio.id}
 g.drawImage(table,0,430,720,800)
 const id=channel?.live?hostKey(channel.handle):''
 if(/^[a-z0-9_.]{1,32}$/.test(id)){
  g.save();g.translate(360,735);g.scale(1,.84)
  g.shadowColor='#020a10';g.shadowBlur=4;g.shadowOffsetY=2
  text(g,'@'+id,0,0,Math.min(31,490/(id.length+1)),304,'#e2f9f5',800)
  g.restore()
 }
 for(let x of [168,552]){
  const col=o.done?studio.light:o.q<.22?studio.accent:studio.accent
  pool(g,x,832,83,56,col+'35')
  g.save();g.shadowColor=col;g.shadowBlur=8
  band(g,x-74,794,148,85,37,col,3);g.restore()
  g.save();g.translate(x,836);g.scale(x<360?-1:1,.75)
  for(let i=0;i<4;i++)box(g,-21+i*11,-29-8*sin(i*.95),8.5,37+8*sin(i*.95),5,col+'a8')
  box(g,-21,0,42,30,13,col+'a8');g.rotate(-.64);box(g,-34,-7,9.2,27,4,col+'a8');g.restore()
 }
 digits(g,timer,360,836,44,'#20372e','#aec6ab',145,0)
 disk(g,267,823,3.55,o.q<.2?cyan:'#924c32');disk(g,267,842,3.55,o.done?amber:'#6a7e6a')
}

// Native canvas landscapes are drawn once per scene and kept at stage resolution.
function vista(id){
 const c=document.createElement('canvas');c.width=1080;c.height=750
 const g=c.getContext('2d');g.scale(1.5,1.5)
 let seed=89*id+42
 const rnd=()=>{seed=Math.imul(1664525,seed)+1013904223|0;return(seed>>>0)/4294967296}
 function rect(x,y,w,h,col){g.fillStyle=col;g.fillRect(x,y,w,h)}
 function color(...stops){return grad(g,0,0,0,472,...stops)}
 function horizon(z,y,dy,col,rough=1){
  const pts=[-9,510]
  let walk=0
  for(let x=-8;x<737;x+=5){
   walk=walk*.92+(rnd()-.5)*10*rough
   let h=y+dy*(sin(x*.011+z*13)+.4*cos(x*.029+z)+.16*sin(.071*x+z))+walk
   pts.push(x,h)
  }
  path(g,[...pts,737,510],col)
 }
 function stars(n){
  for(let i=0;i<n;i++){
   const x=rnd()*720,y=rnd()*280
   disk(g,x,y,.2+1.08*rnd(),'#eefaffb0')
   if(i%22===0){pool(g,x,y,8,8,'#8ad6ffb5');rect(x-3,y,6,.7,'#ffffff');rect(x,y-3,.8,6,'#fff')}
  }
 }
 function sun(x,y,r,col){
  pool(g,x,y,r*2.2,r*2.2,col+'86');disk(g,x,y,r,col)
 }
 function sea(y,col,shine){
  rect(0,y,720,500-y,col)
  for(let i=0;i<980;i++){
   const x=720*rnd(),h=y+rnd()*(500-y)
   g.globalAlpha=(.03+.27*rnd())*(1-.68*abs(595-x)/560)
   rect(x,h,2+rnd()*60,.6+rnd()*1.7,shine)
  }
  g.globalAlpha=1
 }
 if(id===11){
  rect(0,0,720,500,color('#100f36','#571077','#ff356e','#700966','#0a0d2e'))
  stars(85)
  const y=100,x=626
  sun(x,y,64,'#ffac66')
  g.save();g.beginPath();g.arc(x,y,64,0,tau);g.clip()
  rect(x-65,y-66,130,132,grad(g,0,y-63,0,y+56,'#ffe590','#ff825e','#ff2776'))
  for(let k=0;k<10;k++)rect(x-68,y-9+k*8,136,1+k*.5,'#561050')
  g.restore()
  for(let k=0;k<3;k++){
   for(let x=-18;x<720;){
    const w=19+44*rnd(),y=90+k*58+105*rnd()-((x<100||x>628)?50:0)
    const col=['#542468','#311541','#111731'][k],a=rnd()<.5?'#30faff':'#ff4bac'
    if(rnd()<.46){rect(x+5,y-44,2,45,col);disk(g,x+6,y-44,1.6,a);rect(x+1,y-12,w*.5,12,col)}
    rect(x,y,w,499-y,col);rect(x,y,w-2,2,a+'a3')
    if(w>34){rect(x+w-8,y+4,3,58,a);pool(g,x+w-7,y+19,16,81,a+'96')}
    for(let h=y+9;h<408;h+=9)for(let u=x+4;u<x+w-11;u+=8)if(rnd()>.54)rect(u,h,4,4,rnd()>.72?'#ffde7d9c':a+'80')
    x+=w+1
   }
  }
  sea(337,grad(g,0,337,0,487,'#421853','#100d26'),'#fc6aee')
  for(let n=0;n<9;n++){const x=85*n+10;pool(g,x,368,22,89,(n%2?'#ff218e':'#18d8fd')+'6a')}
  for(let i=0;i<24;i++){
   const x=80+i*16,y=15+i*2.5
   path(g,[x,y,x+5,y+1],null,'#b2e8ff6b',1)
  }
 }else if(id===12){
  rect(0,0,720,500,color('#acccc6','#ffefce','#d0e1c6','#658c85','#1e4147'))
  sun(598,93,54,'#f27550')
  for(let i=0;i<5;i++){
   horizon(i,97+49*i,38,['#7b9f8978','#81a796','#54817b','#285958','#16474d'][i])
   pool(g,300,116+53*i,515,65,'#fffbdd8b')
  }
  for(let i=0;i<8;i++){
   const x=485+i*21,y=54+sin(i*.8)*28
   path(g,[x-7,y-3,x-2,y-2,x,y,x+4,y-4,x+7,y-4],null,'#345457',1.3)
  }
  for(const dir of [-1,1]){
   g.save();g.translate(dir===1?0:720,0);g.scale(dir,1)
   for(let i=0;i<4;i++){
    const x=7+18*i,lean=(rnd()-.5)*.28,col=i%2?'#11383c':'#245555'
    for(let j=-1;j<7;j++){
     let y=52+69*j+7*i,b=x+lean*y,r=3+2*i
     path(g,[b-r,y,b+r,y,b+lean*66+r,66+y,b+lean*66-r,66+y],col)
     rect(b-r-2,y-1,2*r+4,3,'#183738')
     for(let a=0;a<7;a++){
      g.save();g.translate(b,y);g.rotate(-1.24+rnd()*2.28)
      g.scale(.35+.72*rnd(),1);path(g,[0,0,27,-4,43,-3,80,4,46,4,30,3],col);g.restore()
     }
    }
   }
   g.restore()
  }
 }else if(id===13){
  rect(0,0,720,500,color('#050e3a','#0f3f64','#516b97','#64b6bc','#081833'))
  stars(420)
  for(let j=0;j<3;j++){
   for(let i=-25;i<760;i+=2){
    const y=53+j*52+44*sin(i*.009+j*.83)+16*sin(i*.021)+5*sin(i*.041+j),h=76+96*rnd()
    g.globalAlpha=.48+.36*sin(i*.03+j)
    const col=['#49ffcb','#5efdb1','#aba4ff'][j]
    path(g,[i,y,i-22,y-h,i-18,y-h,i+3,y],grad(g,i,y-h,i,y+4,col+'00',col+'33',col+'ce',col+'07'))
   }
  }
  g.globalAlpha=1
  sun(89,69,29,'#e8f6ff');disk(g,101,64,27,'#123356')
  for(let i=0;i<3;i++)horizon(i,163+i*61,51,['#abcce4','#3c6996','#182f53'][i],2)
  sea(308,grad(g,0,308,0,500,'#438498','#101f42'),'#91fffa')
  for(let i=0;i<80;i++){
   const x=rnd()*720,y=331-40*cos(x*.021),r=(4+23*rnd())*(abs(x-360)/160)
   for(let j=0;j<4;j++)path(g,[x,y-r*2.8+j*.58*r,x-r*(.25+j*.108),y-r*1.82+j*.65*r,x+r*(.25+j*.108),y-r*1.82+j*.65*r],'#0c2542')
  }
 }else{
  rect(0,0,720,500,color('#562469','#ce4877','#ff9063','#ffdc81','#443584'))
  sun(618,122,48,'#fff6c4')
  for(let i=0;i<53;i++){
   const y=rnd()*210,x=rnd()*720
   pool(g,x,y,55+rnd()*99,rnd()*9+1,'#ffd5887f')
  }
  horizon(2,210,51,'#964577');horizon(4,244,46,'#672c63');horizon(1,283,30,'#451f59')
  sea(286,grad(g,0,286,0,476,'#ffa870','#b74275','#492b68'),'#ffddac')
  for(let i=0;i<45;i++)rect(597+rnd()*24,287+i*2.8,rnd()*45,1.4,'#fff5aeab')
  for(const dir of [-1,1]){
   g.save();g.translate(dir===1?0:720,0);g.scale(dir,1)
   const x=dir>0?49:22,y=dir>0?64:172
   g.strokeStyle='#231538';g.lineWidth=14;g.beginPath();g.moveTo(-21,432);g.quadraticCurveTo(1,168,x,y);g.stroke()
   for(let k=0;k<11;k++){
    g.save();g.translate(x,y);g.rotate(-2.91+k*.57)
    const size=96+70*rnd()
    for(let l=0;l<25;l++){
     const u=l/25,h=size*(u*u*.82-u*.58),w=sin(u*PI)*27
     path(g,[size*u,h-3,size*u+8,h,size*u+14,h+w], '#251336')
    }
    g.restore()
   }
   g.restore()
  }
 }
 return c
}

const studios=[["Góc đồ chơi",0,0,"#ffca74","#a6f4c7","#255445","#10312b","#ad6235",0],["Lâu đài băng",4,1,"#85f6ff","#b4ceff","#194780","#0a1d42","#478abb",1],["Thiên hà",7,2,"#d7a1ff","#79e0ff","#45247b","#150f35","#552882",2],["Cung điện",3,3,"#ffd284","#ff9181","#812236","#330f20","#8b422c",3],["Thư viện trăng",10,4,"#fcdc94","#72ffdf","#165850","#092528","#905629",3],["Vườn anh đào",1,5,"#ffd2e3","#ffba93","#a74070","#481f42","#c88181",4],["Cầu vồng",2,2,"#fcb6fc","#a4f6ff","#6c63b8","#312558","#7f8dbe",1],["Lò dung nham",5,1,"#ff9a40","#ffe894","#742815","#291116","#a22b15",5],["Trạm cơ khí",6,4,"#38fdff","#c0f8fa","#105370","#06172d","#29748a",5],["Tâm hắc động",8,3,"#c29aff","#ff89df","#3c1661","#13092d","#47318c",2],["Cổng thiên giới",9,5,"#ffe89d","#b8f4ff","#405c92","#1c214f","#ca9665",3],["Phố neon",null,1,"#ff69c9","#55efff","#502268","#141239","#902774",5],["Trúc thủy mặc",null,4,"#a4f1cd","#fbd99a","#335954","#112d35","#6e7353",4],["Đỉnh cực quang",null,2,"#63ffbd","#9dc0ff","#16586d","#0a2038","#276da1",1],["Vịnh hoàng hôn",null,5,"#ffbc72","#ff8fb6","#923752","#351732","#b4654d",2],["Sàn thi đấu",null,0,"#73ffe4","#ffd07b","#373336","#131722","#8c513c",0]]
.map(([name,asset,plan,accent,light,felt,deep,wood,style],id)=>({name,asset,plan,accent,light,felt,deep,wood,style,id}))
studios.push(...Worlds.styles)
const planNames=['Hai tầng','Cánh cung','Ngang hàng','Bậc trái','Bậc phải','So le']
const plans=[
 [[183,376],[537,376],[72,462],[648,462]],
 [[202,441],[518,441],[70,347],[650,347]],
 [[201,400],[519,400],[70,400],[650,400]],
 [[200,378],[520,425],[69,332],[651,469]],
 [[200,425],[520,378],[69,469],[651,332]],
 [[202,442],[518,357],[70,352],[650,448]]
]
const roomCache=new Map()
let studio=studios[0],positions=plans[0],lastStyle='',fadeAt=-1,priorStudio,origin,holdAt=null
function chooseStudio(s,p,m){
 const r=studios[s.space?.id]||studios[p.roomId]||studios[0]
 const plan=plans[p.standPlan]?+p.standPlan:r.plan
 const id=r.id+'-'+plan,now=performance.now(),instant=!!s.space?.instant
 // Once the fingers approach the cube, freeze geometry until the turn ends.
 const locked=m?.push>.01&&m.push<.974
 if(instant)holdAt=null
 else if(locked&&holdAt===null)holdAt=now
 else if(!locked&&holdAt!==null){fadeAt+=now-holdAt;holdAt=null}
 if(lastStyle!==id&&(!lastStyle||instant||!locked)){
  origin=positions;priorStudio=studio
  fadeAt=lastStyle&&!instant?now:-9999
  lastStyle=id;studio=r
 }
 const fade=ease(0,740,(holdAt??now)-fadeAt)
 if(lastStyle===id&&(!locked||instant||fadeAt<0)){
  positions=fade>=1?plans[plan]:origin.map(([x,y],i)=>[mix(x,plans[plan][i][0],fade),mix(y,plans[plan][i][1],fade)])
 }
 if(fade>=1)priorStudio=null
 return fade
}
function panorama(g,r,t,L,Y,width){
 const {id,asset,accent,light,deep}=r
 let img
 if(asset!==null)img=picture('set'+asset+'.webp')
 else if(id===15)img=picture('arena.png')
 else{
  if(!roomCache.has(id)){
   if(roomCache.size>=2)roomCache.delete(roomCache.keys().next().value)
   roomCache.set(id,vista(id))
  }
  img=roomCache.get(id)
 }
 g.save();const opacity=g.globalAlpha;g.beginPath();g.rect(L-2,Y-2,width+4,544-Y);g.clip()
 g.fillStyle=grad(g,0,Y,0,535,r.felt,deep);g.fillRect(L-2,Y-2,width+4,544-Y)
 if(img){
  const ratio=img.width/img.height
  const w=max(728,506*ratio),h=w/ratio
  if(width>720||Y<0){
   const ww=max(width+4,(524-Y)*ratio)
   g.drawImage(img,360-ww/2,Y-2,ww,ww/ratio)
   g.fillStyle=deep+'88';g.fillRect(L,Y,width,544-Y)
  }
  const crop=[.024,.018,.022,.006,0,.009,0,.065,.055,.084,.028][id]||0
  g.drawImage(img,360-w/2+2.2*sin(t*.42),-h*crop-1,w,h)
 }
 g.fillStyle=grad(g,0,0,0,455,deep+'0b',deep+'14',deep+'a3');g.fillRect(L-1,0,width+2,510)
 pool(g,355,372,392,184,'#0407136b')
 for(let i=0;i<30;i++){
  const u=(t*.045+i*.33899)%1,x=19+i*137%692+11*sin(i+t*.63),y=r.style===4?470*u:463-470*u
  g.globalAlpha*=.55*sin(PI*u)**2
  const col=i%2?accent:light
  if(r.style===4){g.save();g.translate(x,y);g.rotate(i+t);g.beginPath();g.ellipse(0,0,5,2.7,0,0,tau);g.fillStyle=col;g.fill();g.restore()}
  else if(r.style===5)box(g,x,y,1.4,6+i%12,1,col)
  else if(i%3===1)Showcase.diamond(g,x,y,2+i%4,col,true)
  else disk(g,x,y,1.4+i%3,col)
  g.globalAlpha=opacity
 }
 g.restore()
}
function weave(g,r){
 const {style,accent:A,light:B}=r
 g.save();g.lineWidth=1.2
 for(let sign of [-1,1]){
  g.save();g.translate(360,636);g.scale(sign,1)
  if(style===0){
   for(let i=0;i<10;i++){
    const x=205+i*13
    path(g,[x,-96,x+85,116],null,A+(i%2?'58':'28'),4)
   }
  }else if(style===1){
   for(let i=0;i<4;i++){
    let x=152+i*43
    path(g,[x,-77,x+43,-18,x,41,x-43,-18,x,-77,x,41],null,A+'50')
    path(g,[x-43,-18,x+43,-18],null,A+'45')
    if(i%2===1)path(g,[x-42,-18,x,-75,x,40],A+'12')
   }
  }else if(style===2){
   for(let j=0;j<4;j++){
    g.strokeStyle=(j%2?A:B)+'4d'
    g.beginPath();g.ellipse(0,0,192+j*33,77+j*12,.21,0,tau);g.stroke()
    let a=j*.48-.97;disk(g,(192+j*33)*cos(a),40+(77+j*12)*sin(a),3+j,A+'b2')
   }
   for(let i=0;i<80;i++)disk(g,140+i*67%189,-99+i*23%212,i%6===0?1.7:.72,A+'ad')
  }else if(style===3){
   for(let k=0;k<10;k++){
    const a=k*.27-1.41,x=198+81*cos(a),y=89*sin(a)
    g.save();g.translate(x,y);g.rotate(a-.35)
    path(g,[0,0,-14,-7,-26,-18,-10,-14],A+'6a');path(g,[0,0,4,14,1,27,-4,12],B+'4a')
    g.restore()
   }
   g.beginPath();g.ellipse(198,0,81,89,0,-1.65,1.58);g.strokeStyle=A+'66';g.stroke()
   for(let i=0;i<4;i++)Showcase.diamond(g,307,-51+29*i,5+i%2*3,A+'9a',false)
  }else if(style===4){
   for(let j=0;j<10;j++)for(let k=0;k<5;k++){
    g.beginPath();g.arc(135+k*47+(j%2)*23,103-j*19,23,PI,tau);g.strokeStyle=A+'43';g.stroke()
    g.beginPath();g.arc(135+k*47+(j%2)*23,103-j*19,15,PI,tau);g.strokeStyle=B+'2c';g.stroke()
   }
  }else{
   for(let j=0;j<9;j++){
    const y=82-j*21,x=154+(j%3)*32
    path(g,[x,y,263,y,283,y-20,351,y-20],null,(j%2?A:B)+'55',1.8)
    disk(g,x,y,3.5,(j%2?A:B)+'90')
   }
  }
  g.restore()
 }
 g.restore()
}
function panelFrame(g,r){
 const {style,accent,light,deep,felt}=r
 const metal=grad(g,0,2,0,114,light,felt,deep,'#08121c',accent)
 const sheen=grad(g,0,8,0,109,felt,deep,'#050a16')
 if(style===1||style===5){
  const cut=style===1?39:18
  path(g,[52+cut,3,668-cut,3,668,3+cut,668,113-cut,668-cut,113,52+cut,113,52,113-cut,52,3+cut],metal,deep,4)
  path(g,[57+cut,10,663-cut,10,661,5+cut,661,109-cut,663-cut,106,57+cut,106,59,109-cut,59,5+cut],sheen,accent+'c9',1.6)
 }else{
  let d=[14,22,55,22,42,10][style]
  box(g,51,3,618,110,d,metal);box(g,58,10,604,96,d-5,sheen)
  band(g,58,10,604,96,d-5,accent+'ad',1.6)
  if(style===3||style===4){
   for(const x of [86,634]){
    Showcase.diamond(g,x,58,13,accent,false);Showcase.diamond(g,x,58,8,deep,true)
   }
  }
 }
 for(const x of [214,490])box(g,x,28,1.4,59,.6,accent+'59')
 if(style===0||style===5){
  for(let i=0;i<3;i++)path(g,[76+i*8,37,80+i*8,37,74+i*8,49,70+i*8,49],accent)
  for(let x of [69,651])for(let v of [21,94])bolt(g,x,v,light)
 }
 if(style===2)for(const x of [81,639])Showcase.diamond(g,x,57,10,light,true)
}
function pedestal(g,x,base,h,col){
 const r=studio,{accent:A,light:B,felt,deep,style}=r
 const shine=grad(g,x-58,0,x+58,0,deep,felt,deep,'#050d1b',felt)
 if(style===1||style===3){
  path(g,[x-54,base,x+54,base,x+48,base+h-12,x+61,base+h,x-61,base+h,x-48,base+h-12],shine,A+'92',1.4)
  for(let i=-1;i<2;i+=2)box(g,x+i*47-2,base+21,4,h-30,1,A+'68')
  box(g,x-59,base+h-7,118,5,1,A+'ad')
 }else{
  const radius=style===2||style===4?21:8
  box(g,x-58,base,116,h,radius,shine)
  band(g,x-57,base+1,114,h-2,radius,A+'49')
  for(let v of [-1,1])box(g,x+v*51,base+11,1.7,h-26,1,col+'8c')
 }
 if(style===2||style===4){
  g.beginPath();g.ellipse(x,base-9,63,18,0,0,tau);g.fillStyle=grad(g,x-62,0,x+62,0,felt,deep,felt);g.fill()
  g.strokeStyle=col;g.lineWidth=2;g.stroke()
 }else{
  box(g,x-62,base,124,11,6,deep)
  path(g,[x-62,base+3,x-54,base-25,x+54,base-25,x+62,base+3],grad(g,0,base-25,0,base+3,felt,deep),col,1.6)
  box(g,x-61,base+4,122,2.5,1.2,col)
 }
 pool(g,x,base-11,59,14,col+'a6')
}
const hostKey=v=>String(v||'').trim().replace(/^@/,'').toLowerCase()
function channelPanel(g,s,p,r=studio){
 if(p.hostCard===false)return
 const live=s.channel||{},handle=hostKey(live.handle)
 const nick=String(live.nick||'').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,'').trim()
 const titled=!!(handle&&nick)
 const sample=!live.live&&!live.waiting,vi=p.lang==='vi'
 const label=handle?'@'+handle:sample?(vi?'Phòng thử':'Preview'):(vi?'Đang tìm chủ kênh':'Finding host')
 const mark=live.live?'LIVE':live.waiting?(vi?'CHỜ':'WAIT'):(vi?'MẪU':'DEMO')
 const src=live.pic
 const avatar=(src?picture(src):null)||(sample&&Number.isInteger(live.art)?face({art:live.art}):null)
 const date=new Date(Date.now()+25200000).toISOString(),clock=date.slice(11,19),day=date.slice(8,10)+'/'+date.slice(5,7)+'/'+date.slice(0,4)
 const a=r.accent,b=r.light,sig=live.live?'#ff6680':sample?b:'#ffd36c'
 g.save();g.translate(360,62);g.scale(.85,.85)
 const radius=r.style===2||r.style===4?42:22
 g.shadowColor='#07101aba';g.shadowBlur=11;g.shadowOffsetY=4
 box(g,-247,-43,494,86,radius,grad(g,-246,0,246,0,r.deep+'fc','#081320f8','#08101bf2'))
 g.shadowColor='transparent';g.shadowBlur=0;g.shadowOffsetY=0
 band(g,-247,-43,494,86,radius,grad(g,-200,0,220,0,a+'cf',b+'4a',a+'b5'),1.6)
 photo(g,avatar,-201,0,59,a)
 if(!avatar)text(g,handle?handle[0].toUpperCase():sample?'T':'…',-201,0,31,47,b,840)
 text(g,p.brand||'RUBIK SPEEDSOLVE',-158,titled?-23:-15,titled?15.8:17,189,a,720,'left')
 const sz=max(13,min(23,211/max(1,label.length*.58)))
 if(titled){
  const title=Array.from(nick)
  text(g,title.length>21?title.slice(0,20).join('')+'…':nick,-158,0,21,210,white,770,'left')
 }
 text(g,label,-158,titled?22:14,titled?Math.min(16,sz):sz,212,titled?'#d8eaf9':white,680,'left')
 box(g,66,-26,1,52,.5,b+'5c')
 text(g,clock,154,-11,29,142,'#ffffff',740)
 disk(g,88,17,3.5,sig);text(g,mark,113,17,13,42,sig,850)
 text(g,day,182,17,14.5,93,'#dce7f1',650)
 g.restore()
}

function podium(g,j,i,t,land,vi,inFlight=false,sink=0){
 const [x,y]=positions[i],h=max(56,528-y),d=dockSize(i)
 const e=Themes.get(j,'rack'),col=j?e.accent:'#579b97'
 const base=y+57,style=giftStyle(j,"rack")
 // Occlusion falls away from the elevated rear pads.
 pool(g,x+16,base+h-12,74,17,'#010614a5')
 pool(g,x,base+h,86,22,'#030817ed')
 pedestal(g,x,base,h,col)
 if(j){
  if(style){g.save();g.globalAlpha=1-sink;shelfGlow(g,style,x,y,d,t,land);regalia(g,style,x,y,d,t,land);g.restore()}
  const im=face(j)
  if(im&&!inFlight){
   let mini=rack.get(j.seq)
   if(!mini||mini.img!==im||mini.e!==e){
    mini=new Model.Skin({n:j.n,index:0},im,e,true)
    rack.set(j.seq,mini);if(rack.size>15)rack.delete(rack.keys().next().value)
   }
   const top=y-4+sink*118,yaw=dockYaw(i)
   g.save()
   if(sink>0){g.beginPath();g.rect(x-68,y-78,136,126);g.clip()}
   Model.draw(g,mini,x,top,d,yaw,.22,null,0,t)
   if(style)shelfEdge(g,style,x,top,d,yaw,.22,t)
   g.restore()
  }
  g.save();g.globalAlpha=1-sink
  if(style){
   const sign=i%2?1:-1
   seal(g,style,x+sign*42,y-42,15.5,t)
   path(g,[x-60,base+12,x+60,base+12,x+60,base+33,x+54,base+39,x-54,base+39,x-60,base+33],grad(g,x-60,0,x+60,0,style.deep,'#091119',style.deep),style.accent+'ac',1.1)
  }else box(g,x-60,base+12,120,27,4,'#041018f7')
  text(g,'@'+j.nick,x,base+25,16,113,'#fff7e7',730)
  if(h>=84){
   text(g,j.n+'×'+j.n,x,base+62,21,94,col,800)
   if(h>106&&style){
    for(let k of [-1,1])path(g,[x+13*k,base+86,x+39*k,base+87,x+14*k,base+89],col+'91')
    gem(g,style,x,base+87,9)
   }else if(h>106)for(let k=0;k<4;k++)path(g,[x-24+k*13,base+84,x-17+k*13,base+84,x-22+k*13,base+93,x-29+k*13,base+93],col+'5a')
  }
  g.restore()
  if(land>0)pool(g,x,y,86,83,col+Math.floor(140*land).toString(16).padStart(2,'0'))
 }else{
  emblem(g,x,y+6,1.26,'#77b5b335')
  text(g,'0'+(i+1),x,base+25,16,92,'#799c9d',800)
 }
}
// A gift keeps its resolved theme through preview, play, and history.
// Each painter respects component overrides from the profile.
const giftStyle=(j,part)=>j?.kind==='gift'&&Themes.get(j,part).i?Themes.get(j,part):null
const enTitle=['','LOVE','PRISM','GOLD','DIAMOND','FIRE','TECH','GALAXY','BLACK HOLE','MYTHIC']
const viTitle=['','TÌNH YÊU','CẦU VỒNG','HOÀNG KIM','KIM CƯƠNG','HỎA THẦN','CÔNG NGHỆ','THIÊN HÀ','HẮC ĐỘNG','THẦN THOẠI']
const hue=(e,a)=>e.i===2?'hsl('+((a*360)%360)+' 100% 72%)':e.accent
function arcLine(g,x,y,r,a,b,color,w){
 g.beginPath();g.arc(x,y,r,a,b);g.strokeStyle=color;g.lineWidth=w;g.stroke()
}
function astro(g,x,y,r,col){
 g.save();g.translate(x,y)
 g.beginPath()
 for(let i=0;i<4;i++){
  g.lineTo(0,-r)
  g.quadraticCurveTo(.08*r,-.09*r,r,0)
  g.rotate(PI*.5)
 }
 g.fillStyle=col;g.fill();g.restore()
}
const iconPaths=[
 '',
 'M0 8.8 C-17 -3 -5 -13 0 -6 C5 -13 17 -3 0 8.8Z',
 'M0 -10 L2.8 -3 9 -2 4 2 5.8 8.5 0 5 -5.8 8.5 -4 2 -9 -2 -2.8 -3Z',
 'M-9 -6 L-4 -1 0 -8 4 -1 9 -6 7 4 -7 4Z M-7 5.5H7V8H-7Z',
 'M-9 -2 L-5 -7 5 -7 9 -2 0 9Z',
 'M-1 -10 Q4 -7 4 -2 Q7 -3 6 -6 C14 6 3 10 0 9 C-8 9 -10 1 -5 -5 Q-6 -1 -3 -1 Q1 -4 -1 -10Z',
 'M-8 -4 L0 -9 8 -4 8 4 0 9 -8 4Z',
 '', '',
 'M0 -10 L7 -10 2 -2 8 -2 -4 10 -1 2 -7 2Z'
].map(s=>new Path2D(s))
function gem(g,e,x,y,r,angle=0){
 const k=e.i,a=e.accent,h=e.light,b=e.second
 g.save();g.translate(x,y);g.rotate(angle);g.scale(r/10,r/10)
 g.lineJoin='round';g.lineCap='round'
 const metal=grad(g,-6,-9,5,9,h,a,b)
 if(k===7||k===8){
  g.rotate(-.42)
  g.fillStyle=k===7?metal:'#070b1e'
  g.beginPath();g.arc(0,0,7,0,tau);g.fill();g.strokeStyle=h;g.lineWidth=1.05;g.stroke()
  g.beginPath();g.ellipse(0,0,11,3.2,0,-.54,PI+.46)
  g.strokeStyle=b;g.lineWidth=2.35;g.stroke();g.strokeStyle=h;g.lineWidth=.86;g.stroke()
  astro(g,k===7?6:-8,-6,2.9,'#fff')
 }else if(k){
  g.fillStyle=k===2?grad(g,-8,-5,8,6,'#ff8fa6','#fee582','#67ffee','#74a5ff','#ec8aff'):metal
  g.fill(iconPaths[k]);g.strokeStyle=h;g.lineWidth=.85;g.stroke(iconPaths[k])
  if(k===1){arcLine(g,-4,-3,2.5,PI,4.96,'#fff',1.5)}
  if(k===3){for(const v of [-5,0,5])disk(g,v,1,1.1,'#fff9d0')}
  if(k===4){
   path(g,[-9,-2,-3,-2,0,9,3,-2,9,-2],null,'#f5ffff',.94)
   path(g,[-3,-2,0,-7,3,-2],'#d2ffff');path(g,[-9,-2,-5,-7,-3,-2],'#fff8')
  }
  if(k===5){g.beginPath();g.moveTo(1,-3);g.bezierCurveTo(-6,5,-2,8,0,8);g.bezierCurveTo(4,8,6,3,1,-3);g.fillStyle='#fff8a5';g.fill()}
  if(k===6){disk(g,0,0,5.9,e.deep);path(g,[0,-3.9,4,0,0,3.9,-4,0],h)}
 }else astro(g,0,0,8,h)
 g.restore()
}
function seal(g,e,x,y,r,t){
 g.save();g.translate(x,y);g.lineCap='round'
 pool(g,0,0,r*1.9,r*1.9,e.accent+'9d')
 disk(g,0,0,r+1.5,'#07121e')
 disk(g,0,0,r,grad(g,-r,-r,r,r,e.light,e.accent,e.second,e.light))
 disk(g,0,0,r-1.7,grad(g,0,-r,0,r,e.mid,e.deep,'#070c19'))
 gem(g,e,0,0,r*.83)
 const a=t*1.16+e.i
 astro(g,cos(a)*r,sin(a)*r,2.7,'#fff')
 g.restore()
}
function orbitPhoto(g,j,x,y,r,t,e){
 if(!e){photo(g,face(j),x,y,2*r,Themes.get(j,'card').accent);return}
 g.save();g.translate(x,y);g.lineCap='round'
 pool(g,0,0,r+16,r+16,e.accent+'a8')
 const phase=t*1.4+(j.seq%41||0)*.71
 disk(g,0,0,r+4,'#04141f')
 const segments=e.i===6?6:e.i===2?7:3
 for(let k=0;k<segments;k++){
  let a=phase+tau*k/segments
  arcLine(g,0,0,r+4,a,a+tau/segments-.22,k===1?e.second:hue(e,k/segments+t*.115),2.25)
 }
 photo(g,face(j),0,0,2*r,e.light)
 astro(g,cos(phase)*(r+4),sin(phase)*(r+4),5.2,'#fff')
 g.restore()
}
function lane(g,s,side,vi,t){
 const paid=side>0,data=s.lanes?.[paid?'gift':'free'],jobs=data?.preview||[],cnt=data?.total||0
 const col=paid?amber:cyan,px=360+side*160
 g.save();g.translate(px,966)
 box(g,-155,-49,310,98,16,grad(g,0,-49,0,49,studio.deep+'f8','#04121df5','#05101af5'))
 band(g,-155,-49,310,98,16,col+'65',1.3)
 box(g,-144,-31,3,58,1.5,col)
 text(g,paid?(vi?'QUÀ':'GIFTS'):(vi?'MIỄN PHÍ':'FREE'),-104,-14,13.5,63,col,800)
 text(g,Cut.compactCount(cnt),-104,12,28,65,white,800)
 box(g,-72,-27,1,54,.5,'#496070a0')
 for(let i=0;i<3;i++){
  const x=-34+i*73,j=jobs[i]
  if(!j){disk(g,x,-8,23,'#112634');disk(g,x,-8,3,'#37525a');continue}
  const e=giftStyle(j,'card')
  if(e){
   const alpha=.6+.27*sin(t*2+i)
   g.save();g.globalAlpha=alpha
   const bg=g.createLinearGradient(x,-44,x,45)
   bg.addColorStop(0,e.deep+'00');bg.addColorStop(.58,e.accent+'35');bg.addColorStop(1,e.mid+'3d')
   box(g,x-34,-46,68,90,13,bg)
   for(const sign of [-1,1]){
    const y=-5+6*sin(t*1.42+i+sign)
    astro(g,x+sign*30,y,3+1.3*cos(t*3+i+sign),e.light)
   }
   g.restore()
  }
  if(e)regalia(g,e,x,-8,36,t,0,true)
  orbitPhoto(g,j,x,-8,21,t,e)
  if(e)seal(g,e,x+17,7,12.45,t)
  if(j.repeat>1){box(g,x-29,-36,27,16,6,ink);text(g,'×'+Cut.compactCount(j.repeat),x-15,-28,12.5,25,amber,800)}
  const name=Array.from(j.nick||'')
  text(g,name.length>9?name.slice(0,8).join('')+'…':name.join(''),x,32,15.5,68,e?e.light:'#dbe9e9',680)
 }
 g.restore()
}
// The owner is identified both by colour and by a hand-drawn silhouette.
function shelfGlow(g,e,x,y,d,t,land){
 const a=e.accent,b=e.second
 g.save();g.translate(x,y)
 pool(g,0,5,96,85,a+'6e')
 for(let j=0;j<4;j++){
  let x1=(j-1.5)*22
  const beam=g.createLinearGradient(0,-72,0,42)
  beam.addColorStop(0,b+'00');beam.addColorStop(.72,a+'26');beam.addColorStop(1,a+'92')
  path(g,[x1-5,47,x1*1.77-14,-71,x1*1.77+12,-71,x1+5,47],beam)
 }
 for(let k=0;k<9;k++){
  const p=(t*.29+k*.391)%1,xx=(k%2?-1:1)*(d*.58+9*sin(t+k))
  g.globalAlpha=sin(PI*p)*.9
  astro(g,xx,42-p*97,1.3+3.2*(.5+.5*cos(k*8+t*4)),k%2?a:e.light)
 }
 g.globalAlpha=1;g.lineWidth=2.3
 for(let j=0;j<2;j++){
  g.beginPath();g.ellipse(0,46,57+j*3,9+j*2,0,0,tau)
  g.strokeStyle=j?b+'98':e.light;g.stroke()
 }
 if(land>0){
  const f=1-land
  g.globalAlpha=land
  g.beginPath();g.ellipse(0,42,56+41*f,12+24*f,0,0,tau);g.lineWidth=3.2;g.strokeStyle=e.light;g.stroke()
 }
 g.restore()
}
function shelfEdge(g,e,x,y,size,yaw,pitch,t,minor=false){
 const c=cos(yaw),s=sin(yaw),p=cos(pitch),u=sin(pitch),r=size*.5
 const v=(i,j,k)=>[x+r*(c*i+s*k),y+r*(-p*j+u*(c*k-s*i))]
 const side=s<0?1:-1
 const points=[v(side,-1,1),v(-side,-1,1),v(-side,1,1),v(-side,1,-1),v(side,1,-1),v(side,-1,-1)]
 g.save();g.lineJoin='round'
 const metal=grad(g,x-r,y-r,x+r,y+r,e.light,e.accent,e.second,e.light)
 g.shadowColor=e.accent;g.shadowBlur=minor?4:9
 path(g,points.flat(),null,metal,minor?1.45:2.65)
 g.shadowBlur=0
 path(g,points.flat(),null,e.light,minor?.5:.85)
 let w=((t*.9+e.i*.31)%6),lo=Math.floor(w),a=points[lo],b=points[(lo+1)%6]
 astro(g,mix(a[0],b[0],w-lo),mix(a[1],b[1],w-lo),minor?4:7,'#ffffff')
 g.restore()
}

function highlight(g,e,x,y,t,sz){
 pool(g,x,y,sz*1.3,sz*1.3,e.accent+'73')
 astro(g,x,y,sz*.83,e.light);astro(g,x,y,sz*.47,'#fff')
}
// Draw effects behind the two real 3D hands. The narrow edge lights are
// part of the WebGL material and therefore follow each moving layer.
function aura(g,j,m,t,o,p){
 const e=giftStyle(j,'sparks')
 if(!e)return
 const id=e.i,a=e.accent,b=e.second,h=e.light,s=o.size,R=s*1.71
 const hit=1-ease(.0,.297,m.hitAge),win=ease(0,.55,m.show)*(1-ease(1.04,1.55,m.show))
 const strength=(.78+.22*ease(.12,.69,m.enter))*(1-o.slide)
 const phase=t+e.i*.47
 const shine=.5+.5*cos(phase*3.5)
 g.save();g.translate(o.x,o.y);g.globalAlpha=strength
 pool(g,0,-s*.25,R*1.69,R*1.02,e.deep+'a1')
 pool(g,0,-s*.21,R*1.45,R*1.03,a+'ae')
 // A low pool of reflected light on the mat follows the lift.
 pool(g,0,s*1.056,s*1.61,23+5*shine,a+'9c')
 if(!p.confetti){g.restore();return}
 g.beginPath();g.roundRect(-390,383-o.y,780,398,36);g.clip()
 g.globalCompositeOperation='lighter'
 if(id===7||id===8||id===2||id===1){
  const count=id===2?7:3
  for(let k=0;k<count;k++){
   const angle=(id===1?-.55: id===8?.23:-.36)+.079*sin(phase)+k*(id===2?.00:.074)
   const r=R*(1.13+.055*k)+14*win,r2=R*(id===8?.38:.57)+k*3
   const off=k/count+phase*.081,c=id===2?hue(e,off):(k===0?b:k===1?a:h)
   g.save();g.rotate(angle)
   const phi=t*(k%2?1.58:.918)+k*2.127
   g.beginPath();g.ellipse(0,0,r,r2,0,0,tau)
   g.strokeStyle=c;g.lineWidth=id===2?2.8:k===0?1.6:1.04
   g.globalAlpha=strength*(id===2?.47:.37);g.stroke()
   g.beginPath();g.ellipse(0,0,r,r2,0,phi-.61,phi)
   g.lineWidth=2;g.globalAlpha=strength*.81;g.stroke()
   if(k<3){
    const x=cos(phi)*r,y=sin(phi)*r2
    pool(g,x,y,18,18,a+'cb');disk(g,x,y,3+k*.7,c);disk(g,x-1.5,y-1,1.45,'#fff')
   }
   g.restore()
  }
 }
 if(id===6||id===4||id===3||id===9){
  const spokes=id===6?56:id===4?12:32
  g.save();g.rotate(.17*t)
  for(let k=0;k<spokes;k++){
   const alpha=.45+.38*cos(3*k+phase)
   g.globalAlpha=strength*alpha
   let r=s*1.51+5*hit
   if(id===6){
    const z=k%7===0
    box(g,-1,-r-z*13,2.65,z?21:9,1,z?h:a)
    if(z)arcLine(g,0,0,r+19,-1.38,-.962,b,2)
   }else if(id===4){
    const length=s*(.34+.16*cos(7*k+phase))
    path(g,[0,-r-length,7,-r+2,0,-r+17,-7,-r+2],grad(g,0,-r-length,0,-r+12,b+'00',a+'82',h+'16'))
    path(g,[0,-r-length,1,-r+9,7,-r+2],a+'61')
   }else{
    const length=28+19*cos(7*k+phase)
    path(g,[0,-r-length,4,-r+28,-4,-r+28],grad(g,0,-r-length,0,-r+29,a+'00',a+'82',h+'14'))
   }
   g.rotate(tau/spokes)
  }
  if(id===6)arcLine(g,0,0,s*1.59,0,tau,a,1)
  g.restore()
 }
 if(id===5||id===9){
  for(let k=0;k<24;k++){
   const angle=tau*k/24,v=sin(phase*6+13*k)
   const r=s*(1.26+.13*sin(k*7)),len=s*(.49+.22*v)+hit*8
   g.save();g.rotate(angle);g.translate(0,-r)
   const fire=g.createLinearGradient(0,-len,0,22)
   fire.addColorStop(0,a+'00');fire.addColorStop(.56,a+'79');fire.addColorStop(1,b+'be')
   g.fillStyle=fire;g.beginPath();g.moveTo(-15,22)
   g.bezierCurveTo(-27,-9,17*v,-19,8*v,-len)
   g.bezierCurveTo(12,-len*.48,26,-6,13,22);g.closePath();g.fill();g.restore()
  }
 }
 const count=id===5||id===7?29:19
 for(let i=0;i<count;i++){
  const p=(phase*(.24+.052*(i%5))+i*.381966)%1
  const col=[h,a,b,'#fff'][i%4],w=sin(PI*p)
  const ang=2.4*i+t*(id===5?.04:.19)
  let r=s*(1.27+p*(.81+win*.27)),x=r*cos(ang),y=r*sin(ang)
  if(id===5||id===1){x=(i%2?-1:1)*s*(.61+(i%7)*.162)+14*sin(phase+i);y=s*(1.41-3.19*p)}
  if(o.y+y<385||o.y+y>770)continue
  g.save();g.translate(x,y);g.globalAlpha=w*strength
  if(i%4===0){
   g.globalCompositeOperation='source-over'
   gem(g,e,0,0,(9+(i*7)%6+win*4)*(.67+.33*w),.3*sin(phase+i))
  }else if(i%4===1)highlight(g,e,0,0,t,6+4*shine)
  else{
   if(id===5){g.rotate(.12+.3*sin(phase+i));box(g,-1,-4,2,9,1,col)}
   else disk(g,0,0,1+1.24*w,col)
  }
  g.restore()
 }
 // The two upper corners remain visible above the grip on a portrait screen.
 g.globalCompositeOperation='source-over'
 for(const sign of [-1,1]){
  const u=.5+.5*sin(phase*2.47+sign)
  const x=sign*(s*1.32+9*u),y=-s*(1.29+.11*u)
  const radius=12+u*2+hit*2
  if(o.y+y>404&&o.y+y<553){
   pool(g,x,y,33,33,a+'8c')
   if(id===5){
    for(let k=1;k<=4;k++){
     const f=(t*.78+k*.25+(sign+1)*.18)%1
     g.globalAlpha=strength*(1-f)
     gem(g,e,x+sin(k*3+f*6.28)*10,y-27*f,8*(1-f))
    }
    g.globalAlpha=strength
   }
   gem(g,e,x,y,radius,.21*sign*sin(phase))
   highlight(g,e,x+9,y-8,t,4+u*3)
  }
 }
 g.restore()
}
function metalFeather(g,x,y,tx,ty,w,curl,k,t){
 const dx=tx-x,dy=ty-y,h=Math.hypot(dx,dy)
 g.save();g.translate(x,y);g.rotate(Math.atan2(dy,dx))
 const slope=curl+.036*h*sin(t*4+k*.7)
 const plume=(r,b,paint)=>{
  const u=w*r
  g.beginPath();g.moveTo(0,0)
  g.bezierCurveTo(h*.18,-u*.79+b,h*.58,slope-u*.7+b,h,0)
  g.bezierCurveTo(h*.64,slope+u*.2+b,h*.43,u*1.1+b,0,0)
  g.fillStyle=paint;g.fill()
 }
 plume(1.15,1,grad(g,0,0,h,0,'#5d0c2b','#f73202','#ff6602','#ffce1c','#fff6a1'))
 plume(.92,-2,grad(g,0,0,h,0,'#510c33','#cd1420','#ff7506','#ffda2b'))
 plume(.52,-3,grad(g,0,0,h,0,'#ba1e0d','#ff7a00','#fff527','#ffffbe'))
 g.beginPath();g.moveTo(4,0);g.bezierCurveTo(h*.22,-w*.56,h*.56,slope-w*.61,h,0)
 g.strokeStyle='#fff6a6';g.lineWidth=1.6;g.stroke()
 g.restore()
}
function phoenix(g,t,p,win){
 const flare=.5+.5*sin(t*4.9)
 pool(g,0,-49,357,281,'#ff2000bc')
 for(const s of [-1,1]){
  g.save();g.scale(s,1)
  g.translate(92,1)
  g.rotate(.16*(1-p)+.054*sin(3.1*t)-.03*win)
  g.scale(.68+.32*p,.61+.39*p)
  pool(g,151,-107,144,191,'#ff6700d9')
  for(let k=0;k<11;k++){
   const u=k/10,reach=267-39*u-84*u*u
   const y=-258+346*u+12*sin(t*3.2-4*u)
   const a=5+35*sin(u*PI),b=-46+99*u
   metalFeather(g,a,b,reach+8*sin(k*1.62),y,42-10*u,51-55*u,k,t)
  }
  for(let k=0;k<7;k++){
   const u=k/6
   metalFeather(g,4,30*u,193-100*u*u,-195+240*u,28,-27+51*u,k+3,t)
  }
  for(let k=0;k<4;k++){
   const a=8+9*k
   metalFeather(g,10,15+a,199-k*24,39+a+27*k,24,40,k+5,t)
  }
  g.restore()
 }
 for(let k=0;k<67;k++){
  const v=(t*(.34+.085*(k%5))+k*.361)%1,side=k%2?1:-1
  const x=side*(83+(k*237%2371)*.093+16*sin(6*v+k)),y=148-v*(308+k%8*16)
  const a=g.globalAlpha
  g.globalAlpha*=sin(PI*v)
  if(k%7===0){pool(g,x,y,16,17,'#ff4f00bb');astro(g,x,y,5+5*flare,'#fffec7')}
  else path(g,[x-1.85,y+3,x+sin(k)*4,y-12*(.5+flare),x+1.85,y+1,x-1,y+5],k%3?'#ffcb3d':'#fff9c9')
  g.globalAlpha=a
 }
}
function regalia(g,e,x,y,d,t,land,small=false){
 if(e.i<5||e.i>7)return
 g.save();g.translate(x,y)
 const v=small?.51:d/83,k=v*(1+.085*land)
 g.scale(k,k)
 if(e.i===5){
  for(const s of [-1,1]){
   g.save();g.scale(s,1)
   for(let i=0;i<5;i++)metalFeather(g,31,12,69-2*i,-68+i*16,11,7,i,t)
   g.restore()
  }
 }else if(e.i===6){
  for(const s of [-1,1]){
   g.save();g.scale(s,1)
   path(g,[31,-44,64,-54,63,-31,55,-22,55,19,33,34],grad(g,31,0,67,0,'#0b1431','#398db5','#071733','#144563'),'#69f9ff',1.4)
   for(let i=0;i<3;i++)path(g,[47,-36+i*13,59,-45+i*13,59,-40+i*13,47,-31+i*13],i===1?'#fff':'#11fff1')
   g.restore()
  }
 }else{
  g.rotate(-.44+.068*sin(t))
  for(let i=0;i<3;i++){
   g.beginPath();g.ellipse(0,-3,74-i*4,33+i*6,0,0,tau);g.strokeStyle=['#ffd67e','#805aff','#f4aaff'][i];g.lineWidth=2.2-i*.48;g.stroke()
  }
  const a=t*1.8
  astro(g,74*cos(a),33*sin(a)-3,9,'#fffad1')
  for(let s of [-1,1])astro(g,s*67,0,10,'#ffeb85')
 }
 g.restore()
}

function turbine(g,x,y,r,t){
 g.save();g.translate(x,y);g.scale(r/40,r/40)
 disk(g,0,0,43,'#021126')
 disk(g,0,0,40,grad(g,0,-40,23,29,'#ecfffe','#285998','#152447','#6facca'))
 disk(g,0,0,36,'#012231')
 disk(g,0,0,32,'#14ffff')
 disk(g,0,0,30,'#04345e')
 g.rotate(2.09*t)
 for(let i=0;i<12;i++){
  path(g,[4,-29,12,-21,3,-6,0,-14],grad(g,0,-30,0,-3,'#4adcca','#0085f2','#4af9ff'))
  g.rotate(PI/6)
 }
 disk(g,0,0,16,'#0b1c34')
 disk(g,0,0,12,'#11fdfe')
 pool(g,0,0,32,32,'#00ffffab');disk(g,0,0,7,'#e9fdff')
 g.restore()
}
function exo(g,t,p,win){
 pool(g,0,-94,337,285,'#084df5af')
 const z=ease(.0,1,p),b=.5+.5*sin(3.6*t)
 g.save();g.rotate(-t*.65)
 for(let i=0;i<32;i++){
  const rad=205+10*b
  path(g,[-1,-rad,1,-rad,2,-rad-8,-2,-rad-8],'#27eae2ab')
  if(i%8===0)arcLine(g,0,0,rad+5,.1,1.2,'#27ffef86',3)
  g.rotate(PI/16)
 }
 g.restore()
 for(const s of [-1,1]){
  g.save();g.scale(s,1);g.translate(172+z*41,4+5*b)
  g.rotate((1-z)*.31)
  const plate=grad(g,-51,-179,82,-47,'#090f28','#325484','#93ccff','#1a3765','#0d1a33')
  const blade=grad(g,0,-94,51,-57,'#53719c','#122348','#1e62aa','#111932')
  path(g,[-149,-77,-122,-167,-39,-167,18,-81,20,36,-114,65],plate,'#83ccff',2)
  path(g,[-103,-158,-35,-209,22,-219,-25,-159],blade,'#2681b6',2)
  path(g,[-91,-153,-28,-191,-12,-192,-32,-170], '#06f6fe')
  // Separate plates hinge outwards. The lower pair are jet engines.
  for(let k=2;k>=0;k--){
   g.save();g.translate(15+k*13,-106+k*41)
   g.rotate(-.38+.29*k-.29*z+.018*sin(t*3+k))
   path(g,[-49,-21,29,-37,121,-24,97,-7,48,0,38,10,-21,18],plate,'#4cccf7',1.8)
   path(g,[-25,-20,30,-31,101,-24,71,-16,29,-14,17,-4,-26,1], '#05152a')
   path(g,[6,-20,28,-26,89,-24,29,-20,18,-15], k===0?'#fff8ae':'#0dfdf7')
   for(let j=0;j<4;j++)path(g,[j*9-39,-14,j*9-34,-16,j*9-37,-6,j*9-42,-5],j===(Math.floor(t*6)+k)%4?'#fff':'#0a91cd')
   g.restore()
  }
  g.save();g.translate(39,20);g.rotate(-.21-.32*z)
  for(let j of [-1,1]){
   const a=j*18,h=80+53*p+19*sin(t*13+j)
   pool(g,a,83,26,91,'#0397ffe0')
   path(g,[a-14,31,a+14,31,a,44+h],grad(g,0,29,0,44+h,'#ffffff','#16fff8','#0774ffdf','#0168ff00'))
   path(g,[a-6,31,a+6,31,a,41+h*.76],grad(g,0,29,0,44+h,'#ffffff','#aafcffa1','#21e0ff00'))
   box(g,a-14,0,28,31,3,grad(g,a-16,0,a+14,0,'#183e61','#567ba0','#183352','#090e20'))
   box(g,a-13,27,26,5,1,'#68fafe')
  }
  g.restore()
  path(g,[-39,-107,-4,-159,36,-141,48,-89,71,-65,68,-1,19,57,-41,15,-71,-27],plate,'#76d9fe',2)
  path(g,[-32,-100,-2,-144,26,-133,36,-88,56,-67,57,-12,16,38,-40,-1], '#091735')
  path(g,[-19,-103,0,-134,16,-126,23,-91,-5,-111], '#17fff6')
  path(g,[7,-85,44,-61,52,-18,41,-21,15,-60,-31,-45],blade,'#0066ad',2)
  turbine(g,13,-30,41,t*s)
  for(let j=0;j<3;j++)box(g,7+j*9,19-j*2,6,4,1,j===0?'#ffc086':'#14faff')
  pool(g,16,-28,73,73,'#1ef5ff44')
  g.restore()
 }
}

// The outer ellipse passes behind the planet and comes back in front.
function saturn(g,x,y,r,t,moon){
 g.save();g.translate(x,y);g.rotate(-.34+.11*sin(t*.92))
 g.scale(r/48,r/48)
 pool(g,0,0,92,92,moon?'#28dfff76':'#ae54ffdd')
 function arc(d,h,a,b,c,w){
  g.beginPath();g.ellipse(0,0,d,h,0,a,b);g.strokeStyle=c;g.lineWidth=w;g.stroke()
 }
 if(!moon)arc(83,16,PI,tau,'#ffc5fb',3)
 g.save();g.beginPath();g.arc(0,0,48,0,tau);g.clip()
 const l=g.createRadialGradient(-20,-25,0,2,1,57)
 const cols=moon?['#e2ffff','#3cdbff','#345fcb','#1d154a']:['#fff4cb','#ffa4e2','#8e46dc','#331568','#261045']
 cols.forEach((c,i)=>l.addColorStop(i/(cols.length-1),c))
 disk(g,0,0,50,l)
 for(let i=0;i<17;i++){
  const y0=4.9*i-42+1.7*sin(i*3+t)
  g.beginPath();g.moveTo(-55,y0)
  g.bezierCurveTo(-34,y0+7,25+13*sin(t+i),y0+13,54,y0)
  g.strokeStyle=i%3===0?'#2e0a644f':'#ffd6ff35';g.lineWidth=.8+2.7*(.5+.5*sin(i*2));g.stroke()
 }
 const shadow=g.createRadialGradient(-28,-38,22,-30,-36,100)
 shadow.addColorStop(0,'#23165300');shadow.addColorStop(.41,'#10053b19');shadow.addColorStop(.69,'#110533cf');shadow.addColorStop(.81,'#2504489a');shadow.addColorStop(.93,'#549dff81')
 disk(g,0,0,51,shadow);g.restore()
 arcLine(g,0,0,48,0,tau,grad(g,-6,-49,11,45,'#fff9bc','#e480ff','#8bcdff'),1.75)
 if(!moon){
  const c=grad(g,-87,-13,73,26,'#fffbed','#f9a971','#fffce8','#fff1cb','#ccb4fa')
  arc(84,17,-.1,PI+.13,c,5);arc(73,13,-.17,PI+.17,'#ffbd6f',2)
  arc(90,20,-.35,PI+.35,'#df85ff',1.25)
  astro(g,-73,9,8,'#ffffff')
 }
 g.restore()
}
let spiralPlate
function starPlate(){
 if(spiralPlate)return spiralPlate
 const c=document.createElement('canvas');c.width=c.height=600
 const g=c.getContext('2d');g.translate(300,300)
 let seed=32912
 const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 g.globalCompositeOperation='lighter'
 for(let k=0;k<2300;k++){
  const d=random(),a=PI*(k%2)+4.2*d+(random()-.5)*1.25
  const r=17+210*d+(random()-.5)*65,x=cos(a)*r,y=sin(a)*r
  const sz=random()**3
  if(k%7===0){const v=20+random()*47;pool(g,x,y,v,v,['#ae1aff16','#4804ff18','#135aff14','#f3167e11'][k%4])}
  disk(g,x,y,.31+sz*1.22,['#aecbffaa','#b494fe8c','#fbceffa6','#9b91ff73'][k%4])
 }
 spiralPlate=c;return c
}
function cosmos(g,t,p,win){
 const glint=.5+.5*sin(t*3)
 g.save();g.scale(1.12,.95);g.rotate(-.24*t);g.drawImage(starPlate(),-352,-352,704,704);g.restore()
 const metal=grad(g,-178,-130,180,98,'#ce742d','#fff6e5','#eca853','#fff5c5','#ae5d27','#fcda86')
 g.save();g.rotate(t*.32+win*.94)
 for(let k=0;k<4;k++){
  const r=192+p*31
  arcLine(g,0,0,r,-.684,.684,metal,3.5)
  arcLine(g,0,0,r+6,-.667,.667,'#e397ff',1.2)
  arcLine(g,0,0,r-8,-.55,.55,'#daa5ef',.9)
  for(let s of [-1,1]){
   g.save();g.scale(1,s)
   for(let j=1;j<=12;j++){
    g.rotate(.048)
    path(g,[r+4,-1,r+4,1,r+(j%4?10:17),0],j%4?'#ffe4bd':'#ffffff')
   }
   g.restore()
  }
  g.rotate(PI/4)
  path(g,[r-23,0,r,-14,r+34,0,r,14],metal)
  path(g,[r-12,0,r,-8,r+15,0,r,8],'#6b29e2')
  astro(g,r,0,11,'#fffff1');g.rotate(PI/4)
 }
 g.restore()
 for(let k=0;k<3;k++){
  const a=-.27+.15*sin(.84*t)+.048*k,d=239+60*p+9*k,h=97+p*14+k*10
  g.save();g.rotate(a)
  g.beginPath();g.ellipse(0,0,d,h,0,0,tau);g.lineWidth=k===0?3:1.3;g.strokeStyle=[metal,'#eceafe','#da88ff'][k];g.stroke()
  const q=t*(1.61+.45*k)+k*2.1
  const x=d*cos(q),y=h*sin(q)
  pool(g,x,y,31,31,'#58f5ffcf');astro(g,x,y,8+5*glint,'#fffdf9')
  g.restore()
 }
 // Secondaries have different periods, so they never move as one sprite.
 saturn(g,188+27*p+20*cos(t*.89),-174-9*p+21*sin(t*.89),36+19*p,t,false)
 saturn(g,-197-33*p+13*sin(t),-124+33*cos(t*1.27),23+8*p,t,true)
 for(let k=0;k<41;k++){
  const a=2.399*k+t*.31,r=153+(k*599%170)
  const x=cos(a)*r,y=sin(a)*r*.76
  const w=(.5+.5*sin(t*5.3+k*7))
  if(k%3){disk(g,x,y,1.1+w*1.28,k%2?'#9ce4ff':'#fff7ec');continue}
  pool(g,x,y,20,20,'#ac7affb1')
  astro(g,x,y,3+w*10,k%2?'#fff3ba':'#edffff')
 }
}

function sparkLine(g,point,end,length,width,col,core,opacity){
 const n=15,start=max(0,end-length)
 if(end<=start||opacity<=.005)return
 const alpha=g.globalAlpha
 g.lineCap='round'
 const pts=[]
 for(let i=0;i<=n;i++)pts.push(point(mix(start,end,i/n)))
 for(let j=0;j<2;j++){
  g.strokeStyle=j?core:col
  for(let k=1;k<=n;k++){
   const a=pts[k-1],b=pts[k],u=k/n
   g.globalAlpha=alpha*opacity*(j?.98:.36)*u
   g.beginPath();g.moveTo(...a);g.lineTo(...b);g.lineWidth=width*(j?.36:1.87)*(.14+.86*u);g.stroke()
  }
 }
 g.globalAlpha=alpha*opacity
 const [x,y]=pts[n]
 pool(g,x,y,3.2*width,3.2*width,col+'c2')
 astro(g,x,y,width*1.4,core)
 disk(g,x,y,width*.43,'#fff')
 g.globalAlpha=alpha
}
function streams(f,e,j,m,o,t){
 const a=o.charge
 if(!a||!o.effects)return
 const size=j.n>=6?105:96
 f.save()
 for(const {q,age} of a.live){
  if(age>.434)continue
  for(let k=0;k<q.points.length;k++){
   const [dx,dy,dz,behind]=q.points[k],u=unit((age-.026-.019*k)/.326)
   if(u<=0||u>=1)continue
   const sx=o.x+dx*o.size,sy=o.y-dy*o.size
   const s=abs(dx)<.095?((q.cut+k)%2?1:-1):Math.sign(dx)
   const aim=[[460,732],[460,770],[518,1138],[518,977],[460,251]][o.layout.id]
   const ex=aim[0]+34*s,ey=aim[1]
   const point=v=>{
    const k1=1-v,k2=v*v,l=k1*k1,r=sin(v*PI)
    return [l*k1*sx+3*l*v*(sx+s*(behind?137:66))+3*k1*k2*(ex+s*(behind?64:84))+k2*v*ex+6*r*sin(v*6+k*1.8),
      l*k1*sy+3*l*v*(sy-85)+3*k1*k2*(ey+11)+k2*v*ey]
   }
   const glow=ease(0,.10,u)*(1-ease(.90,1,u))
   const col=k%2?e.second:e.accent
   sparkLine(f,point,u,.58,7.7+(k===0?2.2:0),col,e.light,glow)
   const [x,y]=point(u)
   f.globalAlpha=glow*.9
   for(let i=0;i<5;i++){
    const w=max(0,u-.06*i),[x,y]=point(w)
    disk(f,x+6*cos(i*5+q.cut),y+8*sin(i*17+q.cut),1.86-.24*i,i%2?col:'#fffde1')
   }
   f.globalAlpha=1
  }
 }
 f.restore()
}
// HUD stays between the two high pedestals. The two crystals collect light
// from both sides, then drop it into the solved cube in a single pulse.
function meter(f,e,m,o,t,vi){
 const a=o.charge
 if(!a)return
 const phase=a.full?m.show:-5
 const alpha=1-ease(.015,.255,phase)
 const r=9+3*a.level+3*a.pulse
 const c=e.accent,b=e.second,h=e.light,lvl=a.level
 f.save()
 if(alpha>.01){
  f.translate(360,900)
  f.globalAlpha=alpha
  const frame=[-108,0,-95,-18,95,-18,108,0,95,18,-95,18]
  path(f,frame,'#050c1bf9',grad(f,-100,0,100,0,c,h,b),1.65)
  box(f,-74,-7,98,14,4,'#243049')
  if(lvl>0){
   f.save()
   f.beginPath();f.roundRect(-74,-7,98*lvl,14,min(4,lvl*48));f.clip()
   const fill=e.i===2?grad(f,-74,0,24,0,'#ff7299','#ffc349','#85ff77','#18f4ff','#aa9eff','#ff80d4'):grad(f,-74,0,24,0,e.mid,c,b,h)
   f.fillStyle=fill;f.fillRect(-74,-7,98,14)
   f.fillStyle='#ffffff69';f.fillRect(-74,-6,98,2)
   for(let i=1;i<10;i++){const x=-74+i*9.8;path(f,[x-3,8,x+1,-8,x+3,-8,x-1,8],'#061325a3')}
   f.restore()
   const x=-74+98*lvl
   pool(f,x,0,18,14,c+'c9');astro(f,x,0,6+4*a.pulse,h)
  }
  for(const s of [-1,1]){
   f.save();f.translate(s*92,0)
   pool(f,0,0,15+r,15+r,c+'b5')
   path(f,[0,-r*1.27,r,0,0,r*1.27,-r,0],grad(f,0,-r,0,r,h,c,e.mid,b),h,1.25)
   path(f,[-r,0,0,-r*1.27,0,0],h+'d0')
   path(f,[r,0,0,r*1.27,0,0],e.mid)
   astro(f,0,-1,5+a.pulse*6,'#ffffff')
   f.restore()
  }
  text(f,a.percent+'%',54,-.3,a.full?17:18,45,a.full?'#ffefa1':h,850)
  if(a.latest>0&&a.pulse>.07&&phase<0){
   f.globalAlpha=a.pulse*alpha
   const y=37-(1-a.pulse)*6
   box(f,-36,y-13,72,25,10,e.deep+'f9')
   path(f,[-25,y-9,-16,y-9,-22,y-1,-17,y-1,-29,y+9,-25,y+1,-31,y+1],e.second)
   text(f,'+'+a.latest,7,y,17,48,h,850)
  }
  f.translate(-360,-395)
 }
 if(o.effects&&phase>-.024&&phase<.332){
  const u=ease(-.024,.32,phase)
  f.globalAlpha=1
  for(let s of [-1,1]){
   const curve=v=>[360+s*(1-v)*(92+156*v),395+201*v*v]
   sparkLine(f,curve,u,.65,12,c,h,1-ease(.83,1,u))
  }
 }
 f.restore()
}

function coronation(g,t,p,win){
 // Laurel wreath and a cut-metal, five-point crown.
 pool(g,0,-46,330,271,'#ff9219bb')
 const gold=grad(g,-210,-40,210,30,'#bf611a','#fffac5','#f1a322','#fff7a4','#f0a017','#ffefb7','#ae5115')
 const rise=33*(1-p)+4*sin(3*t)
 g.save();g.translate(0,rise)
 for(const dir of [-1,1]){
  g.save();g.scale(dir,1)
  arcLine(g,0,0,206,-.89,1.25,gold,5)
  for(let k=0;k<13;k++){
   g.save();g.rotate(1.23-k*.155);g.translate(206,0)
   const fade=unit(p*1.4+.15-k*.039)
   g.scale(.37+.63*fade,.57+.43*fade)
   for(const j of [-1,1]){
    g.save();g.rotate(j>0?.82:-.26)
    g.beginPath();g.moveTo(0,0);g.bezierCurveTo(22,-6,11,-41,0,-55);g.bezierCurveTo(-4,-36,-26,-21,0,0)
    g.fillStyle=grad(g,-11,0,9,-48,'#803011','#fb9825','#ffe476','#ffffcf');g.fill()
    path(g,[0,0,-9,-22,0,-50],'#fff0a1b0')
    g.restore()
   }
   g.restore()
  }
  g.restore()
 }
 g.translate(0,-131);g.scale(.91,.79)
 const pieces=[-114,7,-150,-71,-81,-37,-72,-82,-30,-44,0,-106,30,-44,72,-82,81,-37,150,-71,114,7]
 path(g,pieces,'#773014','#782512',7)
 path(g,pieces,grad(g,-100,-91,31,12,'#ffcd43','#fffed0','#df8011','#ffd559','#fffcb1','#e48418'),gold,3.2)
 for(let j of [-1,1]){
  g.save();g.scale(j,1)
  path(g,[2,-100,8,-14,37,-10,25,-42],'#bc560c')
  path(g,[28,-38,71,-76,57,-23,41,-12],'#ffed98')
  path(g,[79,-31,146,-68,106,-13],'#c6711b')
  path(g,[54,-27,69,-52,75,-23,62,-13],'#de4814','#fff9ba',2)
  for(let [x,y] of [[149,-71],[72,-81]]){disk(g,x,y,8,'#fbb333');disk(g,x-2,y-2,5,'#fffbd0')}
  g.restore()
 }
 path(g,[-12,-45,0,-72,12,-45,0,-24],'#b30034','#fff7ae',3)
 path(g,[-12,-45,0,-72,0,-42],'#ff8495')
 box(g,-113,-13,226,19,8,grad(g,0,-14,0,6,'#fff8a1','#ff9c1c','#c97507','#fffaae'))
 disk(g,0,-102,10,'#ffca28');astro(g,0,-104,18+4*sin(t*6),'#fffecb')
 g.restore()
}
function heartContour(g,s){
 g.beginPath();g.moveTo(0,218*s)
 g.bezierCurveTo(-39*s,173*s,-306*s,37*s,-306*s,-104*s)
 g.bezierCurveTo(-306*s,-254*s,-113*s,-285*s,0,-171*s)
 g.bezierCurveTo(113*s,-285*s,306*s,-254*s,306*s,-104*s)
 g.bezierCurveTo(306*s,37*s,39*s,173*s,0,218*s)
 g.closePath()
}
function valentine(g,t,p,win){
 const beat=.5+.5*sin(t*6)
 pool(g,0,-37,368,286,'#ff1b7abe')
 g.save();g.translate(0,19);g.scale(1+.034*beat,1+.034*beat)
 const hue=grad(g,-295,60,285,-170,'#fff7b2','#ff377b','#ffaae2','#fc4177','#fff7ba')
 for(let i=0;i<4;i++){
  heartContour(g,1-i*.086)
  if(!i){
   g.fillStyle=grad(g,0,-250,0,160,'#d600629c','#330b31be','#750043c8');g.fill()
   g.strokeStyle='#ff468b62';g.lineWidth=20;g.stroke()
  }
  g.lineWidth=i===0?6:i===1?2.5:1.5;g.strokeStyle=i===0?hue:i===1?'#fff6ea':'#ff89bdeb';g.stroke()
 }
 g.restore()
 for(const s of [-1,1]){
  g.save();g.scale(s,1)
  for(let k=0;k<4;k++){
   const x=180+71*sin(.94*k+.2),y=-155+k*66+12*sin(2*t+3*k+s)
   g.save();g.translate(x,y);g.rotate(.23*sin(2.5*t+k)+.3)
   const r=(k===1?37:17)+5*beat
   pool(g,0,0,r*1.46,r*1.76,'#fb1763f0')
   g.scale(r/10,r/10)
   g.fillStyle=grad(g,0,-8,3,8,'#ffeede','#ff689a','#e8064e','#970c47')
   g.fill(iconPaths[1]);g.lineWidth=.65;g.strokeStyle='#ffdee5';g.stroke(iconPaths[1])
   arcLine(g,-4.3,-3,2.5,3.2,4.98,'#ffffff',1)
   g.restore()
  }
  g.restore()
 }
}
const spectrum=['#ff477c','#ff9140','#ffea67','#33ffbe','#22cfff','#7283ff','#f592ff']
function prismatic(g,t,p,win){
 g.save()
 g.translate(0,34)
 for(let k=0;k<7;k++){
  const r=269-k*12
  arcLine(g,0,0,r,PI-.18,tau+.18,spectrum[k]+'5b',22)
  arcLine(g,0,0,r,PI-.18,tau+.18,spectrum[k],11)
  arcLine(g,0,0,r+4,PI-.18,tau+.18,'#ffffff72',1.8)
 }
 for(const s of [-1,1]){
  g.save();g.scale(s,1)
  for(let i=0;i<10;i++){
   const x=172+i*14,y=29-34*sin(i*.62)+7*cos(3*t+i)
   const r=39+12*sin(i*2)
   disk(g,x,y,r,grad(g,x,y-r,x,y+r,'#fffefe','#add7ff','#5255b1'))
  }
  for(let k=0;k<6;k++){
   const x=201+81*sin(k*.86),y=-153+k*41+8*sin(t*2.86+k)
   const r=(k%3===0?39:18)+5*sin(k+4.4*t)
   starGem(g,x,y,r,spectrum[(k+(s===1?0:3))%7],.2*t+k*3)
  }
  g.restore()
 }
 g.restore()
}
function starGem(g,x,y,r,col,a){
 g.save();g.translate(x,y);g.rotate(a);g.scale(r/10,r/10)
 g.fillStyle=grad(g,0,-10,3,11,'#ffffd1',col,'#6026a8');g.fill(iconPaths[2])
 g.strokeStyle='#fffbd1';g.lineWidth=.62;g.stroke(iconPaths[2])
 for(let i=0;i<5;i++){path(g,[0,0,0,-9,2.5,-3],'#ffffff72');g.rotate(tau/5)}
 g.restore()
}
function iceShard(g,x,y,length,r,a,shade){
 g.save();g.translate(x,y);g.rotate(a);g.scale(r/23,length/140)
 path(g,[-17,0,-23,-96,0,-140,23,-96,17,0],grad(g,-16,0,18,-130,'#090e56','#267cfe',shade,'#fcffff'),'#acffff',1.35)
 path(g,[-23,-96,-7,-87,0,-140],'#ebffff')
 path(g,[-7,-87,0,-140,23,-96],'#6d9dff')
 path(g,[-7,-87,23,-96,17,0,-3,-13],grad(g,18,0,7,-80,'#362b9c','#1176e6','#88f7ff'))
 path(g,[-6,-87,14,-97,8,-10],'#efdcff93')
 path(g,[-12,-4,-19,-94,-6,-83,-2,-4],grad(g,-5,0,-5,-81,'#0c246f',shade))
 path(g,[0,-139,-7,-87,-4,-17,-4,-86],'#efffff')
 g.restore()
}
function frost(g,t,p,win){
 pool(g,0,-20,362,330,'#2957ffde')
 for(let s of [-1,1]){
  g.save();g.scale(s,1)
  for(let k=0;k<9;k++){
   const u=k/8
   iceShard(g,120+24*cos(k),42+54*u,183+62*sin(k*3.7)+53*p,27+9*cos(k*3),.077+u*1.37+.035*sin(t*2+k),k%2?'#7efeff':'#bb9aff')
  }
  for(let k=0;k<6;k++)iceShard(g,111,70+k*12,119+37*cos(3*k),19,1.21+k*.095,'#77edff')
  g.restore()
 }
 for(let k=0;k<11;k++){
  const a=2.57*k+t*.62,x=cos(a)*260,y=sin(a)*174+6
  g.save();g.translate(x,y);g.rotate(t*1.3+k)
  for(let j=0;j<6;j++){
   path(g,[-1,0,-1,-7,-5,-12,0,-9,0,-18,1,-9,5,-12,1,-7,1,0],'#ddffff')
   g.rotate(PI/3)
  }
  g.restore()
 }
}

// Arrival at full charge, short contraction, then two wave fronts.
// All positions are derived from time, not the number of rendered frames.
function blast(g,f,e,m,t,o){
 const h=m.show
 if(!o.charge.full||h<-.07||h>1.77)return
 const a=e.accent,b=e.second,id=e.i,cy=o.y
 const wind=ease(-.07,.292,h)*(1-ease(.3,.486,h))
 const bang=ease(.27,.407,h)*(1-ease(.43,.92,h))
 const amp=1-ease(1.21,1.72,h)
 g.save();g.translate(360,cy)
 if(wind>0){
  g.save();g.globalAlpha=wind
  for(let i=0;i<24;i++){
   const theta=tau*i/24+3*h,d=278-192*ease(-.07,.30,h)
   g.rotate(tau/24)
   path(g,[d,-.7,d+51,0,d,1],i%2?a:e.light)
   disk(g,d,0,1.8,e.light)
  }
  pool(g,0,0,247,210,a+'cb')
  g.restore()
 }
 if(h<.27){g.restore();return}
 // Broad cones of light behind the puzzle. No strobe and no white frame.
 if(bang>0){
  g.save();g.globalAlpha=bang*.86;g.globalCompositeOperation='lighter'
  for(let i=0;i<30;i++){
   const n=260+97*sin(3.74*i+2*h),w=5+17*(.5+.5*sin(6.71*i))
   const c=i%2?a:b
   path(g,[31,0,n,-w,n,w],grad(g,41,0,n,0,e.light+'de',c+'a6',c+'00'))
   g.rotate(tau/30)
  }
  pool(g,0,0,342,278,a+'c7')
  g.restore()
 }
 for(let i=0;i<2;i++){
  const v=unit((h-.278-.263*i)/.63)
  if(v<=0||v>=1)continue
  const r=62+(i===0?332:284)*(1-(1-v)**2.4)
  g.save();g.scale(1,.84);g.globalAlpha=sin(PI*v)**.67
  if(id===6){
   g.rotate(.22*v)
   for(let j=0;j<6;j++){
    path(g,[r,0,.5*r,.866*r,.5*(r+7),.866*(r+7),r+7,0],'#b9fff9')
    g.rotate(PI/3)
   }
  }else if(id===1){
   g.save();g.scale(r/279,r/279);heartContour(g,1)
   g.strokeStyle='#ffe4ee';g.lineWidth=3;g.stroke();g.restore()
  }else{
   arcLine(g,0,0,r,0,tau,a+'61',18*(1.1-v))
   arcLine(g,0,0,r,0,tau,e.light,1+3*(1-v))
   arcLine(g,0,0,r-9,0,tau,b+'ad',1)
  }
  g.restore()
 }
 if(id===5||id===9){
  // Ember plumes unroll between the feathers.
  for(let s of [-1,1]){
   g.save();g.scale(s,1)
   for(let k=0;k<22;k++){
    const v=((h-.26)*1.16+k*.618)%1,rot=-.84+.079*k
    const r=(140+153*v),x=cos(rot)*r,y=sin(rot)*r-124*v
    g.globalAlpha=amp*sin(PI*v)
    g.save();g.translate(x,y);g.rotate(rot-.8)
    const l=46+54*sin(PI*v),w=10+(k%4)*3
    g.beginPath();g.moveTo(0,0);g.bezierCurveTo(w,-w,l*.58,16,l,-6)
    g.bezierCurveTo(l*.73,27,l*.46,-6,0,0)
    g.fillStyle=grad(g,0,0,l,0,'#ffffe4','#ffba35','#ff5b0900');g.fill();g.restore()
   }
   g.restore()
  }
 }
 if(id===6||id===9){
  for(let s of [-1,1]){
   g.save();g.scale(s,1)
   for(let k=0;k<3;k++){
    const a=amp*(.41+.5*cos(k+17*h)**2)
    g.globalAlpha=a;g.beginPath()
    for(let l=0;l<=21;l++){
     const u=l/21,jitter=sin(l*8.12+k*81+35*h)*sin(PI*u)*24
     const x=124+u*209+4*cos(k*3+l*3),y=-89-28*k+42*sin(6.4*u+k)+jitter
     g.lineTo(x,y)
    }
    g.lineWidth=6;g.strokeStyle=e.accent+'72';g.stroke()
    g.lineWidth=1.7;g.strokeStyle=e.light;g.stroke()
   }
   g.restore()
  }
 }
 g.restore()
 // Shower lives in front. A moving exclusion zone keeps the face legible.
 f.save()
 f.beginPath();f.rect(0,310,720,578);f.clip()
 f.translate(360,cy)
 for(let k=0;k<93;k++){
  const v=unit((h-.28-.013*(k%15)-(k%3===0?.26:0))/(.75+(k%8)*.086))
  if(v<=0||v>=1)continue
  const theta=k*2.39996+.38*v*(id===7?3:1)
  const rad=58+(204+117*((k*.414214)%1))*(1-(1-v)**3)
  const x=rad*cos(theta),y=.77*rad*sin(theta)+(id===5?-91*v:107*v*v-41*v)
  const safe=1.13*o.size+5,margin=max(abs(x),abs(y))-safe
  const env=amp*ease(0,28,margin)*ease(.03,.19,v)*(1-ease(.66,.99,v))*ease(318,398,y+cy)*(1-ease(800,882,y+cy))
  if(env<.01)continue
  f.globalAlpha=env
  const col=id===2?spectrum[k%7]:[b,a,e.light,'#fffadb'][k%4]
  if(k%4===0){
   f.save();f.translate(x,y)
   const r=9+k%8
   if(id===1){
    f.rotate(v*4+k);gem(f,e,0,0,r,0)
   }else if(id===2)starGem(f,0,0,r,col,5*v+k)
   else if(id===3){
    f.rotate(v*4+k);f.scale(.16+.84*abs(cos(v*8+k)),1)
    disk(f,0,0,r,grad(f,0,-r,2,r,'#fff6ba','#ffae1b','#943300','#ffe182'))
    arcLine(f,0,0,r*.74,0,tau,'#fff3ba',1.2);astro(f,0,0,r*.58,'#fff9d9')
   }else if(id===4)iceShard(f,0,0,2*r,r*.47,theta+PI/2,'#96feff')
   else if(id===6){
    f.rotate(theta);path(f,[0,-5,15,-5,21,0,15,5,0,5,6,0],null,col,1.8)
   }else if(id===5||id===9){
    f.rotate(theta);path(f,[-12,0,5,-4,24,0,5,4],grad(f,-11,0,24,0,'#fd431900','#ff9400','#ffffbc'))
   }else{
    f.rotate(theta);f.scale(1.35,.66);astro(f,0,0,r,col)
   }
   f.restore()
  }else if(k%4===1){
   pool(f,x,y,15,15,col+'b1');astro(f,x,y,4+5*sin(PI*v),'#fff9ea')
  }else{
   const l=(id===7||id===8?83:33)*(1-v)
   f.save();f.translate(x,y);f.rotate(theta)
   path(f,[0,-1.8,-l,0,0,1.8],grad(f,-l,0,0,0,col+'00',col));disk(f,0,0,1.82,e.light);f.restore()
  }
 }
 f.restore()
}
function bonusArt(g,id,t,p,win,e){
 if(id===9){phoenix(g,t,p,win);return}
 if(id===8){
  pool(g,0,-15,369,280,'#d33fffab')
  g.save();g.rotate(-t*1.9)
  g.drawImage(starPlate(),-332,-332,664,664)
  for(let i=0;i<7;i++){
   arcLine(g,0,0,180+i*9,t*i*.06,t*i*.06+PI*1.3,i%2?'#ff6bea':'#f2cdff',3.8-i*.41)
  }
  g.restore()
  g.save();g.rotate(-.3)
  for(let j=0;j<7;j++){
   g.beginPath();g.ellipse(0,0,314+j*5,35+j*11,0,0,tau)
   g.strokeStyle=j%2?'#e993ff':'#8548ff';g.lineWidth=2.6;g.stroke()
  }
  g.restore()
 }else{
  for(let j=0;j<12;j++)starGem(g,cos(j*PI/6+t)*198,sin(j*PI/6+t)*198,18,e.accent,t+j)
 }
}

function showcase(g,f,e,j,m,t,o,vi){
 const id=e.i,charge=o.charge
 if(!charge)return
 const h=charge.full?m.show:-2
 const win=ease(.248,.709,h)*(1-ease(1.29,1.81,h))
 const intro=1-ease(.20,.79,m.enter)
 const raise=ease(0,.49,m.enter)
 const level=charge.level
 const drawIn=ease(-.10,.235,h)*(1-ease(.24,.478,h))
 const pop=ease(.265,.524,h)*(1-ease(.53,.817,h))
 const p=(.038+.50*level)*(1-win)+win+.065*intro+.06*charge.pulse
 const exit=1-ease(1.22,1.625,h)
 const power=exit*((.34+.45*level)*raise*(1-win)+win)*(1-.66*drawIn)
 const gold=id===6?'#adfdf8':id===1?'#ffe0e2':id===4?'#b3eeff':'#ffe397'
 if(exit<.001)return
 g.save()
 const bg=grad(g,0,251,0,916,'#05081700','#040414fa',e.deep+'fd','#080818fe','#03081100')
 g.globalAlpha=exit*(.10+.12*level+.74*ease(-.13,.3,h)*(1-ease(1.26,1.85,h)))
 g.fillStyle=bg;g.fillRect(-5,251,730,665)
 g.translate(o.x,o.y-44*o.q-33*o.present)
 g.globalAlpha=power
 const r=.58+.155*o.present+.28*level-.083*win-.31*drawIn+.114*pop+.027*charge.pulse
 g.scale(r*(id===5?.936:id===4?.869:1),r)
 pool(g,0,-93,356,253,e.deep+'dd')
 pool(g,0,132,255,43,e.accent+'ad')
 const clk=t+.38*level+.54*ease(.29,.88,h)
 if(id===1)valentine(g,clk,p,win)
 else if(id===2)prismatic(g,clk,p,win)
 else if(id===3)coronation(g,clk,p,win)
 else if(id===4)frost(g,clk,p,win)
 else if(id===5)phoenix(g,clk,p,win)
 else if(id===6)exo(g,clk,p,win)
 else if(id===7)cosmos(g,clk,p,win)
 else bonusArt(g,id,clk,p,win,e)
 g.restore()
 blast(g,f,e,m,t,o)
 const alpha=ease(.433,.77,h)*(1-ease(1.185,1.472,h))
 if(!alpha)return

 // Foreground crest below the portrait and above the two queue rows.
 const y=min([668,710,752,759,760][o.layout.id],o.y+o.size+48)+7*(1-alpha)
 f.save();f.translate(360,y);f.globalAlpha=alpha
 const w=146,lux=grad(f,-160,0,160,0,gold,e.second,gold,'#fffde8',gold,e.second,gold)
 const bg2=grad(f,0,-29,0,27,e.mid,'#100e22','#070918',e.deep)
 pool(f,0,-3,266,51,e.accent+'e1')
 for(const side of [-1,1]){
  f.save();f.scale(side,1)
  for(let k=0;k<3;k++){
   const x=130-k*2,y=-14+k*12,r=(78-18*k)*alpha
   path(f,[x,y,x+r,y-12,x+r-18,y-1,x,y+7],lux)
  }
  f.restore()
 }
 path(f,[-w-12,0,-w+11,-28,w-11,-28,w+12,0,w-11,28,-w+11,28],bg2,lux,2.5)
 path(f,[-w+2,0,-w+17,-23,w-17,-23,w-2,0,w-17,23,-w+17,23],null,e.accent+'a3',1)
 for(let k of [-1,1])astro(f,k*124,0,8+3*sin(t*6+k),'#fff1bc')
 text(f,'@'+j.nick,0,-1,27,221,'#fffbe6',830)
 // Distinct fine particles, outside the portrait.
 for(let k=0;k<35;k++){
  const a=(m.show*(.47+.045*(k%3))+k*.6229)%1
  const x=(k%2?1:-1)*(187+149*((.3461*k)%1))+8*sin(5*a+k),v=-15-404*a
  f.globalAlpha=alpha*sin(PI*a)
  if(id===5||id===9)path(f,[x-2,v+5,x+8*sin(k),v-17,x+2,v+2,x-1,v+11],k%3?'#ffad29':'#fff4ba')
  if(id===6)box(f,x,v,2,8+14*(k%3),.9,k%3?'#43efff':'#fff')
  if(id===1&&k%2===1)gem(f,e,x,v,k%10+6,.3*sin(k+t))
  if(id===3||id===4||id===2)astro(f,x,v,3+k%8,k%3?e.light:e.accent)
  if(id===7||id===8)astro(f,x,v,3+k%8,k%3?'#b5e6ff':'#fff2a6')
 }
 f.restore()
}

function turnBadge(g,j,m,t,o,tx,vi){
 const e=giftStyle(j,'card')
 if(!e){
  box(g,294,336,132,31,12.0,'#031821ce')
  text(g,tx,360,352,16,122,o.done?amber:cyan,850)
  return
 }
 const y=330-10*o.large
 g.save();g.translate(360,y)
 const a=e.accent
 pool(g,0,0,120,60,e.mid+'ac')
 const wave=.5+.5*sin(t*3)
 for(const sign of [-1,1]){
  g.save();g.scale(sign,1)
  if([3,9].includes(e.i)){
   for(let r=0;r<3;r++){
    const dx=4.5*r,dy=(r-1)*8
    path(g,[82-dx,dy,114-r*4,dy-11+4*wave,103-r*5,dy-1,85-dx,dy+5],grad(g,80,0,114,0,e.second,e.accent,e.light))
   }
  }else{
   for(let r=0;r<2;r++){
    let dx=11*r
    path(g,[94+dx,-8,101+dx,0,94+dx,8,97+dx,0],r?e.second:a)
   }
   astro(g,113,0,2+wave*3,e.light)
  }
  g.restore()
 }
 const shape=[-91,0,-77,-18,77,-18,91,0,77,18,-77,18]
 path(g,shape,grad(g,-89,0,89,0,e.deep,'#07151d',e.deep),grad(g,-99,0,98,0,a,e.light,e.second),1.6)
 seal(g,e,-61,0,19,t)
 text(g,(vi?viTitle:enTitle)[e.i],15,.5,17,111,e.light,840)
 box(g,-65,21,130,27,10,'#051321eb')
 text(g,tx,0,35,15,118,o.done?amber:a,830)
 g.restore()
}
function welcome(g,j,m,t,o){
 const e=giftStyle(j,'card')
 if(!e||m.enter>=.77)return
 const u=ease(0,.77,m.enter),alpha=s=>sin(PI*unit(s))**.56
 g.save();g.globalCompositeOperation='lighter'
 for(let k=0;k<16;k++){
  const f=unit(u-k*.009)
  const x=mix(484,360,f)+267*sin(PI*f),y=mix(958,331,f)
  g.globalAlpha=(1-k/16)*alpha(f)*.78
  disk(g,x,y,4.6-.21*k,k%2?e.accent:e.second)
 }
 g.globalAlpha=alpha(u)
 const x=mix(484,360,u)+267*sin(PI*u),y=mix(958,331,u)
 highlight(g,e,x,y,t,21);g.globalCompositeOperation='source-over'
 seal(g,e,x,y,16,t)
 g.restore()
}
function solved(g,j,m,t,o){
 const e=giftStyle(j,'sparks')
 if(!e||m.show<0||m.show>=1.5)return
 const age=m.show/1.5,env=sin(PI*age)**.71
 g.save();g.translate(o.x,o.y)
 for(let i=0;i<16;i++){
  let ang=2.399*i+age*.62,r=o.size*1.12+(85+(i%5)*16)*(1-(1-age)**3)
  const x=cos(ang)*r,y=sin(ang)*r+age*age*127
  if(o.y+y<393||o.y+y>780||abs(x)<o.size*1.08&&abs(y)<o.size*1.08)continue
  g.globalAlpha=env
  if(i%3===0)gem(g,e,x,y,8+i%6,.43*sin(ang+age*3))
  else highlight(g,e,x,y,t,8+4*sin(ang+age*5))
 }
 g.restore()
}

function strip(g,p,t){
 const list=Themes.strip(p.rules)
 if(!p.board||!list.length)return
 const step=88,ww=list.length*step+14
 box(g,360-ww/2,1024,ww,104,18,grad(g,0,1024,0,1128,studio.deep,'#041019'))
 band(g,360-ww/2,1024,ww,104,18,studio.accent+'93',1.5)
 list.forEach((r,i)=>{
  const style=Themes.get(Themes.resolve(r,({5655:1,5487:5,9947:10,5879:30,5660:100,6267:299,7168:500})[r.id]),'tool')
  const x=360+(i-(list.length-1)/2)*step,c=style.accent
  if(i)box(g,x-step/2,1044,1,64,1,'#203642')
  pool(g,x,1063,37,38,c+'44')
  let im=picture('icons/'+r.id+'.webp')
  if(im)g.drawImage(im,x-25,1035+1.8*sin(t*2+i),50,50)
  text(g,r.n+'×'+r.n,x,1102,20,80,white,780)
  box(g,x-15,1123,30,2.3,1,c)
  if(style.i)gem(g,style,x+24,1042,8.6)
 })
}
function particles(g,fx,m,t,x,y,scale){
 if(!m||m.show<0||m.show>1.5)return
 const u=m.show/1.5
 for(let i=0;i<32;i++){
  let a=i*2.399,speed=88+59*cos(5*i),f=1-(1-u)**3
  let px=x+cos(a)*(scale*1.19+speed*f),py=y+sin(a)*(scale*1.19+speed*f)+113*u*u
  g.save();g.translate(px,py);g.rotate(a*2+u*4)
  g.globalAlpha=sin(PI*u)**.58
  let col=[fx.light,fx.accent,'#ffffff',fx.second][i%4]
  if(fx.i===1){
   g.beginPath();g.moveTo(0,8);g.bezierCurveTo(-18,-3,-4,-12,0,-6);g.bezierCurveTo(6,-13,14,-3,0,8);g.fillStyle=col;g.fill()
  }else if(i%3===1)Showcase.diamond(g,0,0,4+(i%5),col,true)
  else box(g,-1,-4,2.8,10,1,col)
  g.restore()
 }
}
// The newest-first history is a log, not the physical order of the stands.
// Only the target slot changes when a new turn finishes. This works on a
// seek, a reconnect, a skipped turn and a snapshot with no prior frames.
const dockYaw=i=>(i%2?.174:-.174)
const dockSize=i=>i<2?83:78
function stands(s){
 const prev=s?.shelf||[],slots=[null,null,null,null]
 const target=(s?.total??prev.length)%4
 for(let k=0;k<min(4,prev.length);k++)slots[(target+3-k)%4]=prev[k]
 return {target,slots}
}
const soft=(a,b,t)=>{const u=unit((t-a)/(b-a));return u*u*u*(10-15*u+6*u*u)}
function pose(j,m,t,p,s){
 const u=m?.enter||0,h=m?.show??-1,a=m?.push||0
 // Follow the solve with a deliberate presentation, then return to the sensors.
 const present=j&&!j.slip?ease(-.13,.51,h)*(1-ease(.77,1.22,h)):0
 const rest=j&&!j.slip?ease(.80,1.43,h):m?.putDown||0,settle=ease(.25,.995,rest)
 const home=ease(.405,.997,settle),special=p.confetti&&!j?.slip&&j?.kind==='gift'
 const restLower=0
 const grasp=ease(.124,.519,u),carry=!!(j&&p.shelf&&a>0)
 const index=stands(s).target
 const [tx,pad]=positions[index],ty=pad-4,d=dockSize(index)*.5
 const dir=tx<360?-1:1,high=index<2
 // Reach around the sides, close both thumb pads, hold for a beat, then
 // pick up. On contact the pose settles before either thumb peels away.
 const take=carry?ease(.017,.196,a):0,open=carry?ease(.732,.91,a):0
 const q=unit(grasp*(1-home)+take*(1-open))
 const lift=soft(.52,.98,u)*(1-ease(.01,.39,rest))
 const motion=m?.next?.flip&&m.grid!==m.next?sin(PI*(m.pivot||0))**2:0
 const lean=motion*(m?.next?.flip?.dir||0)
 const move=carry?soft(.258,.654,a):0
 const height=carry?soft(.218,.36,a)*(1-ease(.577,.682,a)):0
 const depth=carry?soft(.253,.666,a):0
 const crest=sin(PI*move)
 const turnHand=m?.next&&j&&!carry&&!rest?(m.next.cuts%2?1:-1):0
 const weight=turnHand*sin(PI*(m?.swing||0))**2*(1-present)
 const x=mix(360+12*lean+3*weight,tx,move)+dir*crest*(high?10:4)
 const y=mix(626+lift*38-13*motion-18*sin(lift*PI)-56*present,ty,carry?soft(.24,.607,a):0)-(high?29:37)*height-22*crest
 const size=mix(45+lift*(j?.n>=6?67:59)+present*(j?.n>=6?64:77),d,depth)+4*height*(1-depth)
 const turn=carry?soft(.241,.652,a):0
 const rx=mix(.45-.258*lift-.207*present,.22-Math.atan2(ty-640,1380),turn)-.09*crest-.046*height
 const ry=mix(-.104*(1-lift)+.036*weight,dockYaw(index)-Math.atan2(tx-360,1380),turn)+dir*.132*crest
 const rz=-dir*(.126*crest+.025*height*height)+.049*weight-.023*present-.11*lean
 const seated=carry&&a>=.682
 const retire=carry?ease(.034,.263,a):0
 const back=carry?soft(.763,.995,a):0
 const peel=carry?ease(.697,.777,a)*(1-ease(.794,.94,a)):0
 const leave=carry?ease(.729,.975,a):0
 const spread=.67*peel
 const handX=mix(x,360,back),handY=mix(y,612,leave)+sin(PI*leave)*16
 return {x,y,q,rx,ry,rz,size,lean,present,large:0,ready:1-grasp,restLower,
  effects:p.confetti!==false,done:h>=0,tint:Themes.get(j,'plate').accent,
  alpha:j?1-ease(.786,.869,a*Number(carry)):0,slide:move,carry,move,height,retire,index,
  handX,handY,peel,spread,back,leave,dir,take,open,seated,stage:a,
  grip:carry?take*(1-open):q,reach:carry?soft(.203,.562,a)*(1-soft(.758,.916,a)):0}
}
function display(g,s,j,o,t,vi){
 const {target,slots}=stands(s)
 const a=o.stage
 // The outgoing display is lowered into its own plinth under a fixed lip.
 // Its photograph is retained with the smaller history thumbnails.
 const store=o.carry&&o.seated
 const previous=s.shelf||[]
 const log=store?[j,...previous]:previous
 pyramid(g,{shelf:log},t,o)
 for(const i of [0,1,2,3].sort((a,b)=>positions[a][1]-positions[b][1])){
  const chosen=i===target&&o.carry
  const landed=chosen&&store
  const slide=chosen&&!landed?o.retire:0
  const burst=landed?ease(.676,.714,a)*(1-ease(.724,.96,a)):0
  const owner=landed?j:slide>=1?null:slots[i]
  podium(g,owner,i,t,burst,vi,landed&&o.alpha>=1,slide)
  if(chosen&&!landed){
   const [x,y]=positions[i],col=Themes.get(j,'rack').accent
   g.save();g.globalAlpha=ease(.007,.13,a)*(1-ease(.54,.683,a))
   pool(g,x,y+46,66,15,col+'89')
   g.beginPath();g.ellipse(x,y+47,51,9,0,0,tau)
   g.strokeStyle=col;g.lineWidth=1.7;g.stroke()
   g.restore()
  }
 }
}

function timeText(m,j){
 const seconds=m?(j.elapsed||0)+m.cut*m.progress/(j.pace||1):0
 if(seconds>=1000)return Math.floor(seconds/60)+'.'+String(Math.floor(seconds)%60).padStart(2,'0')
 return seconds.toFixed(2)
}
function pyramid(g,s,t,o){
 const jobs=s.shelf.slice(4,9)
 if(!jobs.length)return
 pool(g,360,552,133,23,'#030915ec')
 const pattern=[[0,519],[-60,519],[60,519],[-30,463],[30,463],[0,405]]
 for(let k=0;k<jobs.length;k++){
  const j=jobs[k],im=face(j)
  if(!im)continue
  const e=Themes.get(j,'rack'),[x,y]=pattern[k]
  let mini=rack.get(j.seq)
  if(!mini||mini.img!==im||mini.e!==e){
   mini=new Model.Skin({n:j.n,index:0},im,e,true)
   rack.set(j.seq,mini);if(rack.size>22)rack.delete(rack.keys().next().value)
  }
  const yaw=.032*sin(t*.46+k)-x*.0015
  Model.draw(g,mini,360+x,y,56,yaw,.29,null,0,t)
  if(giftStyle(j,'rack'))shelfEdge(g,e,360+x,y,56,yaw,.29,t,true)
 }
}
function liveHud(g,s,p,t,m,o){
 const vi=p.lang!=='en',r=studio,layout=o.layout,k=layout.id,job=s.active,live=s.channel||{}
 const handle=hostKey(live.handle),pic=(live.pic&&picture(live.pic))||(Number.isInteger(live.art)?face(live):null)
 const useHost=p.hostCard!==false,now=new Date(Date.now()+25200000).toISOString()
 const clock=now.slice(11,19),day=now.slice(8,10)+'/'+now.slice(5,7)+'/'+now.slice(0,4)
 const col=r.accent,bead=r.light,bg=r.deep
 const cute=r.i===0||r.i===10
 const round=cute?21:r.deck===3?7:14
 const jName=(name,n)=>{const a=Array.from(name||'');return a.length>n?a.slice(0,n-1).join('')+'…':a.join('')}
 function panel(x,y,w,h,accent=col){
  const cr=Math.min(h/2,round)
  g.save()
  g.shadowColor='#0b092256';g.shadowBlur=7;g.shadowOffsetY=3
  box(g,x,y,w,h,cr,grad(g,x,y,x+w,y+h,bg+'fe',bg+'fa','#101729fd'))
  g.restore()
  band(g,x,y,w,h,cr,accent+'d8',1.55)
  if(cute)band(g,x+3,y+3,w-6,h-6,cr-2,'#ffffff28',1.1)
  else if(r.deck===3)box(g,x+14,y-1,w*.17,2.6,1,accent)
 }
 function profile(x,y,w,h){
  if(!useHost)return
  panel(x,y,w,h)
  const cy=y+h/2,compact=w<330,d=compact?39:Math.min(42,h-9)
  const tx=x+d+17,mx=x+w-(compact?51:65)
  photo(g,pic,x+11+d*.5,cy,d,col)
  if(!pic)text(g,handle?handle[0].toUpperCase():'T',x+11+d*.5,cy,19,d,white,850)
  const name=handle?live.nick||'@'+handle:live.waiting?(vi?'Đang kết nối':'Connecting'):(vi?'Chưa kết nối':'Offline')
  const sub=handle?'@'+handle:(p.brand||'RUBIK LIVE')
  const right=mx-(compact?50:64),space=right-tx-7
  text(g,jName(name,16),tx,cy-(compact?12:10),compact?19:18,space,white,760,'left')
  text(g,jName(sub,22),tx,cy+(compact?9:10),compact?15:16,space,col,670,'left')
  box(g,right,cy-14,1,28,.5,col+'71')
  text(g,clock,mx,cy-10,compact?18:20,compact?85:105,bead,750)
  text(g,day,mx,cy+10,15,compact?82:105,white,550)
 }
 function info(x,y,w,h){
  const cy=y+h/2,a=o.charge
  panel(x,y,w,h,bead)
  const caption=!vi?(o.carry?(o.seated?'Placed':'Stand '+(o.index+1)):o.done?'Solved':!job?'Waiting':m.enter<1?'Ready':'Move '+m.grid.cuts+'/'+Cut.moves(job.n)):o.carry?(o.seated?'Đã đặt':'Bục '+(o.index+1)):o.done?'Đã giải':!job?'Chờ lượt':m.enter<1?'Chuẩn bị':'Bước '+m.grid.cuts+'/'+Cut.moves(job.n)
  if(a){
   const q=w*.42
   text(g,caption,x+q/2+4,cy,18,q-7,white,720)
   const e=Themes.get(job,'sparks'),xx=x+q+10,ww=w-q-74
   box(g,xx,cy-6,ww,12,6,'#ffffff32')
   if(a.percent>0)box(g,xx,cy-6,ww*a.percent/100,12,6,grad(g,xx,0,xx+ww,0,e.accent,e.light))
   astro(g,xx+ww*a.percent/100,cy,6+a.pulse*5,e.light)
   text(g,a.percent+'%',x+w-32,cy,18,52,bead,760)
  }else text(g,caption,x+w*.5,cy,19,w-18,white,730)
 }
 function headline(y,h){
  if(useHost){profile(27,y,369,h);info(404,y,289,h)}
  else info(215,y,290,h)
 }
 function queue(paid,x,y,w,h){
  const data=s.lanes?.[paid?'gift':'free'],jobs=data?.preview||[],c=paid?bead:col
  panel(x,y,w,h,c)
  const cy=y+h/2,d=min(42,h*.62)
  const label=paid?(vi?'QUÀ':'GIFTS'):(vi?'MIỄN PHÍ':'FREE')
  text(g,label,x+46,cy-10,14,76,c,820)
  text(g,Cut.compactCount(data?.total||0),x+46,cy+9,22,72,white,860)
  box(g,x+88,cy-14,1,28,.5,c+'55')
  for(let i=0;i<3;i++){
   const j=jobs[i],step=(w-97)/3,xx=x+91+step*(i+.5),yy=cy-7
   if(!j){disk(g,xx,cy,12,'#ffffff1a');continue}
   const a=giftStyle(j,'card')
   if(a){pool(g,xx,yy,d,d,a.accent+'77');astro(g,xx-d*.61,yy-4,4+sin(t*3+i),a.light)}
   photo(g,face(j),xx,yy,d,a?.accent||c)
   if(a)seal(g,a,xx+d*.43,yy+d*.21,d*.28,t)
   const name=jName(j.nick,8)
   text(g,j.repeat>1?'×'+Cut.compactCount(j.repeat)+' '+name:name,xx,y+h-10,h>=56?15:13,step-4,white,700)
  }
 }
 function queues(y,h){queue(false,27,y,329,h);queue(true,364,y,329,h)}
 function gifts(x,y,w,h){
  if(!p.board)return
  const list=Themes.strip(p.rules)
  if(!list.length)return
  panel(x,y,w,h)
  const stacked=w<400
  list.forEach((rule,i)=>{
   const row=stacked&&i>=4?1:0,n=stacked?Math.min(row?list.length-4:4,list.length):list.length
   const step=(w-14)/n,xx=x+7+(i-row*4+.5)*step,yy=y+(row+.5)*h/(stacked?2:1)
   const img=picture('icons/'+rule.id+'.webp'),d=stacked?46:Math.min(h-7,45),ix=stacked?xx:xx-20,iy=stacked?yy-10:yy
   if(i&&i!==row*4)box(g,xx-step/2,yy-15,1,30,1,'#ffffff21')
   if(img)g.drawImage(img,ix-d/2,iy-d/2,d,d)
   text(g,rule.n+'×'+rule.n,stacked?xx:xx+23,stacked?yy+23:yy,stacked?18:20,stacked?53:43,white,800)
  })
 }
 // The clock stays on the 3D gantry. No essential information is drawn below the comment line on the left.
 g.save()
 g.fillStyle=grad(g,0,827,0,1280,bg+'00',bg+'36','#060816ba')
 const matrix=g.getTransform()
 g.fillRect(-matrix.e/matrix.a,827,g.canvas.width/matrix.a,g.canvas.height/matrix.d)
 if(k===0){headline(710,44);queues(759,46);gifts(27,810,666,44)}
 if(k===1){gifts(27,224,666,54);headline(747,45);queues(798,56)}
 const shift=()=>{
  const {inset,zoom,dy}=frame112(s,p)
  g.translate(114*inset,(877*(1-zoom)-dy)/zoom)
 }
 if(k===2){gifts(27,798,666,56);shift();profile(410,877,264,68);queue(false,410,951,264,71);queue(true,410,1029,264,71);info(410,1108,264,61)}
 if(k===3){queues(224,58);shift();profile(410,877,264,68);info(410,952,264,51);gifts(410,1010,264,163)}
 if(k===4){headline(224,55);shift();queue(false,410,877,264,62);queue(true,410,945,264,62);gifts(410,1013,264,160)}
 g.restore()
}

function drawRoom(g,f,s,p,t,m,width,height){
 const fade=chooseStudio(s,p,m)
 const vi=p.lang==='vi',j=s.active,o=pose(j,m,t,p,s),L=360-width/2,Y=640-height/2
 const mx=Themes.get(j,'world')
 o.layout=Worlds.format(p,studio);o.dress=Worlds.look(p,studio)
 const diagonal=LoftCamera(o,j,m,t,p,s,positions)
 const info=stands(s),host=s.channel?.live?hostKey(s.channel.handle):''
 const jobs=s.shelf||[]
 if(o.seated)info.slots[o.index]=j
 const rec=s.record?.seconds
 o.env={job:j,items:info.slots,shelf:(o.seated?[j,...jobs]:jobs).slice(4,10),diagonal,studio,clock:timeText(m,j),
  host:host?'@'+host:'',vi,owner:j?'@'+j.nick:vi?'CHỜ LƯỢT':'WAITING',nums:(j?.n||3)+'×'+(j?.n||3),
  record:rec?rec.toFixed(2):o.done&&m?(m.cut/(j.pace||1)).toFixed(2):''}
 if(j){
  const step=m.grid.cuts,count=Cut.moves(j.n)
  const tx=o.carry?(o.seated?(vi?'ĐÃ ĐẶT':'PLACED'):(vi?'BỤC ':'STAND ')+(o.index+1)):o.done?(vi?'ĐÃ GIẢI':'SOLVED'):m.enter<1?(vi?'CHUẨN BỊ':'READY'):(vi?'BƯỚC ':'MOVE ')+step+'/'+count
  const premier=j.kind==='gift'?Themes.get(j,'sparks'):null
  if(premier&&!j.slip)o.charge=GripStudio.energy(j,m)
  const classicClean=studio.i==null&&(j.n<=4||!premier||premier.i<2)
  if(classicClean){
   // @anhguotzan clean crystal-clear aesthetic: smooth shallow-DOF vignette backdrop during dramatic solve zoom-in, zero messy clipart!
   if(o.present>.01&&!o.carry&&Math.abs(diagonal)<.18){
    g.save()
    const sz=max(24,min(280,o.size||90))
    const vg=g.createRadialGradient(360,o.y,sz*.65,360,o.y,560)
    vg.addColorStop(0,'#04070f00');vg.addColorStop(.52,'#0508128a');vg.addColorStop(1,'#04070fe6')
    g.globalAlpha=o.present*.92
    g.fillStyle=vg;g.fillRect(-10,-10,740,1300)
    pool(g,360,o.y,sz*1.85,sz*1.85,'#ff3ea82e')
    g.restore()
   }
  }else if(Math.abs(diagonal)<.18&&p.confetti&&o.charge){
   showcase(g,f,premier,j,m,t,{...o,size:min(111,o.size)},vi)
  }else{
   aura(g,j,m,t,o,p)
  }

  if(o.carry||Math.abs(diagonal)>.18)g.clearRect(-10,-10,740,1300)
  if(!classicClean&&o.charge&&!o.carry&&Math.abs(diagonal)<.18){streams(f,premier,j,m,o,t)}
  
  if(m.enter<.24&&!classicClean)pool(g,360,605,130,108,mx.accent+'44')
  if(p.confetti&&!classicClean){
   if(!premier)particles(f,Themes.get(j,'sparks'),m,t,o.x,o.y,o.size)
  }
 }
 if(!j||(j.kind==='warm'&&m.enter<1)){
  const r=(p.invite||p.rules||[]).find(r=>r.kind==='chat'&&r.on!==false),word=r?.word
  const hint=r?(word?(vi?'Nhập “'+word+'” để chơi':'Type “'+word+'” to play'):(vi?'Bình luận để chơi':'Comment to play')):vi?'Chờ người chơi':'Waiting for a player'
  const v=j?1-ease(.23,.95,m.enter):1
  f.save();f.globalAlpha=v
  box(f,148,617,424,64,29,'#061a23f7');band(f,148,617,424,64,29,cyan,1.6)
  text(f,hint,360,648,29,384,white,730);f.restore()
 }
 liveHud(f,s,p,t,m,o)
 return o
}
function render(g,f,s,p,t,m,width,height,vp){
 if(p.arena===false||disabled||typeof THREE==='undefined'){
  if(web)web.style.display='none';active3D=false;return false
 }
 try{
  if(!web){
   web=document.createElement('canvas');web.id='kinetic'
   f.canvas.before(web)
   web.addEventListener('webglcontextlost',e=>{e.preventDefault();disabled=true;active3D=false})
   web.addEventListener('webglcontextrestored',()=>{disabled=false;rev++})
   gl=GripStudio.create(web)
  }
  web.style.display='block'
  const o=drawRoom(g,f,s,p,t,m,width,height)
  o.vp=vp
  gl(g.canvas,width,height,s.active,m,t,o)
  active3D=true;return true
 }catch(err){
  console.warn('Tốc đấu 3D',err.stack)
  if(web)web.style.display='none';active3D=false;disabled=true;return false
 }
}
return {digits,render,active:()=>active3D,pose,studios,planNames,plans,channelPanel,panorama}
})()

