'use strict'
// Integer coordinates. Each sticker carries an image fragment and a quarter-turn orientation.
// Basis vectors are screen-right, screen-down and outward normal, in cube coordinates.
;(function(api,C){
const X=[1,0,0],Y=[0,1,0],Z=[0,0,1],neg=v=>v.map(x=>-x)
const faces=[[X,neg(Y),Z],[neg(Z),neg(Y),X],[X,Z,Y],[neg(X),neg(Y),neg(Z)],[Z,neg(Y),neg(X)],[X,neg(Z),neg(Y)]]
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
function rotate(v,a,c,s){
 const p=v.slice(),b=(a+1)%3,d=(a+2)%3
 p[b]=c*v[b]-s*v[d];p[d]=s*v[b]+c*v[d]
 return p
}

// Generate executable turns from the visible side, then convert each one
// into an exact integer move in the fixed sticker coordinate system.
function plan(n,seed){
 const out=[],count=C.moves(n)
 let x=(seed*2654435761+n*997)|0
 const random=()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return (x>>>0)/4294967296}
 let basis=[X,Y,Z]
 const patterns=['RULUFRULURFLURUF','LURULFURULFULURU','RUFULURFURULFRUL','ULRUFULURFURULRU']
 let pattern=patterns[(seed>>>0)%patterns.length]
 for(let i=0;i<count;i++){
  const flip=C.changeGrip(i,count),before=basis
  if(flip)basis=basis.map(v=>rotate(v,flip.axis,0,flip.dir))
  let letter=pattern[i%pattern.length]
  let a,axis,sign
  for(let k=0;k<3;k++){
   a=letter==='U'?1:letter==='F'?2:0
   axis=basis.findIndex(v=>v[a]!==0);sign=basis[axis][a]
   if(out.at(-1)?.axis!==axis)break
   letter=a===0?'U':a===1?'F':'R'
  }
  let side=letter==='L'?-1:1
  const maxWidth=Math.max(1,Math.floor(n/2))
  const width=n>3&&i%3===1?Math.min(maxWidth,Math.max(2,Math.round(n*(.18+.24*random())))):1
  const dir=(random()<.5?1:-1),layer=side*sign>0?n-width:0
  const hand=a===0?side:a===1?-dir:(i%2?1:-1)
  out.push({axis,layer,width,dir:dir*sign,view:{axis:a,dir,side,hand,letter},before,basis,flip})
 }
 return out
}
class Cube{
 constructor(n,seed=1){
  this.n=n;this.seed=seed;this.steps=plan(n,seed);this.state=new Uint32Array(6*n*n)
  this.scratch=this.state.slice();this.maps=new Map()
  for(let i=0;i<this.state.length;i++)this.state[i]=i*4
  this.index=this.steps.length;this.seek(0)
 }
 mapping({axis,layer,dir,width}){
  const key=[axis,layer,dir,width].join('/'),n=this.n,h=n-1
  if(this.maps.has(key))return this.maps.get(key)
  // Each turn touches four strips and at most one outer face. Use full 32-bit sticker indices.
  const pairs=new Uint32Array(3*(4*n*width+((layer===0||layer+width===n)?n*n:0)))
  let cursor=0
  for(let f=0;f<6;f++){
   const [u,v,N]=faces[f]
   if(N[axis]&&(N[axis]>0?layer+width!==n:layer!==0))continue
   const [ur,vr,nr]=[u,v,N].map(p=>rotate(p,axis,0,dir))
   const dest=faces.findIndex(x=>dot(x[2],nr)===1),[U,V]=faces[dest]
   const q=dot(U,ur)===1?0:dot(V,ur)===1?1:dot(U,ur)===-1?2:3
   const x0=u[axis]>0?layer:u[axis]<0?n-layer-width:0,y0=v[axis]>0?layer:v[axis]<0?n-layer-width:0
   const x1=u[axis]?x0+width:n,y1=v[axis]?y0+width:n
   const aU=dot(ur,U),bU=dot(vr,U),aV=dot(ur,V),bV=dot(vr,V)
   for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
    const a=2*x-h,b=2*y-h
    const dx=(aU*a+bU*b+h)/2,dy=(aV*a+bV*b+h)/2
    pairs[cursor++]=f*n*n+y*n+x;pairs[cursor++]=dest*n*n+dy*n+dx;pairs[cursor++]=q
   }
  }
  if(cursor!==pairs.length)throw new Error("Turn mapping size mismatch")
  this.maps.set(key,pairs);return pairs
 }
 turn(move){
  const pairs=this.mapping(move),a=this.state,b=this.scratch
  for(let k=0;k<pairs.length;k+=3)b[k/3]=a[pairs[k]]
  for(let k=0;k<pairs.length;k+=3){
   const tile=b[k/3]
   a[pairs[k+1]]=(tile&~3)|((tile+pairs[k+2])&3)
  }
 }
 seek(i){
  if(i<0||i>this.steps.length||!Number.isInteger(i))throw Error('Invalid step')
  while(this.index>i){const m=this.steps[--this.index];this.turn({...m,dir:-m.dir})}
  while(this.index<i)this.turn(this.steps[this.index++])
 }
}
Object.assign(api,{faces,dot,rotate,Cube,plan})
})(typeof module==='object'?module.exports:window.Puzzle={},typeof module==='object'?require('./cuts.js'):Cut)

