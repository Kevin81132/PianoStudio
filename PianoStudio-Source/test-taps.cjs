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
 colorW:160,colorH:120,deskBg:null,deskThresh:32,lastColorFrame:null,deskScan:null,
 videoX:x=>(context.flipX?1-x:x)*960,videoY:y=>(context.flipY?1-y:y)*540,
 localStorage:{getItem:()=>null,setItem:()=>{}},
 $:id=>id==='orientation'?{value:orientationMode}:{value:5,textContent:''},
 mix:(a,b,t)=>a+(b-a)*t,clamp:(v,a,b)=>Math.max(a,Math.min(v,b)),
 hit:()=>60,releaseNote:id=>pressed.delete(id),pressNote:(id,p)=>{events.push(p);pressed.set(id,p)},
 isDown:p=>[...pressed.values()].includes(p),noteText:String};
vm.runInNewContext(filterCode+'\n'+caseCode+'\n'+touchCode,context);

// 1. Color-difference fingertip refinement pulls drifted dot back onto foreground fingertip
{
 const bg=new Uint8Array(160*120*3).fill(180); // uniform tan desk
 const frame=new Uint8ClampedArray(160*120*4);
 for(let i=0;i<160*120;i++){frame[i*4]=180;frame[i*4+1]=180;frame[i*4+2]=180;frame[i*4+3]=255}
 // Put a high-contrast fingertip patch at (x=84, y=60) while MediaPipe drifted left to (x=80, y=60)
 for(let y=58;y<=62;y++)for(let x=83;x<=86;x++){
   const idx=(y*160+x)*4;frame[idx]=240;frame[idx+1]=110;frame[idx+2]=110;
 }
 context.deskBg=bg;context.lastColorFrame=frame;context.deskThresh=30;
 const pts=Array.from({length:21},()=>({x:.5,y:.5}));
 pts[8]={x:80/160,y:60/120};
 const refined=context.refineFingertipsByColor(pts);
 assert.ok(refined[8].x>80/160+.005,'Color-difference lock should pull drifted fingertip toward real fingertip');
 context.deskBg=null;context.lastColorFrame=null;
}

// 2. Anti-collapse guard separates collapsed ring/pinky dots back toward their own fingers
{
 const pts=Array.from({length:21},()=>({x:.5,y:.7}));
 pts[0]={x:.65,y:.90};pts[9]={x:.65,y:.72};
 // Properly spaced knuckles (13=ring MCP, 17=pinky MCP)
 pts[13]={x:.70,y:.72};pts[14]={x:.71,y:.64};pts[15]={x:.71,y:.58};pts[16]={x:.72,y:.54};
 pts[17]={x:.78,y:.73};pts[18]={x:.79,y:.66};pts[19]={x:.79,y:.60};
 // Simulate MediaPipe glitch collapsing pinky tip (20) right on top of ring tip (16)!
 pts[20]={x:.725,y:.545};
 const fixed=context.preventTipCollapse(pts);
 const beforeDist=Math.hypot(pts[16].x-pts[20].x,pts[16].y-pts[20].y);
 const afterDist=Math.hypot(fixed[16].x-fixed[20].x,fixed[16].y-fixed[20].y);
 assert.ok(afterDist>beforeDist*2,'Anti-collapse should separate glitched pinky dot away from ring dot');
}

// 3. Upright Front camera (180°): lift = SILENT + perspective X-stabilizer damps sideways drift;
//    tap down = PLAYS; sideways thumb works!
{
 orientationMode='front';context.flipX=true;context.flipY=true;
 const tr={id:99,f:Array.from({length:5},()=>({last:-Infinity}))};
 // Upright display coords: wrist at bottom (y=0.85), fingertips above wrist (y=0.45), right hand at x=0.72
 const makeUpright=(indexRawDeltaY=0,indexDriftX=0,thumbRawDeltaY=0)=>{
   const pts=Array.from({length:21},()=>({x:.72,y:.65}));
   pts[0]={x:.72,y:.85};
   pts[9]={x:.72,y:.65};
   const roots=[1,5,9,13,17],tips=[4,8,12,16,20];
   for(let i=0;i<5;i++){
     const fx=.62+i*.05;
     pts[roots[i]]={x:fx,y:.65};
     pts[roots[i]+1]={x:fx,y:.58};
     pts[roots[i]+2]={x:fx,y:.51-(i===0?thumbRawDeltaY:0)};
     // In Front 180° upright display: rawY decreases on lift -> upright y INCREASES!
     const dy=i===1?-indexRawDeltaY:i===0?-thumbRawDeltaY:0;
     pts[tips[i]]={x:fx+(i===1?indexDriftX:0),y:.45+dy};
   }
   return pts;
 };
 let t=100,baseDotX=0;
 const step=(iy=0,dx=0,ty=0)=>{
   const h=context.describeHand(makeUpright(iy,dx,ty),'Right',tr,true);
   const st=context.prepareStroke(tr,h,t+=33);
   if(st)tr.f.forEach((f,i)=>context.checkFinger(f,i,'air/99/'+i,60+i,t,st,h.fingers[i].x,h.fingers[i].y));
   return h;
 };
 for(let k=0;k<6;k++)baseDotX=step(0,0,0).fingers[1].x;
 assert.deepEqual(events,[]);
 // Lift index finger UP (rawY = -0.05) WITH +12px (+0.0125) perspective rightward drift
 step(-0.02,0.005,0);
 const lifted=step(-0.05,0.0125,0);
 assert.deepEqual(events,[],'Lifting finger UP must NEVER play sound!');
 const netDriftPx=Math.abs(lifted.fingers[1].x-baseDotX);
 assert.ok(netDriftPx<8,'Perspective X-stabilizer should damp sideways drift (got '+netDriftPx.toFixed(1)+'px)');
 // Tap index finger DOWN onto desk -> PLAYS [61]!
 step(-0.02,0.005,0);step(0,0,0);
 assert.deepEqual(events.splice(0),[61]);
 step(-0.03,0,0);
 assert.equal(pressed.size,0);
 // Sideways thumb tap -> PLAYS [60]!
 for(let k=0;k<6;k++)step(0,0,0);
 step(0,0,-0.025);step(0,0,-0.025);
 step(0,0,0.005);
 assert.deepEqual(events.splice(0),[60]);
 pressed.clear();
}

// 4. Silent movement + v25 stability + 2-5 key chords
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

// Lifting whole hand UP with dangling fingers -> 0 notes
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
 const wobble=k%2?[0,.12,0,.11,0]:[.10,0,.12,0,.10];
 frame(wobble,px,.38);
}
assert.deepEqual(events,[]);

// Lowering flat hand after sideways move -> 0 notes
for(let k=1;k<=6;k++)frame([0,0,0,0,0],.644,.38+k*.02);
assert.deepEqual(events,[]);

// Immediate single tap after stopping -> PLAYS!
frame([0,0,0,0,0],.644,.50);
frame([0,.13,0,0,0],.644,.50);
assert.deepEqual(events.splice(0),[61]);
for(let k=1;k<=8;k++)frame([0,.13*(1-k/8),0,0,0],.644,.50);
settle([0,0,0,0,0],.644,.50);
settle([0,0,0,0,0],.5,.5);
events.splice(0);pressed.clear();

// Whole-hand wobble where 4 fingers jitter +0.05 (thumb 0) -> 0 false notes (v25 stability!)
frame([0,.05,.05,.05,.05]);
assert.deepEqual(events,[]);
settle();

// Sympathetic neighbor drag -> ONLY middle plays!
frame([.01,.086,.18,.086,.01]);
assert.deepEqual(events.splice(0),[62]);
for(let k=1;k<=10;k++)frame([0,.086*(1-k/10),.18*(1-k/10),.086*(1-k/10),0]);
settle();assert.deepEqual(events,[]);

// 2-finger adjacent chord -> BOTH play!
frame([0,.18,.11,0,0]);
assert.deepEqual(events.splice(0),[61,62]);
for(let k=1;k<=10;k++)frame([0,.18*(1-k/10),.11*(1-k/10),0,0]);
settle();assert.deepEqual(events,[]);

// 3-finger triad chord even with resting ring dipping halfway -> ALL 3 play!
frame([.09,0,.14,.06,.13]);
assert.deepEqual(events.splice(0),[60,62,64]);
for(let k=1;k<=10;k++)frame([.09*(1-k/10),0,.14*(1-k/10),.06*(1-k/10),.13*(1-k/10)]);
settle();assert.deepEqual(events,[]);

// 4-finger chord with slight palm drop -> ALL 4 play (5th stays silent)!
frame([.05,.07,.07,.07,0],.5,.522);
assert.deepEqual(events.splice(0),[60,61,62,63]);
for(let k=1;k<=10;k++)frame([0,0,0,0,0],.5,.522-.022*k/10);
settle();assert.deepEqual(events,[]);

// 5-finger chord -> ALL 5 play!
frame([.05,.06,.06,.06,.06],.5,.525);
assert.deepEqual(events.splice(0),[60,61,62,63,64]);

console.log('All v27 upright, color-lock, anti-collapse, X-stabilizer, and chord tests passed');
