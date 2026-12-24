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
export class Gaze{
 constructor(){
  this.samples=[];this.base=null;this.away=false;this.pending=null;this.score=null
 }
 step(point,t,sensitivity='normal'){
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
  let next,delay
  if(!point){
   this.score=null;next=true;delay=1500
  }else if(point[4]<Math.max(.09,this.base[4]*.54)){
   this.pending=null;return {away:this.away}
  }else{
   const [x,y,yaw,pitch]=point.map((v,i)=>v-this.base[i])
   const raw=Math.max(Math.hypot((x+.23*yaw)/.069,(y+.2*pitch)/.061),Math.abs(yaw)/.29,Math.abs(pitch)/.255)
   this.score=this.score===null?raw:this.score*.43+raw*.57
   next=this.score>({low:1.35,normal:1,high:.73}[sensitivity])*(this.away?.78:1)
   delay=next?550:180
  }
  if(next===this.away)this.pending=null
  else{
   if(this.pending!==delay){this.pending=delay;this.since=t}
   if(t-this.since>=delay){this.away=next;this.pending=null}
  }
  return {away:this.away,missing:!point}
 }
}
