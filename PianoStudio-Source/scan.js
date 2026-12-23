(()=>{
const dialog=$('scan'),video=$('preview'),canvas=$('snap'),ctx=canvas.getContext('2d');
const side=()=>+$('side').value, say=s=>$('scanStatus').textContent=s;
let session=0,stream,detector,draft;
const blank=()=>({size:1,palm:1,ratios:[1,1,1,1,1]});
function validate(p){
 if(!Number.isFinite(p?.size)||!Array.isArray(p.ratios)||p.ratios.length!==5||!p.ratios.every(Number.isFinite))throw Error('Invalid hand profile.');
 return {size:clamp(p.size,.9,1.1),palm:Number.isFinite(p.palm)?clamp(p.palm,.90,1.1):1,ratios:p.ratios.map(n=>clamp(n,.84,1.16))};
}
const profiles=[0,1].map(h=>{try{return validate(JSON.parse(localStorage.getItem('hand10-'+h)))}catch{return blank()}});
function stop(){
 session++;stream?.getTracks().forEach(t=>t.stop());stream=null;
 video.srcObject=null;video.hidden=$('capture').hidden=$('stopCam').hidden=true;
 canvas.hidden=true;canvas.width=1;canvas.height=1;
}
function compare(){
 const c=$('compare').getContext('2d');c.clearRect(0,0,900,256);
 if(!handEngine)return;
 handEngine.preview(c,side(),profiles[side()],draft);
 render();
}
function showSize(){compare();$('sizeHand').value=Math.round(draft.size*100);$('sizeOut').textContent=$('sizeHand').value+'%'}
function select(){stop();draft=validate(profiles[side()]);showSize();say(handEngine?'Ready to scan or import a hand.':'3D hands need WebGL 2. Enable hardware acceleration and reopen.')}
$('setupHands').onclick=()=>{if(live){stopFeed();silence()}if(playing)sync(position(),false);select();dialog.showModal()};
$('dismiss').onclick=()=>{stop();dialog.close()};
dialog.onclose=stop;dialog.oncancel=stop;
document.addEventListener('visibilitychange',()=>{if(document.hidden&&dialog.open){stop();say('Camera stopped. Choose Use camera to restart.')}});
window.addEventListener('pagehide',stop);
$('side').onchange=select;
$('stopCam').onclick=select;
$('sizeHand').oninput=e=>{draft.size=+e.target.value/100;showSize()};
$('camera').onclick=async()=>{
 stop();const id=session;
 say('Allow camera access to preview your hand.');$('stopCam').hidden=false;
 try{
   const media=await navigator.mediaDevices.getUserMedia({video:{deviceId:$('device').value?{exact:$('device').value}:undefined,width:{ideal:1280}},audio:false});
   if(id!==session||!dialog.open){media.getTracks().forEach(t=>t.stop());return}
   stream=media;video.srcObject=media;video.hidden=false;await video.play();
   if(id!==session)return;
   $('capture').hidden=false;say('Keep all five fingertips in frame, then capture.');
 }catch{if(id===session){stop();say('Camera unavailable. Allow camera access, use Start.py for localhost, or upload a photo.')}}
};
const bytes=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
async function startDetector(){
 const [js,wasm]=['text/javascript','application/wasm'].map((type,i)=>URL.createObjectURL(new Blob([bytes(scanAssets[i])],{type})));
 try{return await StudioHands.HandLandmarker.createFromOptions({wasmLoaderPath:js,wasmBinaryPath:wasm},{baseOptions:{modelAssetBuffer:bytes(scanAssets[2]),delegate:'CPU'},numHands:2,runningMode:'IMAGE'})}
 finally{URL.revokeObjectURL(js);URL.revokeObjectURL(wasm)}
}
window.getHandDetector=()=>detector??=startDetector().catch(err=>{detector=null;throw err});
async function scan(image,w,h){
 const frame=document.createElement('canvas'),s=Math.min(1,1100/Math.max(w,h));
 frame.width=w*s;frame.height=h*s;frame.getContext('2d').drawImage(image,0,0,frame.width,frame.height);
 stop();const id=session;
 canvas.width=frame.width;canvas.height=frame.height;ctx.drawImage(frame,0,0);canvas.hidden=false;
 say('Finding the 21 joints of your hand…');
 try{
   const model=await window.getHandDetector();
   if(id!==session)return;
   const result=model.detect(canvas),points=result.landmarks[0],world=result.worldLandmarks[0];
   if(result.landmarks.length>1){say('Show just one hand for the scan.');return}
   if(!world){say('No hand found. Try a brighter background and show the whole hand.');return}
   const dist=(i,j)=>Math.hypot(...['x','y','z'].map(k=>world[i][k]-world[j][k]));
   
   // Combine ground-plane landmarks with the estimated 3D knuckles.
   // Preserve differences in finger-to-palm length between scans.
   const pixels=(i,j)=>Math.hypot((points[i].x-points[j].x)*canvas.width,(points[i].y-points[j].y)*canvas.height);
   const palm=dist(0,9),flat=pixels(0,9);
   if(!(palm>0&&flat>0)){say('Please scan again with a flat hand.');return}
   const relative=(i,j)=>.55*dist(i,j)/palm+.45*pixels(i,j)/flat;
   draft.palm=1+.1*Math.tanh((relative(5,17)-.62)/.12);
   const raw=[1,5,9,13,17].map((i,f)=>(relative(i,i+1)+relative(i+1,i+2)+relative(i+2,i+3))/[.81,.79,.87,.81,.65][f]);
   const typical=[...raw].sort((a,b)=>a-b)[2];
   draft.ratios=raw.map(v=>clamp(.65*v/typical+.35*v,.84,1.16));
   compare();
   ctx.lineWidth=canvas.width*.005;ctx.strokeStyle='#13eac1';ctx.fillStyle='#fff';
   const xy=i=>[points[i].x*canvas.width,points[i].y*canvas.height];
   for(const chain of [[0,1,2,3,4],[0,5,6,7,8],[5,9,10,11,12],[9,13,14,15,16],[13,17,18,19,20],[17,0]]){
     ctx.beginPath();chain.forEach(i=>ctx.lineTo(...xy(i)));ctx.stroke();
   }
   points.forEach((p,i)=>{ctx.beginPath();ctx.arc(...xy(i),canvas.width*.008,0,7);ctx.fill()});
   say('Palm width '+Math.round(draft.palm*100)+'% • Thumb to little finger • '+draft.ratios.map(v=>Math.round(v*100)+'%').join(' / ')+'. Apply to save.');
 }catch(e){if(id===session){console.error(e);say('Scanning could not start. Try recent Chrome with WebGL enabled.')}}
}
$('capture').onclick=()=>{if(video.videoWidth)scan(video,video.videoWidth,video.videoHeight)};
$('photoPick').onclick=()=>{stop();$('photo').click()};
$('photo').onchange=async e=>{
 const f=e.target.files[0];e.target.value='';if(!f)return;
 const id=session;
 try{const img=await createImageBitmap(f);if(id===session)await scan(img,img.width,img.height);img.close()}
 catch{say('Use a JPG, PNG or WebP photo.')}
};
function apply(){
 const h=side();
 if(!handEngine)return say('WebGL 2 is required to apply custom hands.');
 profiles[h]=validate(draft);handEngine.fit(h,profiles[h]);
 try{localStorage.setItem('hand10-'+h,JSON.stringify(profiles[h]))}catch{notify('Profile applied for this session only.')}
 $('hands').checked=true;stop();dialog.close();render();
}
$('applyHand').onclick=apply;
$('resetHand').onclick=async()=>{stop();const id=session;await handEngine?.replace(side(),null);if(id===session){draft=blank();apply()}};
function download(data,ext){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data]));a.download=(side()?'Right':'Left')+'-hand.'+ext;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
$('profileSave').onclick=()=>download(JSON.stringify(draft),'json');
$('template').onclick=()=>download(bytes(handModels[side()].data),'glb');
$('modelPick').onclick=()=>{stop();$('modelFile').click()};
$('modelFile').onchange=async e=>{
 const f=e.target.files[0];e.target.value='';if(!f)return;
 const id=session,h=side();
 try{
   if(f.size>16000000)throw Error('Use a model under 16 MB.');
   const data=await f.arrayBuffer();if(id!==session)return;
   if(/\.json$/i.test(f.name)){draft=validate(JSON.parse(new TextDecoder().decode(data)));showSize();say('Profile loaded. Choose Apply hand to save.');return}
   if(!handEngine)throw Error('WebGL 2 is required.');
   await handEngine.replace(h,new Uint8Array(data));
   if(id===session)apply();
 }catch(e){say('Could not load hand. '+e.message.slice(0,120))}
};
window.fitHands=()=>profiles.forEach((p,h)=>handEngine.fit(h,p));
if(handEngine)window.fitHands();
})();
