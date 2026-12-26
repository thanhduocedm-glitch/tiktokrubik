'use strict'
const Rooms=(()=>{
 const {box,grad,Skin}=Model,{picture,face}=Tray,{ease,unit,compactCount}=Cut
 const PI=Math.PI,T=PI*2,sin=Math.sin,cos=Math.cos
 const palette=['#d78922','#f55992','#62cdd4','#f5bc50','#4acfff','#ff5024','#40ddff','#f541f8','#9f80ff','#ffd569']
 const baseRooms=[0,4,7,3,10,1,2,5,6,8,9,6,10,4,1,0]
 const titleColors=['#074840','#6a1244','#372478','#5e1420','#07155d','#5b130e','#053643','#420e50','#2b125a','#815123','#003730']
 const money=['#f53556','#ffae4d','#ac7ced','#54d8f7','#be41df','#22cdc9','#ed60d6']
 const set=i=>picture('set'+i+'.webp')
 const emblem=j=>j?.id?picture(j.giftPic||'icons/'+j.id+'.webp'):null
 let current,skin,backID=-1,fromID=-1,changeAt=-1,backKey='',serial=-1,rack=new Map()
 let frozen=null,previousPhase=1,lastTime=-1
 const defaults=Themes.list
 function prepare(j){
  if(!j)return
  set(Themes.get(j,'world').i);emblem(j)
 }
 function reset(){backKey='';frozen=null;rack.clear()}
 function text(c,str,x,y,sz,max,fill='#fff2d2',edge='#33131b',weight=900,thick=3){
  c.font=weight+' '+sz+'px "Segoe UI", Arial, sans-serif';c.textAlign='center';c.textBaseline='middle';c.lineJoin='round'
  if(thick){c.strokeStyle=edge;c.lineWidth=thick;c.strokeText(str,x,y,max)}
  c.fillStyle=fill;c.fillText(str,x,y,max)
 }
 function badge(c,x,y,w,h,e,r=h/2){
  box(c,x-w/2-1,y-h/2+2,w+2,h+2,r,'#14072399')
  box(c,x-w/2,y-h/2,w,h,r,grad(c,x-w/2,y-h/2,x+w/2,y+h/2,e.accent,'#fffbd8',e.light,e.second,'#ffffef',e.accent))
  box(c,x-w/2+2.2,y-h/2+2.2,w-4.4,h-4.4,r-1,grad(c,0,y-h/2,0,y+h/2,e.mid,e.deep,e.deep,e.mid))
  box(c,x-w/2+8,y-h*.43,w-16,h*.31,r-1,grad(c,0,y-h*.43,0,y-h*.12,'#fff3','#fff0'))
 }
 function star(c,x,y,d,col='#fff4b8'){
  c.save();c.translate(x,y);c.beginPath()
  for(let k=0;k<8;k++){let r=k%2?.18:1;c.lineTo(r*d*cos(k*PI/4),r*d*1.34*sin(k*PI/4))}
  c.closePath();c.fillStyle=col;c.fill();c.restore()
 }
 function drawPic(c,img,x,y,d,r=d*.2){
  if(!img)return
  c.save();c.beginPath();c.roundRect(x-d/2,y-d/2,d,d,r);c.clip()
  const m=Math.min(img.width,img.height);c.drawImage(img,(img.width-m)*.5,(img.height-m)*.5,m,m,x-d/2,y-d/2,d,d);c.restore()
 }
 function icon(c,j,x,y,d){
  const im=emblem(j)
  if(im)c.drawImage(im,x-d/2,y-d/2,d,d)
  else text(c,j.kind==='chat'?'💬':j.kind==='follow'?'★':j.kind==='warm'?'✦':'🎁',x,y,d*.78,d,'#fff','',700,0)
 }
 // Ornamental frames use the job's saved material even after the active room changes.
 const trims=['#f7ca89','#ff91bf','#ffe561','#ffcf4f','#7eeaff','#ff7d38','#35fff2','#f0a4ff','#ffc07b','#ffe289']
 function outline(c,x,y,w,h,r,i){
  c.beginPath()
  if(i===4||i===6||i===9){
   const b=Math.min(r,h*.28),s=i===6?b*.35:b
   c.moveTo(x+b,y);c.lineTo(x+w-s,y);c.lineTo(x+w,y+s);c.lineTo(x+w,y+h-b)
   c.lineTo(x+w-b,y+h);c.lineTo(x+s,y+h);c.lineTo(x,y+h-s);c.lineTo(x,y+b);c.closePath()
  }else c.roundRect(x,y,w,h,r)
 }
 function seal(c,x,y,r,e,t){
  const i=e.i,metal=trims[i]
  c.save();c.translate(x,y);c.scale(r/12,r/12);c.lineJoin='round'
  c.fillStyle=e.deep;c.beginPath();c.arc(0,0,11,0,T);c.fill();c.strokeStyle=metal;c.lineWidth=1.6;c.stroke()
  c.fillStyle=grad(c,0,-9,0,10,'#fff',metal,e.accent);c.strokeStyle=e.light;c.lineWidth=1.25
  if(i===1){
   c.beginPath();c.moveTo(0,7);c.bezierCurveTo(-17,-4,-4,-11,0,-4);c.bezierCurveTo(5,-11,16,-4,0,7);c.fill()
  }else if(i===2){
   for(let k=0;k<4;k++){c.beginPath();c.arc(0,3,8-k*1.7,PI,T);c.strokeStyle=['#ff5e72','#ffd14f','#45ffc0','#9cc1ff'][k];c.lineWidth=1.9;c.stroke()}
  }else if(i===3){
   c.beginPath();c.moveTo(-8,-4);for(const [X,Y] of [[-4,0],[0,-7],[4,0],[8,-4],[6,4],[-6,4]])c.lineTo(X,Y)
   c.fill();c.fillRect(-6,5,12,1.6)
  }else if(i===4){
   c.beginPath();c.moveTo(-8,-2);c.lineTo(-4,-6);c.lineTo(4,-6);c.lineTo(8,-2);c.lineTo(0,7);c.closePath();c.fill()
   c.strokeStyle=e.mid;c.beginPath();c.moveTo(-8,-2);c.lineTo(8,-2);c.moveTo(-3,-3);c.lineTo(0,7);c.lineTo(3,-3);c.stroke()
  }else if(i===5){
   c.beginPath();c.moveTo(0,-9);c.bezierCurveTo(0,-3,-9,0,-5,5);c.bezierCurveTo(-1,10,10,6,5,-4);c.lineTo(3,0);c.closePath();c.fill()
   star(c,0,3,3)
  }else if(i===6){
   for(let k=0;k<2;k++){c.rotate(.2*t);c.beginPath();for(let z=0;z<6;z++)c.lineTo((7-4*k)*cos(z*T/6),(7-4*k)*sin(z*T/6));c.closePath();c.stroke()}
  }else if(i===7||i===8){
   c.beginPath();c.arc(0,0,5.4,0,T);c.fillStyle=i===7?'#eda2ff':'#0a031e';c.fill();c.stroke()
   c.rotate(-.43+.11*sin(t));c.beginPath();c.ellipse(0,0,9,2.5,0,0,T);c.strokeStyle=metal;c.stroke()
  }else if(i===9){
   c.beginPath();c.moveTo(2,-9);c.lineTo(-6,1);c.lineTo(-1,1);c.lineTo(-3,9);c.lineTo(6,-2);c.lineTo(1,-2);c.closePath();c.fill()
  }else star(c,0,0,6,metal)
  c.restore()
 }
 function filigree(c,x,y,w,h,r,e,t){
  const i=e.i,C=trims[i],L=e.light,half=w/2,H=h/2
  c.save();c.translate(x,y);c.lineJoin='round'
  outline(c,-half-1,-H+2,w+2,h+2,r,i);c.fillStyle='#100620ab';c.fill()
  outline(c,-half,-H,w,h,r,i)
  c.fillStyle=i===2?grad(c,-half,-H,half,H,'#ff707c','#ffe18f','#52ffad','#58e6ff','#ba81ff','#ffc2df'):grad(c,-half,-H,half*.3,H,'#fffeea',C,e.mid,C,L,e.accent)
  c.fill();c.strokeStyle=e.deep;c.lineWidth=1.3;c.stroke()
  outline(c,-half+3,-H+3,w-6,h-6,r-2,i);c.fillStyle=grad(c,0,-H,0,H,e.mid,e.deep,e.deep,e.mid);c.fill()
  c.lineWidth=.85;c.strokeStyle=L;c.stroke()
  c.save();c.clip()
  const dx=((t*.255+i*.21)%1)*w*2-w
  c.fillStyle=grad(c,dx-24,-H,dx+24,-H+16,'#ffffff00','#ffffff08','#ffffff4b','#ffffff00')
  c.fillRect(-half,-H,w,h);c.restore()
  if(i>0){
   for(let side of [-1,1]){
    c.save();c.scale(side,1);c.translate(half-6,-H+6)
    c.fillStyle=L;c.strokeStyle=C;c.lineWidth=2
    if(i===6||i===4){
     c.beginPath();c.moveTo(-16,-7);c.lineTo(-4,-7);c.lineTo(7,4);c.lineTo(7,16);c.stroke()
     c.fillStyle=e.accent;c.rotate(.785);c.fillRect(-3,-3,6,6)
    }else if(i===9||i===3||i===5){
     c.beginPath();c.moveTo(-17,-5);c.quadraticCurveTo(-6,-2,2,-10);c.quadraticCurveTo(5,-2,-3,2);c.fill()
     c.beginPath();c.moveTo(-9,-3);c.quadraticCurveTo(4,-7,5,9);c.stroke()
    }else{
     star(c,0,-2,i===8?6:4.4,C)
    }
    c.restore()
   }
  }
  star(c,half-r-7,-H+1,3+2*sin(t*3+i),L);c.restore()
 }
 function frame(c,j,x,y,d,t){
  const e=Themes.get(j,'card'),i=e.i,round=[15,22,18,14,13,12,14,23,21,13][i]
  filigree(c,x,y,d+6,d+6,round,e,t)
  c.save();outline(c,x-d/2+3,y-d/2+3,d-6,d-6,round-5,i);c.clip()
  drawPic(c,face(j),x,y,d-5,2);c.restore()
  Showcase.frame(c,j,x,y,d+1,d+1,t,'card',round-1)
  seal(c,x-26,y-33,12,e,t)
  if(j.kind==='gift'){
   const gx=x+26,gy=y+28
   box(c,gx-17,gy-17,35,35,11,e.deep)
   box(c,gx-15,gy-15,31,31,9,grad(c,gx-15,gy-15,gx+14,gy+17,'#fff',trims[i],e.second))
   box(c,gx-13,gy-13,27,27,7,'#fff7ea')
   icon(c,j,gx,gy,28)
  }
 }
 function queues(c,s,t){
  for(const k of ['free','gift']){
   const lane=s.lanes?.[k],q=lane?.preview?.slice(0,3)
   if(!q?.length)continue
   const x=k==='free'?52:668,y=455,last=y+(q.length-1)*109
   const top=Themes.get(q[0],'card')
   box(c,x-3,y-58,6,last-y+117,3,grad(c,x-3,0,x+3,0,top.deep,top.light,top.accent))
   star(c,x,y-58,8,top.light);star(c,x,last+59,8,top.light)
   q.forEach((j,i)=>frame(c,j,x,y+i*109,75,t+i*1.14))
   if(lane.people>3){
    badge(c,x,last+78,85,33,top)
    text(c,'+'+compactCount(lane.people-3),x,last+78,22,70)
   }
  }
 }
 function shelfPiece(c,j,x,y,t){
  const e=Themes.get(j,'rack'),im=face(j)
  if(!im)return
  let a=rack.get(j.seq)
  if(!a||a.img!==im||a.e!==e){
   a=new Skin({n:j.n,index:0},im,e,true)
   if(rack.size>=8)rack.delete(rack.keys().next().value)
   rack.set(j.seq,a)
  }
  c.save()
  filigree(c,x,y,116,99,14,e,t+j.seq*.4)
  Model.draw(c,a,x,y,90,-.13+.042*sin(t+j.seq),.105,null,0,t)
  Showcase.frame(c,j,x,y,115,97,t,'rack',13)
  seal(c,x-47,y-38,13,e,t)
  c.restore()
 }
 function plate(c,j,x,y,t){
  const e=Themes.get(j,'rack')
  filigree(c,x,y,128,35,10,e,t+j.seq*.47)
  Showcase.frame(c,j,x,y,125,33,t,'rack',8)
  const ac=trims[e.i]
  box(c,x-57,y-12,25,25,8,grad(c,0,y-11,0,y+11,'#fff',ac))
  icon(c,j,x-44.5,y,22)
  const name=Array.from(j.nick||'')
  text(c,name.length<=11?name.join(''):name.slice(0,10).join('')+'…',x+13,y-.4,19,83,'#fffcee',e.deep,850,2.2)
 }

 function shelf(c,s,p,t,v,j,theme){
  if(!p.shelf)return
  const e=defaults[theme]||defaults[0]
  badge(c,360,28,270,45,e,14)
  for(const side of [-1,1]){
   c.save();c.translate(360+side*134,28);c.scale(side,1)
   c.strokeStyle=grad(c,0,0,46,0,'#fff5b8',e.light,e.accent+'00')
   c.lineWidth=2
   c.beginPath();c.moveTo(0,-12);c.bezierCurveTo(12,-13,7,-1,19,-1)
   c.lineTo(48,-1);c.moveTo(0,12);c.bezierCurveTo(12,13,7,1,19,1);c.stroke()
   c.restore()
  }
  text(c,p.banner||(p.lang==='vi'?'BỘ SƯU TẬP':'COLLECTION'),360,27,26,222,'#ffedb7')
  for(let x of [224,496])star(c,x,26,11,e.light)
  for(let i=0;i<5;i++){
   const a=s.shelf[i];if(!a)continue
   const x=85+137.5*(i+v)
   if(x>786)continue
   shelfPiece(c,a,x,102,t);plate(c,a,x,165,t)
  }
  if(j&&v>.84){
   c.save();c.globalAlpha=ease(.85,1,v);plate(c,j,85,165,t);c.restore()
  }
 }
 function board(c,p,t){
  if(!p.board)return
  const q=Themes.strip(p.rules)
  if(!q.length)return
  let space=Math.min(118,696/q.length),d=Math.min(84,space-12)
  q.forEach((j,i)=>{
   let x=360+(i-(q.length-1)/2)*space,y=1051,h=d/2
   box(c,x-h-1,y-h+1,d+2,d+5,19,'#1b08198c')
   box(c,x-h,y-h,d,d,18,grad(c,x-h,y-h,x+h,y+h,'#fff9d9','#fff','#ebcca3','#fff'))
   box(c,x-h+2,y-h+2,d-4,d-4,16,grad(c,0,y-h,0,y+h,'#fff5e1',money[i],money[i],'#ffe9c5'))
   icon(c,j,x,y,d*.91)
   text(c,j.n+'×'+j.n,x,y+h+23,23,space-3,'#fff4de','#270d25',900,5)
  })
 }
 function headline(c,j,m,p){
  const e=Themes.get(j,'card'),vi=p.lang==='vi',done=j&&m.show>=0
  let title=done?((j.kind==='warm'?'':'@')+j.nick) :!j?(vi?'CHỜ LƯỢT MỚI':'YOUR TURN?'):vi?'ĐÂY LÀ AI?':'WHO IS THIS?'
  const x=360,y=242
  text(c,title,x,y+5,71,547,'#72310d','#240e20',950,16)
  text(c,title,x,y,71,547,grad(c,0,y-35,0,y+35,'#fff','#fff0c3','#ffca6d'),'#371527',950,10)
  if(!j)return
  const name=vi?Themes.get(j).name.toUpperCase():['CLASSIC','LOVE','RAINBOW','GOLD','DIAMOND','FIRE','TECH','GALAXY','BLACK HOLE','MYTHIC'][Themes.get(j).i]
  const label=(done?(vi?'CẢM ƠN':'THANK YOU'):name)+' · '+j.n+'×'+j.n
  c.font='900 24px Segoe UI'
  const w=Math.min(454,c.measureText(label).width+95)
  badge(c,360,312,w,50,e)
  icon(c,j,360-w/2+32,312,43)
  text(c,label,382,311,24,w-73,'#fff','#220d33',900,2.5)
 }
 function progress(c,j,m,p){
  if(!j)return
  const e=Themes.get(j),steps=Cut.moves(j.n),u=Math.min(1,(m.grid.cuts+(m.show<0?m.swing:0))/steps)
  const line=m.grid.cuts+(p.lang==='vi'?' LƯỢT XOAY':' MOVES')+'   ·   '+Math.floor(u*100)+'%'
  text(c,line,360,923,29,494,'#fff3dd','#240b29',900,6)
  badge(c,360,964,465,34,e)
  if(u>.012)box(c,133,952,454*u,24,12,grad(c,0,952,0,976,'#fffbdc',palette[e.i],palette[e.i],e.mid))
 }
 function aura(c,e,t,front,alpha,y){
  if(e.i===0||alpha<.01)return
  c.save();c.globalAlpha=alpha;c.globalCompositeOperation='lighter'
  const color=e.i===7||e.i===8?'#ce63fe':e.accent
  if(!front){
   const g=c.createRadialGradient(360,y,140,360,y,345);g.addColorStop(0,color+'92');g.addColorStop(1,color+'00')
   c.fillStyle=g;c.fillRect(0,y-340,720,680)
  }
  if(e.i===2||e.i>=6){
   const i=e.i,ry=i===8?96:52
   c.translate(360,y+59);c.rotate(i===8?-.36:-.16+.04*sin(t))
   for(let k=0;k<(i===2?7:3);k++){
    let v=k*1.83+t*2.25
    let r=279+5*k
    let g=grad(c,-280,0,280,0,e.second+'c0','#ffffff00',color+'de')
    c.beginPath();c.ellipse(0,0,r,ry+4*k,0,front?0:PI,front?PI:T)
    if(i===7||i===8){c.strokeStyle=color+'2c';c.lineWidth=14-k*3;c.stroke();c.strokeStyle=color+'76';c.lineWidth=5;c.stroke()}
    c.strokeStyle=i===2?'hsla('+((t*80+k*47)%360)+',90%,64%,.58)':g
    c.lineWidth=k===0?3:1.3;c.stroke()
    if((sin(v)>0)===front){
     const angle=v%T
     const length=Math.min(.87,angle%PI)
     if(i===7||i===8){
      c.beginPath();c.ellipse(0,0,r,ry+4*k,0,angle-length,angle)
      c.strokeStyle=k===1?'#c9fcffbd':'#ffbcf6ca';c.lineWidth=3;c.stroke()
     }
     star(c,r*cos(v),(ry+4*k)*sin(v),9,e.light)
    }
   }
  }
  c.restore()
 }
 function sparks(c,e,t,m,confetti){
  const i=e.i,burst=m&&m.show>0&&m.show<1.3&&confetti
  c.save()
  for(let k=0;k<(i?44:18);k++){
   const a=k*47.931+t*.7,u=(k*.3061+t*.155)%1
   const x=360+Math.sign(sin(k*41.7+5))*(185+98*Math.abs(cos(k*23.181))+14*sin(a)),y=380+442*(i===1?u:1-u)
   c.globalAlpha=sin(u*PI)**2*.8
   if(i===1&&k%3===0)text(c,'♥',x,y,17,23,'#ffe9f3','#e53784',800,2)
   else star(c,x,y,1.7+(i?5:2)*(1+sin(a*4))*.5,k%3?e.light:e.accent)
  }
  if(i===9){
   for(let side of [-1,1]){
    c.beginPath();c.moveTo(360+side*180,345)
    for(let j=0;j<=12;j++)c.lineTo(360+side*(236+38*sin(j*13.5+Math.floor(t*12))),365+j*34)
    c.strokeStyle='#fffaf4';c.lineWidth=3;c.globalAlpha=Math.pow(unit(sin(t*6)),5);c.stroke()
   }
  }
  if(burst){
   let u=m.show/1.3
   c.globalAlpha=1-u
   for(let k=0;k<78;k++){
    const a=k*13.76,r=(140+k%19*16)*Math.sqrt(u)
    const x=360+r*cos(a),y=519+r*sin(a)+235*u*u
    star(c,x,y,k%7+2,[e.accent,e.light,'#ffda63',e.second][k%4])
   }
  }
  c.restore()
 }

 function background(c,i,t,w,h,s,desk){
  let im=set(i)
  // Keep drawing the previous room until the next image is decoded.
  if(!im&&backID>=0){i=backID;im=set(i)}
  if(backID!==i){
   // If the operator skips twice, dissolve from the visible blend, not from an unseen room.
   if(!s.paused&&fromID>=0&&previousPhase<.56){
    frozen=document.createElement('canvas')
    frozen.width=c.canvas.width;frozen.height=c.canvas.height
    frozen.getContext('2d').drawImage(c.canvas,0,0)
   }else frozen=null
   fromID=frozen&&previousPhase<.28?fromID:backID
   backID=i;changeAt=s.paused?t-1.56:t;backKey=''
   if(fromID>=0&&desk?.p?.roomAudio&&!s.paused)desk.play('rush',.135,.7)
  }else if(t<lastTime-.5)changeAt=t-1.56
  lastTime=t
  const phase=fromID<0?1:unit((t-changeAt)/1.55)
  previousPhase=phase
  if(phase>=.56)frozen=null
  const key=[i,!!im,w,h,c.canvas.width,c.canvas.height].join(':')
  if(phase===1&&backKey===key)return 1
  backKey=phase===1?key:''
  function paint(id,alpha=1,zoom=1){
   const a=set(id)
   c.save()
   if(alpha===1){
    c.fillStyle=titleColors[id]||'#152239';c.fillRect(359-w/2,639-h/2,w+2,h+2)
   }
   if(!a){c.restore();return}
   c.globalAlpha=alpha
   const dx=Math.max(w,720),dy=Math.max(h,1280)
   if(dx>721||dy>1281){
    c.globalAlpha=alpha*.34;c.drawImage(a,360-dx/2,640-dy/2,dx,dy);c.globalAlpha=alpha
   }
   const base=[.623,.638,.644,.642,.637,.645,.668,.66,.674,.63,.634][id]*a.height
   const shelf=[.151,.147,.147,.147,.144,.147,.165,.148,.16,.147,.15][id]*a.height
   if(zoom!==1){
    c.beginPath();c.rect(0,185,720,1095);c.clip()
    c.translate(360,812);c.scale(zoom,zoom);c.translate(-360,-812)
   }
   c.drawImage(a,0,shelf,a.width,base-shelf,0,185,720,628)
   c.drawImage(a,0,base,a.width,a.height-base,0,812,720,468)
   c.restore()
   c.save();c.globalAlpha=alpha;c.drawImage(a,0,0,a.width,shelf,0,0,720,186);c.restore()
  }
  const mix=ease(0,.56,phase)
  if(frozen){
   c.save();c.resetTransform();c.drawImage(frozen,0,0);c.restore()
  }else if(mix<1)paint(fromID)
  if(mix>0)paint(i,mix,1+.058*(1-ease(.06,.96,phase)))
  return phase
 }

 function accents(c,e,t,m,front,amount){
  if(!e.i||!m||m.push>.12)return
  const pulse=Math.exp(-12*m.hitAge),i=e.i
  c.save();c.globalAlpha=amount
  if(i===8&&!front){
   // Gravitational halo under the plinth and a warped ring surrounding the silhouette.
   c.translate(360,606);c.rotate(-.31)
   const g=c.createRadialGradient(0,0,125,0,0,312)
   g.addColorStop(0,'#03000a');g.addColorStop(.72,'#040018');g.addColorStop(.8,'#9e4eff');g.addColorStop(.86,'#bc7fff66');g.addColorStop(1,'#a426f200')
   c.fillStyle=g;c.fillRect(-320,-320,640,640)
   for(let k=0;k<6;k++){c.beginPath();c.ellipse(0,0,256+k*5,186+k*4,0,t+k,t+k+2);c.lineWidth=2;c.strokeStyle=k%2?'#ffeacf':'#997bff';c.stroke()}
  }
  if(!front&&i===6){
   c.globalAlpha*=.48
   for(let side of [-1,1]){
    let x=360+side*242
    c.strokeStyle='#45f6ff';c.lineWidth=3;c.beginPath()
    c.moveTo(x,810);c.lineTo(x,393);c.lineTo(x-side*25,371);c.lineTo(x-side*130,371);c.stroke()
    for(let k=0;k<18;k++)box(c,x-6,417+k*20,12,3,1,k%4?'#00deeb':'#fff')
   }
  }
  if(i===6&&front){
   const y=588+172*sin(t*2)
   c.globalCompositeOperation='lighter'
   c.fillStyle=grad(c,0,y-19,0,y+5,'#12fcff00','#10eefa36','#72eeff96','#08b3f000')
   c.fillRect(111,y-19,498,24)
   box(c,111,y,498,1,0,'#a5fff4')
   for(let x of [111,609]){box(c,x-6,y-14,12,28,4,'#15eeff');star(c,x,y,10,'#fff')}
  }
  if(i===5&&!front){
   c.globalCompositeOperation='lighter'
   for(let k=0;k<42;k++){
    const x=126+k*11,y=825+sin(k*17)*13
    const r=(62+44*sin(k*16+t*7))*(1+pulse*.35)
    c.fillStyle=grad(c,0,y-r,0,y,'#ff290000','#ff480064','#ff9b37cc')
    c.beginPath();c.moveTo(x-22,y);c.quadraticCurveTo(x+25*sin(k+t*3),y-r*.6,x+16*sin(t*4+k),y-r);c.quadraticCurveTo(x+25,y-r*.25,x+16,y);c.fill()
   }
  }
  if(front&&[3,4,9].includes(i)){
   const color=i===4?'#72ddff':'#ffe180'
   c.globalCompositeOperation='lighter'
   for(let k=0;k<9;k++){
    const a=k*T/9+t*.61,x=360+247*cos(a),y=593+203*sin(a)
    c.globalAlpha=amount*Math.max(0,sin(t*4+k*19))*.65
    let d=(k%3===0?20:11)*(1+pulse*.54)
    const g=c.createRadialGradient(x,y,0,x,y,d*1.5)
    g.addColorStop(0,color);g.addColorStop(1,color+'00')
    box(c,x-d*2,y-d*2,4*d,4*d,1,g)
    star(c,x,y,d,'#fff')
   }
  }
  c.restore()
 }

 function render(b,c,s,p,t,m,v,w,h,sound){
  const j=s.active,a=s.space||{id:p.roomId||0,phase:1}
  const world=Themes.get(j,'world'),target=world.i&&p.giftWorld!==false?world.i:(baseRooms[a.id]??[1,2,3,7,10,6,4,4,9,0,2,5][a.id-16]??0)
  if(serial!==a.serial){
   serial=a.serial
   if(a.phase<.26&&p.roomAudio&&!s.paused)sound?.play?.('room'+(a.id%5),.56)
  }
  const phase=background(b,target,t,w,h,s,sound)
  const travel=ease(.03,.92,m?.push||0)
  const blend=ease(.04,.62,phase)
  if(blend<1)Flux.room(c,fromID,t,m,1-blend)
  Flux.room(c,backID>=0?backID:target,t,m,blend)
  if(phase<.4&&fromID>0){
   const retreat=ease(0,.4,phase)
   c.save();c.globalAlpha=1-retreat
   c.translate(360,812);c.scale(1-.1*retreat,1-.26*retreat);c.translate(-360,-812)
   Flux.pavilion(c,fromID,t,1,m)
   c.restore()
  }
  Flux.pavilion(c,backID>=0?backID:target,t,phase,m)
  shelf(c,s,p,t,travel,j,target)
  board(c,p,t)
  c.save()
  c.globalAlpha=1-ease(.55,.96,travel)
  progress(c,j,m,p)
  // The ascending cube crosses the name plate on its way to the first shelf slot.
  c.globalAlpha=1-ease(.04,.23,travel)
  headline(c,j,m,p)
  c.restore()
  if(!j){
   const ink=(defaults[target]||defaults[0]).light
   c.save();c.translate(360,812);c.scale(1,.215)
   for(let k=0;k<3;k++){
    const a=t*.82+k*T/3
    const g=grad(c,243*cos(a-.81),243*sin(a-.81),243*cos(a),243*sin(a),ink+'00',ink)
    c.beginPath();c.arc(0,0,243,a-.81,a);c.lineWidth=4;c.strokeStyle=g;c.stroke()
    c.save();c.translate(243*cos(a),243*sin(a));c.scale(1,3.6);star(c,0,0,7,ink);c.restore()
   }
   c.restore()
  }
  if(p.clock&&p.hostCard===false)text(c,new Date().toLocaleTimeString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'}),626,31,20,145)
  if(j){
   const img=face(j),tool=Themes.get(j,'tool'),e=Themes.get(j,'sparks'),ring=Themes.get(j,'plate')
   if(!current||current.id!==j.seq||current.n!==j.n){
    current=new Puzzle.Cube(j.n,j.seed||j.seq);current.id=j.seq;skin=null
   }
   if(img&&(!skin||skin.img!==img||skin.e!==tool))skin=new Skin(current,img,tool)
   current.seek(m.grid.cuts)
   const step=current.steps[current.index],r=m.swing
   const u=ease(.026,.966,r),theta=(step?.dir||0)*(u+.013*sin(PI*u)*sin(PI*3*u))*PI/2
   const enter=ease(0,.96,m.enter),scale=(1-.756*travel)*(.54+.46*enter)
   const tilt=.145+.025*sin(.86*t),yaw=-.245+.091*sin(.82*t+1)
   const x=360-275*travel-(p.shelf?0:790*travel)
   const solving=(1-ease(.8,.97,m.progress))*ease(0,.9,m.enter)
   const height=591+12*solving-(1-enter)*156+3*sin(t*1.9)
   const y=height*(1-travel)+102*travel-73*sin(PI*travel)
   const sz=(391-45*solving)*scale
   c.save()
   c.globalAlpha=(1-travel)*enter
   const shadow=c.createRadialGradient(0,0,0,0,0,268)
   shadow.addColorStop(0,'#110819df');shadow.addColorStop(.71,'#14082389');shadow.addColorStop(1,'#17093000')
   c.translate(360,812);c.scale(1,.222);c.fillStyle=shadow;c.fillRect(-270,-270,540,540);c.restore()
   if(ring.i&&travel<1){
    c.save();c.globalCompositeOperation='lighter';c.globalAlpha=.45*(1-travel)*enter*ease(0,.37,phase)
    c.beginPath();c.ellipse(360,812,275,52,0,0,T);c.strokeStyle=ring.accent;c.lineWidth=2;c.stroke()
    for(let i=0;i<7;i++)star(c,360+275*cos(t+i*T/7),812+52*sin(t+i*T/7),6,ring.light)
    c.restore()
   }
   Flux.base(c,ring.i,t,m,travel)
   Flux.drive(c,e.i,t,m,current,enter*(1-travel))
   const strength=enter*(1-travel)*ease(0,.46,phase)
   accents(c,e,t,m,false,strength)
   aura(c,e,t,false,strength,height)
   if(skin){
    c.save();c.globalAlpha=ease(0,.32,m.enter)
    Model.draw(c,skin,x,y,sz,yaw*(1-travel)-.13*travel,tilt,step,theta,t,m)
    c.restore()
    if(travel>.86&&p.shelf)plate(c,j,85,165,t)
   }
   accents(c,e,t,m,true,strength)
   aura(c,e,t,true,strength,height)
   sparks(c,e,t,m,p.confetti)
   Flux.finish(c,e.i,t,m,travel,x,y,sz,p.shelf)
  }
  queues(c,s,t)
 }
 return {reset,prepare,render}
})()

