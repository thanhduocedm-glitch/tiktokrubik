'use strict'
;(function(api){
const minGrid=2,maxGrid=150,validGrid=n=>Number.isInteger(n)&&n>=minGrid&&n<=maxGrid
const examples={2:'',3:'5655',4:'5487',5:'9947',6:'5879',7:'5660',8:'6267',9:'7168',10:'',12:'',25:'',60:'',150:''}
const memo=new Map(),unit=x=>Math.min(1,Math.max(0,x)),ease=(a,b,t)=>{let u=unit((t-a)/(b-a));return u*u*(3-2*u)}
const moves=n=>n<=15?4*n+4:75+Math.round(75*((n-15)/135)**.6)

// Four changes of grip. Each entry is a quarter turn in the player's frame.
// The two pairs cancel to make the final photo face the camera upright.
function changeGrip(i,N){
 for(const [at,axis,dir] of [[.19,1,1],[.43,0,-1],[.65,0,1],[.84,1,-1]]){
  if(i===Math.round(N*at))return {axis,dir}
 }
 return null
}
function schedule(n){
 if(!validGrid(n))throw Error('Cỡ khối từ 2 đến 150')
 if(memo.has(n))return memo.get(n)
 const steps=moves(n),a=[{cuts:0,until:0,pixels:n*n}]
 let t=0
 for(let i=1;i<=steps;i++){
  const begin=t,flip=changeGrip(i-1,steps)
  const pivot=flip?.465:0,turn=(.252+.039*Math.sin(1.78*i)+.087*Math.exp(-(i-1)/2)+.202*Math.exp(-(steps-i)/1.4))
  t+=pivot+turn
  a.push({cuts:i,begin,until:t,pixels:n*n,flip,pivot:pivot/(pivot+turn)})
 }
 for(let q of a.slice(1)){q.begin/=t;q.until/=t}
 a.time=t;memo.set(n,a);return a
}
function duration(n,warm=false,j=null){
 const cut=schedule(n).time*(n<=5?.94:n<=10?.87:n<=20?.77:.71),land=j?.ordinal>1?.83:1.32,reveal=cut+land,exit=reveal+(j?.slip?.36:1.54),fly=j?.slip?1.78:2.46
 return {cut,land,reveal,exit,fly,end:exit+fly}
}
function moment(n,t,warm=false,j=null){
 const d=duration(n,warm,j),a=schedule(n),progress=unit((t-d.land)/d.cut)
 const travel=d.cut-.428,rotation=unit((t-d.land)/travel),putDown=ease(d.land+travel,d.reveal,t)
 let i=0
 while(i<a.length-1&&rotation>=a[i+1].until)i++
 const grid=a[i],next=a[i+1]||grid,cycle=next===grid?1:unit((rotation-next.begin)/(next.until-next.begin)),swing=next===grid?0:unit((cycle-next.pivot)/(1-next.pivot)),pivot=next.pivot?unit(cycle/next.pivot):0
 return {...d,grid,next,rotation,putDown,swing,cycle,pivot,progress,enter:unit(t/d.land),show:t-d.reveal,push:unit((t-d.exit)/d.fly),phase:t<d.land?'land':t<d.reveal?'cut':t<d.exit?'reveal':'exit',hitAge:i?t-d.land-grid.until*travel:Infinity}
}
const norm=s=>String(s??'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\s]/g,'').replace(/đ/g,'d')
function compactCount(n){
 if(n<1000)return String(n)
 let scale=n>=1e9?3:n>=1e6?2:1,t=Math.round(n/(1000**scale/10))
 if(t>=10000&&scale<3){scale++;t=10}
 return t/10+['','k','m','b'][scale]
}
Object.assign(api,{changeGrip,schedule,moves,moment,duration,unit,ease,norm,compactCount,minGrid,maxGrid,examples,validGrid})
})(typeof module==='object'?module.exports:window.Cut={})

