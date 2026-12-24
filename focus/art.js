const c=document.querySelector('#art').getContext('2d')
let seed=1773
function rand(){seed=(seed*16807)%2147483647;return seed/2147483647}
function grad(y,h,colors){
 const g=c.createLinearGradient(0,y,0,h)
 colors.forEach(([offset,color])=>g.addColorStop(offset,color))
 c.fillStyle=g;c.fillRect(0,y,760,h-y)
}
function spot(x,y,r,color){
 c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill()
}
function line(x,y,w,h,color){
 c.fillStyle=color;c.fillRect(x,y,w,h)
}
grad(0,450,[[0,'#092137'],[.37,'#176181'],[.64,'#6fabb6'],[.87,'#ffb48a'],[1,'#ffdd9b']])
for(let i=0;i<175;i++){
 let x=rand()*760,y=rand()*278
 c.globalAlpha=(1-y/315)*(.3+rand()*.7)
 spot(x,y,.5+rand()*1.6,'#fef7e1')
}
c.globalAlpha=1
for(const [x,y,s] of [[225,116,8],[536,182,6],[461,68,4],[125,264,4]]){
 c.beginPath();c.moveTo(x,y-s*1.5)
 for(let i=0;i<4;i++){let a=i*Math.PI/2;c.quadraticCurveTo(x,y,x+Math.cos(a)*s,y+Math.sin(a)*s*1.5)}
 c.fill()
}
const glow=c.createRadialGradient(380,339,88,380,339,300)
glow.addColorStop(0,'#ffd68dbb');glow.addColorStop(1,'#ff995400')
spot(380,339,300,glow)
spot(380,339,95,'#fff1be')
for(let i=0;i<115;i++){
 const y=235+rand()*185,x=rand()*760
 line(x-105,y,22+rand()*147,1+rand()*2,y>310?'#ffb27f4d':'#fff5b927')
}
function ridge(points,color,rough,trees=0){
 const path=new Path2D()
 let noise=0,j=1
 path.moveTo(0,760)
 for(let x=0;x<760;x++){
  if(x>points[j][0]) j++
  const [a,b]=points[j-1],[d,e]=points[j]
  noise=noise*.92+(rand()-.5)*rough
  const y=b+(e-b)*(x-a)/(d-a)+noise
  path.lineTo(x,y)
  if(trees&&x%4===0){
   const h=trees*(.18+rand()*.97)
   c.fillStyle=color
   line(x,y-h,1,h+3,color)
   for(let k=0;k<8;k++){
    const top=y-h+h*k*.092,w=h*(.04+k*.017)
    c.beginPath();c.moveTo(x,top);c.lineTo(x-w,top+h*.31);c.lineTo(x,top+h*.27);c.lineTo(x+w,top+h*.32);c.fill()
   }
  }
 }
 path.lineTo(760,760);c.fillStyle=color;c.fill(path)
}
ridge([[0,338],[140,270],[210,334],[268,311],[360,389],[385,379],[417,401],[515,334],[550,352],[710,201],[760,270]],'#866c77',3)
ridge([[0,295],[54,252],[174,349],[207,343],[340,409],[414,421],[520,377],[570,391],[660,312],[760,294]],'#435975',2.7)
ridge([[0,344],[120,363],[155,385],[212,382],[330,434],[435,439],[590,397],[621,374],[760,358]],'#28536a',2,9)
grad(440,760,[[0,'#ffd29a'],[.07,'#92b6b9'],[.31,'#33859b'],[.63,'#12455e'],[1,'#061c31']])
for(let i=0;i<2200;i++){
 const y=rand()**1.5*320,x=rand()*760
 line(x,y+440,rand()*52+2,rand()*2+.5,rand()<.6?'#082c482d':'#71e6e32a')
}
for(let i=0;i<475;i++){
 const y=rand()**2*283,x=380+(rand()+rand()-1)*(125-y*.21)
 c.globalAlpha=rand()*(1-y/360)
 line(x-18,y+440,rand()*42+5,rand()*3+.4,rand()>.35?'#fff2b1':'#ffad62')
}
c.globalAlpha=1
function shore(y,points,color,trees){
 c.save();c.beginPath();c.rect(0,0,760,y);c.clip()
 ridge(points,color,1,trees);c.restore()
 const band=c.getImageData(0,y-32,760,32)
 for(let j=0;j<28;j++){
  const row=Math.floor(rand()*9+j*.8)
  for(let x=0;x<760;x++){
   const i=4*(x+(31-row)*760)
   if(band.data[i]<29&&rand()>.09)line(x+rand()*11-5,y+j,3,1,'#08283766')
  }
 }
}
shore(457,[[0,310],[150,412],[222,436],[299,455],[385,536],[480,456],[552,435],[661,410],[760,297]],'#143949',17)
shore(500,[[0,390],[95,452],[151,468],[209,494],[267,540],[433,590],[538,502],[690,454],[760,405]],'#0a2b3a',39)
ridge([[0,485],[75,550],[148,581],[226,679],[380,795],[499,720],[605,673],[690,595],[760,571]],'#081f2b',2.5,98)
for(let i=0;i<20000;i++)line(rand()*760,rand()*760,1,1,'#fff8e014')
