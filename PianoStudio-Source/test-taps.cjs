const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const code=fs.readFileSync('app.js','utf8');
const filterCode=code.slice(code.indexOf('function vecDelta('),code.indexOf('function calibrationText('));
const caseCode=code.slice(code.indexOf('const fingerScale='),code.indexOf('let soundTestTimer'));
const touchCode=code.slice(code.indexOf('function checkTouchFinger('),code.indexOf('function trackHands('));
const events=[],pressed=new Map();
const keys=Array.from({length:109},(_,p)=>({p,black:[1,3,6,8,10].includes(p%12)}));
const context={pressed,feed:{videoHeight:540,videoWidth:960},taps:[4,8,12,16,20],unit:60,keys,
 W:960,H:540,topY:100,kh:300,lastTap:-Infinity,outsideTap:-Infinity,lastTapPitch:'',lastHint:'',
 videoX:x=>x*960,videoY:y=>y*540,
 localStorage:{getItem:()=>null,setItem:()=>{}},
 $:()=>({value:5,textContent:''}),mix:(a,b,t)=>a+(b-a)*t,clamp:(v,a,b)=>Math.max(a,Math.min(v,b)),
 hit:()=>60,releaseNote:id=>pressed.delete(id),pressNote:(id,p)=>{events.push(p);pressed.set(id,p)},
 isDown:p=>[...pressed.values()].includes(p),noteText:String};
vm.runInNewContext(filterCode+'\n'+caseCode+'\n'+touchCode,context);

// 1. One-Euro filter suppresses stationary ±5px jitter by >75% while tracking fast moves cleanly
{
 const tr={};
 const rawJitter=Array.from({length:40},(_,k)=>{
   const jx=((k%2?1:-1)*0.0052),jy=((k%3===0?1:-1)*0.009);
   return Array.from({length:21},(_,i)=>({x:.5+i*.005+jx,y:.5+jy,z:0}));
 });
 const outX=[];
 for(const pts of rawJitter){
   const s=context.smoothModel(tr,pts,1/30);
   outX.push(s[8].x);
 }
 const steady=outX.slice(10);
 const spanPx=(Math.max(...steady)-Math.min(...steady))*960;
 assert.ok(spanPx<2.6,'Expected stationary jitter < 2.6px (was '+spanPx.toFixed(2)+'px)');
 // Fast jump of 120px (0.125 normalized) should converge within 5 frames
 for(let k=0;k<5;k++){
   const pts=Array.from({length:21},(_,i)=>({x:.625+i*.005,y:.5,z:0}));
   context.smoothModel(tr,pts,1/30);
 }
 const finalX=tr.lmFilters[8][0].x;
 assert.ok(Math.abs(finalX-(.625+8*.005))*960<14,'Expected fast move to converge rapidly');
}

// 2. 3D worldLandmarks linear bend angle fires cleanly even with zero 2D y change
{
 const flatModel=Array.from({length:21},(_,i)=>({x:.3+i*.01,y:.5,z:0}));
 const makeWorld=(bendDeg)=>{
   const w=Array.from({length:21},(_,i)=>({x:0,y:-i*.01,z:0}));
   // Index finger: wrist 0 -> MCP 5 -> PIP 6 -> DIP 7 -> TIP 8
   const rad=bendDeg*Math.PI/180;
   w[0]={x:0,y:0,z:0};
   w[5]={x:0,y:-.08,z:0};
   w[6]={x:0,y:-.08-.04*Math.cos(rad),z:.04*Math.sin(rad)};
   w[7]={x:0,y:w[6].y-.025*Math.cos(rad*2),z:w[6].z+.025*Math.sin(rad*2)};
   w[8]={x:0,y:w[7].y-.02*Math.cos(rad*2),z:w[7].z+.02*Math.sin(rad*2)};
   return w;
 };
 const hRest=context.describeHand(flatModel,makeWorld(10),'Right');
 const hBent=context.describeHand(flatModel,makeWorld(28),'Right');
 const deltaCurl=hBent.fingers[1].v[3]-hRest.fingers[1].v[3];
 assert.ok(deltaCurl>.07,'Expected 18deg 3D bend delta > 0.07 (got '+deltaCurl.toFixed(3)+')');
}

// 3. Stroke tests: jitter, droop, slide, 4/5-finger motion, fist = 0 false notes;
//    lift-tap chords, direct tap, curl tap, AND front-webcam upward-y curl tap all fire!
let time=0;
const tr={id:1,f:Array.from({length:5},()=>({last:-Infinity}))};
function frame(fingers=[],x=0,depth=0,curl=[],down=[]){
 const model=Array.from({length:21},(_,i)=>({x:.25+i*.012+x,y:i===0?.85:.6}));
 const hand={fingers:tr.f.map((_,i)=>({v:[
   fingers.includes(i)?-.18:down.includes(i)?.15:0,
   depth,
   0,
   curl.includes(i)?.20:0
 ]}))};
 const motion=context.prepareStroke(tr,hand,model,time+=35);
 if(motion)tr.f.forEach((f,i)=>context.checkFinger(f,i,'air/1/'+i,60+i,motion.smoothed[i],null,time,motion.deltas[i],200+x*960,260));
}
function settle(){for(let i=0;i<9;i++)frame()}
settle();
for(let i=0;i<60;i++)frame([],Math.sin(i/5)*.045,Math.sin(i/5)*.1);
settle();frame([0,1,2,3,4]);frame();settle();frame([0,1,2,3]);frame();settle();
// Making a fist (all 5 fingers curling) must trigger 0 notes
frame([],0,0,[0,1,2,3,4]);frame([],0,0,[0,1,2,3,4]);frame();settle();
assert.deepEqual(events,[]);
// Tabletop lift-and-tap chords (1, 2, 3 fingers)
for(const chord of [[1],[1,3],[0,2,4]]){
 frame(chord);frame(chord);frame();frame();
 assert.deepEqual(events.splice(0),chord.map(i=>60+i));frame(chord);
 assert.equal(pressed.size,0);time+=300;settle();
}
// Direct downward tap & curl tap
frame([],0,0,[],[1]);frame([],0,0,[],[1]);
assert.deepEqual(events.splice(0),[61]);
settle();
frame([],0,0,[2],[]);frame([],0,0,[2],[]);
assert.deepEqual(events.splice(0),[62]);
settle();
// Front-facing laptop webcam curl tap: raw y moves UP (negative v[0]) while finger curls!
frame([1],0,0,[1],[]);frame([1],0,0,[1],[]);
assert.deepEqual(events.splice(0),[61]);
settle();

// 4. Air touch mode: ignores 1-frame blip, fires on 2 frames, releases on 2 empty frames
{
 const f={};
 context.checkTouchFinger(f,'air/2/1',64,1000,300,200);
 assert.deepEqual(events,[]);
 context.checkTouchFinger(f,'air/2/1',undefined,1035,300,90);
 context.checkTouchFinger(f,'air/2/1',64,1070,300,200);
 context.checkTouchFinger(f,'air/2/1',64,1105,300,200);
 assert.deepEqual(events.splice(0),[64]);
 assert.equal(pressed.get('air/2/1'),64);
 context.checkTouchFinger(f,'air/2/1',undefined,1140,300,90);
 assert.equal(pressed.get('air/2/1'),64);
 context.checkTouchFinger(f,'air/2/1',undefined,1175,300,90);
 assert.equal(pressed.has('air/2/1'),false);
}

console.log('All v22 tracking and tap tests passed');
