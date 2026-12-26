'use strict'
const Tray=(()=>{
 let loaded=0
 const images=new Map(),art=[]
 let neutral
 function picture(url){
  if(!url)return null
  let a=images.get(url)
  if(!a||a.retry&&performance.now()>=a.retry){
   const delay=Math.min(7000,(a?.delay||200)*2)
   a=new Image();a.delay=delay
   a.onload=()=>{loaded++}
   a.onerror=()=>{a.retry=performance.now()+delay}
   a.src=url
  }
  if(images.size>1)images.delete(url)
  images.set(url,a)
  if(/^set\d+\.webp$/.test(url)){
   const rooms=[...images.keys()].filter(k=>/^set\d+\.webp$/.test(k))
   if(rooms.length>12)images.delete(rooms[0])
  }
  if(images.size>112)images.delete(images.keys().next().value)
  return a.complete&&a.naturalWidth?a:null
 }
 function canvas(size){let c=document.createElement('canvas');c.width=c.height=size;return c}
 function waiting(){
  if(neutral)return neutral
  const a=canvas(256),c=a.getContext('2d'),bg=c.createLinearGradient(14,0,201,255)
  bg.addColorStop(0,'#437dc8');bg.addColorStop(1,'#2b2058')
  c.fillStyle=bg;c.fillRect(0,0,256,256)
  c.fillStyle='#fff1ce';c.beginPath();c.arc(128,97,52,0,Math.PI*2);c.fill()
  c.beginPath();c.ellipse(128,245,100,79,0,0,Math.PI*2);c.fill()
  c.fillStyle='#392960'
  for(const x of [110,146]){c.beginPath();c.ellipse(x,96,5,7,0,0,Math.PI*2);c.fill()}
  c.strokeStyle='#392960';c.lineWidth=6;c.lineCap='round';c.beginPath();c.arc(128,106,12,.42,2.72);c.stroke()
  neutral=a;return a
 }
 function face(j){
  if(!j)return null
  if(j.pic)return picture(j.pic)||waiting()
  if(!Number.isInteger(j.art))return waiting()
  const k=j.art%4
  if(!art[k]){
   const im=picture('friends.png');if(!im)return null
   const w=im.width/2;art[k]=canvas(w)
   art[k].getContext('2d').drawImage(im,(k%2)*w,(k>>1)*w,w,w,0,0,w,w)
  }
  return art[k]
 }
 picture('friends.png')
 return {picture,face,canvas}
})()
const Model=(()=>{
 const {faces,dot,rotate}=Puzzle
 const {canvas}=Tray
 const unit=Cut.unit
 function box(c,x,y,w,h,r,color){
  c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=color;c.fill()
 }
 function grad(c,x,y,X,Y,...colors){
  const g=c.createLinearGradient(x,y,X,Y)
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g
 }
 function tile(size,e,n){
  const cv=canvas(size),c=cv.getContext('2d'),s=size,b=Math.max(.26,s*(n<=6?.023:.010)),r=s*(n<=6?.091:.06)
  const high=e.i===4||e.i>=7
  c.fillStyle=e.i===7?'#bb5aab':e.i===4?'#444497':e.i?e.deep:'#201520'
  c.fillRect(0,0,s,s)
  c.globalCompositeOperation='destination-out'
  box(c,b,b,s-b*2,s-b*2,r,'#000')
  c.globalCompositeOperation='source-over';c.save()
  c.clip()
  const g=grad(c,0,0,s*.65,s,'#ffffffa8','#ffffff18','#ffffff00','#05032000','#12031928')
  c.fillStyle=g;c.fillRect(0,0,s,s)
  c.strokeStyle=grad(c,0,0,s,s,'#fff',high?e.accent:'#ffffff8a','#fffffc40','#09052844',high?e.second:'#0a001ab8')
  c.lineWidth=Math.max(1,s*(high?(n>12?.058:.115):.077));c.stroke()
  c.beginPath();c.moveTo(b,s*.45);c.lineTo(b,b);c.lineTo(s-b,b);c.strokeStyle='#fffeecc4';c.lineWidth=Math.max(1,s*.024);c.stroke()
  if(high){
   c.fillStyle='#d7fcff70'
   c.beginPath();c.moveTo(0,0);c.lineTo(s*.33,0);c.lineTo(s*.1,s*.084);c.lineTo(0,s*.45);c.fill()
   c.fillStyle='#fff9';c.beginPath();c.moveTo(s,s);c.lineTo(s*.58,s);c.lineTo(s*.935,s*.945);c.lineTo(s,s*.68);c.fill()
  }
  c.restore()
  return cv
 }
 class Skin{
  constructor(model,img,e,mini=false){
   this.model=model;this.e=e;this.img=img
   const n=model.n,d=this.d=Math.floor((mini?320:640)/n),s=this.s=d*n
   this.atlas=canvas(s)
   const c=this.atlas.getContext('2d'),m=Math.min(img.width,img.height)
   c.fillStyle=e.mid;c.fillRect(0,0,s,s)
   c.drawImage(img,(img.width-m)/2,(img.height-m)/2,m,m,0,0,s,s)
   this.mini=mini
   if(mini){
    // Keep the exact sticker lattice and use stronger grouped seams only below the display pitch.
    const edge=(pitch,width,color,offset)=>{
     c.lineWidth=width;c.strokeStyle=color;c.beginPath()
     for(let i=pitch;i<n;i+=pitch){const x=i*d+offset;c.moveTo(x,0);c.lineTo(x,s);c.moveTo(0,x);c.lineTo(s,x)}
     c.stroke()
    }
    const w=Math.min(d*.18,n<=6?7:n<=12?4:2.1)
    edge(1,w,'#150c26e8',0)
    if(n<=24)edge(1,w*.31,'#fffde8e8',w*.76)
    if(n>18)edge(Math.ceil(n/13),2.1,'#0c0c258c',0)
    c.lineWidth=4;c.strokeStyle='#291938b0';c.strokeRect(0,0,s,s)
    return
   }
   if(n>=30){
    // Rasterize only changed stickers in a contiguous buffer. Per-sticker Canvas draws stall large turns.
    this.source=new Uint32Array(c.getImageData(0,0,s,s).data.buffer)
    this.shift=new Int32Array(d*d*4)
    this.edgePixel=new Uint8Array(d*d)
    for(let y=0;y<d;y++)for(let x=0;x<d;x++){
     let k=y*d+x
     this.shift[k]=y*s+x;this.shift[d*d+k]=(d-1-x)*s+y
     this.shift[2*d*d+k]=(d-1-y)*s+(d-1-x);this.shift[3*d*d+k]=x*s+(d-1-y)
     this.edgePixel[k]=(y===d-1||x===d-1)?1:(y===0||x===0)?2:0
    }
   }else this.edge=tile(d,e,n)
   this.sheets=[]
   this.guts=canvas(s)
   const a=this.guts.getContext('2d')
   a.fillStyle=grad(a,0,0,s,s,'#090918',e.deep,'#0b0915');a.fillRect(0,0,s,s)
   a.strokeStyle='#000a';a.lineWidth=1.5
   for(let i=0;i<s;i+=d){
    a.beginPath();a.moveTo(i,0);a.lineTo(i,s);a.moveTo(0,i);a.lineTo(s,i);a.stroke()
   }
  }
  paintPixels(obj,f){
   const {prev,c}=obj,n=this.model.n,d=this.d,s=this.s,src=this.source,N=n*n,state=this.model.state
   if(!obj.image){
    obj.image=c.createImageData(s,s)
    obj.pix=new Uint32Array(obj.image.data.buffer)
   }
   const dest=obj.pix,dd=d*d
   let left=n,top=n,right=0,bottom=0
   for(let k=0;k<N;k++){
    const value=state[f*N+k]
    if(value===prev[k])continue
    prev[k]=value
    const tile=(value>>>2)%N,source=(tile%n+Math.floor(tile/n)*s)*d,offset=(value&3)*dd
    const x=k%n,y=Math.floor(k/n),back=value>=12*N
    if(x<left)left=x;if(x>=right)right=x+1;if(y<top)top=y;if(y>=bottom)bottom=y+1
    let target=(x+y*s)*d,a=0
    for(let v=0;v<d;v++,target+=s){
     for(let u=0;u<d;u++,a++){
      let px=src[source+this.shift[offset+a]]&0xffffff
      const rim=this.edgePixel[a]
      if(back)px=px-((px>>>3)&0x1f1f1f)+0x090405
      if(rim)px=px-((px>>>3)&0x1f1f1f)+(rim===1?0x020103:0x1e1b1a)
      dest[target+u]=px|0xff000000
     }
    }
   }
   if(right>left)c.putImageData(obj.image,0,0,left*d,top*d,(right-left)*d,(bottom-top)*d)
   obj.index=this.model.index
   return obj.dst
  }
  sheet(f){
   if(this.mini)return this.atlas
   let obj=this.sheets[f],n=this.model.n,d=this.d,N=n*n
   if(!obj){
    const dst=canvas(this.s)
    obj=this.sheets[f]={dst,c:dst.getContext('2d'),prev:new Int32Array(N).fill(-1),index:-1}
   }
   if(obj.index===this.model.index)return obj.dst
   if(this.source)return this.paintPixels(obj,f)
   const {c,prev}=obj
   const state=this.model.state
   for(let k=0;k<N;k++){
    const value=state[f*N+k];if(prev[k]===value)continue
    prev[k]=value
    let id=(value>>2)%N,r=value&3
    const x=(k%n)*d,y=Math.floor(k/n)*d
    const a=[1,0,-1,0][r],b=[0,1,0,-1][r]
    c.setTransform(a,b,-b,a,x+(a-b<0?d:0),y+(a+b<0?d:0))
    c.drawImage(this.atlas,id%n*d,Math.floor(id/n)*d,d,d,0,0,d,d)
    if((value>>2)>=3*N){c.fillStyle=this.e.mid+'32';c.fillRect(0,0,d,d)}
    c.drawImage(this.edge,0,0)
   }
   obj.index=this.model.index
   return obj.dst
  }
 }
 // Painter order is exact along the turn axis. Slabs occupy disjoint half-spaces even at 45 degrees.
 function draw(c,skin,x,y,size,yaw,pitch,step,angle,t,motion){
  const e=skin.e,n=skin.model.n,s=skin.s
  const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch)
  const view=v=>[cy*v[0]+sy*v[2],-cp*v[1]+sp*(cy*v[2]-sy*v[0]),sp*v[1]+cp*(cy*v[2]-sy*v[0])]
  const axis=step?.axis??1
  function slab(low,high,a){
   if(high<=low)return
   const co=Math.cos(a),si=Math.sin(a)
   const orient=v=>view(a?rotate(v,axis,co,si):v)
   for(let f=0;f<6;f++){
    const [U,V,N]=faces[f],normal=orient(N)
    if(normal[2]<.001)continue
    const u=orient(U),v=orient(V)
    const dist=N[axis]>0?high-.5:N[axis]<0?.5-low:.5
    const inside=!!N[axis]&&dist<.499999
    let l=0,r=1,top=0,bot=1
    if(U[axis]){l=U[axis]>0?low:1-high;r=l+high-low}
    if(V[axis]){top=V[axis]>0?low:1-high;bot=top+high-low}
    const ox=x+size*(normal[0]*dist-(u[0]+v[0])*.5),oy=y+size*(normal[1]*dist-(u[1]+v[1])*.5)
    c.save()
    const m=size/s
    c.transform(m*u[0],m*u[1],m*v[0],m*v[1],ox,oy)
    const L=Math.round(l*s),T=Math.round(top*s),W=Math.round((r-l)*s),H=Math.round((bot-top)*s)
    const img=inside?skin.guts:skin.sheet(f)
    c.drawImage(img,L,T,W,H,L-.28,T-.28,W+.56,H+.56)
    if(!inside){
     const shade=.31*(1-normal[2])+.18*normal[1]+.1*normal[0]
     if(shade>.01){c.fillStyle='rgba(15,6,36,'+shade+')';c.fillRect(L,T,W,H)}
     if(normal[1]<-.4){c.fillStyle='#fff5db42';c.fillRect(L,T,W,H)}
     const k=((t*.29+f*.135)%1)*2.4-.5
     const band=grad(c,(k-.23)*s,0,(k+.22)*s,s*.09,'#ffffff00','#ffffff08','#fffefb48','#ffffff0c','#ffffff00')
     c.globalAlpha=e.i===0?.35:.82;c.fillStyle=band;c.fillRect(L,T,W,H);c.globalAlpha=1
     c.strokeStyle=grad(c,0,0,s,s,'#fff',e.light,e.accent,e.second,'#fff')
     c.lineWidth=(!e.i?1.15:a?3:2.3)
     c.strokeRect(L,T,W,H)
     if(a&&e.i>0){
      c.fillStyle=e.light+'1f';c.fillRect(L,T,W,H)
      c.lineWidth=1.45;c.strokeStyle='#fff';c.strokeRect(L,T,W,H)
     }
    }
    if(motion&&a)Flux.facet(c,e.i,L,T,W,H,s/size,a,inside,s,step,motion)
    c.restore()
   }
   if(a&&motion)Flux.trails(c,e.i,view,step,a,x,y,size,n,motion)
  }
  if(!step||!angle){
   slab(0,1,0)
   if(motion)Flux.contact(c,e.i,view,skin,x,y,size,motion)
   return
  }
  const l=step.layer/n,r=(step.layer+step.width)/n
  const flip=view([+(axis===0),+(axis===1),+(axis===2)])[2]<0
  if(flip)slab(r,1,0);else slab(0,l,0)
  slab(l,r,angle)
  if(flip)slab(0,l,0);else slab(r,1,0)
  if(motion)Flux.contact(c,e.i,view,skin,x,y,size,motion)
 }
 return {draw,Skin,grad,box}
})()

