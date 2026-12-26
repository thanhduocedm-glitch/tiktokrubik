'use strict'
const Worlds=(()=>{
const styles=[
 // name, accents, fabric, ink, timber, frame, sleeve, manicure, deck, default framing, shelving, stitched motif
 ['Làng thỏ dâu','ffa4c6','fff2ce','f892b4','63213f','f7c2a9','ffebdb','ff82ab','fa5682',0,2,0,'Thảm caro thêu thỏ · Đồng hồ tai thỏ'],
 ['Biển Santorini','69ebfa','ffde8b','227fb0','063253','ffefcc','fff8e8','eef9ff','4abbd0',1,0,2,'Sóng biển · Buồm trắng và dây thừng'],
 ['Hiên lá phong','ffab68','ffe29e','802631','371423','8b4738','c93826','9c1c26','-',2,3,3,'Mái ngói · Đèn giấy và lá phong'],
 ['Quỹ đạo tím','e7abff','72eafa','392362','1e123c','493268','9883dc','604c9a','cc7eff',3,4,5,'Vòm sao · Quỹ đạo thêu chỉ bạc'],
 ['Nhà kính','abed95','ffe897','236458','113c36','b97e45','92ab74','487d50','-',1,1,4,'Giàn dây leo · Họa tiết lá nhiệt đới'],
 ['Phố điện tử','4dfaff','ff68d0','0d274a','06152b','212740','203852','131b38','-',3,2,1,'Khung đèn LED · Lưới phối cảnh'],
 ['Vịnh san hô','68ffe5','ffbdae','138593','003551','1a5577','59bec6','46c1c8','fc938e',0,3,2,'Ô cửa tàu ngầm · Sao biển và bong bóng'],
 ['Đêm tuyết','a9edff','ffcd83','19486c','102c4b','885036','bddaf5','a13643','-',2,0,0,'Cửa sổ gỗ · Áo len và bông tuyết'],
 ['Cung mây','ffe29a','fff6de','856296','382350','ffdda3','f2bb65','ffedc4','efac73',1,4,3,'Vương miện · Cánh vàng và gấm tím'],
 ['Đèn Hội An','ffbd62','ff9b87','214854','152439','914b25','ae431f','223350','-',2,1,4,'Cửa chớp gỗ · Lồng đèn lụa'],
 ['Kẹo bông','aaFFF0','ffe292','b887dc','4d2b73','e5a6c2','98e8d7','c6a1ff','b670ed',0,2,5,'Mái kem sọc · Kẹo xoáy và ngôi sao'],
 ['Đường đua','ff6361','ffefba','26242e','170f1a','453337','d42332','231b27','-',3,3,1,'Cầu đèn xuất phát · Cờ ca rô']
].map(([name,a,b,f,d,w,rail,coat,nail,deck,layout,plan,desc],i)=>({name,accent:'#'+a,light:'#'+b,felt:'#'+f,deep:'#'+d,wood:'#'+w,rail:'#'+rail,coat:'#'+coat,nail:nail==='-'?'':'#'+nail,deck,layout,plan,desc,i,id:16+i,asset:null,style:deck}))

// Framing is a uniform lens zoom plus a principal point shift, never a stretch.
const layouts=[
 ['Hai hàng dưới',.776,72,false,'Bảng kênh, người chờ và quà cùng nằm dưới bàn.'],
 ['Quà phía trên',.74,139,false,'Bảy quà trên cùng, hàng chờ bên dưới.'],
 ['Hàng chờ bên phải',.918,43,true,'Quà ở giữa. Thẻ kênh và người chờ ở góc phải.'],
 ['Hàng chờ phía trên',.877,108,true,'Người chờ ở trên. Bảng quà ở góc phải.'],
 ['Quà và lượt bên phải',.89,108,true,'Bảng kênh trên cùng. Quà và người chờ ở góc phải.']
].map(([name,zoom,dy,right,hint],id)=>({name,zoom,dy,right,hint,id}))

// 20 Distinct 3D hand, nail, sleeve & accessory styles (1-click switchable in Studio Cockpit)
const handCatalog=[
 {id:'anhguotzan',      name:'1 · Zán Nỉ xanh đen',  sub:'Tay chuẩn LIVE · French-tip · Nỉ navy',        img:'/assets/hands/anhguotzan.jpg'},
 {id:'photo1',          name:'2 · Len xanh mảnh',    sub:'Tay mảnh · Áo len gân xanh đen',               img:'/assets/hands/photo1.jpg'},
 {id:'hand_watch',      name:'3 · Đồng hồ & Chuỗi',  sub:'Tay trần · Đồng hồ bạc + chuỗi xanh + vòng',  img:'/assets/hands/hand_watch.jpg'},
 {id:'hand_bare_m',     name:'4 · Tay trần gân nổi', sub:'Tay nam rám nắng · Trần nguyên cánh tay',      img:'/assets/hands/hand_bare_m.jpg'},
 {id:'hand_diamond',    name:'5 · Nhẫn kim cương',   sub:'Tay trần sáng · Móng dài + nhẫn xoàn',         img:'/assets/hands/hand_diamond.jpg'},
 {id:'hand_chiffon',    name:'6 · Voan bèo · Thạch', sub:'Cổ tay voan xếp ly · Móng thạch hồng',         img:'/assets/hands/hand_chiffon.jpg'},
 {id:'hand_rosegold',   name:'7 · Áo trắng · Vàng',  sub:'Áo trắng · Nhẫn đôi vàng hồng đính đá',        img:'/assets/hands/hand_rosegold.jpg'},
 {id:'hand_daisy',      name:'8 · Len xanh · Hoa',   sub:'Len xanh pastel · Nhẫn hoa cúc + nhẫn cái',    img:'/assets/hands/hand_daisy.jpg'},
 {id:'hand_layered',    name:'9 · Len 2 lớp xám-be', sub:'Cổ tay len 2 lớp · Nhẫn bạc mảnh',             img:'/assets/hands/hand_layered.jpg'},
 {id:'hand_ruby',       name:'10 · Trần · Nhẫn hồng',sub:'Tay trần thanh mảnh · Nhẫn đá ruby hồng',      img:'/assets/hands/hand_ruby.jpg'},
 {id:'hoodie_black',    name:'11 · Hoodie đen',      sub:'Áo hoodie đen lì · French-tip tự nhiên',       img:'/assets/hands/hoodie_black.jpg'},
 {id:'suit_goldwatch',  name:'12 · Vest · Đồng hồ vàng',sub:'Vest đen cổ sơ mi trắng · Đồng hồ vàng + nhẫn',img:'/assets/hands/suit_goldwatch.jpg'},
 {id:'bare_silverchain',name:'13 · Trần · Lắc bạc',  sub:'Tay trần · Lắc xích bạc Cuban + nhẫn bạc',     img:'/assets/hands/bare_silverchain.jpg'},
 {id:'street_obsidian', name:'14 · Xám than · Đá đen',sub:'Áo len xám than · Nhẫn đá đen + vòng đen',    img:'/assets/hands/street_obsidian.jpg'},
 {id:'gel_red',         name:'15 · Đỏ rượu · Gel đỏ',sub:'Áo len đỏ rượu · Móng gel đỏ ruby bóng',       img:'/assets/hands/gel_red.jpg'},
 {id:'gel_pink',        name:'16 · Len hồng · Gel dâu',sub:'Áo len hồng phấn · Móng gel hồng dâu',       img:'/assets/hands/gel_pink.jpg'},
 {id:'gel_lilac',       name:'17 · Len tím · Lavender',sub:'Áo len tím pastel · Móng tím + nhẫn bạc',    img:'/assets/hands/gel_lilac.jpg'},
 {id:'gel_mint',        name:'18 · Bạc hà · Gel mint',sub:'Áo len xanh mint · Móng gel bạc hà',          img:'/assets/hands/gel_mint.jpg'},
 {id:'sport_sleeve',    name:'19 · Thể thao đen',    sub:'Da đồng thể thao · Ống tay bó đen + vòng',     img:'/assets/hands/sport_sleeve.jpg'},
 {id:'pro_gloves',      name:'20 · Găng tốc độ đen', sub:'Găng speedcuber đen carbon · Viền neon xanh',  img:'/assets/hands/pro_gloves.jpg'}
]

const wardrobe={
 anhguotzan:      {coat:'#171e2e',coat2:'#171e2e',nail:'',       slim:0,polish:0,  slender:.62, skinTone:0,nailLen:1.00,sleeveMode:0,rings:'',             watch:0,glove:0},
 photo1:          {coat:'#171e2e',coat2:'#171e2e',nail:'',       slim:0,polish:0,  slender:.92, skinTone:0,nailLen:1.00,sleeveMode:0,rings:'',             watch:0,glove:0},
 hand_watch:      {coat:'#1d2233',coat2:'#1d2233',nail:'',       slim:0,polish:0,  slender:.88, skinTone:1,nailLen:1.00,sleeveMode:1,rings:'',             watch:1,glove:0},
 hand_bare_m:     {coat:'#1d2233',coat2:'#1d2233',nail:'',       slim:0,polish:0,  slender:.78, skinTone:3,nailLen:.96, sleeveMode:1,rings:'',             watch:0,glove:0},
 hand_diamond:    {coat:'#eee4da',coat2:'#eee4da',nail:'#f4d8dc',slim:1,polish:.12,slender:1.04,skinTone:2,nailLen:1.30,sleeveMode:1,rings:'diamond_mid',  watch:0,glove:0},
 hand_chiffon:    {coat:'#f1e4d6',coat2:'#fffaf4',nail:'#f295b0',slim:1,polish:.62,slender:1.02,skinTone:2,nailLen:1.15,sleeveMode:2,rings:'',             watch:0,glove:0},
 hand_rosegold:   {coat:'#f2f4f8',coat2:'#e6e9f0',nail:'#ecc0c6',slim:1,polish:.24,slender:.98, skinTone:2,nailLen:1.08,sleeveMode:4,rings:'rosegold_dbl', watch:0,glove:0},
 hand_daisy:      {coat:'#b2cbe8',coat2:'#b2cbe8',nail:'#f0b6c4',slim:1,polish:.28,slender:1.02,skinTone:2,nailLen:1.14,sleeveMode:0,rings:'daisy_thumb',  watch:0,glove:0},
 hand_layered:    {coat:'#c4b8a4',coat2:'#c0c8d0',nail:'#f0b4c4',slim:1,polish:.42,slender:.94, skinTone:3,nailLen:1.08,sleeveMode:3,rings:'silver_mid',   watch:0,glove:0},
 hand_ruby:       {coat:'#1d2233',coat2:'#1d2233',nail:'',       slim:1,polish:0,  slender:1.08,skinTone:1,nailLen:1.00,sleeveMode:1,rings:'ruby_mid',     watch:0,glove:0},
 hoodie_black:    {coat:'#11131a',coat2:'#11131a',nail:'',       slim:0,polish:0,  slender:.64, skinTone:0,nailLen:1.00,sleeveMode:0,rings:'',             watch:0,glove:0},
 suit_goldwatch:  {coat:'#15171e',coat2:'#eef2f8',nail:'',       slim:0,polish:0,  slender:.76, skinTone:1,nailLen:1.00,sleeveMode:3,rings:'gold_ring',    watch:2,glove:0},
 bare_silverchain:{coat:'#1d2233',coat2:'#1d2233',nail:'',       slim:0,polish:0,  slender:.84, skinTone:1,nailLen:1.00,sleeveMode:1,rings:'silver_mid',   watch:3,glove:0},
 street_obsidian: {coat:'#2a2f3a',coat2:'#2a2f3a',nail:'',       slim:0,polish:0,  slender:.72, skinTone:3,nailLen:.98, sleeveMode:0,rings:'obsidian_idx', watch:4,glove:0},
 gel_red:         {coat:'#7a1e30',coat2:'#7a1e30',nail:'#c91e3c',slim:1,polish:.84,slender:.92, skinTone:2,nailLen:1.12,sleeveMode:0,rings:'',             watch:0,glove:0},
 gel_pink:        {coat:'#e89cb6',coat2:'#e89cb6',nail:'#f06c98',slim:1,polish:.78,slender:.94, skinTone:2,nailLen:1.10,sleeveMode:0,rings:'',             watch:0,glove:0},
 gel_lilac:       {coat:'#a688d4',coat2:'#a688d4',nail:'#b478e8',slim:1,polish:.76,slender:.94, skinTone:2,nailLen:1.10,sleeveMode:0,rings:'silver_mid',   watch:0,glove:0},
 gel_mint:        {coat:'#6bc2ae',coat2:'#6bc2ae',nail:'#56b59f',slim:1,polish:.74,slender:.94, skinTone:2,nailLen:1.08,sleeveMode:0,rings:'',             watch:0,glove:0},
 sport_sleeve:    {coat:'#14171f',coat2:'#14171f',nail:'',       slim:0,polish:0,  slender:.66, skinTone:4,nailLen:.96, sleeveMode:4,rings:'',             watch:4,glove:0},
 pro_gloves:      {coat:'#10131c',coat2:'#10131c',nail:'',       slim:0,polish:0,  slender:.68, skinTone:0,nailLen:1.00,sleeveMode:0,rings:'',             watch:0,glove:1},
 natural:null,
 auto:null,
 pink:            {coat:'#e48aa8',coat2:'#e48aa8',nail:'#e66c94',slim:1,polish:.72,slender:.75, skinTone:0,nailLen:1.06,sleeveMode:0,rings:'',             watch:0,glove:0},
 lilac:           {coat:'#a688d4',coat2:'#a688d4',nail:'#b472cf',slim:1,polish:.72,slender:.75, skinTone:0,nailLen:1.06,sleeveMode:0,rings:'',             watch:0,glove:0},
 wine:            {coat:'#7e2436',coat2:'#7e2436',nail:'#8d2142',slim:1,polish:.80,slender:.75, skinTone:0,nailLen:1.06,sleeveMode:0,rings:'',             watch:0,glove:0},
 mint:            {coat:'#75c4b0',coat2:'#75c4b0',nail:'#59ad9a',slim:1,polish:.70,slender:.75, skinTone:0,nailLen:1.06,sleeveMode:0,rings:'',             watch:0,glove:0},
 navy:            {coat:'#242d42',coat2:'#242d42',nail:'',       slim:0,polish:0,  slender:.60, skinTone:0,nailLen:1.00,sleeveMode:0,rings:'',             watch:0,glove:0},
 cream:           {coat:'#eee3cc',coat2:'#eee3cc',nail:'',       slim:1,polish:0,  slender:.82, skinTone:0,nailLen:1.00,sleeveMode:0,rings:'',             watch:0,glove:0}
}

function look(p,r){
 const mode=p.coat||'anhguotzan'
 const fingerSize=Math.max(60,Math.min(140,Number(p.fingerSize??100)))/100
 if(mode==='natural'){
  return {coat:r.coat||'#2a3242',coat2:r.coat||'#2a3242',nail:'',slim:r.nail?1:0,polish:0,slender:.80,skinTone:0,nailLen:1.0,sleeveMode:0,rings:'',watch:0,glove:0,fingerSize}
 }
 if(mode==='auto'){
  const hasNail=!!r.nail
  return {coat:r.coat||'#242d42',coat2:r.coat||'#242d42',nail:r.nail||'',slim:hasNail?1:0,polish:hasNail?.38:0,slender:.80,skinTone:0,nailLen:1.04,sleeveMode:0,rings:'',watch:0,glove:0,fingerSize}
 }
 return {...(wardrobe[mode]||wardrobe.anhguotzan),fingerSize}
}

function format(p,r){return layouts[p.frame]||layouts[r.layout??2]}
return {styles,layouts,handCatalog,wardrobe,look,format}
})()
