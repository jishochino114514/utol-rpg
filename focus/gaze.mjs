// 顔の大きさや傾きが変わっても同じ尺度で比較できるよう、虹彩を目の幅で正規化する。
const length = (a,b) => Math.hypot(a.x-b.x,a.y-b.y)
const frameGap = 405 // 低照度などで約3fpsまで下がっても、420msの映像停止判定までは連続とみなす。
const clamp = (n,a,b) => Math.min(b,Math.max(a,n))
const median = a => [...a].sort((x,y)=>x-y)[Math.floor(a.length/2)]
export const middle = rows => rows[0].map((_,i)=>median(rows.map(p=>p[i])))

export function measure(points,w,h) {
  if (!points?.[477] || !w || !h) return null
  const at = i => ({x:points[i].x*w, y:points[i].y*h, z:points[i].z*w})
  const angle = (a,b) => Math.atan2(b.z-a.z,length(a,b))
  const u=at(33), v=at(263), span=length(u,v)
  if (span < .085*Math.min(w,h)) return null
  function eye(a,b,i,t,l) {
    const left=at(a),right=at(b),iris=at(i),s=length(left,right)
    const dx=right.x-left.x,dy=right.y-left.y,x=iris.x-left.x,y=iris.y-left.y
    return [(x*dx+y*dy)/(s*s)-.5, (y*dx-x*dy)/(s*s), length(at(t),at(l))/s]
  }
  const a=eye(33,133,468,159,145), b=eye(362,263,473,386,374)
  const out=[(a[0]+b[0])/2,(a[1]+b[1])/2,angle(u,v),angle(at(10),at(152)),(a[2]+b[2])/2,
    ((u.x+v.x)/2-w/2)/w,((u.y+v.y)/2-h/2)/w,span/w,
    Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1])]
  return out.every(Number.isFinite)?out:null
}

// 眼球だけ、頭だけ、両方を動かした場合を同じ平面で扱う。
// カメラに対して横へ座り直したときは、画面を見続けるための逆向きの視線を補正する。
export function projection(p,base,phone=false) {
  const yaw=p[2]-base[2],pitch=p[3]-base[3]
  const dx=clamp((p[5]||0)-(base[5]||0),-.22,.22)
  const dy=clamp((p[6]||0)-(base[6]||0),-.22,.22)
  // スマホを斜めに置くと、顔を傾けたまま逆向きに目を動かして画面を見る。
  // 頭だけで画面外と決めず、虹彩が向きを打ち消した分を残す。
  if (phone) {
    const x=p[0]-base[0]+.25*yaw+.17*dx
    // 斜めの顔で横方向の変位が小さく出る分だけ補い、過補正を防ぐ。
    const side=x*(1+Math.min(.12,.6*Math.abs(yaw)))
    return [side,p[1]-base[1]+.31*pitch+.2*dy,yaw,pitch]
  }
  return [p[0]-base[0]+.37*yaw+.24*dx,p[1]-base[1]+.34*pitch+.23*dy,yaw,pitch]
}

export class Gaze {
  constructor({phone=false}={}) {
    this.phone=phone
    this.samples=[]
    this.base=null
    this.away=false
    this.pending=null
    this.turned=false
    this.lastSeen=-Infinity
    this.lastTime=-Infinity
    this.edges=null
  }
  // 画面の四隅を見たサンプルから、個人差・端末の縦横に合わせて上下左右を独立に決める。
  fit(corners) {
    if (!this.base || corners.length!==4) return false
    const xy=corners.map(p=>projection(p,this.base,this.phone))
    const limits=[]
    for (const axis of [0,1]) {
      const values=xy.map(p=>p[axis])
      if (Math.max(...values)-Math.min(...values)<.024) return false
      for (const sign of [-1,1]) {
        const max=Math.max(0,...values.map(x=>sign*x))
        const edge=this.phone && axis===0 ? 1.08*max+.014 : 1.12*max+.021
        limits.push(clamp(edge,axis ? (this.phone ? .078 : .061) : (this.phone ? .046 : .052),.21))
      }
    }
    this.edges=limits
    return true
  }
  decide(next,t,wait,reason) {
    if (next===this.away) { this.pending=null; return }
    if (reason!==this.pending) { this.pending=reason; this.since=t }
    if (t-this.since>=wait) { this.away=next; this.pending=null }
  }
  step(p,t,sense='normal',playMissing=true) {
    const gap=t-this.lastTime
    if (gap>frameGap) this.pending=null
    this.lastTime=t
    if (!this.base) {
      if (!p || p[4]<.09 || Math.abs(p[2])>.52 || (p[9]||0)>.12) {
        this.samples=[]
        return {progress:0,guide:!p?'顔全体を円に入れてください':'正面を向いて両目を開けてください'}
      }
      const first=this.samples[0]
      if (gap>frameGap || (first && p.slice(0,4).some((x,i)=>Math.abs(x-first[i])>[.085,.075,.16,.16][i]))) this.samples=[]
      if (!this.samples.length) this.began=t
      this.samples.push(p)
      const progress=Math.min(this.samples.length/5,(t-this.began)/340,1)
      if (progress<1) return {progress,guide:'顔を動かさず、中央の点を見てください'}
      this.base=middle(this.samples)
      this.samples=[]
      this.lastSeen=t
      return {away:false,score:0}
    }
    if (!p) {
      // 検出が一瞬途切れただけでは再生しない。顔をそらす途中なら、消失前の判定を使う。
      const outside=playMissing || this.turned
      this.decide(outside,t,outside?(this.turned?90:245):170,outside?(this.turned?'out':'absent'):'lost')
      return {away:this.away,missing:t-this.lastSeen>150}
    }
    const returning=t-this.lastSeen>120
    this.lastSeen=t
    const [x,y,yaw,pitch]=projection(p,this.base,this.phone)
    const factor=({low:1.32,normal:1,high:.74})[sense]||1
    const edges=this.edges || (this.phone?[.061,.061,.088,.099]:[.112,.112,.101,.112])
    const hx=Math.abs(x)/edges[x<0?0:1],hy=Math.abs(y)/edges[y<0?2:3]
    const head=Math.max(Math.abs(yaw)/(this.phone ? .63 : .405),Math.abs(pitch)/.34)
    const score=Math.max(hx,hy,head)/factor
    const closed=p[4]<Math.max(.055,this.base[4]*.46)
    const unreliable=(p[8]||0)>(this.base[8]||0)+.14 || (p[9]||0)>(this.base[9]||0)+.108
    this.turned=head>.81 && score>1.02
    // 伏し目で顔も下がる動きと、正面での瞬きを分ける。
    const lookingDown=pitch>.135 && y>.078 && !unreliable
    if (closed && lookingDown && head<.85) {
      this.turned=true
      this.decide(true,t,145,'out')
      return {away:this.away,score}
    }
    if ((closed || unreliable) && head<.85) {
      this.decide(false,t,closed?285:185,'blink')
      return {away:this.away,uncertain:true,score}
    }
    // 戻りは信頼できる1枚で止める。外向きは境界からの距離に応じて複数枚で確定。
    if (score <= (this.phone ? 1.04 : 1)) {
      this.decide(false,t,0,'in')
    } else if (score>1.09 || this.away) {
      this.decide(true,t,score>=1.48?65:score>=1.22?100:145,'out')
    } else this.pending=null
    if (returning && score<1.1) this.decide(false,t,0,'in')
    return {away:this.away,score}
  }
}
