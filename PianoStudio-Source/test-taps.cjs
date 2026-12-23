const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const code=fs.readFileSync('app.js','utf8');
const filterCode=code.slice(code.indexOf('function vecDelta('),code.indexOf('function calibrationText('));
const caseCode=code.slice(code.indexOf('let lastTap='),code.indexOf('let soundTestTimer'));
const touchCode=code.slice(code.indexOf('function checkTouchFinger('),code.indexOf('function trackHands('));
const events=[],pressed=new Map();
const keys=Array.from({length:109},(_,p)=>({p,black:[1,3,6,8,10].includes(p%12)}));
const context={pressed,feed:{videoHeight:480,videoWidth:640},taps:[4,8,12,16,20],unit:60,keys,
 W:960,H:540,topY:100,kh:300,flipX:true,flipY:true,
 videoX:x=>(context.flipX?1-x:x)*960,videoY:y=>(context.flipY?1-y:y)*540,
 localStorage:{getItem:()=>null,setItem:()=>{}},
 $:()=>({value:5,textContent:''}),mix:(a,b,t)=>a+(b-a)*t,clamp:(v,a,b)=>Math.max(a,Math.min(v,b)),
 hit:()=>60,releaseNote:id=>pressed.delete(id),pressNote:(id,p)=>{events.push(p);pressed.set(id,p)},
 isDown:p=>[...pressed.values()].includes(p),noteText:String};
vm.runInNewContext(filterCode+'\n'+caseCode+'\n'+touchCode,context);

// 1. Snappy One-Euro smoothing: suppresses stationary jitter & converges in <= 3 frames
{
 const tr={};
 const outX=[];
 for(let k=0;k<40;k++){
   const jx=((k%2?1:-1)*0.004),jy=((k%3===0?1:-1)*0.006);
   const pts=Array.from({length:21},(_,i)=>({x:.5+i*.005+jx,y:.5+jy}));
   outX.push(context.smoothModel(tr,pts,1/30)[8].x);
 }
 const steady=outX.slice(10);
 const spanPx=(Math.max(...steady)-Math.min(...steady))*960;
 assert.ok(spanPx<3.5,'Expected stationary jitter < 3.5px (was '+spanPx.toFixed(2)+'px)');
 for(let k=0;k<3;k++){
   const pts=Array.from({length:21},(_,i)=>({x:.625+i*.005,y:.5}));
   context.smoothModel(tr,pts,1/30);
 }
 assert.ok(Math.abs(tr.lmFilters[8][0].x-(.625+8*.005))*960<10,'Expected fast convergence in 3 frames');
}

// 2. Front camera (180°) real raw landmarks: tapping index fingertip DOWN on screen
//    (raw y decreases) with a 12% raw palm-span wobble fires ONLY index (61)!
{
 const tr={id:99,f:Array.from({length:5},()=>({last:-Infinity}))};
 const makeRaw=(indexDipScreen=0,spanWobble=0)=>{
   const pts=Array.from({length:21},()=>({x:.5,y:.35}));
   pts[0]={x:.5,y:.15};
   pts[9]={x:.5,y:.35+spanWobble};
   const roots=[1,5,9,13,17],tips=[4,8,12,16,20];
   for(let i=0;i<5;i++){
     const fx=.35+i*.07;
     pts[roots[i]]={x:fx,y:.35+(i===2?spanWobble:0)};
     pts[tips[i]]={x:fx,y:.55-(i===1?indexDipScreen:0)};
   }
   return pts;
 };
 let t=100;
 for(let k=0;k<6;k++){
   const h=context.describeHand(makeRaw(0,0),'Right',tr);
   const st=context.prepareStroke(tr,h,t+=33);
   if(st)tr.f.forEach((f,i)=>context.checkFinger(f,i,'air/99/'+i,60+i,t,st,200+i*60,260));
 }
 assert.deepEqual(events,[]);
 // Tap index fingertip down over 2 frames (66ms) with 12% palm-span wobble
 for(const dip of [.015,.038]){
   const h=context.describeHand(makeRaw(dip,.025),'Right',tr);
   const st=context.prepareStroke(tr,h,t+=33);
   assert.ok(st);
   tr.f.forEach((f,i)=>context.checkFinger(f,i,'air/99/'+i,60+i,t,st,200+i*60,260));
 }
 assert.deepEqual(events.splice(0),[61]);
 pressed.clear();
}

// 3. Pure fingertip impulse tests
let time=0;
const tr={id:1,f:Array.from({length:5},()=>({last:-Infinity}))};
function frame(y=[0,0,0,0,0],palmX=.5,palmY=.5){
 const hand={size:.25,palmX,palmY,fingers:y.map((v,i)=>({v:[i*.15,v]}))};
 const st=context.prepareStroke(tr,hand,time+=33);
 if(st)tr.f.forEach((f,i)=>context.checkFinger(f,i,'air/1/'+i,60+i,time,st,200+i*60,260));
}
function settle(y=[0,0,0,0,0]){for(let k=0;k<8;k++)frame(y)}
settle();

// 3a. Stationary jitter (±0.02 spans) -> 0 false notes
for(let k=0;k<30;k++)frame(Array.from({length:5},(_,i)=>((k+i)%2?1:-1)*.02));
settle();
// 3b. Slow hand droop (+0.25 spans over 1.2s = 36 frames) -> 0 false notes
for(let k=1;k<=36;k++){const d=k*.25/36;frame([d,d,d,d,d])}
settle([.25,.25,.25,.25,.25]);
// 3c. Whole-hand / 4-finger / 5-finger dip -> 0 false notes
frame([.25,.25,.25,.25,.25]);frame([.40,.40,.40,.40,.40]);
settle([.40,.40,.40,.40,.40]);
frame([.56,.56,.56,.56,.40]);
settle([0,0,0,0,0]);
assert.deepEqual(events,[]);

// 3d. Move whole hand sideways AND tap immediately on arrival (NO sliding lockout!)
for(let k=0;k<5;k++)frame([0,0,0,0,0],.3+k*.04,.5);
frame([0,.13,0,0,0],.5,.5);
assert.deepEqual(events.splice(0),[61]);
frame([0,0,0,0,0],.5,.5);time+=100;settle();

// 3e. Natural arm weight (all 4 other fingers dip .06 while index dips .18) -> ONLY index plays!
frame([.06,.18,.06,.06,.06]);
assert.deepEqual(events.splice(0),[61]);
frame([0,0,0,0,0]);time+=100;settle();

// 3f. Sympathetic neighbor drag (middle dips .18, index & ring drag .095) -> ONLY middle plays!
frame([.01,.095,.18,.095,.01]);
assert.deepEqual(events.splice(0),[62]);
frame([0,0,0,0,0]);time+=100;settle();

// 3g. Tabletop lift-and-tap WITH a 450ms pause at top of lift -> fires cleanly on drop!
for(let k=0;k<14;k++)frame([0,-.14,0,0,0]); // 462ms pause lifted!
assert.deepEqual(events,[]);
frame([0,-.07,0,0,0]);
frame([0,0,0,0,0]);
assert.deepEqual(events.splice(0),[61]);
// Lift back up releases immediately, then rapid repeat fires cleanly!
frame([0,-.10,0,0,0]);
assert.equal(pressed.size,0);
time+=80;
frame([0,-.10,0,0,0]);
frame([0,.02,0,0,0]);
assert.deepEqual(events.splice(0),[61]);
frame([0,-.10,0,0,0]);time+=100;settle();

// 3h. Intentional 2-finger and 3-finger chords fire all chord notes together!
frame([0,.14,0,.13,0]);
assert.deepEqual(events.splice(0),[61,63]);
frame([0,0,0,0,0]);time+=100;settle();
frame([.14,0,.14,0,.13]);
assert.deepEqual(events.splice(0),[60,62,64]);
frame([0,0,0,0,0]);time+=100;settle();

// 4. Touch keys mode: ignores 1-frame noise, fires on 2 frames, releases on 2 empty frames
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

console.log('All v24 pure fingertip impulse tests passed');
