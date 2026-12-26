'use strict'
// One immutable catalogue for matching, the moderator and the two renderers.
;(function(exports){
const definitions=[
 ['classic','Cổ điển','Gỗ ấm, khối nhựa và tiếng khớp cơ','🍃','#28635d','#143d39','#5ce6bb','#fff0bc','#bf6f36',262,[1,1.25,1.5,2,2.5]],
 ['love','Tình yêu','Men hồng, cánh hoa và trái tim','♥','#af255f','#58113d','#ff6899','#ffe8ad','#ffafc4',330,[1,1.25,1.5,1.875,2.5]],
 ['rainbow','Cầu vồng','Lăng kính, vệt sáng bảy màu','🌈','#4842aa','#2c185e','#5ef6ff','#fff9b8','#fa82e2',392,[1,1.125,1.25,1.5,2,2.5]],
 ['gold','Hoàng kim','Vàng chạm nổi, vương miện và bụi vàng','♛','#915706','#301024','#ffc646','#fffbcb','#db8113',294,[1,1.5,2,2.5,3]],
 ['diamond','Kim cương','Mặt cắt pha lê, tia sáng sapphire','💎','#075896','#061745','#56dcff','#eaffff','#9381ff',523,[1,1.5,2,2.25,3,4]],
 ['fire','Hỏa thần','Đá núi lửa, đường xoay nóng và tàn lửa','🔥','#9d2217','#280d18','#ff5724','#fff4a8','#ffae2b',147,[1,1.5,2,2.4,3,4]],
 ['tech','Công nghệ','Tay máy và lưới hologram','⬡','#036477','#041529','#16ffd8','#e4ffff','#0c9dff',370,[1,2,1.5,2.25,3]],
 ['galaxy','Thiên hà','Cổng sao, tinh vân và dòng năng lượng','🪐','#5a279a','#160d42','#bb88ff','#ffedff','#61e6ff',220,[1,1.5,2,2.25,2.5,3,4]],
 ['hole','Hắc động','Mặt đá đen và đĩa bồi tụ','◉','#6039ae','#11082e','#a37bff','#e8f1ff','#fc68f0',165,[1,1.5,2]],
 ['myth','Thần thoại','Sấm sét và cánh vàng','⚡','#97601d','#301341','#ffdb75','#fffdeb','#95caff',440,[1,1.25,1.5]]
]
const list=definitions.map(([id,name,desc,icon,mid,deep,accent,light,second,note,chord],i)=>({id,name,desc,icon,mid,deep,accent,light,second,note,chord,i}))
// Keep the artwork indices stable. The price is per gift, never the combo total.
const tiers=[
 ['classic',1,'',3],['love',5,'5487',4],['rainbow',10,'9947',5],['diamond',30,'5879',6],['fire',100,'5660',7],['tech',299,'6267',8],['galaxy',500,'7168',9],['hole',1000,'',10],['myth',5000,'',12]]
const map=Object.fromEntries(list.map(e=>[e.id,e]))
const giftBands=tiers.map(([effect,min,id,n],i)=>{
 const max=tiers[i+1]?tiers[i+1][1]-1:999999
 map[effect].range=max===999999?min+'+':min+'–'+max
 map[effect].example={kind:'gift',mode:'id',effect,id,n}
 return {min,max,n,effect}
})
map.gold.example={kind:'follow',mode:'',effect:'gold',id:'',n:3}
map.classic.example={kind:'chat',word:'',effect:'classic',n:3}
for(const x of ['hole','myth'])Object.assign(map[x].example,{mode:'price',min:x==='hole'?1000:5000})
map.gold.range=''
const parts={world:'Nền sân khấu',plate:'Bệ sáng',tool:'Chất liệu khối',card:'Tên và avatar',sparks:'Hạt và vệt bay',rack:'Đế và viền trên kệ',sound:'Âm thanh'}
const valid=id=>typeof id==='string'&&Object.hasOwn(map,id)
function check(r){
 if(r.effect!==undefined&&r.effect!=='auto'&&!valid(r.effect))throw Error('Bộ hiệu ứng không hợp lệ.')
 if(r.mix!==undefined&&(!r.mix||typeof r.mix!=='object'||Array.isArray(r.mix)||Object.entries(r.mix).some(([k,v])=>!Object.hasOwn(parts,k)||!valid(v))))throw Error('Thành phần hiệu ứng không hợp lệ.')
}
function price(x){
 for(let i=tiers.length-1;i>0;i--)if(x>=tiers[i][1])return tiers[i][0]
 return 'classic'
}
function resolve(r,coins=0){
 const effect=valid(r?.effect)?r.effect:r?.kind==='follow'?'gold':price(r?.kind==='gift'?coins:0)
 return r?.mix&&Object.keys(r.mix).length?{effect,mix:{...r.mix}}:{effect}
}
const get=(job,part)=>map[job?.mix?.[part]]||map[job?.effect]||list[0]
Object.assign(exports,{list,map,giftBands,parts,valid,check,price,resolve,get})
// Presentation only. Never filter the rules passed to Game.receive.
const featuredIds=['5655','5487','9947','5879','5660','6267','7168']
exports.isFeatured=r=>r.kind==='gift'&&r.mode==='id'&&featuredIds.includes(String(r.id))
exports.strip=rules=>{
 const byGift=new Map()
 for(const r of rules||[])if(r.on!==false&&r.visible!==false&&exports.isFeatured(r)&&!byGift.has(String(r.id)))byGift.set(String(r.id),r)
 return featuredIds.map(id=>byGift.get(id)).filter(Boolean)
}
})(typeof module==='object'?module.exports:window.Themes={})
