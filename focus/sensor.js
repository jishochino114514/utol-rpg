// クラシックWorkerのまま読み込み、同梱WASMローダーの importScripts に対応する。
;(async()=>{
  const {detector}=await import('./vision.mjs?v=4')
  const model=await detector()
  self.onmessage=({data:{image,t}})=>{
    try {self.postMessage({point:model.read(image,t)})}
    catch {self.postMessage({error:true})}
    finally {image.close()}
  }
  self.postMessage({ready:true})
})().catch(()=>self.postMessage({error:true}))
