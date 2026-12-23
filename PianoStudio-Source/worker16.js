import {HandLandmarker} from '@mediapipe/tasks-vision';
let tracker,clock=0;
self.onmessage=async({data})=>{
 try{
  if(data.assets){
    const unpack=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
    const [js,wasm]=['text/javascript','application/wasm'].map((type,i)=>URL.createObjectURL(new Blob([unpack(data.assets[i])],{type})));
    try{
      tracker=await HandLandmarker.createFromOptions({wasmLoaderPath:js,wasmBinaryPath:wasm},{baseOptions:{modelAssetBuffer:unpack(data.assets[2]),delegate:'CPU'},numHands:2,runningMode:'VIDEO',minTrackingConfidence:.5,minHandPresenceConfidence:.5,minHandDetectionConfidence:.52});
    }finally{URL.revokeObjectURL(js);URL.revokeObjectURL(wasm)}
    self.postMessage({ready:true});
  }else{
    const out=tracker.detectForVideo(data.frame,clock=Math.max(clock+1,Math.round(data.time)));
    self.postMessage({time:data.time,points:out.landmarks});
  }
 }catch(err){self.postMessage({error:String(err)})}finally{data.frame?.close()}
}
