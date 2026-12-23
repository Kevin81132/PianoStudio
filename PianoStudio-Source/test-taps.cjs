const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const code=fs.readFileSync('app.js','utf8');
const filterCode=code.slice(code.indexOf('function vecDelta('),code.indexOf('function calibrationText('));
const caseCode=code.slice(code.indexOf('let lastTap='),code.indexOf('let soundTestTimer'));
const touchCode=code.slice(code.indexOf('function checkTouchFinger('),code.indexOf('function trackHands('));
const events=[],pressed=new Map();
const keys=Array.from({length:109},(_,p)=>({p,black:[1,3,6,8,10].includes(p%12)}));
let orientationMode='front';
const context={pressed,feed:{videoHeight:480,videoWidth:640},taps:[4,8,12,16,20],unit:60,keys,
 W:960,H:540,topY:100,kh:300,flipX:true,flipY:true,
 videoX:x=>(context.flipX?1-x:x)*960,videoY:y=>(context.flipY?1-y:y)*540,
 localStorage:{getItem:()=>null,setItem:()=>{}},
 $:id=>id==='orientation'?{value:orientationMode}:{value:5,textContent:''},
 mix:(a,b,t)=>a+(b-a)*t,clamp:(v,a,b)=>Math.max(a,Math.min(v,b)),
 hit:()=>60,releaseNote:id=>pressed.delete(id),pressNote:(id,p)=>{events.push(p);pressed.set(id,p)},
 isDown:p=>[...pressed.values()].includes(p),noteText:String};
vm.runInNewContext(filterCode+'\n'+caseCode+'\n'+touchCode,context);

// 1. Front camera (180°): lift = SILENT, tap down = PLAYS, sideways thumb works!
{
 orientationMode='front';context.flipX=true;context.flipY=true;
 const tr={id:99,f:Array.from({length:5},()=>({last:-Infinity}))};
 const makeRaw=(indexRawDeltaY=0,thumbRawDeltaY=0,spanWobble=0)=>{
   const pts=Array.from({length:21},()=>({x:.5,y:.35}));
   pts[0]={x:.5,y:.15};
   pts[9]={x:.5,y:.35+spanWobble};
   const roots=[1,5,9,13,17],tips=[4,8,12,16,20];
   for(let i=0;i<5;i++){
     const fx=.35+i*.07;
     pts[roots[i]]={x:fx,y:.35+(i===2?spanWobble:0)};
     pts[roots[i]+1]={x:fx,y:.42};
     pts[roots[i]+2]={x:fx,y:.49+(i===0?thumbRawDeltaY:0)};
     pts[tips[i]]={x:fx,y:.55+(i===1?indexRawDeltaY:i===0?thumbRawDeltaY:0)};
   }
   return pts;
 };
 let t=100;
 const step=(iy=0,ty=0,w=0)=>{
   const h=context.describeHand(makeRaw(iy,ty,w),'Right',tr);
   const st=context.prepareStroke(tr,h,t+=33);
   if(st)tr.f.forEach((f,i)=>context.checkFinger(f,i,'air/99/'+i,60+i,t,st,200+i*60,260));
 };
 for(let k=0;k<6;k++)step(0,0,0);
 assert.deepEqual(events,[]);
 // Lift index finger UP -> SILENT!
 step(-0.02,0,0);step(-0.05,0,0);step(-0.05,0,0);
 assert.deepEqual(events,[]);
 // Tap index finger DOWN -> PLAYS [61]!
 step(-0.02,0,.02);step(0,0,.025);
 assert.deepEqual(events.splice(0),[61]);
 step(-0.03,0,0);
 assert.equal(pressed.size,0);
 // Sideways thumb tap -> PLAYS [60]!
 for(let k=0;k<6;k++)step(0,0,0);
 step(0,-0.025,0);step(0,-0.025,0);
 step(0,0.005,0);
 assert.deepEqual(events.splice(0),[60]);
 pressed.clear();
}

// 2. Sideways thumb front-edge white-key reach
{
 assert.equal(context.cameraHit(300,435,false,false),undefined);
 assert.equal(context.cameraHit(300,435,false,true),60);
}

// 3. Hand movement muting + Multi-key chords + Simple single-note playing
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

// 3a. Lifting whole hand UP (palm rises while relaxed fingertips lag behind!) -> 0 FALSE NOTES!
for(let k=1;k<=6;k++){
 const py=.5-k*.02; // palm lifting up
 const lag=[.08,.09,.10,.09,.08]; // tips lag behind palm -> relY increases, but tips move UP in space!
 const abs=lag.map((l,i)=>[.5/.25+i*.15,(.5-k*.012)/.25]);
 frame(lag,.5,py,abs);
}
assert.deepEqual(events,[],'Lifting whole hand UP with dangling fingers must make ZERO sound!');

// 3b. Gliding hand sideways across keyboard with finger wobble -> 0 FALSE NOTES!
for(let k=1;k<=8;k++){
 const px=.5+k*.018; // ~2.2 spans/s horizontal glide
 const wobble=k%2?[0,.12,0,.11,0]:[.10,0,.12,0,.10];
 frame(wobble,px,.38);
}
assert.deepEqual(events,[],'Moving hand sideways across keys must make ZERO sound!');

// 3c. Gently lowering hand back down onto keys right after sideways move -> 0 FALSE NOTES!
for(let k=1;k<=6;k++)frame([0,0,0,0,0],.644,.38+k*.02); // lowering palm onto table
assert.deepEqual(events,[],'Gently setting hand down after sideways move must make ZERO sound!');

// 3d. Tap 1 finger RIGHT AFTER stopping sideways move -> PLAYS IMMEDIATELY (no lockout)!
frame([0,0,0,0,0],.644,.50);
frame([0,.13,0,0,0],.644,.50);
assert.deepEqual(events.splice(0),[61]);
for(let k=1;k<=8;k++)frame([0,.13*(1-k/8),0,0,0],.644,.50);
settle([0,0,0,0,0],.644,.50);

// 3e. Stationary jitter & slow hand droop -> 0 FALSE NOTES!
for(let k=0;k<25;k++)frame(Array.from({length:5},(_,i)=>((k+i)%2?1:-1)*.015),.644,.50);
settle([0,0,0,0,0],.644,.50);
for(let k=1;k<=30;k++){const d=k*.20/30;frame([d,d,d,d,d],.644,.50)}
settle([.20,.20,.20,.20,.20],.644,.50);
settle([0,0,0,0,0],.5,.5);
events.splice(0);pressed.clear();

// 3f. Sympathetic neighbor drag on single-note tap (middle strong 2.0x, weak neighbor 0.98x) -> ONLY middle plays!
frame([.01,.086,.18,.086,.01]);
assert.deepEqual(events.splice(0),[62]);
for(let k=1;k<=10;k++)frame([0,.086*(1-k/10),.18*(1-k/10),.086*(1-k/10),0]);
settle();assert.deepEqual(events,[]);

// 3g. 2-finger adjacent chord (index + middle, even if index is much stronger!) -> BOTH PLAY!
frame([0,.18,.11,0,0]);
assert.deepEqual(events.splice(0),[61,62]);
for(let k=1;k<=10;k++)frame([0,.18*(1-k/10),.11*(1-k/10),0,0]);
settle();assert.deepEqual(events,[]);

// 3h. 3-finger triad chord (thumb + middle + pinky) EVEN when resting ring finger dips halfway (.06)!
frame([.09,0,.14,.06,.13]);
assert.deepEqual(events.splice(0),[60,62,64]);
for(let k=1;k<=10;k++)frame([.09*(1-k/10),0,.14*(1-k/10),.06*(1-k/10),.13*(1-k/10)]);
settle();assert.deepEqual(events,[]);

// 3i. 4-finger chord (C-E-G-B: thumb + index + middle + ring) WITH palm dropping slightly!
frame([.05,.07,.07,.07,0],.5,.522); // palm drops .022 (= .088 spans) + finger drop -> total abs ~.15 spans!
assert.deepEqual(events.splice(0),[60,61,62,63]);
for(let k=1;k<=10;k++)frame([0,0,0,0,0],.5,.522-.022*k/10);
settle();assert.deepEqual(events,[]);

// 3j. 5-finger chord (crisp intentional push of all 5 keys together after settled)
frame([.05,.06,.06,.06,.06],.5,.525);
assert.deepEqual(events.splice(0),[60,61,62,63,64]);
for(let k=1;k<=10;k++)frame([0,0,0,0,0],.5,.525-.025*k/10);
settle();assert.deepEqual(events,[]);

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
 assert.equal(pressed.get('air/2/1'),64);
 context.checkTouchFinger(f,'air/2/1',undefined,1175,300,90);
 assert.equal(pressed.has('air/2/1'),false);
}

console.log('All v26 silent-movement and multi-key chord tests passed');
