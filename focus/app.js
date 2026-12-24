import './art.js'
import {Gaze,measure} from './gaze.mjs?v=2'
const $=id=>document.getElementById(id)
const body=document.body,video=$('lens'),start=$('start'),seek=$('seek')
const options=[...document.querySelectorAll('[data-track]')]
const tracks={
 one:{file:'01.mp3',length:192.447,pos:0},
 wind:{file:'wind.mp3',length:13.13,pos:0}
}
const second=options[1]
if(second.dataset.file){
 tracks.two={file:second.dataset.file,length:Number(second.dataset.seconds),pos:0}
 second.disabled=false;second.title='';second.querySelector('small').remove()
 second.prepend(options[0].querySelector('svg').cloneNode(true))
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
  const r=await fetch('./sound/'+song.file)
  if(!r.ok)throw Error('sound')
  song.buffer=await context.decodeAudioData(await r.arrayBuffer())
  song.length=song.buffer.duration;song.pos%=song.length
 })().finally(()=>song.loading=null)
 await song.loading
}
function show(mode,title,hint){
 if(body.dataset.mode!==mode)body.dataset.mode=mode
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
const senses=document.querySelectorAll('[data-sense]')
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
 const {FaceLandmarker,FilesetResolver}=await import('./lib/vision_bundle.mjs')
 const files=await FilesetResolver.forVisionTasks(new URL('./lib',document.baseURI).href)
 return FaceLandmarker.createFromOptions(files,{
  baseOptions:{modelAssetPath:new URL('./lib/face.task',document.baseURI).href,delegate:'CPU'},
  runningMode:'VIDEO',numFaces:1,minFaceDetectionConfidence:.53,minFacePresenceConfidence:.53,minTrackingConfidence:.5
 })
}
function calibrate(){
 if(!active?.model)return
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
