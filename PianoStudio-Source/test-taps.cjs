const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const code=fs.readFileSync('app.js','utf8');
const caseCode=code.slice(code.indexOf('function resetStroke('),code.indexOf('let soundTestTimer'));
const events=[],pressed=new Map();
const context={pressed,feed:{videoHeight:540,videoWidth:960},taps:[4,8,12,16,20],unit:60,
 $:()=>({value:5}),mix:(a,b,t)=>a+(b-a)*t,clamp:(v,a,b)=>Math.max(a,Math.min(v,b)),
 releaseNote:id=>pressed.delete(id),pressNote:(id,p)=>{events.push(p);pressed.set(id,p)},
 isDown:p=>[...pressed.values()].includes(p),noteText:String,vecDelta:(a,b)=>a.map((x,i)=>x-b[i]),
 dot:(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0)};
vm.runInNewContext(caseCode,context);
let time=0;
const tr={id:1,f:Array.from({length:5},()=>({last:-Infinity}))};
function frame(fingers=[],x=0,depth=0){
 const model=Array.from({length:21},(_,i)=>({x:.25+i*.012+x,y:i===0?.85:.6}));
 const hand={fingers:tr.f.map((_,i)=>({v:[fingers.includes(i)?-.18:0,depth,0]}))};
 const motion=context.prepareStroke(tr,hand,model,time+=35);
 if(motion)tr.f.forEach((f,i)=>context.checkFinger(f,'air/1/'+i,60+i,hand.fingers[i].v,null,time,motion[i],200+x*960));
}
function settle(){for(let i=0;i<9;i++)frame()}
settle();
for(let i=0;i<60;i++)frame([],Math.sin(i/5)*.045,Math.sin(i/5)*.1);
settle();frame([0,1,2,3,4]);frame();settle();frame([0,1,2,3]);frame();settle();
assert.deepEqual(events,[]);
for(const chord of [[1],[1,3],[0,2,4]]){
 frame(chord);frame(chord);frame();frame();
 assert.deepEqual(events.splice(0),chord.map(i=>60+i));frame(chord);
 assert.equal(pressed.size,0);time+=300;settle();
}
console.log('Tap tests passed');
