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

// 1. Front camera (180°): LIFTING finger UP (rawY decreases) = SILENT!
//    TAPPING finger DOWN onto desk (rawY increases) = PLAYS SOUND IMMEDIATELY!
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
 // LIFT index finger UP off desk (rawY decreases by -0.05) -> MUST BE 100% SILENT!
 step(-0.02,0,0);step(-0.05,0,0);step(-0.05,0,0);
 assert.deepEqual(events,[],'Lifting finger UP must NEVER play sound!');
 // Now TAP index finger DOWN onto desk (rawY increases back to 0) with 12% span wobble -> PLAYS [61]!
 step(-0.02,0,.02);step(0,0,.025);
 assert.deepEqual(events.splice(0),[61]);
 // LIFT back up -> releases note cleanly with ZERO sound!
 step(-0.03,0,0);
 assert.equal(pressed.size,0);
 assert.deepEqual(events,[]);

 // Sideways THUMB tap: shorter vertical stroke (+0.026 rawY) plays [60] cleanly!
 for(let k=0;k<6;k++)step(0,0,0);
 step(0,-0.025,0);step(0,-0.025,0); // lift thumb -> silent
 assert.deepEqual(events,[]);
 step(0,0.005,0); // tap thumb down -> fires [60]
 assert.deepEqual(events.splice(0),[60]);
 pressed.clear();
}

// 2. Sideways thumb front-edge white-key hit forgiveness
{
 assert.equal(context.cameraHit(300,435,false,false),undefined,'Regular finger 35px below keys is outside');
 assert.equal(context.cameraHit(300,435,false,true),60,'Sideways thumb 35px near front edge still hits key');
}

// 3. Synthetic impulse tests: jitter, droop, arm weight, neighbor suppression, thumb+index chord, chords, repeats
let time=0;
const tr={id:1,f:Array.from({length:5},()=>({last:-Infinity}))};
function frame(y=[0,0,0,0,0],palmX=.5,palmY=.5){
 const hand={size:.25,palmX,palmY,fingers:y.map((v,i)=>({v:[i*.15,v]}))};
 const st=context.prepareStroke(tr,hand,time+=33);
 if(st)tr.f.forEach((f,i)=>context.checkFinger(f,i,'air/1/'+i,60+i,time,st,200+i*60,260));
}
function settle(y=[0,0,0,0,0]){for(let k=0;k<10;k++)frame(y)}
settle();

// Stationary jitter, slow droop, whole-hand / 4-finger dip -> 0 false notes
for(let k=0;k<30;k++)frame(Array.from({length:5},(_,i)=>((k+i)%2?1:-1)*.015));
settle();
for(let k=1;k<=36;k++){const d=k*.25/36;frame([d,d,d,d,d])}
settle([.25,.25,.25,.25,.25]);
frame([.40,.40,.40,.40,.40]);
settle([.40,.40,.40,.40,.40]);
frame([.56,.56,.56,.56,.40]);
settle([0,0,0,0,0]);
assert.deepEqual(events,[]);

// Move hand sideways & tap immediately -> fires!
for(let k=0;k<5;k++)frame([0,0,0,0,0],.3+k*.04,.5);
frame([0,.13,0,0,0],.5,.5);
assert.deepEqual(events.splice(0),[61]);
frame([0,0,0,0,0],.5,.5);time+=100;settle();

// Arm weight (other 4 fingers dip .06 while index dips .18) -> ONLY index plays!
frame([.06,.18,.06,.06,.06]);
assert.deepEqual(events.splice(0),[61]);
frame([0,0,0,0,0]);time+=100;settle();

// Sympathetic neighbor drag (middle dips .18, index & ring drag .095) -> ONLY middle plays!
frame([.01,.095,.18,.095,.01]);
assert.deepEqual(events.splice(0),[62]);
frame([0,0,0,0,0]);time+=100;settle();

// Independent thumb + index chord (thumb shorter stroke .085 + index .14) -> BOTH play!
frame([.085,.14,0,0,0]);
assert.deepEqual(events.splice(0),[60,61]);
frame([0,0,0,0,0]);time+=100;settle();

// Paused lift-and-tap (450ms pause) + rapid repeat
for(let k=0;k<14;k++)frame([0,-.14,0,0,0]);
assert.deepEqual(events,[]);
frame([0,-.07,0,0,0]);frame([0,0,0,0,0]);
assert.deepEqual(events.splice(0),[61]);
frame([0,-.10,0,0,0]);
assert.equal(pressed.size,0);
time+=90;
frame([0,-.10,0,0,0]);frame([0,.02,0,0,0]);
assert.deepEqual(events.splice(0),[61]);
frame([0,-.10,0,0,0]);
for(let k=1;k<=12;k++)frame([0,-.10*(1-k/12),0,0,0]); // gentle return = 0 notes
settle();assert.deepEqual(events,[]);

// 3-finger triad chord (thumb + middle + pinky)
frame([.09,0,.14,0,.13]);
assert.deepEqual(events.splice(0),[60,62,64]);
frame([0,0,0,0,0]);time+=100;settle();

// Touch keys mode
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

console.log('All v25 tap-down and sideways-thumb tests passed');
