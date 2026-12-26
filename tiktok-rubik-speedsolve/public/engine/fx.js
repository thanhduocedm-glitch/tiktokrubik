'use strict'
// All lights run on the same simulation clock as the cube, including replay and pause.
const Flux=(()=>{
 const {unit,ease}=Cut,{sin,cos,PI,abs,pow}=Math,T=2*PI
 const col=['#ffac38','#fa4681','#43bbff','#ffb00f','#25bcff','#ff490d','#19ffea','#c750ff','#9958ff','#ffb91c','#63efb2']
 const alt=['#ffeab4','#ffefec','#ff81ea','#fffbb1','#ddfaff','#ffcc39','#7cafff','#60d5ff','#ff8549','#fff7d6','#e7ff80']
 const sprites=new Map()
 const hash=n=>{let x=sin(79.431*n+3)*4907.37;return x-Math.floor(x)}
 function glow(c,x,y,w,h,color,a){
  if(a<=.003)return
  let img=sprites.get(color)
  if(!img){
   img=Tray.canvas(112);const q=img.getContext('2d'),g=q.createRadialGradient(56,56,0,56,56,56)
   g.addColorStop(0,color);g.addColorStop(.18,color+'a0');g.addColorStop(.54,color+'31');g.addColorStop(1,color+'00')
   q.fillStyle=g;q.fillRect(0,0,112,112);sprites.set(color,img)
  }
  const old=c.globalAlpha;c.globalAlpha=old*unit(a)
  c.drawImage(img,x-w,y-h,w*2,h*2);c.globalAlpha=old
 }
 function star(c,x,y,d,color,a=1){
  glow(c,x,y,d*2.2,d*2.2,color,a*.83)
  const alpha=c.globalAlpha;c.globalAlpha=unit(a)*alpha
  c.fillStyle='#fff9ec';c.beginPath();c.moveTo(x-d*1.23,y);c.lineTo(x-d*.14,y-d*.14)
  c.lineTo(x,y-d*1.5);c.lineTo(x+d*.14,y-d*.14);c.lineTo(x+d*1.23,y)
  c.lineTo(x+d*.14,y+d*.14);c.lineTo(x,y+d*1.5);c.lineTo(x-d*.14,y+d*.14);c.fill();c.globalAlpha=alpha
 }
 function line(c,color,w,opacity){
  const a=c.globalAlpha;c.strokeStyle=color;c.lineWidth=w;c.globalAlpha=a*unit(opacity);c.stroke();c.globalAlpha=a
 }
 function arc(c,x,y,w,h,start,end,color,opacity,d=1,rot=0){
  c.beginPath();c.ellipse(x,y,w,h,rot,start,end)
  line(c,color,d*7,opacity*.16);line(c,color,d*2.6,opacity*.54);line(c,'#fff8f5',d,opacity)
 }
 // Per-face lighting is evaluated in the slab's own UV frame, including the cut planes.
 function facet(c,i,L,U,W,H,q,theta,inside,s,step,m){
  if(!m||!step)return
  const mid=sin(PI*m.swing),a=unit(abs(theta)*2/PI),color=col[i],light=alt[i]
  const flow=step.dir>0?a:1-a
  if(inside){
   const z=sin(PI*a)
   if(!z)return
   c.save();c.globalCompositeOperation='lighter'
   const d=Math.min(W,H)
   c.strokeStyle=color;c.lineWidth=14*q;c.globalAlpha=z*.5
   c.strokeRect(L+4*q,U+4*q,W-8*q,H-8*q)
   glow(c,L+W*.5,U+H*.5,d*.6,d*.6,color,z*.55);c.restore();return
  }
  if(!theta||mid<.005)return
  c.save();c.beginPath();c.rect(L,U,W,H);c.clip()
  const hor=W>=H
  const x=hor?L+W*flow:L+W*.5,y=hor?U+H*.5:U+H*flow
  const d=(hor?W:H)*.39
  c.globalCompositeOperation='lighter'
  c.globalAlpha*=mid*(i===0?.66:Math.min(W,H)*1.0/q<24?.54:.76)
  const g=c.createLinearGradient(x-(hor?d:d*.13),y-(hor?d*.13:d),x+(hor?d:d*.13),y+(hor?d*.13:d))
  g.addColorStop(0,color+'09');g.addColorStop(.33,color+'55');g.addColorStop(.47,light+'96')
  g.addColorStop(.5,'#fffffaca');g.addColorStop(.53,light+'99');g.addColorStop(.67,color+'63');g.addColorStop(1,color+'0b')
  c.fillStyle=g;c.fillRect(L,U,W,H)
  c.beginPath();c.rect(L,U,W,H)
  line(c,color,Math.min(33*q,Math.min(W,H)*.8),.26)
  line(c,color,9*q,.58);line(c,'#ffffff',3.6*q,.91)
  c.restore()
 }
 // Trace real 3D corners. Draw before the nearer slab, so a trail cannot cut through a fixed face.
 function trails(c,i,view,step,theta,x,y,size,n,m){
  if(!m||!theta)return
  const axis=step.axis,mid=sin(m.swing*PI),color=col[i],light=alt[i],scale=unit(size/280)
  if(mid<.02)return
  c.save();c.globalCompositeOperation='lighter';c.lineCap='round'
  const angle=abs(theta),delta=Math.min(.59,angle),dir=step.dir
  for(let k=0;k<4;k++){
   const point=(a)=>{
    const v=[0,0,0];v[axis]=(step.layer+(k%2?step.width:0))/n-.5
    v[(axis+1)%3]=k<2?-.5:.5;v[(axis+2)%3]=k%2?-.5:.5
    const p=view(Puzzle.rotate(v,axis,cos(a),sin(a)))
    return [x+size*p[0],y+size*p[1],p[2]]
   }
   const end=point(theta)
   if(end[2]<-.15&&axis!==2)continue
   const p=point(theta-dir*delta)
   let hot=k%2?color:light
   const g=c.createLinearGradient(p[0],p[1],end[0]+.1,end[1]+.1)
   g.addColorStop(0,color+'00');g.addColorStop(.68,hot+'9e');g.addColorStop(1,'#ffffff')
   c.beginPath();c.moveTo(p[0],p[1])
   for(let f=1;f<=7;f++){let v=point(theta-dir*delta*(1-f/7));c.lineTo(v[0],v[1])}
   let a=mid*scale
   line(c,g,17,a*.18);line(c,g,6,a*.54);line(c,g,2.2,a)
   star(c,end[0],end[1],(8+5*mid)*scale,hot,a)
  }
  c.restore()
 }
 function contact(c,i,view,skin,x,y,size,m){
  if(!m?.grid.cuts||m.hitAge>.25||m.push>0)return
  const s=skin.model.steps[m.grid.cuts-1],n=skin.model.n,axis=s.axis

  const x0=s.layer===0?s.width/n-.5:s.layer/n-.5
  const a=unit(m.hitAge/.24),strength=pow(1-a,2),last=!skin.model.steps[m.grid.cuts]
  c.save();c.globalCompositeOperation='lighter'
  for(let z of [-1,1]){
   let v=[0,0,0];v[axis]=x0

   if(axis===2)v[0]=z*.5,v[1]=s.dir*.5
   else {v[2]=.5;v[axis===0?1:0]=z*.5}
   let P=view(v),X=x+size*P[0],Y=y+size*P[1]
   star(c,X,Y,17*(last?1.8:1)*strength+1,alt[i],strength)
   for(let k=0;k<(last?12:4);k++){
    let angle=hash(k*3+z+s.layer)*T,d=15+68*hash(k*45+s.layer)
    const xx=X+cos(angle)*d*a,yy=Y+sin(angle)*d*a+a*a*25
    c.beginPath();c.moveTo(xx,yy);c.lineTo(xx-cos(angle)*13*(1-a),yy-sin(angle)*13*(1-a))
    line(c,k%2?alt[i]:col[i],1.9,strength)
   }
  }
  c.restore()
 }


 function shaft(c,x,y,X,Y,w,color,a){
  const g=c.createLinearGradient(x,y,X,Y)
  g.addColorStop(0,color+'00');g.addColorStop(.14,color+'64');g.addColorStop(.67,color+'d0');g.addColorStop(1,color+'00')
  c.beginPath();c.moveTo(x-w*.42,y);c.lineTo(x+w*.42,y);c.lineTo(X+w,Y);c.lineTo(X-w,Y);c.closePath()
  const old=c.globalAlpha;c.globalAlpha*=a;c.fillStyle=g;c.fill();c.globalAlpha=old
 }
 function gem(c,x,y,r,t,i){
  const w=r*(.48+.17*sin(t*2)),h=r*.33
  c.save();c.translate(x,y);c.rotate(.38*sin(t*.6))
  c.beginPath();c.moveTo(0,-r);c.lineTo(w,0);c.lineTo(0,r);c.lineTo(-w,0);c.closePath()
  const g=Model.grad(c,-w,-r,w,r,alt[i],col[i],'#314384',alt[i],col[i])
  c.fillStyle=g;c.fill();line(c,'#e4fbff',1.25,.94)
  c.beginPath();c.moveTo(0,-r);c.lineTo(w*sin(t),h);c.lineTo(0,r);c.moveTo(-w,0);c.lineTo(w*sin(t),h);c.lineTo(w,0)
  line(c,'#e9fbff',1,.8)
  c.globalCompositeOperation='lighter';star(c,w*sin(t),h,2+3*abs(cos(t)),alt[i])
  c.restore()
 }
 function blossoms(c,i,t,level){
  for(let k=0;k<23;k++){
   let f=(hash(k*.8)+t*(.064+.073*hash(k+1)))%1,phase=k*17+t
   let y=183+f*733,x=360+(k%2?1:-1)*(202+123*hash(k*34))+sin(phase)*29
   c.save();c.globalAlpha*=sin(PI*f)*(.72+.24*level)
   c.translate(x,y);c.rotate(phase*.85);c.scale(.4+.6*abs(cos(phase)),1)
   let r=5+10*hash(k*11)
   c.fillStyle=Model.grad(c,-r,0,r,r,'#fff9d1','#ffcbdd','#f76698')
   c.beginPath();c.moveTo(0,r);c.bezierCurveTo(-2*r,-r,0,-r*1.5,0,-r*.6);c.bezierCurveTo(r*.4,-1.6*r,1.8*r,-r,0,r);c.fill();c.restore()
  }
 }
 function stars(c,t,i,v){
  const h=i===8,center=h?534:581
  for(let k=0;k<132;k++){
   let r=(hash(4*k+1)+t*(h?-.13:.105)+3e3)%1
   const a=hash(k)*T+t*(h?.34:.072)+(h?2*(1-r):0)
   const d=128+Math.pow(r,2)*413,dx=d*cos(a),dy=d*sin(a)
   let x=360+dx,y=center+dy
   if(x<6||x>715||y<194||y>834)continue
   let s=(1.1+2*hash(12*k))*r,a1=sin(PI*r)*(.4+.55*abs(cos(t*2+k)))
   c.beginPath();c.moveTo(x,y);c.lineTo(x-dx*(.015+.05*v)*r,y-dy*(.015+.05*v)*r)
   line(c,k%2?alt[i]:col[i],s*.75,a1)
   if(k%5===0)star(c,x,y,s*2.8,alt[i],a1)
   else {c.fillStyle='#ffffffbb';c.fillRect(x,y,s,s)}
  }
  for(let k=0;k<3;k++){
   const d=(t*.31+k*.343)%1,x=(.99-d)*992,y=189+365*d+k*119
   c.beginPath();c.moveTo(x,y);c.lineTo(x+120,y-43)
   line(c,Model.grad(c,x,y,x+120,y-43,'#ffffff',alt[i],col[i]+'00'),2,.83);star(c,x,y,6,alt[i])
  }
  // Rotating arms and separate far and near dust planes.
  for(let z=0;z<4;z++){
   let off=z*PI*.5+t*(h?.72:.22),ro=h?-.4:-.18
   arc(c,360,center,297+10*z,h?170+z*9:260+z*12,off,off+1.04,z%2?alt[i]:col[i],.38+.14*v,z%2?1.3:2,ro)
  }
 }
 function room(c,i,t,m,amount){
  if(amount<.01)return
  const v=m?.phase==='cut'?sin(m.swing*PI):0,pr=m?.progress||0
  const C=col[i],A=alt[i],phase=t*1.31
  c.save();c.beginPath();c.rect(0,181,720,1099);c.clip();c.globalAlpha=amount
  if(i===1)blossoms(c,i,t,v)
  if(i===4||i===2){
   for(let k=0;k<12;k++){
    const u=(hash(k*73)+(i===4?t*.094:t*.064))%1
    const x=360+(k%2?1:-1)*(228+hash(k)*102+sin(k+t)*19)
    c.save();c.globalAlpha*=sin(u*PI)
    gem(c,x,857-606*u,10+17*hash(k*16),t*2+k,i);c.restore()
   }
  }
  c.globalCompositeOperation='lighter'
  if(i===0||i===10){
   for(let k=0;k<6;k++){
    const x=-40+k*32+19*sin(.6*t)
    shaft(c,x,176,x+470+53*sin(.41*t+k*.21),885,12+36*hash(1+k),i===10?'#63ffc8':'#ffdc88',.23+.1*sin(k+t*.74))
   }
   for(let k=0;k<57;k++){
    const a=(hash(k*15+3)+t*.052)%1
    const x=26+hash(k*36)*601+sin(t*.82+k)*24,y=868-a*660
    const sz=(3+hash(k)*9)*sin(a*PI)
    glow(c,x,y,sz,sz,A,.6+.4*sin(phase+k))
   }
  }
  if(i===7||i===8){
   const fade=1-sin(t*.65)*.13
   glow(c,156+sin(.6*t)*60,382+51*cos(t*.83),242,154,C,.55*fade)
   glow(c,580+cos(.48*t)*73,539+sin(.59*t)*195,186,210,A,.39)
   stars(c,t,i,v)
   if(i===7){
    // Meteors circulate about the painted planet. The ring intersects the foreground halo.
    for(let j=0;j<3;j++){
     const a=phase*1.45+j*T/3,angle=-.48,r=68+j*4
     arc(c,601,263,r,13,a-.75,a,C,.6,1.15,angle)
     star(c,601+r*cos(a)*cos(angle)-13*sin(a)*sin(angle),263+r*cos(a)*sin(angle)+13*sin(a)*cos(angle),6,A,.9)
    }
    for(let j=0;j<3;j++){
     const a=t*1.4+j*T/3
     arc(c,107,257,34,12,a-1.25,a,C,.72,1.4,-.43)
    }
   }
  }else if(i===5){
   for(let k=0;k<37;k++){
    const u=(t*(.24+hash(k*5)*.36)+hash(k))%1,x=360+(k%2?1:-1)*(192+hash(k*3)*154)+sin(6*u+k)*29,y=843-536*u
    c.beginPath();c.moveTo(x,y);c.lineTo(x+sin(4*u+k)*7,y+14*(1-u))
    line(c,k%2?C:A,3.2*(1-u),1-u)
    glow(c,x,y,8,11,C,1-u)
   }
   for(let side of [-1,1])glow(c,360+side*256,734,152,143+42*sin(t*5+side),C,.73)
  }else if(i===6){
   for(let side of [-1,1]){
    for(let k=0;k<9;k++){
     const f=(hash(k)+t*.27)%1,x=360+side*(250+27*(k%4))
     c.beginPath();c.moveTo(x,830-f*510);c.lineTo(x,797-f*510);c.lineTo(x+side*10,786-f*510)
     line(c,C,2.5,.67*sin(f*PI));glow(c,x+side*10,786-f*510,9,14,C,.84)
    }
   }
   for(let k=0;k<6;k++)arc(c,360,566,262,262,t+k*PI/3,t+.73+k*PI/3,C,.8,1.25)
  }else if(i>0&&i<10){
   for(let k=0;k<8;k++){
    const side=k%2?1:-1
    const x=360+side*(80+60*(k%4)+sin(phase*.52+k)*111)
    shaft(c,x,177,360+side*(205+110*sin(t*.61+k)),880,17+16*sin(t+k*.8),k%3?C:A,.31)
   }
   if(i===2){
    for(let k=0;k<7;k++)arc(c,360,616,278+k*7,291+k*7,3.06,6.36,['#ff4a59','#ffa219','#ffe953','#49ed7a','#12eafa','#6544ff','#ed50fe'][k],.58,3.5,.13*sin(t*.83))
   }
   if(i===3||i===9){
    for(let k=0;k<27;k++){
     let a=(hash(k*17)+t*(.068+.12*hash(k)))%1,x=360+(k%2?1:-1)*(171+148*hash(k*33))+sin(k*42+t)*29,y=190+a*642
     c.save();c.translate(x,y);c.rotate(t*.6+k*5);c.globalAlpha*=sin(a*PI)
     c.fillStyle=A
     c.fillRect(-4,-4,9*abs(cos(k*6+t*2)),9);c.restore()
    }
   }
   if(i===4){
    for(let k=0;k<4;k++){
     const a=.35+.4*hash(k)+.2*sin(phase+k)
     glow(c,k%2?635:82,350+119*k+sin(t+k)*85,91,130,k%2?C:A,a*.59)
     for(let j=0;j<3;j++)star(c,(k%2?630:85)+cos(k*65+j)*39,298+139*k+sin(j+k+t)*44,5+j*5,A,a)
    }
   }
  }
  if(i===0){
   // Dust and drifting leaves in different focal planes on the sunlit side.
   for(let j=0;j<10;j++){
    const u=(hash(j*17)+t*.087)%1,x=25+124*hash(j*29)+41*sin(t*.95+j),y=174+u*660
    c.save();c.globalCompositeOperation='source-over';c.globalAlpha*=sin(u*PI)*.78
    c.translate(x,y);c.rotate(t*1.75+j*24);c.scale(.32+.68*abs(cos(t*1.9+j)),1)
    c.fillStyle=Model.grad(c,0,-15,0,15,'#fff2ac','#d8a629','#884319')
    c.beginPath();c.moveTo(0,-14);c.quadraticCurveTo(14,0,0,14);c.quadraticCurveTo(-14,0,0,-14);c.fill()
    c.beginPath();c.moveTo(0,-11);c.lineTo(0,16);line(c,'#faf398',1,.82);c.restore()
   }
  }
  // Reflected beams move over the polished apron underneath the gift bar.
  for(let k=0;k<6;k++){
   let x=360+(k%2?1:-1)*(90+k*46+sin(.93*t+k)*26)
   glow(c,x,1052+sin(k+t*1.2)*86,23+14*cos(k*3+t),217,k%3?C:A,.16+.07*sin(k+t*1.2))
  }
  c.restore()
 }
 function base(c,i,t,m,travel){
  const C=col[i],A=alt[i],progress=m.progress,settle=m.grid.cuts?Math.exp(-10*m.hitAge):0
  const launch=ease(.4,1,m.enter)*(1-travel)
  c.save();c.globalCompositeOperation='lighter';c.globalAlpha=launch
  const phase=t*.96+progress*PI*2
  for(let side of [0,PI]){
   const d=phase+side
   arc(c,360,819,275,59,d-1.3,d,C,.64,1.7)
   star(c,360+275*cos(d),819+59*sin(d),7+5*settle,A)
   glow(c,360+211*cos(d),818+51*sin(d),108,24,C,.68)
  }
  if(m.phase==='land'||m.show>=0){
   const a=m.show>=0?unit(m.show/.89):ease(.49,1,m.enter)
   if(a<1)arc(c,360,806,134+199*a,26+44*a,0,T,A,1-a,3.4)
  }
  for(let k=0;k<18;k++){
   let a=PI*(k+.5)/18,x=360+264*cos(a),y=814+57*sin(a)
   c.save();c.translate(x,y);c.rotate((a-PI/2)*.42)
   const on=k<progress*18
   c.beginPath();c.moveTo(-4,0);c.lineTo(0,-3);c.lineTo(4,0);c.lineTo(0,3);c.closePath()
   c.fillStyle=on?A:'#baffff33';c.fill()
   if(on)glow(c,0,0,14,10,C,.73);c.restore()
  }
  c.restore()
 }


 function finish(c,i,t,m,v,x,y,size,shelf){
  if(m.show<0)return
  c.save();c.globalCompositeOperation='lighter'
  const a=unit(m.show/1.28),C=col[i],A=alt[i]
  if(a<1){
   // Four streaks peel out of the final aligned edges.
   for(let k=0;k<4;k++){
    const r=Math.PI*k*.5+.07
    c.save();c.translate(360,590);c.rotate(r)
    const z=187+98*ease(0,1,a)
    c.beginPath();c.moveTo(-183+116*a,-z);c.quadraticCurveTo(0,-z-39*a,183-116*a,-z)
    line(c,C,18,.23*(1-a));line(c,A,3,(1-a))
    star(c,-179+360*a,-z-12*a,14,A,1-a)
    c.restore()
   }
  }
  if(v>.001&&shelf){
   for(let k=0;k<24;k++){
    let u=Math.max(0,v-k*.011)
    const tx=360-275*u,ty=591-489*u-73*sin(u*PI)
    const f=(1-k/24)*sin(v*PI)
    glow(c,tx+35*cos(k*.29+t*8),ty,34,38,k%2?C:A,.49*f)
    if(k%3===0)star(c,tx+87*sin(k*7+t*9),ty,9,A,f)
   }
   if(v>.84){
    const d=unit((v-.84)/.16)
    star(c,131,58,23,A,sin(d*PI));glow(c,85,159,93,21,C,sin(d*PI))
   }
  }
  c.restore()
 }
 // Accumulate several turns into one circuit, then relay a pulse to the viewer-facing rim.
 function drive(c,i,t,m,model,alpha){
  if(alpha<.01||m.phase!=='cut')return
  const k=i===0?4:i===5?3:5
  const j=m.grid.cuts,g=j-j%k,st=model.steps[g]
  if(!st)return
  const C=col[i],A=alt[i],q=(j%k+m.swing)/k
  const pulse=sin(PI*q),side=st.dir
  const y0=377+349*(i===6?.85:(st.layer+.5*st.width)/model.n)
  c.save();c.globalCompositeOperation='lighter';c.globalAlpha=alpha
  for(const sign of [side,-side]){
   const x=360+sign*267
   const rise=sign===side?q:1-q
   const power=pulse*(sign===side?.93:.55)
   const bottom=810
   const head=y0+(bottom-y0)*rise
   const bend=sin(PI*rise)*sign*(i===7||i===8?46:i===4?14:22)
   const color=sign>0?C:A
   if(i===6){
    const d=sign*24
    c.beginPath();c.moveTo(x,head);c.lineTo(x,head+28);c.lineTo(x+d,head+52);c.lineTo(x+d,805)
    line(c,color,6,power*.24);line(c,color,1.4,power)
    c.strokeStyle=A;c.lineWidth=2;c.strokeRect(x-4,head-4,8,8)
   }else if(i===4||i===9||i===3){
    const yy=y0+cos((m.progress+.12)*T)*32
    shaft(c,x-24*sign,yy-76,x,852,13+8*pulse,color,power*.51)
    glow(c,x,yy,24,89,color,power)
    if(i===4)gem(c,x,yy,10+12*pulse,q*PI*1.6,i)
   }else{
    for(let z=0;z<8;z++){
     const a=unit(rise-z*.029*side*sign)
     let d=sin(a*PI)*sign*(i===7||i===8?46:22)
     glow(c,x+d,y0+(810-y0)*a,13,24,color,(1-z/8)*power*.6)
    }
   }
   star(c,x+bend,head,6+power*10,color,power)
   glow(c,x,817,84,25,color,power*.95)
  }
  c.restore()
 }

 // Each environment builds from its plinth. All ornaments are drawn behind the moving cube.
 function pavilion(c,i,t,u,m){
  if(!i||u<=0)return
  const C=col[i],A=alt[i]
  const lit=m?unit(m.progress):.38
  const burst=m?.show>0?sin(PI*unit(m.show/1.2)):0
  c.save();c.globalAlpha*=ease(.18,.53,u)
  c.beginPath();c.rect(0,184,720,704);c.clip()
  const open=ease(.17,.86,u)
  const swing=sin(t*.85)*.035
  function cutGem(x,y,w,h,color,shine){
   c.save();c.translate(x,y)
   const mid=.26*w*sin(t+x/82)
   c.beginPath();c.moveTo(0,-h);c.lineTo(w,-h*.46);c.lineTo(w*.76,0);c.lineTo(-w*.76,0);c.lineTo(-w,-h*.46);c.closePath()
   c.fillStyle=Model.grad(c,-w,0,w,0,'#2c2575',color,'#e8ffff',color,'#384499');c.fill()
   line(c,shine,1.6,.93)
   c.beginPath();c.moveTo(0,-h);c.lineTo(mid,-h*.32);c.lineTo(-w,-h*.46);c.closePath()
   c.fillStyle='#ffffff70';c.fill()
   c.beginPath();c.moveTo(mid,-h*.32);c.lineTo(w,-h*.46);c.lineTo(w*.76,0);c.lineTo(mid*.6,0);c.closePath()
   c.fillStyle='#1b196875';c.fill()
   star(c,0,-h,7+4*abs(sin(t*2+x)),shine)
   c.restore()
  }
  for(const side of [-1,1]){
   c.save();c.translate(360,816);c.scale(side,1)
   const shift=(1-open)*115
   c.translate(-shift,0)
   if(i===4||i===5||i===6){
    for(let k=0;k<5;k++){
     const grow=ease(.2+.065*k,.67+.071*k,u)
     if(!grow)continue
     const h=[80,122,174,92,58][k]*grow*(1+lit*.19+burst*.21)
     c.save();c.translate(227+24*k,-13+sin(k)*7);c.rotate(.07*(k-1)+swing)
     if(i===6){
      const y=-h*1.15
      Model.box(c,-8,y,16,-y,3,Model.grad(c,-8,0,8,0,'#021522','#1379a0','#08334a','#03122d'))
      Model.box(c,-4,y+3,8,Math.min(14,h),1,C)
      c.fillStyle='#87fbff'
      for(let l=25;l<-y;l+=14)c.fillRect(-3,y+l,6,4)
      glow(c,0,y,16,33,C,.84)
     }else cutGem(0,0,k===2?31:23,h,i===5?'#cb3200':C,A)
     c.restore()
    }
   }
   if(i===3||i===9){
    // Bevelled, individually hinged feathers on the sides of the gold and mythic rooms.
    for(let k=7;k>=0;k--){
     const f=ease(.11+.06*k,.62+.051*k,u)
     if(f<.005)continue
     const h=(i===9?238:140)*(1-k*.055)*(1+.08*lit)
     c.save();c.translate(196,-73+k*5)
     c.rotate((.41+k*.11+swing*2+.18*burst)*f-.48*(1-f))
     c.scale(f,f)
     c.beginPath();c.moveTo(-4,2);c.quadraticCurveTo(-17,-h*.41,4,-h);c.bezierCurveTo(35,-h*.68,31,-h*.2,-4,2)
     c.fillStyle=Model.grad(c,-10,0,30,0,'#9e5020','#ffdd77',i===9?'#fffcf2':'#ffb62c','#fffbe3','#ae5712')
     c.fill();line(c,'#8b5013',1,.79)
     c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(16,-h*.56,4,-h)
     line(c,'#ad660e',1,.55)
     if(k%3===1)star(c,4,-h,8,A)
     c.restore()
    }
   }
   if(i===1||i===2||i===10){
    const sz=ease(.2,.88,u)
    for(let k=0;k<4;k++){
     const a=t*.68+k*1.52,xx=248+36*sin(a),yy=-12-sz*(10+k*42+12*cos(a))
     c.save();c.translate(xx,yy);c.rotate(a);c.scale(sz,sz)
     if(i===2)gem(c,0,0,16+6*sin(a),t+k,i)
     else for(let l=0;l<5;l++){
      c.rotate(T/5);c.fillStyle=Model.grad(c,0,-18,0,1,'#fffde3',i===1?'#ff69aa':'#99d785')
      c.beginPath();c.ellipse(0,-10,5.5,10,0,0,T);c.fill()
     }
     star(c,0,0,7,'#fffec4')
     c.restore()
    }
   }
   c.restore()
  }
  c.globalCompositeOperation='lighter'
  if(i===7||i===8){
   // An armillary sphere opens from the plinth, then keeps rotating while solving.
   const R=281+25*lit+16*burst
   const d=R*(.34+.66*open),cy=806-223*open
   c.globalAlpha*=.83
   for(let l=0;l<3;l++){
    const rot=(l-1)*.89+t*.115
    const h=d*(.54+.22*sin(t*.42+l*2))
    arc(c,360,cy,d,h,-PI*.5,-PI*.5+T*open,l%2?A:C,.32,1.5,rot)
    const a=t*(l%2?.86:-.61)+2.08*l+lit*.78
    const x=360+d*cos(a)*cos(rot)-h*sin(a)*sin(rot)
    const y=cy+d*cos(a)*sin(rot)+h*sin(a)*cos(rot)
    glow(c,x,y,44,44,l%2?A:C,.78)
    star(c,x,y,12,A)
   }
  }
  if(u<1){
   const f=ease(.05,.98,u)
   c.globalAlpha*=sin(f*PI)
   for(let k=0;k<3;k++){
    const w=100+199*f+k*8,h=26+40*f+k*2
    arc(c,360,815-f*k*34,w,h,0,T,k%2?A:C,.67,2.5)
   }
   for(let j=0;j<16;j++){
    const a=j*T/16,r=275*open
    const x=360+r*cos(a),y=815+51*sin(a)
    shaft(c,x,y-420*open,x,y+23,21+6*sin(t+j),j%2?C:A,.52)
    star(c,x,y-(120+298*hash(j))*open,9,A)
   }
  }
  c.restore()
 }


 return {pavilion,drive,room,facet,trails,contact,base,finish}
})()

