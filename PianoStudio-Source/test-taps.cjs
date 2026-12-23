const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const code=fs.readFileSync('app.js','utf8');
const filterCode=code.slice(code.indexOf('function vecDelta('),code.indexOf('function calibrationText('));
const caseCode=code.slice(code.indexOf('const fingerScale='),code.indexOf('let soundTestTimer'));
const touchCode=code.slice(code.indexOf('function checkTouchFinger('),code.indexOf('function trackHands('));
const events=[],pressed=new Map();
const keys=Array.from({length:109},(_,p)=>({p,black:[1,3,6,8,10].includes(p%12)}));
const context={pressed,feed:{videoHeight:480,videoWidth:640},taps:[4,8,12,16,20],unit:60,keys,
 W:960,H:540,topY:100,kh:300,flipX:true,flipY:true,
 lastTap:-Infinity,outsideTap:-Infinity,lastTapPitch:'',lastHint:'',
 videoX:x=>(context.flipX?1-x:x)*960,videoY:y=>(context.flipY?1-y:y)*540,
 localStorage:{getItem:()=>null,setItem:()=>{}},
 $:()=>({value:5,textContent:''}),mix:(a,b,t)=>a+(b-a)*t,clamp:(v,a,b)=>Math.max(a,Math.min(v,b)),
 hit:()=>60,releaseNote:id=>pressed.delete(id),pressNote:(id,p)=>{events.push(p);pressed.set(id,p)},
 isDown:p=>[...pressed.values()].includes(p),noteText:String};
vm.runInNewContext(filterCode+'\n'+caseCode+'\n'+touchCode,context);

// 1. Snappy One-Euro filter suppresses stationary jitter while converging fast
{
 const tr={};
 const rawJitter=Array.from({length:40},(_,k)=>{
   const jx=((k%2?1:-1)*0.004),jy=((k%3===0?1:-1)*0.006);
   return Array.from({length:21},(_,i)=>({x:.5+i*.005+jx,y:.5+jy,z:0}));
 });
 const outX=[];
 for(const pts of rawJitter)outX.push(context.smoothModel(tr,pts,1/30)[8].x);
 const steady=outX.slice(10);
 const spanPx=(Math.max(...steady)-Math.min(...steady))*960;
 assert.ok(spanPx<3.2,'Expected stationary jitter < 3.2px (was '+spanPx.toFixed(2)+'px)');
 // Fast jump of 120px should converge within 3 frames (low lag!)
 for(let k=0;k<3;k++){
   const pts=Array.from({length:21},(_,i)=>({x:.625+i*.005,y:.5,z:0}));
   context.smoothModel(tr,pts,1/30);
 }
 assert.ok(Math.abs(tr.lmFilters[8][0].x-(.625+8*.005))*960<10,'Expected fast convergence in 3 frames');
}

// 2. View-corrected Front camera (180°): moving index finger DOWN on screen (raw y DECREASES)
//    increases v[0] (dipY) positively, and NEVER triggers other fingers even if raw palm span wobbles!
{
 const tr={id:99,f:Array.from({length:5},()=>({last:-Infinity}))};
 const makeRawHand=(indexDipScreen=0,spanWobble=0)=>{
   // In Front 180° (flipY=true): wrist at raw y=0.15 (bottom of screen), fingertips at raw y=0.55 (top).
   // Moving fingertip DOWN on screen = raw y DECREASES!
   const pts=Array.from({length:21},()=>({x:.5,y:.35,z:0}));
   pts[0]={x:.5,y:.15,z:0};
   pts[9]={x:.5,y:.35+spanWobble,z:0};
   const roots=[1,5,9,13,17],tips=[4,8,12,16,20];
   for(let i=0;i<5;i++){
     const fx=.35+i*.07;
     pts[roots[i]]={x:fx,y:.35+(i===2?spanWobble:0),z:0};
     pts[roots[i]+1]={x:fx,y:.42,z:0};
     pts[roots[i]+2]={x:fx,y:.49,z:0};
     const dy=i===1?-indexDipScreen:0; // raw y decreases when pressing down on screen!
     pts[tips[i]]={x:fx,y:.55+dy,z:0};
   }
   return pts;
 };
 let t=100;
 for(let k=0;k<8;k++){
   const m=makeRawHand(0,0);
   const h=context.describeHand(m,null,'Right',tr);
   const st=context.prepareStroke(tr,h,m,t+=33);
   if(st)tr.f.forEach((f,i)=>context.checkFinger(f,i,'air/99/'+i,60+i,st.values[i],t,st.press[i],st.lift[i],st.pressThresh[i],st.liftThresh[i],200+i*60,260));
 }
 assert.deepEqual(events,[]);
 // Tap index finger down on screen (+0.045 raw y drop) WITH a +12% raw palm-span wobble!
 const mTap=makeRawHand(0.045,0.025);
 const hTap=context.describeHand(mTap,null,'Right',tr);
 const stTap=context.prepareStroke(tr,hTap,mTap,t+=33);
 assert.ok(stTap);
 tr.f.forEach((f,i)=>context.checkFinger(f,i,'air/99/'+i,60+i,stTap.values[i],t,stTap.press[i],stTap.lift[i],stTap.pressThresh[i],stTap.liftThresh[i],200+i*60,260));
 // ONLY index finger (61) must play — ZERO other fingers!
 assert.deepEqual(events.splice(0),[61]);
 pressed.clear();
}

// 3. Synthetic stroke tests: sympathetic neighbor suppression, chords, lift-tap, fist/whole-hand rejection
let time=0;
const tr={id:1,f:Array.from({length:5},()=>({last:-Infinity}))};
function frame(pressY=[0,0,0,0,0],curl=[0,0,0,0,0],x=0){
 const model=Array.from({length:21},(_,i)=>({x:.25+i*.012+x,y:i===0?.85:.6}));
 const hand={size:.25,fingers:tr.f.map((_,i)=>({v:[pressY[i],0,curl[i]]}))};
 const st=context.prepareStroke(tr,hand,model,time+=33);
 if(st)tr.f.forEach((f,i)=>context.checkFinger(f,i,'air/1/'+i,60+i,st.values[i],time,st.press[i],st.lift[i],st.pressThresh[i],st.liftThresh[i],200+i*60+x*960,260));
}
function settle(){for(let i=0;i<9;i++)frame()}
settle();
// Slow sway / jitter / whole-hand / 4-finger / fist -> 0 false notes
for(let i=0;i<50;i++)frame([0,0,0,0,0],[0,0,0,0,0],Math.sin(i/5)*.04);
settle();
frame([-.18,-.18,-.18,-.18,-.18]);frame();settle();
frame([-.18,-.18,-.18,-.18,0]);frame();settle();
frame([0,0,0,0,0],[.2,.2,.2,.2,.2]);frame([0,0,0,0,0],[.2,.2,.2,.2,.2]);frame();settle();
assert.deepEqual(events,[]);

// Sympathetic neighbor drag: middle finger (2) presses strongly (.18), neighbors (1, 3) drag down (.095)
// Winner-take-all MUST fire ONLY middle finger (62), suppressing sympathetic neighbors 61 & 63!
frame([.01,.095,.18,.095,.01]);
assert.deepEqual(events.splice(0),[62]);
frame();settle();

// Intentional 2-finger and 3-finger chords fire ALL chord notes cleanly on frame 1!
frame([0,.16,0,.15,0]);
assert.deepEqual(events.splice(0),[61,63]);
frame();settle();
frame([.16,0,.16,0,.16]);
assert.deepEqual(events.splice(0),[60,62,64]);
frame();settle();

// Tabletop lift-and-tap chords (negative pressY = lift UP on screen, then return to 0)
for(const chord of [[1],[1,3],[0,2,4]]){
 const up=[0,0,0,0,0];chord.forEach(i=>up[i]=-.18);
 frame(up);frame(up);frame();frame();
 assert.deepEqual(events.splice(0),chord.map(i=>60+i));
 frame(up);assert.equal(pressed.size,0);time+=300;settle();
}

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

console.log('All v23 direct-GPU, view-corrected, and finger-isolation tests passed');
