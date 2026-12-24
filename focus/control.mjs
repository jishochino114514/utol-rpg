import { Gaze, middle } from './gaze.mjs?v=5'
import { openSensor, observeVideo } from './vision.mjs?v=5'

export function startPlayer(ui=document,changed=()=>{}) {
  const $=id=>ui.getElementById(id)
  const body=ui===document?document.body:ui.querySelector('.player')
  const video=$('lens'),start=$('start'),seek=$('seek'),sheet=$('sheet'),align=$('align')
  const options=ui.querySelectorAll('[data-track]'),senses=ui.querySelectorAll('[data-sense]')
  const tracks={
    one:{file:'01.mp3',length:192.447,pos:0},
    two:{file:'02.mp3',length:175.973,pos:0},
    wind:{file:'wind.mp3',length:13.13,pos:0}
  }
  const phone=matchMedia('(pointer:coarse)').matches||Math.min(innerWidth,innerHeight)<=520
  const current=()=>tracks[selected]
  const clock=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0')
  let selected='one',context,voice,active,sense='normal'
  const position=()=>voice?(context.currentTime-voice.anchor)%current().length:current().pos
  function paint(){
    const p=position(),ratio=p/current().length
    seek.max=current().length;seek.value=p
    seek.style.setProperty('--fill',ratio*100+'%')
    $('elapsed').textContent=clock(p);$('length').textContent=clock(current().length)
    if(body.dataset.mode!=='calibrate')$('scene').style.setProperty('--arc',String(ratio*100))
  }
  function pause(){
    if(!voice)return
    const t=context.currentTime,g=voice.gain.gain
    current().pos=position()
    if(g.cancelAndHoldAtTime)g.cancelAndHoldAtTime(t)
    else {const v=g.value;g.cancelScheduledValues(t);g.setValueAtTime(v,t)}
    g.linearRampToValueAtTime(0,t+.012)
    voice.src.stop(t+.014)
    voice=null;paint()
  }
  function play(){
    if(voice||!active?.away||!current().buffer||document.hidden||active.aligning||active.stale)return
    const t=context.currentTime,song=current(),src=context.createBufferSource(),gain=context.createGain()
    src.buffer=song.buffer;src.loop=true;src.connect(gain);gain.connect(context.destination)
    gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(1,t+.023)
    src.onended=()=>{src.disconnect();gain.disconnect()}
    src.start(t,song.pos);voice={src,gain,anchor:t-song.pos}
  }
  async function prepare(song){
    if(song.buffer)return
    song.loading??=(async()=>{
      const r=await fetch(new URL('./sound/'+song.file,import.meta.url))
      if(!r.ok)throw Error('sound')
      const decoded=await context.decodeAudioData(await r.arrayBuffer())
      if(phone && song!==current())return
      song.buffer=decoded;song.length=decoded.duration;song.pos%=song.length
      if(phone && song!==tracks.wind) {
        for(const x of [tracks.one,tracks.two]) if(x!==song)x.buffer=null
      }
    })().finally(()=>song.loading=null)
    await song.loading
  }
  function show(mode,title,hint){
    if(body.dataset.mode!==mode){
      body.dataset.mode=mode
      changed(mode,!!active)
    }
    if($('title').textContent!==title)$('title').textContent=title
    if($('hint').textContent!==hint)$('hint').textContent=hint
  }
  function state(run){
    if(!run.gaze?.base||run.aligning)return
    if(run.stale)return show('paused','一時停止中','カメラの映像を待っています。')
    if(!current().buffer)return show('wait','音を読み込み中','読み込みが終わると視線に合わせて再生します。')
    if(run.missing)return show(run.away?'playing':'paused',run.away?'再生中':'一時停止中','顔を検出できません。'+(run.away?'画面に戻ると止まります。':'明るさや角度を確認してください。'))
    if(run.away)show('playing','再生中','画面を見ると、音が止まります。')
    else show('paused','一時停止中','画面から目を離すと、音が流れます。')
  }
  function select(group,key,value){
    for(const button of group)button.setAttribute('aria-pressed',String(button.dataset[key]===value))
  }
  for(const el of options)el.onclick=async()=>{
    if(selected===el.dataset.track)return
    pause();selected=el.dataset.track;select(options,'track',selected);paint()
    const run=active,song=current()
    if(!run||!context)return
    state(run)
    try{
      await prepare(song)
      if(active===run&&song===current()){play();paint();state(run)}
    }catch{if(active===run&&song===current())end('音を読み込めません','通信環境を確認してもう一度お試しください。')}
  }
  seek.oninput=()=>{
    const desired=Number(seek.value)
    pause();current().pos=desired%current().length;play();paint()
  }
  setInterval(()=>{if(voice)paint()},240)
  $('playMissing').checked=phone
  try{
    const saved=localStorage.getItem('soto.range')
    if([...senses].some(el=>el.dataset.sense===saved))sense=saved
    const missing=localStorage.getItem('soto.playMissing')
    if(missing!==null)$('playMissing').checked=missing==='true'
  }catch{}
  select(senses,'sense',sense)
  for(const el of senses)el.onclick=()=>{
    sense=el.dataset.sense;select(senses,'sense',sense)
    try{localStorage.setItem('soto.range',sense)}catch{}
  }
  $('playMissing').onchange=()=>{
    try{localStorage.setItem('soto.playMissing',String($('playMissing').checked))}catch{}
  }
  $('settings').onclick=()=>sheet.showModal()
  $('done').onclick=$('close').onclick=()=>sheet.close()
  function preview(){body.classList.toggle('preview',!!active?.gaze&&$('preview').checked)}
  $('preview').onchange=preview
  function calibrated(on){
    $('center').hidden=!on
    $('tune').hidden=!on
    $('tipAlign').hidden=!on
  }
  function calibrate(){
    if(!active?.sensor)return
    cancelAlign()
    pause();active.away=false;active.gaze=new Gaze({phone})
    calibrated(false);preview();$('tune').textContent='画面の端まで合わせる'
    show('calibrate','中央の点を見てください','顔全体を円に入れてください')
    $('scene').style.setProperty('--arc','0')
  }
  $('center').onclick=calibrate
  const targets=[[50,50],[9,11],[91,11],[91,89],[9,89]]
  function nextPoint(run){
    const a=run.aligning
    const [x,y]=targets[a.points.length]
    $('target').style.left=x+'%';$('target').style.top=y+'%'
    $('target').style.setProperty('--amount','0deg')
    $('counter').textContent=(a.points.length+1)+' / 5'
    $('instruction').textContent='光る点を目で追ってください'
    a.start=performance.now();a.samples=[]
  }
  function cancelAlign(){
    if(active)active.aligning=null
    if(align.open)align.close()
  }
  $('cancelAlign').onclick=cancelAlign
  align.addEventListener('cancel',cancelAlign)
  $('tipAlign').onclick=()=>$('tune').click()
  $('tune').onclick=()=>{
    if(!active?.gaze?.base)return
    if(sheet.open)sheet.close()
    pause();active.away=false
    active.aligning={points:[]};align.showModal();nextPoint(active)
  }
  function collect(run,p,t){
    const a=run.aligning
    const time=t-a.start
    if(time<680)return
    if(time>6500){
      cancelAlign()
      show('paused','一時停止中','調整できませんでした。明るい場所でもう一度お試しください。')
      run.explainUntil=t+2400
      return
    }
    if(!p||p[4]<Math.max(.055,run.gaze.base[4]*.40)){
      $('instruction').textContent='両目が映る位置で点を見てください'
      return
    }
    a.samples.push(p)
    const progress=Math.min(1,a.samples.length/5,(time-680)/380)
    $('target').style.setProperty('--amount',progress*360+'deg')
    if(progress<1)return
    a.points.push(middle(a.samples))
    if(a.points.length<targets.length)return nextPoint(run)
    const custom=new Gaze({phone})
    custom.base=a.points[0]
    const ok=custom.fit(a.points.slice(1))
    if(ok)run.gaze=custom
    cancelAlign()
    run.explainUntil=t+1450
    show('paused','一時停止中',ok?'画面の範囲を合わせました。':'視線の差が小さいため、前の設定を使います。')
    $('tune').textContent=ok?'5点調整をやり直す':'画面の端まで合わせる'
  }
  function sample(run,p,t,cost){
    if(run!==active)return
    run.stale=false
    if(run.aligning)return collect(run,p,t)
    const data=run.gaze.step(p,t,sense,$('playMissing').checked)
    if(data.guide){
      show('calibrate','中央の点を見てください',data.guide)
      $('scene').style.setProperty('--arc',String(data.progress*100))
      return
    }
    if($('center').hidden){calibrated(true);paint()}
    run.away=data.away;run.missing=data.missing
    if(run.away)play();else pause()
    if(!run.explainUntil || t>run.explainUntil || run.away)state(run)
    if(!run.statsAt||t-run.statsAt>900){
      run.statsAt=t
      body.dataset.impl=run.sensor.impl
      body.dataset.timing=String(Math.round(cost))
      $('quality').textContent=run.gaze.edges?'5点調整済み':'中央で調整済み'
    }
  }
  function stopStream(stream){stream?.getTracks().forEach(track=>track.stop())}
  function end(title='目を離すと、音が流れる',hint='画面を見ると一時停止。視線を外すと再開。'){
    const run=active
    active=null;pause();cancelAlign();clearTimeout(run?.timeout)
    run?.controller.abort()
    stopStream(run?.stream);video.srcObject=null;run?.lock?.release().catch(()=>{})
    body.classList.remove('live');preview();calibrated(false)
    $('power').textContent='カメラ オフ'
    $('quality').textContent='カメラを始めると5点調整ができます'
    start.lastElementChild.textContent='内カメラで始める'
    start.querySelector('use').setAttribute('href','#camera')
    show('idle',title,hint);paint()
  }
  async function begin(){
    if(active)return end()
    if(!navigator.mediaDevices?.getUserMedia)return end('カメラが使えません','SafariかChromeでページを開いてください。')
    const run=active={away:false,controller:new AbortController()}
    start.lastElementChild.textContent='キャンセル'
    start.querySelector('use').setAttribute('href','#cross')
    show('wait','カメラの許可を待っています','内カメラの使用を許可してください。')
    let phase='audio'
    try{
      const Audio=window.AudioContext||window.webkitAudioContext
      context??=new Audio({latencyHint:'interactive'})
      const awake=context.resume()
      phase='camera'
      const media=navigator.mediaDevices.getUserMedia({audio:false,video:{
        facingMode:{ideal:'user'},width:{ideal:640},height:{ideal:480},frameRate:{ideal:30,max:30}
      }})
      media.then(s=>{if(active!==run)stopStream(s);else run.stream=s},()=>{})
      const [stream]=await Promise.all([media,awake])
      if(active!==run)return
      const track=stream.getVideoTracks()[0]
      if(track.getSettings?.().facingMode==='environment')return end('内カメラが使えません','ブラウザのカメラ設定を確認してください。')
      track.onended=()=>{if(active===run)end('カメラが停止しました','もう一度開始してください。')}
      body.classList.add('live');$('power').textContent='カメラ オン'
      video.muted=true;video.srcObject=stream
      show('wait','準備しています','認識モデルと音を読み込みます。')
      run.timeout=setTimeout(()=>{if(active===run)end('読み込みに時間がかかっています','接続を確認してお試しください。')},75000)
      phase='model'
      const [sensor]=await Promise.all([openSensor(run.controller.signal),video.play(),prepare(current())])
      if(active!==run)return
      if(context.state!=='running')throw Error('audio')
      clearTimeout(run.timeout)
      run.sensor=sensor;body.dataset.impl=sensor.impl
      start.lastElementChild.textContent='終了'
      if(navigator.wakeLock)navigator.wakeLock.request('screen').then(lock=>{if(active===run)run.lock=lock;else lock.release()}).catch(()=>{})
      calibrate()
      observeVideo(video,sensor,run.controller.signal,(p,t,cost)=>sample(run,p,t,cost),reason=>{
        if(run!==active)return
        if(reason==='stale'){
          pause();run.away=false;run.stale=true
          run.gaze.away=false;run.gaze.pending=null;state(run)
        }else end('カメラの映像を取得できません','もう一度開始してください。')
      })
    }catch(e){
      if(active!==run)return
      if(phase==='camera')end('カメラが使えません','ブラウザのカメラ設定を確認してください。')
      else if(phase==='audio'||e.message==='audio')end('音を開始できません','ページを開き直してください。')
      else end('準備できませんでした','通信環境とカメラの状態を確認してください。')
    }
  }
  start.onclick=begin
  function hide(){if(active)end('カメラと音を終了しました','使うときはもう一度開始してください。')}
  document.addEventListener('visibilitychange',()=>{if(document.hidden)hide()})
  window.addEventListener('pagehide',hide)
  window.addEventListener('orientationchange',calibrate)
  paint()
  return {stop:hide,preparing:()=>active&&!active.gaze?.base}
}
