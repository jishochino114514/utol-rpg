const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
export function measure(points,w,h){
 if(!points?.[477]||!w||!h) return null
 const at=i=>({x:points[i].x*w,y:points[i].y*h,z:points[i].z*w})
 const angle=(a,b)=>Math.atan2(b.z-a.z,distance(a,b))
 const span=distance(at(33),at(263))
 if(span<.085*Math.min(w,h))return null
 function eye(a,b,i,t,l){
  const left=at(a),right=at(b),iris=at(i),s=distance(left,right)
  const dx=right.x-left.x,dy=right.y-left.y,x=iris.x-left.x,y=iris.y-left.y
  return [(x*dx+y*dy)/(s*s)-.5,(y*dx-x*dy)/(s*s),distance(at(t),at(l))/s]
 }
 const a=eye(33,133,468,159,145),b=eye(362,263,473,386,374)
 const out=[(a[0]+b[0])/2,(a[1]+b[1])/2,angle(at(33),at(263)),angle(at(10),at(152)),(a[2]+b[2])/2]
 return out.every(Number.isFinite)?out:null
}
const median=values=>values.sort((a,b)=>a-b)[Math.floor(values.length/2)]
// 目幅に対する虹彩の移動量。画面の隅では横と縦の移動を別々に扱う。
const limits={
 low:[.145,.16,.49,.46],
 normal:[.105,.115,.39,.36],
 high:[.073,.08,.31,.29]
}
export class Gaze{
 constructor(){
  this.samples=[];this.base=null;this.away=false;this.pending=null
  this.turned=false;this.lastSeen=-Infinity
 }
 update(next,t,delay,reason){
  if(next===this.away){this.pending=null;return}
  if(this.pending!==reason){this.pending=reason;this.since=t}
  if(t-this.since>=delay){this.away=next;this.pending=null}
 }
 step(point,t,sensitivity='normal',playMissing=false){
  if(!this.base){
   if(!point || point[4]<.105 || Math.abs(point[2])>.43){
    this.samples=[]
    return {progress:0,guide:!point?'顔全体を円に入れてください':'正面を向いて両目を開けてください'}
   }
   const first=this.samples[0]
   if(first&&point.slice(0,4).some((v,i)=>Math.abs(v-first[i])>[.07,.055,.13,.13][i]))this.samples=[]
   this.samples.push(point)
   if(this.samples.length<13)return {progress:this.samples.length/13,guide:'顔を動かさず、円の中央の点を見てください'}
   this.base=point.map((_,i)=>median(this.samples.map(s=>s[i])))
   this.samples=[]
   return {away:false}
  }
  if(!point){
   // 顔を横に向けた直後の消失と、正面で検出が切れた場合を区別する。
   const outside=playMissing||this.turned
   this.update(outside,t,outside?1500:450,outside?'absent':'lost')
   return {away:this.away,missing:t-this.lastSeen>=450}
  }
  const back=t-this.lastSeen>=450
  this.lastSeen=t
  const [x,y,yaw,pitch]=point.map((v,i)=>v-this.base[i])
  const [width,height,turn,tilt]=limits[sensitivity]
  const head=Math.max(Math.abs(yaw)/turn,Math.abs(pitch)/tilt)
  this.turned=head>=.85
  const uncertain=point[4]<Math.max(.075,this.base[4]*.48)
  if(uncertain&&head<1){
   // 短いまばたきは無視し、正面で目が読み取れない状態が続けば停止。
   this.update(false,t,380,'eyes')
   return {away:this.away}
  }
  const score=Math.max(Math.abs(x+.18*yaw)/width,Math.abs(y+.15*pitch)/height,head)
  // 再生には連続した画面外判定が必要。戻った時には以前の外れ値を引き継がない。
  const outside=score>(this.away?.9:1)
  this.update(outside,t,outside?800:back?0:80,outside?'out':'in')
  return {away:this.away}
 }
}
