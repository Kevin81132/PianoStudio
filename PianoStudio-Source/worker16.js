import {HandLandmarker} from '@mediapipe/tasks-vision';
let tracker,clock=0,activeDelegate='CPU',assetsCache=null;

async function buildTracker(assets,delegate){
 const unpack=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
 const [js,wasm]=['text/javascript','application/wasm'].map((type,i)=>URL.createObjectURL(new Blob([unpack(assets[i])],{type})));
 try{
   const t=await HandLandmarker.createFromOptions(
     {wasmLoaderPath:js,wasmBinaryPath:wasm},
     {
       baseOptions:{modelAssetBuffer:unpack(assets[2]),delegate},
       numHands:2,
       runningMode:'VIDEO',
       minTrackingConfidence:.6,
       minHandPresenceConfidence:.55,
       minHandDetectionConfidence:.6
     }
   );
   activeDelegate=delegate;
   return t;
 }finally{URL.revokeObjectURL(js);URL.revokeObjectURL(wasm)}
}

self.onmessage=async({data})=>{
 try{
  if(data.assets){
    assetsCache=data.assets;
    // Prefer GPU delegate for smooth 30-60 FPS tracking; fall back seamlessly to CPU.
    if(typeof OffscreenCanvas!=='undefined'){
      try{tracker=await buildTracker(assetsCache,'GPU')}catch{tracker=null}
    }
    if(!tracker)tracker=await buildTracker(assetsCache,'CPU');
    if(activeDelegate==='CPU')assetsCache=null;
    self.postMessage({ready:true,delegate:activeDelegate});
  }else{
    let out;
    try{
      out=tracker.detectForVideo(data.frame,clock=Math.max(clock+1,Math.round(data.time)));
      assetsCache=null;
    }catch(err){
      if(activeDelegate==='GPU'&&assetsCache){
        try{tracker?.close?.()}catch{}
        tracker=await buildTracker(assetsCache,'CPU');
        assetsCache=null;
        out=tracker.detectForVideo(data.frame,clock=Math.max(clock+1,Math.round(data.time)));
      }else throw err;
    }
    const sides=(out.handedness||[]).map(h=>h?.[0]?.categoryName||'');
    self.postMessage({
      time:data.time,
      points:out.landmarks||[],
      world:out.worldLandmarks||[],
      sides,
      delegate:activeDelegate
    });
  }
 }catch(err){self.postMessage({error:String(err)})}finally{data.frame?.close()}
};
