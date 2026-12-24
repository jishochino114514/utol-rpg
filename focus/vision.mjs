import { measure } from './gaze.mjs?v=4'

// モデルとWASMは同一配信先から読み込む。カメラ画像をネットワークに渡さない。
export async function detector() {
  const { FaceLandmarker, FilesetResolver }=await import('./lib/vision_bundle.mjs')
  const files=await FilesetResolver.forVisionTasks(new URL('./lib',import.meta.url).href)
  const model=await FaceLandmarker.createFromOptions(files,{
    baseOptions:{modelAssetPath:new URL('./lib/face.task',import.meta.url).href,delegate:'CPU'},
    runningMode:'VIDEO',numFaces:1,minFaceDetectionConfidence:.49,minFacePresenceConfidence:.48,minTrackingConfidence:.5
  })
  return {
    read(image,t) {
      const result=model.detectForVideo(image,t)
      return measure(result.faceLandmarks[0],image.videoWidth||image.width,image.videoHeight||image.height)
    },
    close(){model.close()}
  }
}

function workerPipe() {
  const worker=new Worker(new URL('./sensor.js?v=4',import.meta.url))
  let receive,fail,closed=false
  const ready=new Promise((resolve,reject)=>{receive=resolve;fail=reject})
  const watchdog=setTimeout(()=>fail?.(Error('worker timeout')),12000)
  worker.onmessage=({data})=>{
    clearTimeout(watchdog)
    if (data.error) fail?.(Error('worker inference'))
    else receive?.(data.point)
    receive=fail=null
  }
  worker.onerror=e=>{e.preventDefault();fail?.(Error('worker unsupported'))}
  return {
    ready,
    async read(video,t) {
      const image=await createImageBitmap(video)
      if (closed) {image.close();return null}
      return new Promise((resolve,reject)=>{
        receive=resolve;fail=reject
        try {worker.postMessage({image,t},[image])}
        catch (e) {image.close();reject(e)}
      })
    },
    close() {
      closed=true;clearTimeout(watchdog);worker.terminate()
      fail?.(Error('closed'));receive=fail=null
    }
  }
}

// WebKitなどでWorker内の推定を利用できない場合も、同じ検出器を直接実行する。
export async function openSensor(signal) {
  let pipe
  const close=()=>pipe?.close()
  signal.addEventListener('abort',close,{once:true})
  async function direct() {
    if (signal.aborted) throw Error('closed')
    pipe=await detector()
    if (signal.aborted) {close();throw Error('closed')}
    return {impl:'direct',read:(video,t)=>pipe.read(video,t)}
  }
  if (typeof Worker!=='function'||typeof OffscreenCanvas!=='function'||typeof createImageBitmap!=='function') return direct()
  try {
    pipe=workerPipe()
    await pipe.ready
    const reader={
      impl:'worker',
      async read(video,t) {
        try {return await pipe.read(video,t)}
        catch(e) {
          if (signal.aborted || reader.impl!=='worker')throw e
          close()
          const local=await direct()
          reader.impl=local.impl
          return local.read(video,performance.now())
        }
      }
    }
    return reader
  } catch {
    close()
    return direct()
  }
}

// 描画が重くても古いフレームを溜めない。推定は最大1枚、次は最新のフレームを使う。
export function observeVideo(video,sensor,signal,receive,problem) {
  let busy=false,callback,timer,lastMedia=-1,lastCount=-1,lastFresh=performance.now(),lastCallback=0,stale=false,issue=false,previous=-1
  function stop() {
    if (callback!==undefined) video.cancelVideoFrameCallback?.(callback)
    clearInterval(timer)
  }
  signal.addEventListener('abort',stop,{once:true})
  async function process(time) {
    if (busy||signal.aborted||issue||video.readyState<2||time-previous<23) return
    busy=true;previous=time
    try {
      const point=await sensor.read(video,time)
      if (signal.aborted || issue || performance.now()-time>380) return
      lastFresh=performance.now();stale=false
      receive(point,time,lastFresh-time)
    } catch (e) {
      if (!signal.aborted) { issue=true;stop();problem(e) }
    } finally {busy=false}
  }
  function frame(now,meta) {
    if (signal.aborted || issue) return
    callback=video.requestVideoFrameCallback(frame)
    lastCallback=performance.now()
    if (meta.mediaTime===lastMedia) return
    lastMedia=meta.mediaTime
    lastCount=video.getVideoPlaybackQuality?.().totalVideoFrames||0
    process(lastCallback)
  }
  if (video.requestVideoFrameCallback) callback=video.requestVideoFrameCallback(frame)
  timer=setInterval(()=>{
    if (signal.aborted || issue) return
    const t=performance.now()
    // 画面に動画を描かないブラウザではコールバックが来ない場合がある。
    if (!callback || t-lastCallback>125) {
      const count=video.getVideoPlaybackQuality?.().totalVideoFrames||0
      if ((count ? count!==lastCount : video.currentTime!==lastMedia) && !video.paused) {
        lastCount=count;lastMedia=video.currentTime
        process(t)
      }
    }
    if (t-lastFresh>420 && !stale) { stale=true;problem('stale') }
    if (t-lastFresh>5500) { issue=true;stop();problem('stopped') }
  },33)
}
