const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const code=fs.readFileSync('app.js','utf8');
const filterCode=code.slice(code.indexOf('function vecDelta('),code.indexOf('function calibrationText('));
const caseCode=code.slice(code.indexOf('let lastTap='),code.indexOf('let soundTestTimer'));
const touchCode=code.slice(code.indexOf('function checkTouchFinger('),code.indexOf('function trackHands('));
const events=[],pressed=new Map();
const keys=Array.from({length:109},(_,p)=>({p,black:[1,3,6,8,10].includes(p%12)}));
let orientationMode='front';
const context={pressed,feed:{videoHeight:720,videoWidth:1280},taps:[4,8,12,16,20],unit:60,keys,
 W:960,H:540,topY:100,kh:300,left:20,flipX:true,flipY:true,surfaceLevel:null,
 document:{createElement:()=>({getContext:()=>({setTransform:()=>{},drawImage:()=>{}})})},
 videoX:x=>(context.flipX?1-x:x)*960,videoY:y=>(context.flipY?1-y:y)*540,
 localStorage:{getItem:()=>null,setItem:()=>{}},
 $:id=>id==='orientation'?{value:orientationMode}:{value:5,textContent:''},
 mix:(a,b,t)=>a+(b-a)*t,clamp:(v,a,b)=>Math.max(a,Math.min(v,b)),
 hit:x=>60+Math.floor((x-10)/60),releaseNote:id=>pressed.delete(id),pressNote:(id,p)=>{events.push(p);pressed.set(id,p)},
 isDown:p=>[...pressed.values()].includes(p),noteText:String};
vm.runInNewContext(filterCode+'\n'+caseCode+'\n'+touchCode,context);

// 1. Clean direct Front camera (180°): lift = SILENT, responsive light tap down (~9px) = PLAYS!
{
 orientationMode='front';context.flipX=true;context.flipY=true;
 const tr={id:99,f:Array.from({length:5},()=>({last:-Infinity}))};
 const makeRaw=(indexRawDeltaY=0,thumbRawDeltaY=0)=>{
   const pts=Array.from({length:21},()=>({x:.5,y:.35}));
   pts[0]={x:.5,y:.15};
   pts[9]={x:.5,y:.35};
   const roots=[1,5,9,13,17],tips=[4,8,12,16,20];
   for(let i=0;i<5;i++){
     const fx=.35+i*.07;
     pts[roots[i]]={x:fx,y:.35};
     pts[roots[i]+1]={x:fx,y:.42};
     pts[roots[i]+2]={x:fx,y:.49+(i===0?thumbRawDeltaY:0)};
     pts[tips[i]]={x:fx,y:.55+(i===1?indexRawDeltaY:i===0?thumbRawDeltaY:0)};
   }
   return pts;
 };
 let t=100;
 const step=(iy=0,ty=0)=>{
   const h=context.describeHand(makeRaw(iy,ty),'Right',tr);
   const st=context.prepareStroke(tr,h,t+=33);
   if(st)tr.f.forEach((f,i)=>context.checkFinger(f,i,'air/99/'+i,60+i,t,st,h.fingers[i].x,h.fingers[i].y));
   return h;
 };
 for(let k=0;k<6;k++)step(0,0);
 assert.deepEqual(events,[]);
 // Lift index finger UP (-0.025 rawY = ~12px at 480p) -> MUST BE SILENT!
 step(-0.012,0);step(-0.025,0);step(-0.025,0);
 assert.deepEqual(events,[],'Lifting finger must NEVER make sound!');
 // Light normal tap DOWN (+0.020 rawY = ~9.6px at 480p) -> MUST PLAY [61]!
 step(-0.015,0);step(-0.005,0);
 assert.deepEqual(events.splice(0),[61]);
 // Lift releases cleanly
 step(-0.025,0);
 assert.equal(pressed.size,0);
 // Sideways thumb light tap -> PLAYS [60]!
 for(let k=0;k<6;k++)step(0,0);
 step(0,-0.018);step(0,-0.018);
 step(0,0.002);
 assert.deepEqual(events.splice(0),[60]);
 pressed.clear();
}

// 2. Silent movement + responsive single taps + effortless 2-5 key chords
let time=0;
const tr={id:1,f:Array.from({length:5},()=>({last:-Infinity}))};
function frame(y=[0,0,0,0,0],palmX=.5,palmY=.5,absOverride=null){
 const size=.25;
 const hand={size,palmX,palmY,fingers:y.map((v,i)=>({
   v:[i*.15,v],
   abs:absOverride?absOverride[i]:[palmX/size+i*.15,palmY/size+v]
 }))};
 const st=context.prepareStroke(tr,hand,time+=33);
 if(st)tr.f.forEach((f,i)=>context.checkFinger(f,i,'air/1/'+i,60+i,time,st,200+i*60,260));
}
function settle(y=[0,0,0,0,0],px=.5,py=.5){for(let k=0;k<10;k++)frame(y,px,py)}
settle();

// Lifting hand UP with dangling fingers -> 0 notes
for(let k=1;k<=6;k++){
 const py=.5-k*.02;
 const lag=[.08,.09,.10,.09,.08];
 const abs=lag.map((l,i)=>[.5/.25+i*.15,(.5-k*.012)/.25]);
 frame(lag,.5,py,abs);
}
assert.deepEqual(events,[]);

// Gliding sideways with wobble -> 0 notes
for(let k=1;k<=8;k++){
 const px=.5+k*.018;
 const wobble=k%2?[0,.10,0,.09,0]:[.08,0,.10,0,.08];
 frame(wobble,px,.38);
}
assert.deepEqual(events,[]);

// Lowering flat hand after sideways move -> 0 notes
for(let k=1;k<=6;k++)frame([0,0,0,0,0],.644,.38+k*.02);
assert.deepEqual(events,[]);

// Immediate light tap right after stopping -> PLAYS!
frame([0,0,0,0,0],.644,.50);
frame([0,.075,0,0,0],.644,.50);
assert.deepEqual(events.splice(0),[61]);
for(let k=1;k<=8;k++)frame([0,.075*(1-k/8),0,0,0],.644,.50);
settle([0,0,0,0,0],.644,.50);
settle([0,0,0,0,0],.5,.5);
events.splice(0);pressed.clear();

// Stationary jitter (±0.012 spans) -> 0 false notes
for(let k=0;k<25;k++)frame(Array.from({length:5},(_,i)=>((k+i)%2?1:-1)*.012));
settle();
assert.deepEqual(events,[]);

// Sympathetic neighbor drag (middle strong .14, neighbor borderline .053) -> ONLY middle plays!
frame([0,.053,.14,.053,0]);
assert.deepEqual(events.splice(0),[62]);
for(let k=1;k<=10;k++)frame([0,.053*(1-k/10),.14*(1-k/10),.053*(1-k/10),0]);
settle();assert.deepEqual(events,[]);

// 2-finger adjacent chord -> BOTH play!
frame([0,.11,.075,0,0]);
assert.deepEqual(events.splice(0),[61,62]);
for(let k=1;k<=10;k++)frame([0,.11*(1-k/10),.075*(1-k/10),0,0]);
settle();assert.deepEqual(events,[]);

// 3-finger triad chord -> ALL 3 play!
frame([.06,0,.085,.02,.08]);
assert.deepEqual(events.splice(0),[60,62,64]);
for(let k=1;k<=10;k++)frame([.06*(1-k/10),0,.085*(1-k/10),.02*(1-k/10),.08*(1-k/10)]);
settle();assert.deepEqual(events,[]);

// 4-finger chord with palm drop -> ALL 4 play (5th stays silent)!
frame([.03,.04,.04,.04,0],.5,.516);
assert.deepEqual(events.splice(0),[60,61,62,63]);
for(let k=1;k<=10;k++)frame([0,0,0,0,0],.5,.516-.016*k/10);
settle();assert.deepEqual(events,[]);

// 5-finger chord -> ALL 5 play!
frame([.03,.04,.04,.04,.04],.5,.518);
assert.deepEqual(events.splice(0),[60,61,62,63,64]);
pressed.clear();

// 3. New Desk surface mode (Paper-Piano / kunal0230): hover = silent, touch surface = instant play!
{
 context.surfaceLevel=.65;
 const f={last:-Infinity};
 // Hovering 0.06 above surface -> SILENT
 context.checkSurfaceFinger(f,'air/3/1',62,.59,1000,300,260);
 assert.deepEqual(events,[]);
 // Press down onto desk surface (.65) -> PLAYS IMMEDIATELY!
 context.checkSurfaceFinger(f,'air/3/1',62,.65,1033,300,260);
 assert.deepEqual(events.splice(0),[62]);
 // Stay pressed -> no double-trigger
 context.checkSurfaceFinger(f,'air/3/1',62,.66,1066,300,260);
 assert.deepEqual(events,[]);
 // Lift back up above surface -> releases cleanly!
 context.checkSurfaceFinger(f,'air/3/1',62,.60,1100,300,260);
 assert.equal(pressed.has('air/3/1'),false);
}

// 4. Touch keys mode
{
 const f={};
 context.checkTouchFinger(f,'air/2/1',64,1000,300,200);
 assert.deepEqual(events,[]);
 context.checkTouchFinger(f,'air/2/1',undefined,1035,300,90);
 context.checkTouchFinger(f,'air/2/1',64,1070,300,200);
 context.checkTouchFinger(f,'air/2/1',64,1105,300,200);
 assert.deepEqual(events.splice(0),[64]);
 context.checkTouchFinger(f,'air/2/1',undefined,1140,300,90);
 context.checkTouchFinger(f,'air/2/1',undefined,1175,300,90);
 assert.equal(pressed.has('air/2/1'),false);
}

// 5. Key-border magnetic hysteresis keeps hovered white key stable across ±12% white-key border wobble
{
 keys[64]={p:64,black:false,x:20.5};
 keys[65]={p:65,black:false,x:21.5};
 context.hit=x=>x<10+60?64:65;
 const seamX=10+(21.08-20)*60; // slightly past 21.0 seam onto F4 (65)
 assert.equal(context.cameraHit(seamX,260,false,false,64),64,'Magnetic hysteresis should hold E4 across tiny seam jitter');
 assert.equal(context.cameraHit(seamX+15,260,false,false,64),65,'Moving clearly onto next key switches normally');
}

// 6. Hybrid Metric 3D Palm-Normal Tap Engine (worldLandmarks in meters)
{
 orientationMode='front';context.flipX=true;context.flipY=true;
 const makeFlat2D=(dy=[0,0,0,0,0])=>{
   const pts=Array.from({length:21},()=>({x:.5,y:.35}));
   pts[0]={x:.5,y:.15};pts[9]={x:.5,y:.35};
   const roots=[1,5,9,13,17],tips=[4,8,12,16,20];
   for(let i=0;i<5;i++){
     const fx=.35+i*.07;
     pts[roots[i]]={x:fx,y:.35};pts[roots[i]+1]={x:fx,y:.42};
     pts[roots[i]+2]={x:fx,y:.49};pts[tips[i]]={x:fx,y:.55+dy[i]};
   }
   return pts;
 };
 // Build realistic metric 3D worldLandmarks (palm parallel to desk, back facing camera -> +Z = down into desk)
 const makeWorld=(dz=[0,0,0,0,0],leftHand=false)=>{
   const sign=leftHand?-1:1;
   const w=Array.from({length:21},()=>({x:0,y:0,z:0}));
   w[0]={x:0,y:.08,z:0}; // wrist
   const roots=[1,5,9,13,17],tips=[4,8,12,16,20];
   for(let i=0;i<5;i++){
     const x=sign*(-.035+i*.018);
     w[roots[i]]={x,y:0,z:-.005};
     w[roots[i]+1]={x,y:-.025,z:-.008};
     w[roots[i]+2]={x,y:-.050,z:-.010+(i===0?dz[0]:0)};
     w[tips[i]]={x,y:-.075,z:-.012+dz[i]};
   }
   return w;
 };

 // 6a. Steep top-down camera: foreshortened 2D (almost zero rawY!) + 2.0 cm 3D press -> PLAYS ONLY index!
 const tr3={id:301,f:Array.from({length:5},()=>({last:-Infinity}))};
 let t3=100;
 const step3=(dz=[0,0,0,0,0],dy=[0,0,0,0,0],side='Right')=>{
   const h=context.describeHand(makeFlat2D(dy),side,tr3,false,makeWorld(dz,side==='Left'),.033);
   const st=context.prepareStroke(tr3,h,t3+=33);
   if(st)tr3.f.forEach((f,i)=>context.checkFinger(f,i,'air/301/'+i,60+i,t3,st,h.fingers[i].x,h.fingers[i].y));
   return h;
 };
 for(let k=0;k<8;k++)step3([0,0,0,0,0]);
 assert.deepEqual(events,[]);
 // Stationary ±2.5mm 3D jitter across all 5 fingers -> 0 FALSE NOTES!
 for(let k=0;k<18;k++){
   step3(Array.from({length:5},(_,i)=>((k+i)%2?1:-1)*.0025));
 }
 assert.deepEqual(events,[],'Stationary 3D tremor must never trigger false notes');
 for(let k=0;k<6;k++)step3([0,0,0,0,0]);
 // Straight-down 2.0 cm press on index with tiny 2px foreshortened 2D movement -> PLAYS [61]!
 step3([0,.012,0,0,0],[0,.002,0,0,0]);
 step3([0,.022,0,0,0],[0,.004,0,0,0]);
 assert.deepEqual(events.splice(0),[61],'Steep top-down 3D press should play index key cleanly');
 // Lift straight up in 3D (-0.020m) -> releases cleanly AND stays silent!
 step3([0,.006,0,0,0],[0,0,0,0,0]);
 step3([0,-.006,0,0,0],[0,-.002,0,0,0]);
 assert.equal(pressed.size,0,'3D lift should release held note');
 assert.deepEqual(events,[],'3D lift must never trigger sound');

 // 6b. Left hand works identically even if handedness label is swapped!
 const trL={id:302,f:Array.from({length:5},()=>({last:-Infinity}))};
 let tL=100;
 const stepL=(dz=[0,0,0,0,0])=>{
   const h=context.describeHand(makeFlat2D(),'Right',trL,false,makeWorld(dz,true),.033);
   const st=context.prepareStroke(trL,h,tL+=33);
   if(st)trL.f.forEach((f,i)=>context.checkFinger(f,i,'air/302/'+i,48+i,tL,st,h.fingers[i].x,h.fingers[i].y));
 };
 for(let k=0;k<8;k++)stepL([0,0,0,0,0]);
 stepL([0,0,.012,0,0]);stepL([0,0,.023,0,0]);
 assert.deepEqual(events.splice(0),[50],'Left hand 3D press must work even if handedness label swaps');
 pressed.clear();

 // 6c. 3D 5-finger chord plays all 5 keys together!
 const trC={id:303,f:Array.from({length:5},()=>({last:-Infinity}))};
 let tC=100;
 const stepC=(dz=[0,0,0,0,0])=>{
   const h=context.describeHand(makeFlat2D(),'Right',trC,false,makeWorld(dz,false),.033);
   const st=context.prepareStroke(trC,h,tC+=33);
   if(st)trC.f.forEach((f,i)=>context.checkFinger(f,i,'air/303/'+i,60+i,tC,st,h.fingers[i].x,h.fingers[i].y));
 };
 for(let k=0;k<10;k++)stepC([0,0,0,0,0]);
 stepC([.010,.012,.012,.012,.012]);
 stepC([.018,.022,.022,.022,.022]);
 assert.deepEqual(events.splice(0),[60,61,62,63,64],'3D 5-finger chord must play all 5 keys');
 pressed.clear();
}

// 7. Clipped MacBook wrist immunity: wrist (landmark 0) jumping wildly at bottom border
//    must NEVER break tracking or prevent clean fingertip up-down taps!
{
 orientationMode='front';context.flipX=true;context.flipY=true;
 const trW={id:401,f:Array.from({length:5},()=>({last:-Infinity}))};
 let tW=100;
 const makeClipped=(iy=0,wristJitter=0)=>{
   const pts=Array.from({length:21},()=>({x:.5,y:.45}));
   pts[0]={x:.5+wristJitter*.18,y:.02+wristJitter*.08}; // clipped at bottom edge after 180° flip!
   const roots=[1,5,9,13,17],tips=[4,8,12,16,20];
   for(let i=0;i<5;i++){
     const fx=.35+i*.07;
     pts[roots[i]]={x:fx,y:.35};pts[roots[i]+1]={x:fx,y:.42};
     pts[roots[i]+2]={x:fx,y:.49};pts[tips[i]]={x:fx,y:.55+(i===1?iy:0)};
   }
   return pts;
 };
 for(let k=0;k<8;k++){
   const h=context.describeHand(makeClipped(0,(k%2?1:-1)),'Right',trW);
   const st=context.prepareStroke(trW,h,tW+=33);
   if(st)trW.f.forEach((f,i)=>context.checkFinger(f,i,'air/401/'+i,60+i,tW,st,h.fingers[i].x,h.fingers[i].y));
 }
 assert.deepEqual(events,[],'Wildly jittering clipped wrist must NEVER cause false notes');
 // Now lift index and tap down cleanly EVEN WHILE wrist landmark 0 jitters wildly!
 for(const [iy,wj] of [[-.015,1],[-.025,-1],[-.014,1],[-.002,-1]]){
   const h=context.describeHand(makeClipped(iy,wj),'Right',trW);
   const st=context.prepareStroke(trW,h,tW+=33);
   if(st)trW.f.forEach((f,i)=>context.checkFinger(f,i,'air/401/'+i,60+i,tW,st,h.fingers[i].x,h.fingers[i].y));
 }
 assert.deepEqual(events.splice(0),[61],'Clipped wrist must NEVER swallow a clean fingertip tap');
 pressed.clear();
}

console.log('All v39 knuckle-anchored, clipped-wrist, 3D palm-normal, hysteresis, chord, and Desk surface tests passed');
