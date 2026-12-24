import {HandLandmarker} from '@mediapipe/tasks-vision';
let tracker=null,clock=0,activeDelegate='CPU',wasmJs=null,wasmBin=null,modelBytes=null;
let flipCanvas=null,flipCtx=null;

async function initTracker(delegate){
 const jsUrl=URL.createObjectURL(new Blob([wasmJs],{type:'text/javascript'}));
 const wasmUrl=URL.createObjectURL(new Blob([wasmBin],{type:'application/wasm'}));
 try{
   const t=await HandLandmarker.createFromOptions(
     {wasmLoaderPath:jsUrl,wasmBinaryPath:wasmUrl},
     {
       baseOptions:{
         modelAssetBuffer:modelBytes.slice(0), // clone so mid-session CPU fallback stays intact
         delegate
       },
       runningMode:'VIDEO',
       numHands:2,
       minHandDetectionConfidence:.5,
       minHandPresenceConfidence:.5,
       minTrackingConfidence:.5
     }
   );
   activeDelegate=delegate;
   return t;
 }finally{
   URL.revokeObjectURL(jsUrl);
   URL.revokeObjectURL(wasmUrl);
 }
}

self.onmessage=async({data})=>{
 const frame=data.frame;
 let flipped=null;
 try{
   if(data.assets){
     const unpack=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
     wasmJs=unpack(data.assets[0]);
     wasmBin=unpack(data.assets[1]);
     modelBytes=unpack(data.assets[2]);
     clock=0;
     // Prefer GPU delegate off the main thread; fall back cleanly to CPU if unavailable.
     if(typeof OffscreenCanvas!=='undefined'){
       try{tracker=await initTracker('GPU')}catch{tracker=null}
     }
     if(!tracker)tracker=await initTracker('CPU');
     if(activeDelegate==='CPU'){wasmJs=wasmBin=modelBytes=null}
     self.postMessage({ready:true,delegate:activeDelegate});
     return;
   }
   if(!tracker||!frame)return;
   let input=frame,upright=false;
   // Perform 180° upright rotation off the main thread when flipY is active.
   if(data.flipY&&typeof OffscreenCanvas!=='undefined'){
     const fw=frame.width||640,fh=frame.height||360;
     if(!flipCanvas||flipCanvas.width!==fw||flipCanvas.height!==fh){
       flipCanvas=new OffscreenCanvas(fw,fh);
       flipCtx=flipCanvas.getContext('2d');
     }
     if(flipCtx){
       flipCtx.setTransform(data.flipX?-1:1,0,0,-1,data.flipX?fw:0,fh);
       flipCtx.drawImage(frame,0,0,fw,fh);
       flipped=flipCanvas.transferToImageBitmap();
       input=flipped;
       upright=true;
     }
   }
   const ts=Math.max(clock+1,Math.round(data.time));
   clock=ts;
   let out;
   try{
     out=tracker.detectForVideo(input,ts);
   }catch(err){
     if(activeDelegate!=='GPU'||!modelBytes)throw err;
     try{tracker.close()}catch{}
     tracker=await initTracker('CPU');
     wasmJs=wasmBin=modelBytes=null;
     out=tracker.detectForVideo(input,ts);
   }
   const sides=(out.handedness||[]).map(h=>h?.[0]?.categoryName||'');
   self.postMessage({
     time:data.time,
     points:out.landmarks||[],
     world:out.worldLandmarks||[],
     sides,
     delegate:activeDelegate,
     upright
   });
 }catch(err){
   self.postMessage({error:String(err)});
 }finally{
   flipped?.close?.();
   frame?.close?.();
 }
};
