
(()=>{

const audioFile=name=>fetch('../focus/sound/'+name)
async function vision(){
 const {FaceLandmarker,FilesetResolver}=await import('../focus/lib/vision_bundle.mjs')
 const files=await FilesetResolver.forVisionTasks(new URL('../focus/lib',document.baseURI).href)
 return {FaceLandmarker,files,model:{modelAssetPath:new URL('../focus/lib/face.task',document.baseURI).href}}
}

const panel=document.getElementById('musicPanel')
const ui=document.getElementById('mount').attachShadow({mode:'open'})
ui.innerHTML="<style>*{box-sizing:border-box}\n.player{color-scheme:dark;--gold:#ffe0ab;--pale:#acbfc3;--line:#b4e2e326;--mint:#8de8cb;font-family:system-ui,\"Hiragino Sans\",\"Yu Gothic UI\",sans-serif;color:#f8f7ef;background:#09171d}\n.player{margin:0;min-height:100vh;min-height:100svh;background:radial-gradient(ellipse at 50% 31%,#19404b 0,#0e252e 35%,#09171d 76%);display:grid;place-items:center;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)}\nbutton,input{font:inherit;cursor:pointer;touch-action:manipulation;accent-color:var(--gold);-webkit-tap-highlight-color:transparent}\nbutton{border:0;color:inherit;background:none;border-radius:30px;display:flex;align-items:center;justify-content:center;gap:7px;min-height:44px;font-weight:600;padding:0 12px;transition:background .15s,transform .15s}\nbutton:active:enabled{transform:scale(.96)}\nbutton:disabled{cursor:default;color:#84969b}\n[hidden]{display:none!important}\nsvg{height:21px;width:21px;flex:none;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}.symbols{display:none}\nmain{width:min(100vw,464px);padding:18px clamp(17px,6vw,30px) 14px}\nheader,.word,#indicator,.privacy,.toggle,.transport,.actions{display:flex;align-items:center}\nheader,.toggle{justify-content:space-between}\n.word{font-weight:650;letter-spacing:.2em;font-size:21px;gap:9px}\n#indicator{font-size:12px;margin-left:auto;margin-right:14px;gap:8px;color:var(--pale)}\ni{width:7px;height:7px;background:#829599;border-radius:50%}\n.live i{background:var(--mint);box-shadow:0 0 10px #81edc885}\n.icon{border:1px solid var(--line);width:44px;height:44px;background:#ffffff05}\n.layout{display:grid;gap:clamp(16px,4vh,42px);margin-top:clamp(18px,4.6vh,52px)}\n.visual,.controls{min-width:0;text-align:center}\n#scene{position:relative;width:min(82vw,41vh,362px);width:min(82vw,41svh,362px);aspect-ratio:1;margin:auto;isolation:isolate}\n#art,#lens,.meter,#scene:before,#scene:after,#aim{position:absolute;border-radius:50%;pointer-events:none}\n#art,#lens{top:5%;left:5%;width:90%;height:90%;object-fit:cover}\n#lens{opacity:0;transform:scaleX(-1)}\n[data-mode=calibrate] #lens,.preview #lens{opacity:1}\n#scene:before,#scene:after{content:'';inset:2%;border:1px solid #ffe1b449}\n#scene:after{inset:5%;border:1px solid #ffe1b43d;box-shadow:0 0 42px #86dcf21c}\n.meter{inset:0;width:100%;height:100%;transform:rotate(-90deg);stroke:var(--gold);stroke-width:.56;stroke-dasharray:var(--arc,0) 100;transition:stroke-dasharray .16s linear}\n#aim{display:none;top:50%;left:50%;width:15px;height:15px;transform:translate(-50%,-50%);background:#fff5c9;box-shadow:0 0 0 5px #112232bb,0 0 0 7px white,0 0 20px black}\n[data-mode=calibrate] #aim{display:block}\n.message{margin-top:clamp(14px,2.9vh,32px)}\nh1{margin:0;font-size:clamp(20px,5.6vw,25px);font-weight:600;letter-spacing:.035em;line-height:1.5}\n[data-mode=playing] h1{color:var(--gold)}\np{color:var(--pale);line-height:1.7;font-size:14px}\n#hint{font-size:clamp(12px,3.5vw,14px);margin:7px -7px 0;text-wrap:balance}\n.tracks,.senses{display:grid;grid-template-columns:repeat(3,1fr);background:#08151c94;padding:5px;border:1px solid var(--line);border-radius:20px}\n.tracks button,.senses button{border-radius:15px;font-size:14px;min-height:52px;padding:0 3px;gap:6px}\nbutton[aria-pressed=true]{color:var(--gold);background:#283b41;box-shadow:inset 0 0 0 1px #ffdea836}\n.tracks button:disabled{flex-direction:column;gap:0;line-height:1.4}\nsmall{font-size:10px;font-weight:400}\n.transport{font-variant-numeric:tabular-nums;color:var(--pale);font-size:12px;gap:13px;margin:clamp(4px,1.6vh,18px) 6px clamp(10px,2.3vh,24px)}\ninput[type=range]{appearance:none;-webkit-appearance:none;min-width:0;flex:1;height:42px;background:linear-gradient(to right,var(--gold) var(--fill,0%),#365059 var(--fill,0%)) center/100% 4px no-repeat;margin:0}\ninput::-webkit-slider-thumb{-webkit-appearance:none;border-radius:50%;background:var(--gold);width:15px;height:15px}\ninput::-moz-range-thumb{border:0;border-radius:50%;background:var(--gold);width:15px;height:15px}\n.actions{gap:10px}\n.actions button,#done{flex:1;min-height:56px;background:var(--gold);color:#212627;font-size:16px;gap:10px}\n#center{background:#1c333b;border:1px solid var(--line);color:white;font-size:13px;padding:0 5px}\n.live #start{font-size:14px;padding:0 5px}\n.privacy{justify-content:center;font-size:clamp(10px,2.9vw,12px);gap:6px;margin:16px 0 0;color:#98aeb5}\n.privacy svg{height:14px;width:14px}\ndialog{width:min(92vw,420px);max-height:87vh;max-height:87svh;padding:20px 22px;background:#10262e;border:1px solid var(--line);border-radius:28px;color:inherit}\ndialog::backdrop{background:#020d14cc}\nh2{margin:0;font-size:19px}h3,.toggle{font-size:15px;margin:20px 0 11px}\n.toggle input{width:22px;height:22px}\n#done{width:100%;margin-top:20px;min-height:48px}\n@media(max-height:690px){main{padding-block:10px}.layout{margin-top:12px;gap:14px}.message{margin-top:10px}.transport{margin-block:2px 6px}.privacy{margin-top:10px}#scene{width:min(70vw,36vh)}.actions button{min-height:50px}}\n@media(orientation:landscape) and (min-width:630px) and (max-height:620px){\n main{width:min(100%,880px);padding:8px 24px}.layout{grid-template-columns:1fr 1fr;align-items:center;gap:26px;margin-top:4px}#scene{width:min(36vw,54vh)}h1{font-size:19px}#hint{font-size:12px}.message{margin-top:5px}.privacy{font-size:10px}}\n\n.player{min-height:0;padding:0;margin:0;background:radial-gradient(ellipse at 50% 25%,#203c49,#141827 76%);line-height:1.5}\n.player main{padding:13px 19px;width:min(90vw,390px)}\n.player .layout{display:flex;flex-direction:column;gap:14px;margin-top:6px}\n.player .message{margin-top:9px}\n.player #scene{width:min(43vw,22svh,182px)}.player h1{font-size:19px}.player #hint{font-size:13px}\n.player .word{color:var(--gold);letter-spacing:.04em;font-size:18px}\n.player #art{font:60px system-ui;color:#ffda94;display:grid;place-items:center;background:radial-gradient(#356579,#152c37);text-shadow:0 0 22px #ffdb8c94}\n.player .privacy{margin:9px 0 0}.player .transport{margin:4px 5px 7px}\n.player .actions button{min-height:48px}.player .tracks button{min-height:46px;font-size:13px}\n#dismiss{margin:6px auto 0;color:#a6f9e5;font-size:14px;border-radius:12px;min-width:80%}\n</style><div class=\"player\" data-mode=\"idle\">\n<svg class=\"symbols\" aria-hidden=\"true\" xmlns=\"http://www.w3.org/2000/svg\">\n<symbol id=\"tuning\" viewBox=\"0 0 24 24\"><path d=\"M4 7h6m4 0h6M4 17h2m4 0h10\"/><circle cx=\"12\" cy=\"7\" r=\"2.3\"/><circle cx=\"8\" cy=\"17\" r=\"2.3\"/></symbol>\n<symbol id=\"camera\" viewBox=\"0 0 24 24\"><path d=\"M4 6h4l1.6-2.5h4.8L16 6h4a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Z\"/><circle cx=\"12\" cy=\"13\" r=\"4\"/></symbol>\n<symbol id=\"music\" viewBox=\"0 0 24 24\"><path d=\"M8 17V6l12-3v12M8 10l12-3\"/><ellipse cx=\"5\" cy=\"17.5\" rx=\"3\" ry=\"2.5\"/><ellipse cx=\"17\" cy=\"15.5\" rx=\"3\" ry=\"2.5\"/></symbol>\n<symbol id=\"wind\" viewBox=\"0 0 24 24\"><path d=\"M3 8h10a3 3 0 1 0-3-3M2 12h17a2.5 2.5 0 1 0-2.5-2.5M4 16h9a2.5 2.5 0 1 1-2.5 2.5\"/></symbol>\n<symbol id=\"lock\" viewBox=\"0 0 24 24\"><rect x=\"5\" y=\"10\" width=\"14\" height=\"11\" rx=\"2.5\"/><path d=\"M8 10V7a4 4 0 0 1 8 0v3m-4 5v2\"/></symbol>\n<symbol id=\"cross\" viewBox=\"0 0 24 24\"><path d=\"m6 6 12 12m0-12L6 18\"/></symbol>\n</svg>\n<main>\n<header><div class=\"word\">視線BGM</div><div id=\"indicator\"><i></i><span id=\"power\">カメラ オフ</span></div><button class=\"icon\" id=\"settings\" aria-label=\"設定と使い方\"><svg><use href=\"#tuning\"/></svg></button></header>\n<div class=\"layout\">\n<section class=\"visual\">\n<div id=\"scene\">\n<div id=\"art\">♫</div>\n<video id=\"lens\" autoplay muted playsinline disablepictureinpicture aria-hidden=\"true\"></video>\n<div id=\"aim\" aria-hidden=\"true\"></div>\n<svg class=\"meter\" viewBox=\"0 0 100 100\" aria-hidden=\"true\"><circle cx=\"50\" cy=\"50\" r=\"48\" pathLength=\"100\"/></svg>\n</div>\n<div class=\"message\" role=\"status\" aria-live=\"polite\"><h1 id=\"title\">目を離すと、音が流れる</h1>\n<p id=\"hint\">画面を見ると一時停止。視線を外すと再開。</p></div>\n</section>\n<section class=\"controls\" aria-label=\"音とカメラの操作\">\n<div class=\"tracks\" role=\"group\" aria-label=\"音を選ぶ\">\n<button data-track=\"one\" aria-pressed=\"true\"><svg><use href=\"#music\"/></svg>音楽1</button>\n<button data-track=\"two\" aria-pressed=\"false\"><svg><use href=\"#music\"/></svg>音楽2</button>\n<button data-track=\"wind\" aria-pressed=\"false\"><svg><use href=\"#wind\"/></svg>環境音</button>\n</div>\n<div class=\"transport\"><span id=\"elapsed\">0:00</span><input type=\"range\" id=\"seek\" min=\"0\" step=\"0.1\" value=\"0\" max=\"192.45\" aria-label=\"再生位置\"><span id=\"length\">3:12</span></div>\n<div class=\"actions\"><button id=\"start\"><svg><use href=\"#camera\"/></svg><span>内カメラで始める</span></button>\n<button id=\"center\" hidden>視線を合わせ直す</button></div>\n<p class=\"privacy\"><svg><use href=\"#lock\"/></svg>映像は端末内で処理し、保存・送信しません</p>\n</section>\n</div>\n<noscript>JavaScriptを有効にしてください。</noscript>\n<button id=\"dismiss\">デモに戻る</button></main>\n<dialog id=\"sheet\" aria-labelledby=\"sheet-title\">\n<header><h2 id=\"sheet-title\">設定と使い方</h2><button class=\"icon\" id=\"close\" aria-label=\"閉じる\"><svg><use href=\"#cross\"/></svg></button></header>\n<p>スマホを顔から30〜50cmほど離して立てます。顔に光が当たる場所で、最初に中央の点を見てください。</p>\n<p>画面の外を約1秒見ると再生し、画面に視線を戻すと一時停止します。</p>\n<h3>画面を見ていると判定する範囲</h3>\n<div class=\"senses\" role=\"group\" aria-label=\"一時停止する範囲\"><button data-sense=\"low\">広め</button><button data-sense=\"normal\" aria-pressed=\"true\">標準</button><button data-sense=\"high\">狭め</button></div>\n<p>画面を見ても止まらないときは「広め」、目を離しても再生しないときは「狭め」を選んでください。</p>\n<label class=\"toggle\">顔を見失ったときも再生<input type=\"checkbox\" id=\"playMissing\"></label>\n<p>オフのときは、顔を大きくそらした直後を除き、顔を検出できない間は音を止めます。</p>\n<label class=\"toggle\">判定中もカメラ映像を表示<input type=\"checkbox\" id=\"preview\"></label>\n<p>このタブを開いたまま使います。アプリを切り替えたり画面をロックしたりすると、判定と再生は終了します。認識は推定のため、眼鏡の反射や暗さでも変わります。</p>\n<p>うまく起動しないときは、SafariかChromeでページを開き、カメラへのアクセスを許可してください。</p>\n<button id=\"done\">戻る</button>\n</dialog>\n</div>"
let autoClose=false
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
function measure(points,w,h){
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
class Gaze{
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
const $=id=>ui.getElementById(id)
const body=ui.querySelector('.player'),video=$('lens'),start=$('start'),seek=$('seek')
const options=[...ui.querySelectorAll('[data-track]')]
const tracks={
 one:{file:'01.mp3',length:192.447,pos:0},
 two:{file:'02.mp3',length:175.973,pos:0},
 wind:{file:'wind.mp3',length:13.13,pos:0}
}
let selected='one',context,voice,modelPromise,active,sense='normal'
const current=()=>tracks[selected]
const clock=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0')
function pos(){
 const song=current()
 return voice?(context.currentTime-voice.anchor)%song.length:song.pos
}
function paint(){
 const song=current(),p=pos(),percent=p/song.length*100
 seek.max=song.length;seek.value=p
 seek.style.setProperty('--fill',percent+'%')
 $('elapsed').textContent=clock(p);$('length').textContent=clock(song.length)
 if(body.dataset.mode!=='calibrate')$('scene').style.setProperty('--arc',String(percent))
}
function pause(){
 if(!voice)return
 const t=context.currentTime,g=voice.gain.gain
 current().pos=pos()
 g.cancelScheduledValues(t);g.setValueAtTime(g.value,t);g.linearRampToValueAtTime(0,t+.055)
 voice.src.stop(t+.06);voice=null;paint()
}
function play(){
 if(voice||!active?.away||!current().buffer)return
 const t=context.currentTime,song=current(),src=context.createBufferSource(),gain=context.createGain()
 src.buffer=song.buffer;src.loop=true;src.connect(gain);gain.connect(context.destination)
 gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(1,t+.09)
 src.start(t,song.pos);voice={src,gain,anchor:t-song.pos}
}
async function prepare(song){
 if(song.buffer)return
 if(!song.loading)song.loading=(async()=>{
  const r=await audioFile(song.file)
  if(!r.ok)throw Error('sound')
  song.buffer=await context.decodeAudioData(await r.arrayBuffer())
  song.length=song.buffer.duration;song.pos%=song.length
 })().finally(()=>song.loading=null)
 await song.loading
}
function show(mode,title,hint){
 if(body.dataset.mode!==mode){body.dataset.mode=mode;sync(mode)}
 if($('title').textContent!==title)$('title').textContent=title
 if($('hint').textContent!==hint)$('hint').textContent=hint
}
function drawState(run){
 if(!run.gaze?.base)return
 if(!current().buffer)return show('wait','音を読み込み中','読み込みが終わると視線に合わせて再生します。')
 if(run.missing)show(run.away?'playing':'paused',run.away?'再生中':'一時停止中','顔を検出できません。明るさや角度を確認してください。')
 else if(run.away)show('playing','再生中','画面を見ると、音が止まります。')
 else show('paused','一時停止中','画面から目を離すと、音が流れます。')
}
function select(group,key,chosen){
 for(const el of group)el.setAttribute('aria-pressed',String(el.dataset[key]===chosen))
}
for(const el of options)el.onclick=async()=>{
 if(selected===el.dataset.track)return
 pause();selected=el.dataset.track;select(options,'track',selected);paint()
 const run=active,song=current()
 if(!run)return
 drawState(run)
 try{await prepare(song)
  if(active===run&&song===current()){play();paint();drawState(run)}
 }catch{if(active===run&&song===current())end('音を読み込めません','通信環境を確認し、もう一度お試しください。')}
}
seek.oninput=()=>{
 const desired=Number(seek.value)
 pause();current().pos=desired%current().length;play();paint()
}
setInterval(()=>{if(voice)paint()},240)
const senses=ui.querySelectorAll('[data-sense]')
try{
 const saved=localStorage.getItem('soto.range')
 if([...senses].some(el=>el.dataset.sense===saved))sense=saved
 $('playMissing').checked=localStorage.getItem('soto.playMissing')==='true'
}catch{}
select(senses,'sense',sense)
for(const el of senses)el.onclick=()=>{
 sense=el.dataset.sense;select(senses,'sense',sense)
 try{localStorage.setItem('soto.range',sense)}catch{}
}
$('playMissing').onchange=()=>{try{localStorage.setItem('soto.playMissing',String($('playMissing').checked))}catch{}}
$('settings').onclick=()=>$('sheet').showModal()
$('done').onclick=$('close').onclick=()=>$('sheet').close()
function preview(){body.classList.toggle('preview',!!active?.gaze&&$('preview').checked)}
$('preview').onchange=preview
async function loadModel(){
 const {FaceLandmarker,files,model}=await vision()
 return FaceLandmarker.createFromOptions(files,{
  baseOptions:{...model,delegate:'CPU'},
  runningMode:'VIDEO',numFaces:1,minFaceDetectionConfidence:.53,minFacePresenceConfidence:.53,minTrackingConfidence:.5
 })
}
function calibrate(){
 if(!active?.model)return
 autoClose=true
 pause();active.away=false;active.gaze=new Gaze()
 $('center').hidden=true;preview()
 show('calibrate','中央の点を見てください','顔全体を円に入れてください')
 $('scene').style.setProperty('--arc','0')
}
$('center').onclick=calibrate
function frame(run){
 if(active!==run)return
 const time=performance.now()
 try{
  if(video.readyState>=2&&video.currentTime!==run.last){
   run.last=video.currentTime;run.fresh=time
   const result=run.model.detectForVideo(video,time)
   const data=run.gaze.step(measure(result.faceLandmarks[0],video.videoWidth,video.videoHeight),time,sense,$('playMissing').checked)
   if(data.guide){
    show('calibrate','中央の点を見てください',data.guide)
    $('scene').style.setProperty('--arc',String(data.progress*100))
   }else{
    run.away=data.away;run.missing=data.missing
    $('center').hidden=false
    if(run.away)play();else pause()
    drawState(run);if(!voice)paint()
   }
  }else if(time-run.fresh>5500)return end('カメラが停止しました','もう一度開始してください。')
  run.timer=setTimeout(()=>frame(run),Math.max(36,100-(performance.now()-time)))
 }catch(error){console.error(error);end('認識を開始できません','SafariかChromeの最新版で開いてください。')}
}
function stopStream(stream){stream?.getTracks().forEach(track=>track.stop())}
function end(title='目を離すと、音が流れる',hint='画面を見ると一時停止。視線を外すと再開。'){
 const run=active;active=null
 pause();clearTimeout(run?.timer);clearTimeout(run?.timeout)
 stopStream(run?.stream);video.srcObject=null;run?.lock?.release().catch(()=>{})
 body.classList.remove('live');preview();$('center').hidden=true
 $('power').textContent='カメラ オフ'
 start.lastElementChild.textContent='内カメラで始める'
 start.querySelector('use').setAttribute('href','#camera')
 show('idle',title,hint);paint()
}
async function begin(){
 if(active)return end()
 autoClose=true
 if(!navigator.mediaDevices?.getUserMedia)return end('カメラが使えません','SafariかChromeでこのページを開いてください。')
 const run=active={away:false}
 start.lastElementChild.textContent='キャンセル'
 start.querySelector('use').setAttribute('href','#cross')
 show('wait','カメラの許可を待っています','内カメラの使用を許可してください。')
 let phase='audio'
 try{
  const Audio=window.AudioContext||window.webkitAudioContext
  context??=new Audio()
  const awake=context.resume()
  const media=navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'user'},width:{ideal:640},height:{ideal:480},frameRate:{ideal:15,max:24}}})
  media.then(s=>{if(active!==run)stopStream(s);else run.stream=s},()=>{})
  phase='camera'
  const [stream]=await Promise.all([media,awake])
  if(active!==run)return
  const track=stream.getVideoTracks()[0]
  if(track.getSettings?.().facingMode==='environment')return end('内カメラが使えません','ブラウザのカメラ設定を確認してください。')
  track.onended=()=>{if(active===run)end('カメラが停止しました','もう一度開始してください。')}
  body.classList.add('live');$('power').textContent='カメラ オン'
  video.muted=true;video.srcObject=stream
  show('wait','準備しています','初回は認識モデルと音を読み込みます。')
  run.timeout=setTimeout(()=>{if(active===run)end('読み込みに時間がかかっています','通信環境を確認し、もう一度お試しください。')},75000)
  phase='model'
  modelPromise??=loadModel().catch(e=>{modelPromise=null;throw e})
  const [model]=await Promise.all([modelPromise,video.play(),prepare(current())])
  if(active!==run)return
  if(context.state!=='running')throw Error('audio')
  clearTimeout(run.timeout)
  run.model=model;run.fresh=performance.now()
  start.lastElementChild.textContent='終了'
  if(navigator.wakeLock)navigator.wakeLock.request('screen').then(lock=>{if(active===run)run.lock=lock;else lock.release()}).catch(()=>{})
  calibrate();frame(run)
 }catch(error){
  if(active!==run)return
  console.error(error)
  if(phase==='camera')end('カメラが使えません','SafariかChromeで開き、カメラの使用を許可してください。')
  else if(phase==='audio'||error.message==='audio')end('音を開始できません','SafariかChromeで開き直してください。')
  else end('準備できませんでした','通信環境を確認し、SafariかChromeで再度お試しください。')
 }
}
start.onclick=begin
function hide(){if(active)end('カメラと音を終了しました','使うときはもう一度開始してください。')}
document.addEventListener('visibilitychange',()=>{if(document.hidden)hide()})
window.addEventListener('pagehide',hide)
window.addEventListener('orientationchange',calibrate)
paint()

function sync(mode){
 const button=document.querySelector('.soto')
 if(!button)return
 button.toggleAttribute('data-live',!!active)
 button.querySelector('span').textContent=({wait:'準備中',calibrate:'視線調整中',paused:'BGM 停止中',playing:'BGM 再生中'})[mode]||'視線BGM'
 if(autoClose&&(mode==='paused'||mode==='playing')){
  autoClose=false
  if(panel.open&&!$('sheet').open)panel.close()
  toast('視線BGMを開始しました。目を離すと再生します。')
 }
}
window.syncSoto=()=>sync(body.dataset.mode)
window.stopSoto=()=>{if(active)end()}
document.addEventListener('click',e=>{if(e.target.closest('.soto'))panel.showModal()})
$('dismiss').onclick=()=>panel.close()
panel.addEventListener('close',()=>{if(active&&!active.gaze?.base)end()})

})();
draw();
