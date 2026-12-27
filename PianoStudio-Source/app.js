'use strict';
const $=id=>document.getElementById(id), clamp=(n,l,h)=>Math.max(l,Math.min(n,h)), mix=(a,b,t)=>a+(b-a)*t;
function after(arr,t,key='t'){let l=0,h=arr.length;while(l<h){let m=(l+h)>>1;if(arr[m][key]<=t)l=m+1;else h=m}return l}
let timer,live=false,repeating=false;
function notify(s){$('msg').textContent=s;$('msg').hidden=false;clearTimeout(timer);timer=setTimeout(()=>$('msg').hidden=true,5500)}
const keys=[],colors=['#67a6ff','#50d5b9'];let whites=0;
for(let p=21;p<=108;p++){let black=[1,3,6,8,10].includes(p%12);keys[p]={p,black,x:black?whites:whites++ +.5}}
const presets=['Ode to Joy','Twinkle, Twinkle, Little Star','Jingle Bells'];
function preset(id){
 const melody=[
 '3345 5432 1123 3.2+2- 3345 5432 1123 2.1+1- 2231 23+4+31 23+4+32 103- 3345 5432 1123 2.1+1-',
 '1155 665- 4433 221- 5544 332- 5544 332- 1155 665- 4433 221-',
 '333- 333- 3512 3--- 4444 4333 3223 2-5- 333- 333- 3512 3--- 4444 4333 3554 2-1-'
 ][id].split(' ');
 const harmony=['CGCGCGCCGCGGCGCC','CFFC GCGC CFFC'.replaceAll(' ',''),'CCCCFCGGCCCCFCGC'][id];
 const notes=[],ped=[[],[],[]],bpm=[94,88,112][id];
 melody.forEach((s,i)=>{
 let b=i*4;
 for(let j=0;j<s.length;){
 let p=[55,60,62,64,65,67,69][+s[j++]],d=1;
 while(j<s.length&&'-.+'.includes(s[j]))d+=({'-':1,'.':.5,'+':-.5})[s[j++]];
 notes.push({p,b,e:b+d,h:1});b+=d}
 const chord={C:[48,55,52,55],G:[43,50,47,50],F:[41,48,45,48]}[harmony[i]];
 chord.forEach((p,k)=>{if(i<melody.length-1||k!==3)notes.push({p,b:i*4+k,e:i*4+(i===melody.length-1?4:k+1),h:0})});
 ped[2].push({b:i*4+.08,on:true},{b:i*4+3.89,on:false})
 });
 return prepare(notes,ped,[{b:0,s:60/bpm}],[{b:0,n:4,d:4}])
}
function readSong(data){
 const raw=new Uint8Array(data),decode=a=>new TextDecoder().decode(a).trim();
 if(decode(raw.subarray(0,4))==='MThd')return readMidi(data);
 let text;
 if(raw[0]===80&&raw[1]===75){
   let total=0;
   const files=StudioHands.unzipSync(raw,{filter(file){
     if(!/\.(musicxml|xml)$/i.test(file.name))return false;
     if((total+=file.originalSize)>16000000)throw Error('Compressed score is too large');
     return true;
   }});
   const index=decode(files['META-INF/container.xml']||new Uint8Array());
   const path=new DOMParser().parseFromString(index,'application/xml').querySelector('rootfile')?.getAttribute('full-path');
   const score=files[path]||files[Object.keys(files).find(k=>!k.startsWith('META-INF/'))];
   if(!score)throw Error('Missing MusicXML score');
   text=decode(score);
 }else text=decode(raw);
 const notes=[],meter=[{b:0,n:4,d:4}],tempo=[{b:0,s:.5}],ped=[[],[],[]];
 const time=(b,bpm)=>{if(!(bpm>=1&&bpm<=1500))throw Error('Invalid tempo');tempo.push({b,s:60/bpm})};
 function push(b,p,d,h){
   if(!Number.isInteger(p)||p<21||p>108||!(b>=0&&d>0&&b+d<=100000)||notes.length>=250000)throw Error('Check note range A0–C8, start and duration.');
   const note={b,p,e:b+d,h};notes.push(note);return note;
 }
 if(text.startsWith('<')){
   if(/<!ENTITY/i.test(text))throw Error('XML entities are unsupported');
   const xml=new DOMParser().parseFromString(text,'application/xml');
   if(xml.documentElement.localName!=='score-partwise')throw Error('Use partwise MusicXML');
   const parts=xml.querySelectorAll('score-partwise > part');
   for(const [i,part] of [...parts].entries()){
     let div=1,start=0,len=4;
     const grand=!![...part.querySelectorAll('staff,staves')].some(s=>+s.textContent===2),ties=new Map();
     for(const measure of part.children){
       let cursor=start,end=start,last=start;
       for(const el of measure.children){
         const get=(k,f='')=>el.querySelector(k)?.textContent.trim()??f;
         if(el.localName==='attributes'){
           div=+get('divisions',div);if(!(div>0))throw Error('Invalid divisions');
           const n=+get('time beats'),d=+get('time beat-type');
           if(n>=1&&n<=32&&[1,2,4,8,16,32].includes(d)){len=4*n/d;if(!i)meter.push({b:start,n,d})}
         }
         const sound=el.matches('sound')?el:el.querySelector('sound');
         const bpm=sound?.getAttribute('tempo')||get('per-minute');
         if(bpm)time(cursor,+bpm);
         const type=el.querySelector('pedal')?.getAttribute('type');
         if(type)ped[2].push({b:cursor,on:type!=='stop'});
         const dur=+get('duration')/div;
         if(el.localName==='backup')cursor=Math.max(start,cursor-dur);
         if(el.localName==='forward')cursor+=dur;
         if(el.localName==='note'&&dur>0){
           if(!el.querySelector('chord')){last=cursor;cursor+=dur}
           const step=get('pitch step');
           if(step){
             const p=12*(+get('pitch octave')+1)+({C:0,D:2,E:4,F:5,G:7,A:9,B:11})[step]+ +get('pitch alter');
             const h=grand?Number(+get('staff',1)===1):parts.length===2?1-i:undefined;
             const k=get('voice')+'/'+get('staff')+'/'+p;
             let q=ties.get(k);
             if(q&&el.querySelector('tie[type="stop"]'))q.e=last+dur;
             else q=push(last,p,dur,h);
             if(el.querySelector('tie[type="start"]'))ties.set(k,q);else ties.delete(k);
           }
         }
         end=Math.max(end,cursor);
       }
       start=end>start?end:start+len;
     }
   }
 }else{
   let cursor=0,seconds=false;
   for(let line of text.split(/\r?\n/)){
     line=line.replace(/\/\/.*$/,'').trim();
     if(!line||/^[#;]/.test(line))continue;
     const bpm=line.match(/^(?:tempo|bpm)[ :=]+([\d.]+)$/i);
     if(bpm){time(cursor,+bpm[1]);continue}
     if(/^(beat|start|time|seconds)\b/i.test(line)){seconds=/^(time|seconds)/i.test(line);continue}
     let fields=line.split(/[\s,;|]+/).filter(Boolean);
     const timed=isFinite(fields[0])&&fields.length>=3;
     if(timed)cursor=+fields.shift()*(seconds?1/tempo.at(-1).s:1);
     let hand;
     if(/^(lh?|rh?|left|right)$/i.test(fields.at(-1)))hand=+(/^r/i.test(fields.pop()));
     if(fields.length===2&&isFinite(fields[1]))fields=[fields[0]+':'+(+fields[1]*(seconds?1/tempo.at(-1).s:1))];
     for(const entry of fields){
       let [token,d='1']=entry.split(':'),dur=+d;
       if(!(dur>0&&dur<=100000))throw Error('Invalid duration');
       for(let name of token.split('+')){
         if(/^(r|rest|-)$/i.test(name))continue;
         const m=name.match(/^([A-G])([#b]?)([0-8])$/i);
         const p=m?12*(+m[3]+1)+({C:0,D:2,E:4,F:5,G:7,A:9,B:11})[m[1].toUpperCase()]+(m[2]?m[2]==='#'?1:-1:0):Number(name);
         push(cursor,p,dur,hand);
       }
       cursor+=dur;
     }
   }
 }
 if(!notes.length)throw Error('No playable notes found');
 for(const a of [meter,tempo,...ped])a.sort((x,y)=>x.b-y.b);
 return prepare(notes,ped,tempo,meter);
}

function readMidi(bytes){
 const {header,tracks}=parseMidi(new Uint8Array(bytes)),ppq=header.ticksPerBeat;
 if(!ppq||header.format>1)throw Error('Use a type 0 or 1 MIDI with beat timing.');
 let events=[],notes=[],ped=[[],[],[]],tempo=[{b:0,s:.5}],meter=[{b:0,n:4,d:4}],open=new Map(),end=0;
 const melodic=tracks.filter(tr=>tr.some(e=>e.type==='noteOn'&&e.channel!==9));
 const labels=melodic.map(tr=>tr.find(e=>e.type==='trackName')?.text||'');
 const sides=labels.map(name=>/\b(left|lh)\b/i.test(name)?0:/\b(right|rh)\b/i.test(name)?1:undefined);
 if(melodic.length===2&&sides.includes(undefined)){
   const mean=melodic.map(tr=>{const a=tr.filter(e=>e.type==='noteOn');return a.reduce((s,n)=>s+n.noteNumber,0)/a.length});
   const first=sides[0]??(sides[1]!=null?1-sides[1]:Number(mean[0]>=mean[1]));
   if(sides.some(h=>h!=null)||Math.abs(mean[0]-mean[1])>=4)sides.splice(0,2,first,1-first);
 }
 for(let tr of tracks){let tick=0,side=sides[melodic.indexOf(tr)];for(let e of tr){tick+=e.deltaTime;e.h=side;e.b=tick/ppq;events.push(e)}}
 events.sort((a,b)=>a.b-b.b);
 for(let e of events){
 let b=end=e.b,p=e.noteNumber,k=e.channel*128+p;
 if(e.type==='setTempo'&&e.microsecondsPerBeat)tempo.push({b,s:e.microsecondsPerBeat/1e6});
 if(e.type==='timeSignature'&&e.numerator>0&&e.numerator<=32&&e.denominator<=16)meter.push({b,n:e.numerator,d:e.denominator});
 if(e.channel===9)continue;
 if(e.type==='controller'&&[64,66,67].includes(e.controllerType))ped[[67,66,64].indexOf(e.controllerType)].push({b,on:e.value>=64});
 if(!(p>=21&&p<=108))continue;
 if(e.type==='noteOn'||e.type==='noteOff'){
 let old=open.get(k);if(old){old.e=b;open.delete(k)}
 if(e.type==='noteOn'&&e.velocity){let n={b,p,h:e.h,velocity:e.velocity};notes.push(n);open.set(k,n)}
 }}
 for(let n of open.values())n.e=Math.min(n.b+4,end);
 if(!notes.length)throw Error('No piano notes in the A0–C8 range.');
 if(notes.length>250000||end>100000||!isFinite(end))throw Error('This MIDI is too large for the player.');
 return prepare(notes,ped,tempo,meter)
}
// Retain the outer melody and bass. Choose harmonies that fill each
// octave without packing adjacent semitones together.
function simplifyPassage(notes){
 const kept=[],held=[[],[]];
 let index=0;
 while(index<notes.length){
   const start=notes[index].t, beatStart=notes[index].b;
   const pitches=new Map();
   while(index<notes.length && notes[index].t-start<=.018){
     const n=notes[index++];
     if(!pitches.has(n.p)||pitches.get(n.p).u<n.u)pitches.set(n.p,n);
   }
   const chord=[...pitches.values()].sort((a,b)=>a.p-b.p);
   let split=0,best=Infinity;
   for(let k=0;k<=chord.length;k++){
     const a=chord[0].p,b=chord.at(-1).p;
     let cost=0;
     if(k)cost+=Math.max(0,chord[k-1].p-a-12)*4+Math.max(0,chord[k-1].p-59);
     if(k<chord.length)cost+=Math.max(0,b-chord[k].p-12)*4+Math.max(0,57-chord[k].p);
     cost+=Math.abs(2*k-chord.length)*.7;
     if(cost<best){best=cost;split=k}
   }
   for(const h of [0,1]){
     const pool=chord.filter((n,j)=>(n.h??Number(j>=split))===h);if(h)pool.reverse();
     if(!pool.length)continue;
     const chosen=[pool[0]];
     const available=pool.slice(1).filter(n=>Math.abs(n.p-pool[0].p)<=12);
     while(chosen.length<3 && available.length){
       let pick=0,score=-Infinity;
       for(let j=0;j<available.length;j++){
         const gap=Math.min(...chosen.map(q=>Math.abs(q.p-available[j].p)));
         const interval=Math.abs(available[j].p-pool[0].p);
         const value=gap+([3,4,5,7,8,9].includes(interval)?3:0);
         if(value>score){pick=j;score=value}
       }
       if(score<2)break;
       chosen.push(available.splice(pick,1)[0]);
     }
     const combined=chosen.slice();
     for(const old of held[h]){
       if(old.u<=start)continue;
       if(combined.length<3 && combined.every(n=>n.p!==old.p && Math.abs(old.p-n.p)<=12))combined.push(old);
       else {old.e=beatStart;old.u=start;old.stop=Math.min(old.stop,start)}
     }
     for(const n of chosen){n.h=h;kept.push(n)}
     held[h]=combined;
   }
 }
 return kept.sort((a,b)=>a.t-b.t||a.p-b.p);
}

// One repeatable performance timeline for the mixer, key lights and IK.
// Keep b/e untouched so engraving and the tempo map stay on the original score.
function humanize(notes,seconds){
 let seed=4127;
 const noise=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)*2-1;
 let previous=-Infinity;
 for(let i=0;i<notes.length;){
   const first=notes[i],t=first.t;
   let j=i+1;
   while(j<notes.length && notes[j].t===t)j++;
   const gap=Math.min(t-previous,(notes[j]?.t??Infinity)-t);
   const count=j-i;
   const room=clamp((gap-.045)/.09,0,1)*clamp((12-count)/7,0,1);
   const grid=seconds(Math.round(first.b*4)/4);
   const pull=clamp(.27*(grid-t),-.007,.007);
   const shift=room*(pull+.0025*noise());
   const spread=room*(.003+.0015*noise());
   const phrase=.81+.032*Math.cos(first.b*Math.PI/2)+.025*noise();
   let delay=0;
   for(let k=i;k<j;k++){
     const n=notes[k],len=n.u-t;
     if(k>i&&n.p!==notes[k-1].p)delay=spread*(k-i)/(count-1);
     n.t=Math.max(0,t+shift+delay);
     const trimmed=Math.min(.016,len*.055)*(.55+.45*noise())*room;
     const end=n.t+len-trimmed;
     const sustained=n.stop>n.u;
     n.u=sustained?Math.min(n.stop,end):end;
     if(!sustained)n.stop=n.u;
     const touch=clamp(((n.velocity??80)-80)/80,-1,.6);
     const backing=count>1&&n.p!==notes[j-1].p ? .93 : 1;
     n.gain=clamp((phrase+.22*touch+.04*noise())*backing,.47,.97);
   }
   previous=t;i=j;
 }
 const next=new Map();
 for(let i=notes.length-1;i>=0;i--){
   const n=notes[i],again=next.get(n.p);
   if(again!=null&&again>n.t){
     if(n.stop===n.u)n.stop=Math.min(n.stop,again);
     n.u=Math.min(n.u,again);
   }
   next.set(n.p,n.t);
 }
}

function prepare(notes,ped,tempo,meter){
 let prev=tempo[0];prev.t=0;
 for(let q of tempo){q.t=prev.t+(q.b-prev.b)*prev.s;prev=q}
 const seconds=b=>{let q=tempo[after(tempo,b,'b')-1];return q.t+(b-q.b)*q.s};
 const beat=t=>{let q=tempo[after(tempo,t)-1];return q.b+(t-q.t)/q.s};
 notes.sort((a,b)=>a.b-b.b||a.p-b.p);
 let last=0,lo=108,hi=21;
 for(let n of notes){n.e=Math.max(n.e,n.b+.02);n.t=seconds(n.b);n.u=seconds(n.e);n.x=keys[n.p].x;last=Math.max(last,n.e);lo=Math.min(lo,n.p);hi=Math.max(hi,n.p)}
 for(let a of ped){for(let q of a)q.t=seconds(q.b);if(a.length&&a.at(-1).on)a.push({b:last,t:seconds(last),on:false})}
 const down=(i,t)=>{let a=ped[i],j=after(a,t)-1;return j>=0&&a[j].on?a[j]:null};
 let duration=seconds(last);
 for(let n of notes){
 n.stop=n.u;
 for(let i of [1,2]){let a=ped[i],j=after(a,n.u);if(a[j-1]?.on&&(i===2||a[j-1].t>=n.t)&&a[j])n.stop=Math.max(n.stop,Math.min(n.u+10,a[j].t))}
 duration=Math.max(duration,n.stop)
 }
 if($('simplify').checked){splitHands(notes,3);notes=simplifyPassage(notes)}
 if(humanEnabled)humanize(notes,seconds);
 const bars=[];
 for(let b=0;b<last-.00001;){
 let j=after(meter,b+.00001,'b'),{n,d}=meter[j-1],end=Math.min(b+4*n/d,meter[j]?.b??Infinity);
 if(end<=b||bars.length>30000)throw Error('Invalid or excessively long score.');
 bars.push({b,end,n,d,notes:[]});b=end}
 let fragments=0;for(let n of notes){for(let j=Math.max(0,after(bars,n.b,'b')-1);j<bars.length&&bars[j].b<n.e-1e-6;j++){if(++fragments>500000)throw Error("Too many overlapping sustained notes.");bars[j].notes.push(n)}}
 let poses=plan(notes);
 const strikes = playbackNotes(notes);
 return {seconds,strikes,byHand:[0,1].map(h=>strikes.filter(n=>n.h===h)),timelines:keyTimelines(strikes),notes,poses,down,duration:duration+.25,beat,bars,lo,hi,tempo}
}
// Choose an ordered split for each chord, then solve the fingering for each hand.
// Test whether an ordered set of key contacts shares a wrist position
// using the same lateral finger limits as the mesh solver.
function fitsHand(keysHeld,h,limit){
 if(keysHeld.length>limit)return false;
 if(keysHeld.length<2)return true;
 const dir=h?1:-1;
 const x=keysHeld.map(n=>dir*n.x).sort((a,b)=>a-b);
 if(x.at(-1)-x[0]>7.07)return false;
 // The leftmost available finger that fits a fixed wrist leaves the
 // largest remaining choice. Try every lower boundary of a feasible wrist.
 for(let i=0;i<x.length;i++)for(let f=i;f<=5-x.length+i;f++){
   const wrist=x[i]-maximum[f];
   let j=0;
   for(const pos of x){
     while(j<5&&pos-wrist>maximum[j]+1e-6)j++;
     if(j===5||pos-wrist<minimum[j]-1e-6){j=6;break}
     j++;
   }
   if(j<=5)return true;
 }
 return false;
}

function shareChords(groups,limit=5){
 // Store the next original attack for each hand before moving any notes.
 const upcoming=[-1,-1],future=new Int32Array(groups.length*2);
 for(let i=groups.length-1;i>=0;i--){
   future[2*i]=upcoming[0];future[2*i+1]=upcoming[1];
   for(const n of groups[i])upcoming[n.h]=i;
 }
 const held=[new Map(),new Map()],last=[null,null];
 const bounds=a=>{
   let low=Infinity,high=-Infinity;
   for(const n of a){low=Math.min(low,n.x);high=Math.max(high,n.x)}
   return {low,high,x:(low+high)/2};
 };
 for(let i=0;i<groups.length;i++){
   const g=groups[i],t=g.reduce((v,n)=>Math.min(v,n.t),Infinity);
   for(const live of held)for(const [p,n] of live)if(n.u<=t+.001)live.delete(p);
   const unique=new Map();
   for(const n of g){
     held[0].delete(n.p);held[1].delete(n.p);
     if(!unique.has(n.p)||unique.get(n.p).u<n.u)unique.set(n.p,n);
   }
   const hits=[[],[]];
   for(const n of unique.values())hits[n.h].push(n);
   const busy=held.map(m=>[...m.values()]);
   for(const from of [0,1]){
     const to=1-from,src=hits[from],other=hits[to].concat(busy[to]);
     if(!src.length||other.length>=limit)continue;
     // Keep the intended part whenever it fits. A sustained sound after
     // key-up doesn't occupy a finger.
     const load=src.length+busy[from].length;
     if(load<=limit && (src.length<2||fitsHand(src,from,limit)))continue;
     const ix=future[i*2+to];
     const next=ix<0?[]:groups[ix].filter(n=>n.h===to);
     const due=next.reduce((v,n)=>Math.min(v,n.t),Infinity);
     let best=null,score=Infinity;
     // Consider either edge, allowing crossed hands. Prefer a complete,
     // balanced grip over a five-finger stretch plus one isolated note.
     for(let k=1;k<=Math.min(src.length,limit-other.length);k++)for(const low of [true,false]){
       const take=low?src.slice(0,k):src.slice(-k);
       const keep=low?src.slice(k):src.slice(0,-k);
       const helper=other.concat(take),original=busy[from].concat(keep);
       if(!fitsHand(helper,to,limit))continue;
       if(original.length<=limit&&!fitsHand(original,from,limit))continue;
       const a=bounds(helper),b=bounds(original);
       const prev=last[to];
       if(prev&&Math.abs(a.x-prev.x)>3+105*Math.max(0,t-prev.t))continue;
       if(next.length){
         const overlap=helper.filter(n=>n.u>due+.002&&!next.some(m=>m.p===n.p));
         if(overlap.length&&!fitsHand(overlap.concat(next),to,limit))continue;
         if(Math.abs(a.x-bounds(next).x)>3+105*Math.max(0,due-t))continue;
       }
       const crossed=original.length&&(to===0?a.x>b.x:a.x<b.x);
       const cost=100*Math.max(0,original.length-limit)+
         Math.abs(helper.length-original.length)*1.3+.5*k+
         (prev?Math.abs(a.x-prev.x)*.14:0)+(crossed?4:0)+
         (original.length?Math.max(0,3.8-Math.abs(a.x-b.x))*2:0);
       if(cost<score){score=cost;best=take}
     }
     if(!best)continue;
     const moved=new Set(best.map(n=>n.p));
     for(const n of g)if(moved.has(n.p)){n.h=to;n.assisted=true}
     break;
   }
   for(const n of unique.values())held[n.h].set(n.p,n);
   for(const h of [0,1])if(g.some(n=>n.h===h))last[h]={t,x:bounds(held[h].values()).x};
 }
}

function splitHands(notes,limit){
 let groups=[],centers=[keys[48].x,keys[64].x];
 // Keep nearly simultaneous, unlabelled notes in the same hand-split
 // decision if the two parts can share them without crossing a rest.
 for(const n of notes){
   const g=groups.at(-1);
   const roll=g&&g.length<8&&n.h==null&&n.t-g[0].t<.046&&
     g.every(q=>q.h==null&&q.p!==n.p&&q.u>n.t)&&g.some(q=>Math.abs(q.x-n.x)>7);
   if(!g||(!roll&&n.t-g[0].t>.018))groups.push([]);
   groups.at(-1).push(n);
 }
 const occupied = [[], []];
 for(let g of groups){
 const onset = g[0].t;
 for (const h of [0,1]) occupied[h] = occupied[h].filter(n => n.u > onset && !g.some(q => q.p === n.p));
 g.sort((a,b)=>a.p-b.p);
 if(g.some(n=>n.h==null)){
 let best=Infinity,split=0;
 for(let k=0;k<=g.length;k++){
 let cost=0;
 for(let h of [0,1]){
 let l=h?k:0,r=h?g.length:k;if(l===r)continue;
 let a=g[l],z=g[r-1],x=(a.x+z.x)/2;
 for (const held of occupied[h]) {
   const span = Math.max(z.x, held.x) - Math.min(a.x, held.x);
   cost += 12 * Math.max(0, span - 7.5);
 }
 if (k && k < g.length && g[k-1].p === g[k].p) cost += 100;
 cost+=Math.abs(x-centers[h])*.8+Math.max(0,z.x-a.x-7)*9+Math.max(0,r-l-5)*20+
 Math.max(0,h?57-a.p:z.p-59)*1.6+1.5
 }
 if(cost<best){best=cost;split=k}
 }
 g.forEach((n,j)=>n.h??=+(j>=split))
 }
 for(let h of [0,1]){let a=g.filter(n=>n.h===h);occupied[h] = [...occupied[h], ...a].slice(-5);if(a.length)centers[h]=mix(centers[h],(a[0].x+a.at(-1).x)/2,.65)}
 }
 shareChords(groups,limit);
 return groups;
}
function plan(notes){
 const groups=splitHands(notes,5);
 // Apply the classical phrase solver before fitting the mesh. Dense
 // arrangements still use the bounded per-chord search for surplus keys.
 if (notes.length <= 4500) {
   try { StudioHands.suggest(groups); }
   catch (error) { console.warn('Using chord fingering for this MIDI',error); }
 }
 return [0,1].map(h=>{
 const dir=h?1:-1,offset=[-2.15,-.94,0,.94,1.88].map(v=>dir*v);
 let frames=[],center=keys[h?64:52].x,held=[],prior=[];
 let seq=groups.map(g=>g.filter(n=>n.h===h)).filter(a=>a.length);
 // Concert MIDI often spreads a grasp across several onsets. Pre-shape
 // one reachable chord while keeping the individual attack clocks.
 const shapes=[];
 for(const a of seq){
   const last=shapes.at(-1),start=Math.min(...a.map(n=>n.t));
   if(last && last.length+a.length<=5 && start-last[0].t<.052 &&
      last.every(n=>n.u>start && a.every(m=>m.p!==n.p&&Math.abs(m.x-n.x)<=7.05)) &&
      Math.abs(a[0].x-a.at(-1).x)<=7.05 && Math.abs(last[0].x-last.at(-1).x)<=7.05){
     last.push(...a);
   }else shapes.push([...a]);
 }
 seq=shapes;
 for(let [j,chord] of seq.entries()){
 let t=Math.min(...chord.map(note => note.t));
 // A doubled MIDI part needs only one finger per physical key.
 chord = [...new Map(chord.map(note => [note.p, note])).values()];
 held=held.filter(n=>n.u>t+.001&&!chord.some(q=>q.p===n.p));
 let targets=[...chord,...held].sort((a,b)=>dir*(a.x-b.x));
 if(targets.length>5||Math.abs(targets[0].x-targets.at(-1).x)>7.55){
 targets=[];for(let n of [...chord,...held])if(targets.length<5&&targets.every(q=>Math.abs(q.x-n.x)<=7.55))targets.push(n);
 targets.sort((a,b)=>dir*(a.x-b.x))
 }
 let best=Infinity,choice,cx;
 function search(idx,fs){
 if(idx<targets.length){
 for(let f=(fs.at(-1)??-1)+1;f<=5-targets.length+idx;f++)search(idx+1,[...fs,f]);return}
 let c=targets.reduce((s,n,i)=>s+n.x-offset[fs[i]],0)/fs.length;
 let cost=Math.abs(c-center)*1.6;
 const low=Math.max(...targets.map((n,i)=>n.x*dir-maximum[fs[i]]));
 const high=Math.min(...targets.map((n,i)=>n.x*dir-minimum[fs[i]]));
 cost+=Math.max(0,low-high)*100;
 for (const old of prior) {
   const assigned = fs.indexOf(old.f);
   if (assigned >= 0 && targets[assigned].p !== old.p && old.u > t - .055) cost += 5;
 }
 for(let [i,n] of targets.entries()){
 let f=fs[i];cost+=(n.x-c-offset[f])**2*.8;
 if(n.f!=null&&f!==n.f)cost+=100;
 if(n.preferred!=null && n.preferred!==f)cost+=3.8;
 if(keys[n.p].black&&(f===0||f===4))cost+=1.35;
 for(let q of prior)if(q.p===n.p&&f!==q.f)cost+=1.5;
 if(i){let gap=Math.abs(n.x-targets[i-1].x),span=f-fs[i-1];cost+=Math.max(0,gap-span-(fs[i-1]===0?2:.6))**2*5+Math.max(0,span-gap-.5)*3}
 }
 for(let k=1;k<=4;k++)for(let q of (seq[j+k]||[]).slice(0,8))cost+=Math.max(0,Math.abs(q.x-c)-2.15)*1.25/k;
 if(cost<best){best=cost;choice=fs;cx=c}
 }
 search(0,[]);center=cx;
 let fingers=offset.map(dx=>({x:center+dx,black:false}));
 targets.forEach((n,i)=>{n.f=choice[i];fingers[n.f]={x:n.x,black:keys[n.p].black,n}});
 // Keep unused fingers between their neighbors.
 for(let f=0;f<5;f++)if(!fingers[f].n){
 let l=f-1,r=f+1;while(l>=0&&!fingers[l].n)l--;while(r<5&&!fingers[r].n)r++;
 fingers[f].x=l>=0&&r<5?mix(fingers[l].x,fingers[r].x,(f-l)/(r-l)):l>=0?fingers[l].x+offset[f]-offset[l]:fingers[r].x+offset[f]-offset[r]
 }
 // Limit thrashing in dense, machine-generated passages. Count both
 // hands so alternating clusters cannot defeat the per-hand cap.
 const burst=after(notes,t+.12)-after(notes,t-.12)>=14;
 frames.push({t,center,fingers,overloaded:burst || chord.length>targets.length || chord.some(n=>!targets.includes(n))});held=targets;prior=targets
 }
 return planContacts(frames,dir)
 })
}
let song,page=null,part=-1;
const V=Vex.Flow;
function rhythm(bar,h){
 const units=Math.max(1,Math.round((bar.end-bar.b)*4)),grid=Array.from({length:units},()=>[]);
 for(let n of bar.notes)if(n.h===h){
 let l=clamp(Math.round((n.b-bar.b)*4),0,units-1),r=clamp(Math.round((n.e-bar.b)*4),l+1,units);
 if(n.b<bar.b&&n.e-bar.b<.125)continue;
 for(let i=l;i<r;i++)grid[i].push(n)
 }
 const parts=[];
 for(let i=0;i<units;){
 let j=i+1;while(j<units&&grid[j].length===grid[i].length&&grid[j].every((n,k)=>grid[i][k]===n))j++;
 while(i<j){
 let len=[16,12,8,6,4,3,2,1].find(x=>x<=j-i&&(i%4===0||x<=4-i%4));
 let ns=[...new Map(grid[i].map(n=>[n.p,n])).values()].sort((a,b)=>a.p-b.p);
 parts.push({b:bar.b+i/4,ns,len});i+=len
 }}
 return parts
}
function score(t){
 let beat=song.beat(t),idx=clamp(after(song.bars,beat,'b')-1,0,song.bars.length-1);
 const measureLabel='Measure '+(idx+1)+' / '+song.bars.length;
 if($('measure').textContent!==measureLabel)$('measure').textContent=measureLabel;
 if(!page||idx<page.start||idx>=page.end)showPage(idx);
 let i=clamp(after(page.points,beat,'b')-1,0,page.points.length-2),a=page.points[i],b=page.points[i+1];
 page.cursor.setAttribute('transform','translate('+mix(a.x,b.x,clamp((beat-a.b)/(b.b-a.b||1),0,1))+',0)')
}
let upcomingPage=null, scoreGeneration=0;
function showPage(index){
 const paper=$('paper');
 if(upcomingPage && upcomingPage.start===index){
   page=upcomingPage;
   paper.replaceChildren(page.svg);
 }else{
   page=engrave(index,paper);
 }
 upcomingPage=null;
 const generation=++scoreGeneration, nextIndex=page.end;
 if(nextIndex>=song.bars.length)return;
 const prepareNext=()=>{
   if(generation!==scoreGeneration)return;
   const detached=document.createElement('div');
   detached.style.cssText='position:fixed;visibility:hidden;left:-20000px;top:0;width:'+paper.clientWidth+'px;height:'+paper.clientHeight+'px';
   document.body.appendChild(detached);
   try {upcomingPage=engrave(nextIndex,detached)}
   catch(error){console.warn('Score preview skipped',error)}
   finally{detached.remove()}
 };
 if(window.requestIdleCallback)requestIdleCallback(prepareNext,{timeout:350});
 else setTimeout(prepareNext,50);
}
function engrave(start,paper){
 let w=paper.clientWidth,height=paper.clientHeight,W=Math.max(330,w*260/height);
 const chunks=[];let total=0;
 for(let j=start;j<song.bars.length&&chunks.length<5;j++){
 let bar=song.bars[j],parts=[rhythm(bar,0),rhythm(bar,1)];
 let width=65+Math.max(...parts.map(a=>a.reduce((s,p)=>s+28+(p.ns.some(n=>keys[n.p].black)?12:0),0)))+(j===start?90:0);
 if(total+width>W&&chunks.length)break;
 chunks.push({bar,parts,width});total+=width
 }
 W=Math.max(total,W);paper.replaceChildren();
 let renderer=new V.Renderer(paper,V.Renderer.Backends.SVG);renderer.resize(W,260);
 let ctx=renderer.getContext(),svg=paper.firstChild;
 svg.setAttribute('viewBox','0 0 '+W+' 260');ctx.setFillStyle('#242837').setStrokeStyle('#242837');
 let x=25,points=[],prev=[null,null];
 for(let [k,{bar,parts,width}] of chunks.entries()){
 let bw=(W-45)*width/total,staves=[],voices=[],beams=[],marks=[],ties=[];
 for(let h of [1,0]){
 let clef=h?'treble':'bass',stave=new V.Stave(x,h?18:130,bw);
 if(!k)stave.addClef(clef);
 if(!k||bar.n!==chunks[k-1].bar.n||bar.d!==chunks[k-1].bar.d)stave.addTimeSignature(bar.n+'/'+bar.d);
 stave.setContext(ctx).draw();staves.push(stave);
 let acc={},ticks=[];
 for(let part of parts[h]){
 let {ns,len}=part,accs=[];
 const pitches=ns.map((n,i)=>{
 let name='ccddeffggaab'[n.p%12]+'/'+(Math.floor(n.p/12)-1),sharp=keys[n.p].black;
 if(!!acc[name]!==sharp)accs.push([i,sharp?'#':'n']);acc[name]=sharp;return name
 });
 let dur=({16:'w',12:'h',8:'h',6:'q',4:'q',3:'8',2:'8',1:'16'})[len];
 let tick=new V.StaveNote({clef,keys:ns.length?pitches:[h?'b/4':'d/3'],duration:dur+([12,6,3].includes(len)?'d':'')+(ns.length?'':'r'),auto_stem:true});
 if([12,6,3].includes(len))V.Dot.buildAndAttach([tick]);
 for(let [i,type] of accs)tick.addModifier(new V.Accidental(type),i);
 if(prev[h])ns.forEach((n,i)=>{let l=prev[h].ns.indexOf(n);if(l>=0)ties.push(new V.StaveTie({first_note:prev[h].tick,last_note:tick,first_indices:[l],last_indices:[i]}))});
 prev[h]={tick,ns};ticks.push(tick);marks.push({tick,b:part.b,ns,h});
 }
 let voice=new V.Voice({num_beats:bar.n,beat_value:bar.d}).setStrict(false).addTickables(ticks);voices.push(voice);
 beams.push(...V.Beam.generateBeams(ticks,{groups:[new V.Fraction(bar.d===8&&bar.n%3===0?3:1,bar.d)]}))
 }
 let fmt=new V.Formatter();voices.forEach(v=>fmt.joinVoices([v]));fmt.format(voices,Math.max(30,bw-(staves[0].getNoteStartX()-x)-18));
 voices.forEach((v,i)=>v.draw(ctx,staves[i]));for(let obj of [...beams,...ties])obj.setContext(ctx).draw();
 for(const m of marks){
   const noteX=m.tick.getAbsoluteX()+5;
   points.push({b:m.b,x:noteX});
   const struck=m.ns.filter(n=>n.b>=m.b-.12&&n.b<m.b+.13);
   if(!struck.length)continue;
   const numbered=!$('keyNums')||$('keyNums').checked;
   if(numbered){
     // Show exact simplified 1-7 note numbers (with ♯ and octave dots) matching the piano keys 1-to-1!
     const sorted=[...struck].sort((a,b)=>b.p-a.p);
     const ys=m.tick.getYs();
     const baseY=m.h?Math.min(34,Math.min(...ys)-36):Math.max(236,Math.max(...ys)+38);
     const col=m.h?'#087866':'#275da6';
     sorted.forEach((n,idx)=>{
       const info=jianpuMap[n.p%12];
       const octShift=Math.floor(n.p/12)-5;
       const dots=Math.min(3,Math.abs(octShift));
       const y=m.h?(baseY-(sorted.length-1-idx)*15):(baseY+idx*15);
       const txt=(info.s?'♯':'')+info.n;
       let el='<g fill="'+col+'"><text x="'+noteX.toFixed(1)+'" y="'+y.toFixed(1)+'" text-anchor="middle" font-family="system-ui,Arial,sans-serif" font-size="11" font-weight="700">'+txt+'</text>';
       for(let d=0;d<dots;d++){
         const dy=octShift>0?(y-10.5-d*3):(y+3.2+d*3);
         el+='<circle cx="'+(noteX+(info.s?2:0)).toFixed(1)+'" cy="'+dy.toFixed(1)+'" r="1.15"/>';
       }
       el+='</g>';
       svg.insertAdjacentHTML('beforeend',el);
     });
   }else if($('digits').checked && struck.length===1 && struck[0].f!=null){
     const y=m.h ? Math.min(42,m.tick.getYs()[0]-43) : Math.max(230,m.tick.getYs()[0]+44);
     ctx.save();
     ctx.setFont('Arial',10,'bold').setFillStyle(m.h?'#087866':'#275da6');
     ctx.fillText(String(struck[0].f+1),noteX-3,y);
     ctx.restore();
   }
 }
 if(!k)new V.StaveConnector(...staves).setType(V.StaveConnector.type.BRACE).setContext(ctx).draw();
 new V.StaveConnector(...staves).setType(V.StaveConnector.type.SINGLE_LEFT).setContext(ctx).draw();
 ctx.save();ctx.setFont('Arial',10,'bold').setFillStyle('#81848e');ctx.fillText(String(start+k+1),x+3,24);ctx.restore();
 x+=bw
 }
 points=[...new Map(points.map(p=>[p.b,p])).values()].sort((a,b)=>a.b-b.b);
 points.push({b:chunks.at(-1).bar.end,x});
 svg.insertAdjacentHTML('beforeend','<g><rect x="-10" y="34" width="20" height="203" rx="5" fill="#13cba0" opacity=".17"/><path stroke="#10af8b" stroke-width="2" d="M-10 34v203"/><path fill="#10af8b" d="M-16 27h12l-6 8z"/></g>');
 const bounds=svg.getBBox(),top=Math.min(0,bounds.y-5);
 svg.setAttribute('viewBox','0 '+top+' '+W+' '+(Math.max(260,bounds.y+bounds.height+5)-top));
 return {start,end:start+chunks.length,points,cursor:svg.lastChild,svg}
}
const canvas=$('piano'),ctx=canvas.getContext('2d'),layer=document.createElement('canvas'),pen=layer.getContext('2d');
const outline = document.createElement('canvas');
let W,H,dpr,left,count,unit,kh,topY;
function layout(){
 tableLayout();
 keySignature=null; upcomingPage=null; scoreGeneration++; W=canvas.clientWidth;H=canvas.clientHeight;dpr=Math.min(devicePixelRatio,2);
 for(let c of [canvas,layer,outline]){c.width=W*dpr;c.height=H*dpr;c.getContext('2d').scale(dpr,dpr)}
 let min=keys[song.lo].x,max=keys[song.hi].x;
 if(live){
   const rng=activeKbRange();
   const loK=keys[clamp(rng[0],21,108)].x,hiK=keys[clamp(rng[1],21,108)].x;
   if(!following){min=Math.min(loK,hiK);max=Math.max(loK,hiK)}
   else{min=Math.min(min,loK);max=Math.max(max,hiK)}
 }
 count=$('full').checked?52:live&&!following?clamp(Math.ceil(max-min)+3,kbMode==='vp61'?37:20,52):clamp(Math.max(Math.ceil(max-min)+5,Math.round(W/(H*.096))),15,52);
 left=clamp(Math.round((min+max-count)/2),0,52-count);unit=(W-20)/count;
 topY=16;kh=Math.min(H*.455,unit*6.2);page=null;
 if(table){
   if($('full').checked&&+$('rangeKeys').value!==52)$('rangeKeys').value='52';
   count=+$('rangeKeys').value;
   if(count>=52){
     count=52;left=0;
   }else{
     left=clamp(camLeft!=null?camLeft:(keys[baseNote].x-.5-(count>8?7:0)),0,52-count);
   }
   unit=(W-20)/count;
   kh=H*Number($('keyH').value)/100;
   topY=Math.max(count<52?28:12,10+(H-kh-20)*Number($('keyY').value)/100);
   const odpr=Math.min(devicePixelRatio,1.5);
   overlay.width=Math.round(W*odpr);overlay.height=Math.round(H*odpr);tracking.setTransform(odpr,0,0,odpr,0,0);
 }
 $('stage').style.setProperty('--armStart',(topY+kh+unit*4.6)+'px');
 $('stage').style.setProperty('--armEnd',(topY+kh+unit*8.6)+'px');
}
function box(c,x,y,w,h,r,fill){c.fillStyle=fill;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()}
function quad(c,x1t,x2t,yt,x1b,x2b,yb,fill){c.fillStyle=fill;c.beginPath();c.moveTo(x1t,yt);c.lineTo(x2t,yt);c.lineTo(x2b,yb);c.lineTo(x1b,yb);c.closePath();c.fill()}
let camTilt=0,camLeft=null,prevCamRange='15';
function camPerspScale(y){
 if(!table||!camTilt)return 1;
 const t=camTilt/100,v=clamp((y-topY)/Math.max(1,kh),0,1);
 return clamp(mix(1-t,1+t*.25,v),.55,1.35);
}
function camProjectX(xFlat,y){return !table||!camTilt?xFlat:W/2+(xFlat-W/2)*camPerspScale(y)}
function camUnprojectX(xScreen,y){return !table||!camTilt?xScreen:W/2+(xScreen-W/2)/camPerspScale(y)}
function gradient(c,x,y,a,b,...colors){let g=c.createLinearGradient(x,y,a,b);colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g}
const jianpuMap=[
 {n:'1',s:false},{n:'1',s:true},{n:'2',s:false},{n:'2',s:true},{n:'3',s:false},
 {n:'4',s:false},{n:'4',s:true},{n:'5',s:false},{n:'5',s:true},{n:'6',s:false},{n:'6',s:true},{n:'7',s:false}
];
function drawJianpuLabel(c,p,yBase,fs,color,isBlack=false){
 const info=jianpuMap[p%12];
 const octShift=Math.floor(p/12)-5; // C4-B4 => 0, C5-B5 => +1, C3-B3 => -1
 const dots=Math.min(3,Math.abs(octShift));
 const dr=clamp(fs*(isBlack?.10:.115),1.1,2.0);
 const shiftY=octShift<0&&dots>=2?(dots-1)*dr*1.4:0;
 const ty=yBase-shiftY;
 c.fillStyle=color;
 c.textAlign='center';
 c.font=(isBlack?'600 ':(p===60||info.n==='1'?'700 ':'600 '))+fs+'px system-ui';
 c.fillText((info.s?'♯':'')+info.n,0,ty);
 if(dots){
   const step=dr*2.35;
   for(let d=0;d<dots;d++){
     const dy=octShift>0?(ty-fs*.78-dr*1.5-d*step):(ty+dr*2.1+d*step);
     c.beginPath();c.arc(info.s?fs*.18:0,dy,dr,0,Math.PI*2);c.fill();
   }
 }
}
let keySignature=null;
function draw(t){
 const active = live?liveMap():pressedKeys(t);
 if(!live){
   if(part!==-1)for(const [pitch,h] of active)if(h!==part)active.delete(pitch);
   for(const {p} of pressed.values())if(!active.has(p))active.set(p,Number(p>=60));
 }
 updateToolbar(t,live?new Map([...pressed.values()].map(v=>[v.p,0])):active);
 const showHints=($('keyHints')?$('keyHints').checked:true)&&(live||kbActive);
 const signature=Array.from(active,([pitch,h])=>pitch*2+h).join(',')+'|'+Array.from(pressed.values(),v=>v.p).join(',')+'|'+kbMode+'|'+lhBase+'|'+rhBase+'|'+vpShift+'|'+(sustainDown?1:0)+'|'+(showHints?1:0)+'|'+(table?camTilt+':'+left+':'+count:0);
 if(signature!==keySignature){
 keySignature=signature;
 ctx.clearRect(0,0,W,H);
 if(!table){ctx.fillStyle=gradient(ctx,0,0,0,H,'#c7d7d4','#f8fbfa','#e8f1ef');ctx.fillRect(0,0,W,H)}
 if(table&&camTilt){
   quad(ctx,camProjectX(8,topY-5),camProjectX(W-8,topY-5),topY-5,camProjectX(8,topY+1),camProjectX(W-8,topY+1),topY+1,'#963d52');
 }else{
   box(ctx,8,topY-5,W-16,6,1,'#963d52');
 }
 // Show active keyboard mapping keycaps & top range bar(s) matching the selected layout.
 const lhCaps=new Map(),rhCaps=new Map();
 if(showHints&&!table){
   const drawRangeBar=(loP,hiP,yOff,col)=>{
     const k1=keys[clamp(loP,21,108)],k2=keys[clamp(hiP,21,108)];
     if(!k1||!k2)return;
     const rx1=clamp(10+(k1.x-.5-left)*unit,8,W-8),rx2=clamp(10+(k2.x+.5-left)*unit,8,W-8);
     if(rx2>rx1+4)box(ctx,rx1,topY-5+yOff,rx2-rx1,3.2,1.5,col);
   };
   if(kbMode==='spatial'){
     for(const [off,lbl] of Object.values(lhMap)){const p=lhBase+off;if(p>=21&&p<=108)lhCaps.set(p,lbl)}
     for(const [off,lbl] of Object.values(rhMap)){const p=rhBase+off;if(p>=21&&p<=108)rhCaps.set(p,lbl)}
     drawRangeBar(Math.max(21,lhBase),Math.min(108,lhBase+11),0,'#4686ee');
     drawRangeBar(Math.max(21,rhBase),Math.min(108,rhBase+12),2.8,'#10a991');
   }else if(kbMode==='vp61'){
     const base=36+vpShift*12;
     for(const [code,semi,lbl] of vp61White){
       const p=base+semi;
       if(p>=21&&p<=108){(p<60?lhCaps:rhCaps).set(p,lbl)}
       const ps=p+1;
       if(ps>=21&&ps<=108&&keys[ps]?.black){(ps<60?lhCaps:rhCaps).set(ps,'⇧'+lbl)}
     }
     drawRangeBar(Math.max(21,base),Math.min(108,base+60),1,'#10a991');
   }else{
     for(const [off,lbl] of Object.values(gbMap)){const p=rhBase+off;if(p>=21&&p<=108)rhCaps.set(p,lbl)}
     drawRangeBar(Math.max(21,rhBase),Math.min(108,rhBase+18),1,'#10a991');
   }
 }
 const numbered=!$('keyNums')||$('keyNums').checked;
 for(let black of [false,true])for(let key of keys.slice(21)){
 if(key.black!==black||key.x<=left||key.x>=left+count)continue;
 let x=10+(key.x-left)*unit,h=kh*(black?.615:1),w=unit*(black?.612:1)-1.4,y=topY,hand=active.get(key.p),on=hand!=null,lit=isDown(key.p)?'#ffbb5a':colors[hand];
 let dep=on?Math.min(5,unit*.1):0,edge=black?6:8;
 const usePersp=table&&camTilt!==0;
 ctx.save();
 if(!usePersp)ctx.translate(x,y);
 if(table)ctx.globalAlpha=on?.72:black?.62:.35;
 if(black){ctx.shadowColor='#080819a0';ctx.shadowBlur=6;ctx.shadowOffsetY=5}
 const baseFill=black?'#090a0f':on?hand?'#138b7a':'#3873b1':'#a3a4aa';
 let fill=on?gradient(ctx,0,usePersp?y:0,0,usePersp?y+h:h,'#ffffff',lit,lit):black?gradient(ctx,usePersp?camProjectX(x-w/2,y):-w/2,0,usePersp?camProjectX(x+w/2,y):w/2,0,'#14151e','#343640','#272933','#111219'):gradient(ctx,0,usePersp?y:0,0,usePersp?y+h:h,'#aaaab1','#f6f6f6','#fffef9');
 if(usePersp){
   const x1=x-w/2,x2=x+w/2,yb=y+h+dep;
   quad(ctx,camProjectX(x1,y),camProjectX(x2,y),y,camProjectX(x1,y+h+edge),camProjectX(x2,y+h+edge),y+h+edge,baseFill);
   ctx.shadowColor='transparent';
   quad(ctx,camProjectX(x1,y),camProjectX(x2,y),y,camProjectX(x1,yb),camProjectX(x2,yb),yb,fill);
   if(black)quad(ctx,camProjectX(x-w*.41,yb-5),camProjectX(x+w*.41,yb-5),yb-5,camProjectX(x-w*.41,yb-2),camProjectX(x+w*.41,yb-2),yb-2,on?'#ffffff88':'#52525e');
   if(on){ctx.shadowBlur=18;ctx.shadowColor=lit;quad(ctx,camProjectX(x-w*.45,y+2),camProjectX(x+w*.45,y+2),y+2,camProjectX(x-w*.45,y+8),camProjectX(x+w*.45,y+8),y+8,lit);ctx.shadowBlur=0}
   ctx.translate(camProjectX(x,y+h-13+dep),y);
 }else{
   box(ctx,-w/2,0,w,h+edge,3,baseFill);
   ctx.shadowColor='transparent';
   box(ctx,-w/2,0,w,h+dep,3,fill);
   if(black){box(ctx,-w*.41,h-5+dep,w*.82,3,1,on?'#ffffff88':'#52525e')}
 }
 // Subtle MacBook keycap hint above the 1-7 note label when playing via keyboard.
 if(showHints&&!table){
   const rCap=rhCaps.get(key.p),lCap=lhCaps.get(key.p);
   const cap=rCap||lCap,isRH=!!rCap;
   if(cap&&((!black&&unit>12)||(black&&unit>15))){
     const capY=black?h-31+dep:h-37+dep;
     const cfs=clamp(unit*(black?.24:.30),7.5,11);
     const bw=Math.max(cfs*1.35,black?w*.76:Math.min(w*.72,22)),bh=cfs+5;
     box(ctx,-bw/2,capY-bh/2,bw,bh,3.5,on?'#161c30d0':black?(isRH?'#0b6e61e6':'#2c5fb8e6'):(isRH?'#dff5f0':'#e2ecfc'));
     ctx.fillStyle=on?'#fff':black?'#f2fbf9':(isRH?'#08665a':'#2252a6');
     ctx.font='700 '+cfs+'px system-ui';ctx.textAlign='center';
     ctx.fillText(cap,0,capY+cfs*.35);
   }
 }
 if(numbered){
   if(!black&&unit>11){
     if(table&&unit>=16){
       ctx.globalAlpha=1;
       const pw=Math.min(34,unit*.84);
       box(ctx,-pw/2,h-32+dep,pw,30,6,'#ffffffd8');
     }else if(table)ctx.globalAlpha=1;
     const fs=clamp(unit*(table?.38:.40),8.5,15.5);
     const col=on?'#161c30':key.p===60?'#086e61':key.p%12===0?'#2e3c4c':table?'#354454':'#566270';
     drawJianpuLabel(ctx,key.p,h-13+dep,fs,col,false);
   }else if(black&&(table||on||unit>=22)&&unit>15){
     if(table)ctx.globalAlpha=1;
     const fs=clamp(unit*.25,8,11.5);
     const col=on?'#ffffff':table?'#e4ebf4':'#9da6b8';
     drawJianpuLabel(ctx,key.p,h-13+dep,fs,col,true);
   }
 }else if(!black&&(table||key.p%12===0||on)&&unit>14){
   if(table){ctx.globalAlpha=1;box(ctx,-Math.min(17,unit*.42),h-24,Math.min(34,unit*.84),21,5,'#ffffffcd')}
   ctx.fillStyle=on?'#161c30':'#7e8190';ctx.font='600 '+clamp(unit*.34,9,14)+'px system-ui';ctx.textAlign='center';ctx.fillText('C D EF G A B'[key.p%12]+(Math.floor(key.p/12)-1),0,h-8+dep)
 }
 if(on&&!usePersp){ctx.shadowBlur=18;ctx.shadowColor=lit;box(ctx,-w*.45,2,w*.9,6,2,lit)}
 ctx.restore()
 }
 // Interactive 88-key overview navigator bar at the top of camera mode when zoomed (< 52 white keys).
 if(table&&count<52){
   const mx=12,my=5,mw=W-24,mh=16;
   box(ctx,mx,my,mw,mh,5,'rgba(12,24,34,.68)');
   const kw=mw/52;
   for(let wi=0;wi<52;wi++){
     const inWin=wi>=left&&wi<left+count;
     ctx.fillStyle=inWin?'rgba(97,255,218,.88)':'rgba(255,255,255,.32)';
     ctx.fillRect(mx+wi*kw+.6,my+2,Math.max(1,kw-1.2),mh-4);
   }
   const wx=mx+left*kw,ww=count*kw;
   ctx.strokeStyle='#ffb644';ctx.lineWidth=2;
   ctx.strokeRect(wx,my+1,ww,mh-2);
   ctx.fillStyle='#ffffff';ctx.font='700 9px system-ui';ctx.textAlign='left';
   ctx.fillText('88-key map (click/drag to shift)',mx+5,my+mh+10);
 }
 }
 if(handEngine){
   const display=$('hands').checked?'block':'none';
   if(numberLayer.style.display!==display){
     handEngine.renderer.domElement.style.display=display;
     numberLayer.style.display=display;
   }
 }
 if ($('hands').checked) {
   const poses = live?guidePoses():pairPoses(song.poses.map((track,h)=>part===-1||h===part?track:[]),t,active);
   drawModels(poses);
 }
}
// Each pitch has its own timeline. Sustaining a sound with the pedal
// does not keep the physical key depressed.
function keyTimelines(strikes) {
 const timelines = new Map();
 for (const strike of strikes) {
   if (!timelines.has(strike.p)) timelines.set(strike.p, []);
   timelines.get(strike.p).push(strike);
 }
 return timelines;
}

function pressedKeys(t) {
 const active = new Map();
 if (!playing || audio.currentTime < epoch || audio.state !== 'running') return active;
 for (const [pitch, timeline] of song.timelines) {
   const note = timeline[after(timeline, t) - 1];
   if (!note || t >= note.u) continue;
   const sample = Math.round(pitch / 3) * 3;
   const duration = buffers[sample].duration / 2 ** ((pitch - sample) / 12);
   if (t - note.t < duration * speed) active.set(pitch, note.h);
 }
 return active;
}

function smoothStep(value) {
 const u = clamp(value, 0, 1);
 return u * u * (3 - 2 * u);
}

// The keyboard and the skeleton share white-key coordinates. Limit the
// wrist first and keep the assigned contact point fixed during a hold.
const relaxed=[-2.27,-1,0,.96,1.94];
const minimum=[-3.85,-2.28,-1.24,-.32,.64];
const maximum=[-1.10,.05,1.18,2.14,3.22];

// Adapted from sunstrikes/auto-fingering services/hand_physics/app/planner.py
// (_quintic, _flight_duration and low hover clearance), Apache 2.0.
function landingPhase(x){
 const u=clamp(x,0,1);
 return u*u*u*(10+u*(6*u-15));
}
function flightTime(a,b,move){
 let reach=move;
 for(let f=0;f<5;f++){
   const from=a.fingers[f],to=b.fingers[f];
   if(from.assigned&&to.assigned)reach=Math.max(reach,.70*Math.hypot(from.n.x-to.n.x,1.8*(from.black-to.black)));
 }
 const metres=reach*.0235;
 if(metres<=.025)return .014;
 if(metres<=.08)return .014+.28*(metres-.025);
 return clamp(1.95*Math.sqrt(metres/100),.03,.112);
}
function planContacts(frames,dir) {
 let last=null;
 for(const frame of frames){
   frame.dir=dir;
   let lo=-Infinity, hi=Infinity;

   for(let f=0;f<5;f++){
     const tip=frame.fingers[f];
     if(!tip.n) continue;
     const key=dir*tip.n.x;
     lo=Math.max(lo,key-maximum[f]);
     hi=Math.min(hi,key-minimum[f]);
   }
   let center=frame.center*dir;
   if(last) {
     const dt=frame.t-last.t;
     const prior=last.center*dir;
     // Only accelerate toward a reachable chord. Avoid chasing unplayable
     // clusters from alternating extremes of the keyboard.
     const agility=frame.overloaded||lo>hi?0:smoothStep((dt-.017)/.025);
     const motion=dt*mix(46,218,agility);
     center=clamp(mix(prior,center,clamp(dt*3,.16,.85)),prior-motion,prior+motion);
     if(lo<=hi){
       const distance=Math.abs(clamp(prior,lo,hi)-prior);
       const goal=clamp(frame.center*dir,lo,hi);
       center=clamp(mix(clamp(center,lo,hi),goal,agility*smoothStep((distance-1)/3)),prior-motion,prior+motion);
     }
   } else if(lo<=hi) center=clamp(center,lo,hi);
   frame.center=center*dir;
   for(let f=0;f<5;f++){
     const q=frame.fingers[f];
     const target=q.n ? dir*q.n.x-center : relaxed[f];
     q.assigned=!!q.n && target>=minimum[f]-.01 && target<=maximum[f]+.01;
     q.offset=q.assigned?target:relaxed[f];
     q.black=q.assigned && keys[q.n.p].black ? 1 : 0;
   }
   // Fill unused fingers between locked keys, respecting their order.
   for(let f=0;f<5;f++){
     const q=frame.fingers[f];
     if(q.assigned)continue;
     let lower=minimum[f],upper=maximum[f];
     if(f>0)lower=Math.max(lower,frame.fingers[f-1].offset+.66);
     for(let j=f+1;j<5;j++){
       if(frame.fingers[j].assigned)upper=Math.min(upper,frame.fingers[j].offset-.61*(j-f));
     }
     q.offset=clamp(q.offset,lower,Math.max(lower,upper));
   }
   // Carry a held key into a free slot at the next boundary. This keeps
   // the fingertip planted until release instead of moving it to rest early.
   if(last){
     const dt=frame.t-last.t;
     frame.fingers.forEach((finger,f)=>{
       const prior=last.fingers[f];
       if (!finger.assigned && prior.assigned && prior.n.u >= frame.t-.001) {
         const offset=dir*(prior.n.x-frame.center);
         finger.offset=clamp(offset,minimum[f],maximum[f]);
         finger.black=prior.black;
       }
       // Only impossibly fast changes need a reduced excursion.
       const span=dt*(frame.overloaded?30:80);
       finger.offset=clamp(finger.offset,prior.offset-span,prior.offset+span);
       finger.black=clamp(finger.black,prior.black-dt*(frame.overloaded?30:48),prior.black+dt*(frame.overloaded?30:48));
       if(finger.assigned && (Math.abs(frame.center+dir*finger.offset-finger.n.x)>.01 || Math.abs(finger.black-Number(keys[finger.n.p].black))>.01))finger.assigned=false;
     });
   }
   last=frame;
 }
 return frames;
}

function poseAt(frames,t,active){
 const index=Math.max(0,after(frames,t)-1);
 const a=frames[index], b=frames[index+1]||a;
 const dt=b.t-a.t;
 const move=Math.abs(b.center-a.center);
// Reserve a visible attack before the wrist lifts. Use the same clock
 // for wrist and fingertips, braking to rest exactly at the next onset.
 const flight=dt>0 && (move>1.8 || dt<.17) && !a.overloaded && !b.overloaded &&
    !a.fingers.some((q,i)=>q.assigned&&q.n===b.fingers[i].n);
 const finalAttack=Math.max(a.t,...a.fingers.map(q=>q.n?.t??a.t));
 const dwell=Math.min(dt*.62,finalAttack-a.t+Math.min(dt*.40,.038));
 const duration=flight?Math.min(dt-dwell,Math.max(.052,flightTime(a,b,move),move/170)):Math.min(dt,.12+move*.021);
 const phase=duration ? (flight?landingPhase:smoothStep)(1-(b.t-t)/duration) : 0;
 let center=mix(a.center,b.center,phase);
 // A moving wrist can only travel inside the reach of the keys still held.
 let low=-Infinity,high=Infinity;
 for (let f=0; f<5; f++){
   const q=a.fingers[f],n=q.n;
   if(!q.assigned || t<n.t || t>=n.u)continue;
   const until=b===a || b.fingers[f].n===n ? n.u : Math.min(n.u,b.t);
   const transit=Math.max(.074,Math.min(duration,move/53+.04));
   const slack=Math.max(4,move+1)*smoothStep(1-(until-t)/transit);
   low=Math.max(low,n.x*a.dir-maximum[f]-slack);
   high=Math.min(high,n.x*a.dir-minimum[f]+slack);
 }
 if(low<=high)center=a.dir*clamp(a.dir*center,low,high);
 const tips=a.fingers.map((q,f)=>{
   const next=b.fingers[f];
   const note=q.assigned?q.n:null;
   const target=next.assigned?next.n:null;
   const same=note && note===target && Math.abs(a.center+a.dir*q.offset-b.center-b.dir*next.offset)<.001;
   const from=a.center+a.dir*q.offset;
   const to=b.center+a.dir*next.offset;
   const span=Math.abs(to-from)+Math.abs(q.black-next.black);
   const travelTime=Math.max(.052,span/65);
   const transfer=Math.min(duration,Math.max(travelTime,.065+.022*span));
   const release=note?Math.min(note.u,b.t-Math.min(dt,Math.max(travelTime,.036+.014*span))):a.t;
   const depart=Math.max(b.t-transfer,release);
   const progress=(!dt||same)?0:flight?phase:smoothStep((t-depart)/Math.max(.00001,b.t-depart));
   // Blend offsets with the wrist during large jumps so a finger cannot
   // trail the palm and then snap forward at the end of the move.
   const linked=smoothStep((span-duration*12)/1.8);
   let x=mix(mix(from,to,progress),center+a.dir*mix(q.offset,next.offset,phase),linked);
   let black=mix(q.black,next.black,progress);
   const held=note && t>=note.t && t<note.u && active.get(note.p)===note.h;
   // Follow the sounding key through the hold. Release a reused finger
   // only for its last short transfer into a different key.
   const travelWindow=Math.min(dt*.4,.04+.02*span);
   if(note && t>=note.t){
     const keyUp=b!==a && !same ? Math.min(note.u,b.t) : note.u;
     const preLift=!same && b!==a && note.u>=b.t-.01 ? Math.max(travelWindow,Math.min(dt,span/52)) : target&&!same ? travelWindow:0;
     const leave=keyUp-preLift;
     const end=target && !same ? keyUp : Math.min(keyUp+.085,b===a?Infinity:b.t);
     const blend=smoothStep((t-leave)/Math.max(.001,end-leave));
     x=mix(note.x,x,blend);
     black=mix(Number(keys[note.p].black),black,blend);
   }
   // On fast transitions move the entire chain together. A second easing
   // pass near key-up would squeeze the motion into the final few frames.
   if(flight){
     x=mix(from,to,phase);
     black=mix(q.black,next.black,phase);
   }else if(dt>0){
     const linkedPhase=smoothStep((t-a.t)/dt);
     const weight=1-smoothStep((dt-.095)/.09);
     x=mix(x,mix(from,to,linkedPhase),weight);
     black=mix(black,mix(q.black,next.black,linkedPhase),weight);
   }
   const offset=(x-center)*a.dir;
   x=center+a.dir*clamp(offset,minimum[f],maximum[f]);
   const repeat=!!note && !!target && note!==target && note.p===target.p;
   const reboundPhase=repeat ? Math.sin(Math.PI*progress) : 0;
   const contact=!!held && reboundPhase<.05 && Math.abs(x-note.x)<.22 && Math.abs(black-q.black)<.2;
   // Expressive 3D lift arc: fingers visibly arch up during transfers, repeats, and pre-strike preparation!
   const prepLift=target && !same && dt>0 ? Math.sin(clamp(1-(b.t-t)/.13,0,1)*Math.PI)*.42 : 0;
   const lift=contact?0:Math.max(reboundPhase,Math.sin(progress*Math.PI)*Math.min(1,span*.42+.32),prepLift);
   const intent=mix(Number(q.assigned),Number(next.assigned),progress);
   const approach=target && !same && dt>0 ? smoothStep(1-(b.t-t)/.052) : 0;
   const rebound=note && t>=note.u ? 1-smoothStep((t-note.u)/.065) : 0;
   const press=contact ? 1 : playing ? Math.max(approach*.74,rebound*.82*(1-progress)) : 0;
   return {x,black,contact,pitch:note?.p,keyX:note?.x,lift,intent,press};
 });
 return {center,tips,arch:flight?Math.min(.012,.038*Math.max(0,move*.0235-.035))*Math.sin(Math.PI*phase):0};
}

function pairPoses(tracks,t,active){
 const poses=tracks.map(frames=>frames.length?poseAt(frames,t,active):null);
 const [lh,rh]=poses;
 if(lh&&rh){
   // Lift the passing wrist in depth while keeping pad targets on their own keys.
   lh.arch+=.014*smoothStep((5.5-Math.abs(rh.center-lh.center))/3.5);
 }
 poses.forEach((hand,h)=>{
   if(!hand)return;
   const dir=h?1:-1;
   // Enforce separation after travel, with held fingers taking priority.
   for(const step of [1,-1]){
     for(let f=step===1?0:4;f>=0&&f<5;f+=step){
       const tip=hand.tips[f],prev=hand.tips[f-step];
       let offset=dir*(tip.x-hand.center);
       if(prev&&!tip.contact){
         const gap=.7-.21*Math.abs(tip.black-prev.black);
         const edge=(prev.x-hand.center)*dir+step*gap;
         offset=step>0?Math.max(offset,edge):Math.min(offset,edge);
       }
       tip.x=hand.center+dir*clamp(offset,minimum[f],maximum[f]);
       if(tip.contact && Math.abs(tip.x-tip.keyX)>.22)tip.contact=false;
       if(!tip.contact && tip.press===1)tip.press=0;
     }
   }
 });
 return poses;
}

let handEngine=null;
const numberLayer=document.createElement('canvas');
function mountHands(engine){
  const surface=engine.renderer.domElement;
  for (const layer of [surface,numberLayer]) {
    layer.style.cssText='position:absolute;inset:0;pointer-events:none;width:100%;height:100%';
    $('stage').appendChild(layer);
  }
  surface.style.opacity='0.96';
  surface.style.maskImage='linear-gradient(to bottom,black 0%,black var(--armStart),transparent var(--armEnd))';
  
  surface.addEventListener('webglcontextlost',event=>{
    event.preventDefault();
    handEngine=null;
    surface.style.display='none';
    numberLayer.style.display='none';
    render();
  });
  surface.addEventListener('webglcontextrestored',()=>{
    handEngine=engine;
    render();
  });
  handEngine=engine;window.fitHands?.();
}
function drawModels(poses){
 if(!handEngine){
   poses.forEach((pose,h)=>{if(pose)paintHand(h,pose)});
   return;
 }
 const ctx=numberLayer.getContext('2d');
 if(numberLayer.width!==canvas.width||numberLayer.height!==canvas.height){
   numberLayer.width=canvas.width;
   numberLayer.height=canvas.height;
   ctx.scale(dpr,dpr);
 }
 ctx.clearRect(0,0,W,H);
 const markers=handEngine.draw(ctx,poses,{W,H,dpr,unit,left,topY,kh});
 for(const {x,y,kx,kz,h,f,contact,height} of markers){
   const r=clamp(unit*.20,4.7,11);
   ctx.save();
   // Soft height-responsive 3D keybed shadow directly under each fingertip so vertical lift reads in 3D!
   if(kx!=null&&kz!=null){
     const elev=clamp((height||0)/.04,0,1);
     const sr=clamp(unit*(.24+elev*.18),5,18);
     const sg=ctx.createRadialGradient(kx,kz+2,0,kx,kz+2,sr);
     sg.addColorStop(0,'rgba(12,24,42,'+(contact?.26:.18*(1-elev*.55)).toFixed(2)+')');
     sg.addColorStop(1,'rgba(12,24,42,0)');
     ctx.fillStyle=sg;
     ctx.beginPath();ctx.ellipse(kx,kz+2,sr,sr*.62,0,0,Math.PI*2);ctx.fill();
   }
   if(contact){
     // Subtle warm fingertip contact glow without washing out the glass color.
     const bloomR=clamp(unit*.64,13,30);
     const g=ctx.createRadialGradient(x,y,0,x,y,bloomR);
     g.addColorStop(0,'rgba(255,220,140,.72)');
     g.addColorStop(.4,'rgba(255,154,46,.42)');
     g.addColorStop(1,'rgba(255,110,18,0)');
     ctx.fillStyle=g;
     ctx.beginPath();ctx.arc(x,y,bloomR,0,Math.PI*2);ctx.fill();
   }
   if($('digits').checked){
     ctx.textAlign='center';
     ctx.font='700 '+clamp(r*1.28,10,14)+'px system-ui';
     ctx.shadowColor=contact?'#b85400':'rgba(12,24,42,.85)';
     ctx.shadowBlur=contact?6:4;
     ctx.fillStyle=contact?'#fff8e6':'rgba(244,250,255,.95)';
     ctx.fillText(f+1,x,y+r*.42);
   }
   ctx.restore();
 }
}
// Bound the projected length between the knuckle and the fingertip.
// A stretched hand straightens sideways and gives up some forward reach.
function jointPosition(f, tip, dir, center, rootX, rootY, scale) {
 const maxLength = [3.55,3.54,3.74,3.52,3.05][f];
 const horizontal = (tip.x-center)*dir;
 const dx = horizontal-rootX;
 const forward = Math.sqrt(Math.max(0,maxLength**2-dx**2));
 const whiteY = [1.23,.33,.01,.23,.87][f];
 const desired = mix(whiteY,-kh*.154/scale,tip.black)+.10*tip.press-.19*tip.lift;
 const y = Math.max(desired,rootY-forward);
 if (tip.contact && tip.black>.5 && y > -kh*.071/scale) tip.contact=false;
 return {x:horizontal,y};
}

function paintHand(h,pose){
 const {center,tips}=pose,dir=h?1:-1,c=pen;
 const origin=topY+kh*.686;
 const scale=Math.min(unit,H/10.45);
 c.clearRect(0,0,W,H);
 c.save();
 c.translate(10+(center-left)*unit,origin);
 c.scale(dir*unit,scale);
 const reach=Math.max(...tips.map((tip,f)=>tip.black*[1.45,1,.9,1,1.22][f]));
 const arch=Math.max(...tips.map(tip=>tip.lift));
 const base=2.78-reach*.85-.12*arch;
 const lean=clamp((keys[h?65:48].x-center)*dir*.055,-.48,.48);
 const wrist=lean+.02;
 const palmShift=lean*.24+.175;
 const skin = h
   ? ['#0d423c','#18756a','#78e0d2','#2b9688','#0f4c44']
   : ['#18345c','#2b5b99','#8ac0ff','#4478bf','#1a3a66'];
 const labels=[];
 const roots=[-1.37,-1.13,-.34,.45,1.20];
 const widths=[.78,.709,.735,.697,.6];
 const depth=[1.54,.12,-.06,.08,.42];
 function glow(x,y,radius,fill) {
   const light=c.createRadialGradient(x,y,0,x,y,radius);
   light.addColorStop(0,fill);
   light.addColorStop(1,'#ffffff00');
   c.fillStyle=light;
   c.fillRect(x-radius,y-radius,radius*2,radius*2);
 }
 function finger(f) {
   const tip=tips[f], thumb=f===0;
   const rootX=roots[f]+palmShift, rootY=base+depth[f];
   const {x,y}=jointPosition(f,tip,dir,center,rootX,rootY,scale);
   const length=Math.hypot(x-rootX,y-rootY);
   const radius=widths[f]*.5;
   const bend=(thumb?-.09:(f-2)*.043)*(1+.4*tip.lift);
   c.save();
   c.translate(x,y);
   c.rotate(Math.atan2(x-rootX,rootY-y));
   // A single tapered contour runs from the nail to the metacarpal.
   const mid=length*.48;
   c.beginPath();
   c.moveTo(-radius*.86,0);
   c.bezierCurveTo(-radius*.82,-radius*1.17,radius*.81,-radius*1.17,radius*.86,0);
   c.bezierCurveTo(radius*.91,mid*.42,radius+bend,mid*.68,radius+bend,mid);
   c.bezierCurveTo(radius+bend,mid+.32,radius*1.23,length-.4,radius*1.29,length+.14);
   c.quadraticCurveTo(0,length+.67,-radius*1.29,length+.14);
   c.bezierCurveTo(-radius*1.23,length-.4,bend-radius,mid+.32,bend-radius,mid);
   c.bezierCurveTo(bend-radius,mid*.68,-radius*.91,mid*.42,-radius*.86,0);
   c.fillStyle=gradient(c,-radius,0,radius,0,...skin);
   c.fill();
   c.clip();
   glow(bend,mid,.42,'#ffffff69');
   for (const fraction of (thumb?[.48]:[.22,.51])) {
     const cy=length*fraction, cx=bend*fraction*2;
     c.strokeStyle='#29376450';
     c.lineWidth=.016;
     c.beginPath();
     c.moveTo(cx-radius*.55,cy);
     c.quadraticCurveTo(cx,cy-.075,cx+radius*.51,cy+.014);
     c.stroke();
   }
   c.fillStyle=gradient(c,0,-.24,0,.24,'#ffffff',skin[2],skin[3]);
   c.beginPath();
   c.roundRect(-radius*.6,-radius*.6,radius*1.2,radius*1.34,radius*.49);
   c.fill();
   c.strokeStyle='#ffffff91';
   c.stroke();
   c.restore();
   labels.push({x:10+(tip.x-left)*unit,y:origin+y*scale,f,contact:tip.contact});
 }
 for (const f of [0,4,3,2,1]) finger(f);
 c.translate(palmShift,base);
 // Webbing rises between the knuckles. The thumb pad blends into the wrist.
 c.beginPath();
 c.moveTo(-1.55,-.02);
 c.bezierCurveTo(-1.03,-.20,-.26,-.32,.42,-.16);
 c.quadraticCurveTo(1.48,-.04,1.57,.51);
 c.bezierCurveTo(1.77,1.74,1.19+wrist,2.77,1.12+wrist,3.54);
 c.bezierCurveTo(1.06+wrist,4.52,1.72+wrist,6.6,1.88+wrist,22);
 c.lineTo(-1.8+wrist,22);
 c.bezierCurveTo(-1.54+wrist,6.8,-1.12+wrist,4.47,-1.13+wrist,3.65);
 c.bezierCurveTo(-1.19+wrist,2.89,-1.95,2.49,-1.95,1.58);
 c.bezierCurveTo(-1.64,1.28,-1.50,.80,-1.55,-.02);
 c.closePath();
 c.save();
 c.clip();
 c.fillStyle=gradient(c,-1.84,.5,1.8,.78,...skin);
 c.fillRect(-3,-.4,6,24);
 c.restore();
 c.save();
 c.clip();
 glow(-.32,.26,2.1,'#ffffff68');
 glow(-1.37,1.88,.8,'#ffffff52');
 for(let f=1;f<=4;f++){
   const x=roots[f], y=depth[f]+.19;
   glow(x,y,.50,'#ffffffaa');
   c.beginPath();
   c.moveTo(x,y+.12);
   c.quadraticCurveTo(x*.91+wrist*.42,1.72,x*.53+wrist,3.35);
   c.lineWidth=.085;
   c.strokeStyle=gradient(c,0,.16,0,3.35,'#ffffff00','#ffffff36','#ffffff00');
   c.stroke();
 }
 c.restore();
 // Blend the ridge at each knuckle into the back of the hand.
 for (let f=1; f<=4; f++) {
   const x=roots[f], y=depth[f];
   const shade=c.createRadialGradient(x,y,0,x,y,.47);
   shade.addColorStop(0,skin[2]);
   shade.addColorStop(.58,skin[3]+'bb');
   shade.addColorStop(1,skin[3]+'00');
   c.fillStyle=shade;
   c.fillRect(x-.47,y-.47,.94,.94);
 }
 c.restore();
 // Composite the silhouette once so the joints stay as transparent as the palm.
 const x = 10 + (center-left)*unit;
 const width = Math.min(W, unit*16);
 const start = clamp(x-width/2,0,W-width);
 const crop = [start*dpr,0,width*dpr,H*dpr,start,0,width,H];
 ctx.save();
 ctx.globalAlpha=.46;
 ctx.shadowColor=h?'#17756a':'#2b5c99';
 ctx.shadowBlur=unit*.18;
 ctx.drawImage(layer,...crop);
 ctx.restore();
 // Subtract a shifted copy to leave a thin illuminated rim on the outside.
 const rim = outline.getContext('2d');
 rim.save();
 rim.beginPath();
 rim.rect(start,0,width,H);
 rim.clip();
 rim.clearRect(start,0,width,H);
 rim.drawImage(layer,...crop);
 rim.globalCompositeOperation='source-in';
 rim.fillStyle=h?'#8ef2e5':'#a3d4ff';
 rim.fillRect(0,0,W,H);
 rim.globalCompositeOperation='destination-out';
 rim.save();
 rim.translate(dir*1.35,1.65);
 rim.drawImage(layer,...crop);
 rim.restore();
 rim.restore();
 ctx.drawImage(outline,...crop);
 for(let q of labels){
 let on=q.contact,r=clamp(unit*.206,4.5,11);
 if(on){ctx.strokeStyle=colors[h];ctx.lineWidth=3;ctx.beginPath();ctx.arc(q.x,q.y,r+2,0,Math.PI*2);ctx.stroke()}
 if($('digits').checked){
 ctx.fillStyle=on?colors[h]:'#202434dc';ctx.beginPath();ctx.arc(q.x,q.y,r,0,Math.PI*2);ctx.fill();
 ctx.fillStyle=on?'#101322':colors[h];ctx.textAlign='center';ctx.font='bold '+r*1.36+'px system-ui';ctx.fillText(q.f+1,q.x,q.y+r*.48)
 }}
}
// Merge doubled tracks only for playback. Keep every event for the score and keys.
function playbackNotes(notes) {
 const result = [];
 const latest = new Map();
 for (const note of notes) {
   const previous = latest.get(note.p);
   if (previous && note.t - previous.t < .003) {
     previous.stop = Math.max(previous.stop, note.stop);
     previous.u = Math.max(previous.u, note.u);
     continue;
   }
   if (previous) previous.restrike = note.t;
   const strike = {gain:note.gain??1,p: note.p, h: note.h, u: note.u, t: note.t, stop: note.stop, restrike: Infinity};
   latest.set(note.p, strike);
   result.push(strike);
 }
 return result;
}

let audio, ready, master, playing = false, pending = false;
let pos = 0, epoch = 0, speed = 1;
const buffers = {}, voices = new Map();

function outputChain(context) {
 const input = context.createGain();
 input.gain.value = .45;
 const compressor = context.createDynamicsCompressor();
 compressor.threshold.value = -18;
 compressor.knee.value = 12;
 compressor.ratio.value = 6;
 compressor.attack.value = .003;
 compressor.release.value = .18;
 // Smoothly round exceptional peaks above 75% without changing quieter samples.
 const limiter = context.createWaveShaper();
 const scale = context.createGain();
 scale.gain.value = .125;
 limiter.curve = Float32Array.from({length: 16385}, (_, i) => {
   const x = (i - 8192) / 1024;
   if (Math.abs(x) <= .75) return x;
   return Math.sign(x) * (.75 + .2 * Math.tanh((Math.abs(x) - .75) / .2));
 });
 input.connect(compressor).connect(scale).connect(limiter).connect(context.destination);
 return input;
}

// A quiet stereo room response adds early reflections and a diffuse tail.
// The dry path stays direct so a strike is never delayed by the room.
function pianoRoom(context, output) {
 const length=Math.floor(context.sampleRate*.76);
 const impulse=context.createBuffer(2,length,context.sampleRate);
 let seed=271828;
 for(let ch=0;ch<2;ch++){
   const data=impulse.getChannelData(ch);
   let filtered=0;
   for(let i=Math.round(context.sampleRate*.021);i<length;i++){
     seed=(seed*16807)%2147483647;
     filtered=.75*filtered+.25*(seed/1073741824-1);
     data[i]=filtered*Math.exp(-i/(context.sampleRate*.128));
   }
 }
 const room=context.createConvolver();
 room.buffer=impulse;
 const wet=context.createGain();
 wet.gain.value=.18;
 room.connect(wet).connect(output);
 return room;
}

let room;
async function init() {
 if (!audio) {
   audio = new AudioContext({latencyHint:'interactive'});
   master = outputChain(audio);
   room=pianoRoom(audio,master);
   ready = Promise.all(Object.entries(samples).map(async ([p, data]) => {
     const bytes = Uint8Array.from(atob(data), c => c.charCodeAt(0));
     buffers[p] = await audio.decodeAudioData(bytes.buffer);
   }));
 }
 await audio.resume();
 await ready;
}

// Render a short stereo buffer at a time. Even a full-keyboard chord uses
// one audio source per block, independent of the number of ringing strings.
let blockStart=0, blockLength=0, mixEnd=0, longestSample=0;
let soundMode='piano';
function mixBlock(first, length) {
 const rate=audio.sampleRate;
 const output=audio.createBuffer(2,length,rate);
 const leftChannel=output.getChannelData(0), rightChannel=output.getChannelData(1);
 const notes=part===-1?song.strikes:song.byHand[part];
 const from=pos+first/rate*speed;
 const until=from+length/rate*speed;
 const firstNote=after(notes,from-longestSample*speed);
 const real=soundMode==='piano';
 for(let i=firstNote;i<notes.length && notes[i].t<=until+speed/rate;i++){
   const note=notes[i];
   const sample=Math.round(note.p/3)*3;
   const source=buffers[sample];
   const ratio=2**((note.p-sample)/12)*source.sampleRate/rate;
   const onset=Math.round((note.t-pos)*rate/speed);
   const release=Math.max(.035,(note.stop-note.t)/speed);
   const restrike=(note.restrike-note.t)/speed;
   const bass=clamp((78-note.p)/57,0,1);
   const undamped=real && note.p>=89;
   const tail=real ? 1.32+bass*1.1 : .36;
   const duration=Math.min((source.length-1)/ratio/rate,
      restrike+(real?.036:.022),undamped?Infinity:release+tail);
   const stop=onset+Math.floor(duration*rate);
   const begin=Math.max(first,onset), end=Math.min(first+length,stop);
   if(begin>=end)continue;
   const nearby=after(notes,note.t+.012*speed)-after(notes,note.t-(real?.23:.13)*speed);
   const volume=note.gain*Math.min(1,Math.sqrt(5/Math.max(1,nearby)))*(song.down(0,note.t)?.6:1);
   const slowTime=.26+bass*.20;
   const fastTime=real?.10+bass*.06:.06;
   const slowStep=Math.exp(-1/(rate*slowTime)), fastStep=Math.exp(-1/(rate*fastTime));
   const releasedAt=undamped?Infinity:Math.round(release*rate);
   const past=Math.max(0,begin-onset-releasedAt)/rate;
   let slow=real?.26*Math.exp(-past/slowTime):0;
   let fast=(real?.74:1)*Math.exp(-past/fastTime);
   const l=source.getChannelData(0), r=source.getChannelData(source.numberOfChannels-1);
   const fadeIn=rate*(.002+.012*(1-note.gain)), fadeOut=rate*Math.min(.022,duration*.3);
   for(let frame=begin;frame<end;frame++){
     const age=frame-onset, samplePosition=age*ratio;
     const j=Math.floor(samplePosition), fraction=samplePosition-j;
     const amplitude=volume*(fast+slow)*Math.min(1,age/fadeIn,(stop-frame)/fadeOut);
     leftChannel[frame-first]+=(l[j]+fraction*(l[j+1]-l[j]))*amplitude;
     rightChannel[frame-first]+=(r[j]+fraction*(r[j+1]-r[j]))*amplitude;
     if(age>=releasedAt){fast*=fastStep;slow*=slowStep}
   }
 }
 return output;
}
function position() {
 return playing ? clamp(pos + (audio.currentTime - epoch) * speed, 0, song.duration) : pos;
}
function pump(finish=false){
 if(!playing)return;
 const rate=audio.sampleRate;
 const now=audio.currentTime;
 // Catch up after a suspended browser tab without replaying missed notes.
 if(epoch+(blockStart+blockLength)/rate<now)blockStart=Math.floor((now-epoch)*rate);
 const horizon=finish ? mixEnd : (now-epoch+.8)*rate;
 while(blockStart<mixEnd && blockStart<horizon){
   const buffer=mixBlock(blockStart,Math.min(blockLength,mixEnd-blockStart));
   if(!blockStart)epoch=audio.currentTime+.035;
   const start=epoch+blockStart/rate;
   blockStart+=buffer.length;
   const offset=Math.max(0,audio.currentTime-start);
   if(offset>=buffer.duration)continue;
   const source=audio.createBufferSource(), gain=audio.createGain();
   source.buffer=buffer;
   source.connect(gain).connect(master);
   if(soundMode==="piano")gain.connect(room);
   const end=start+buffer.duration;
   if(start===epoch){
     gain.gain.setValueAtTime(0,start);
     gain.gain.linearRampToValueAtTime(1,start+.004);
   }
   voices.set(source,{gain,start,end});
   source.onended=()=>voices.delete(source);
   source.start(start+offset,offset);
 }
}
function sync(t, run = playing) {
 if(live)run=false;
 if (audio) {
   const now = audio.currentTime;
   for (const [source, {gain, start, end}] of voices) {
     if (start >= now) source.stop();
     else if (end > now) {
       gain.gain.cancelScheduledValues(now);
       gain.gain.setTargetAtTime(0, now, .003);
       source.stop(Math.min(end, now + .015));
     }
   }
   voices.clear();
 }
 pos = t;
 playing = run;
 if (run) {
   epoch = audio.currentTime + .025;
   longestSample=Math.max(...Object.values(buffers).map(buffer=>buffer.duration))*1.07;
   blockStart=0;
   blockLength=Math.round(audio.sampleRate*.16);
   mixEnd=Math.ceil(((song.duration-pos)/speed+(soundMode==='piano'?2.5:.38))*audio.sampleRate);
   pump();
 }
 updatePlayButton(run);
 render();
}
function updatePlayButton(run){
 $('play').innerHTML='<svg viewBox="0 0 24 24"><path d="'+(run?'M5 4h5v16H5zM14 4h5v16h-5z':'M6 3l15 9-15 9z')+'"/></svg>';
 $('play').setAttribute('aria-label',run?'Pause':'Play demo')
}
async function toggle(){
 if(live)return;
 if(playing)return sync(position(),false);
 if(pending)return;
 pending=true;
 try{await init();if(live)return;sync(pos>=song.duration?0:pos,true)}catch(e){notify('Audio unavailable. '+e.message)}finally{pending=false}
}
const clock=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
for(let i=0;i<3;i++)$('pedals').insertAdjacentHTML('beforeend','<g transform="translate('+(52+i*48)+' 39)"><ellipse rx="15" ry="6" fill="#050810"/><g id="foot'+i+'"><path d="M-5 2h10l7 46q1 14-12 14t-12-14z" fill="#3a2915" stroke="#24190c" stroke-width="1.8"/><path class="pedalFace" d="M-5 1h10l7 44q1 13-12 13t-12-13z" fill="url(#gold)"/></g><circle cy="72" r="3.6" fill="#36466b"/></g>');
let pedalState='';
function render(){
 let t=position();
 if(live){draw(t);return}
 if(playing&&t>=song.duration){
   if(repeating)return sync(0,true);
   // The release may continue after the last visible note.
   pump(true);
     playing=false;
     pos=song.duration;
     updatePlayButton(false);
 }
 $('seek').value=t;
 if($('time').textContent!==clock(t))$('time').textContent=clock(t);
 let pedals=['Soft','Sostenuto','Sustain'].filter((s,i)=>song.down(i,t));
 let state=pedals.join(' + ')||'Released';
 if(pedalState!==state){
 pedalState=$('pedtext').textContent=state;
 for(let i=0;i<3;i++){
   let el=$('foot'+i),on=song.down(i,t),face=el.querySelector('.pedalFace');
   el.setAttribute('transform',on?'scale(1 .82)':'scale(1 1)');
   if(face){face.setAttribute('fill',on?'url(#pedalCyan)':'url(#gold)');face.setAttribute('filter',on?'url(#cyanGlow)':'')}
   el.nextElementSibling.setAttribute('fill',on?'#38f3ff':'#36466b');
 }
 }
 draw(t);
 try{score(t)}catch(e){if(!page){console.warn(e);$('paper').textContent='This measure cannot be typeset.';page={start:after(song.bars,song.beat(t),'b')-1,end:after(song.bars,song.beat(t),'b'),points:[{b:0,x:0},{b:1,x:1}],cursor:$('paper')}}}
}
function loop(){requestAnimationFrame(loop);if(playing)render()}
let imports=[],selected=0,db;
function names(){return [...presets,...imports.map(a=>a.name)]}
function refresh(){
 $('piece').textContent=names()[selected];
 $('songs').replaceChildren();$('list').replaceChildren();
 names().forEach((name,i)=>{
 $('songs').add(new Option(name,i));let row=document.createElement('div');row.className='row';
 function button(title,fn){let b=document.createElement('button');b.textContent=title;b.onclick=fn;row.append(b)}
 button(name,()=>{$('library').close();load(i)});
 let item=imports[i-3];
 if(item){
 button('Rename',()=>rename17(item));
 button('Remove',()=>remove17(item));
 }
 $('list').append(row)
 });$('songs').value=selected
}
function load(i,parsed){
 try{
 let s=parsed||(i<3?preset(i):readSong(imports[i-3].data));song=s;selected=i;$('piece').textContent=names()[i];
 $('duration').textContent=clock(song.duration);$('seek').max=song.duration;
 if(live)resetGuide();layout();sync(0,false)
 }catch(e){console.error(e);notify(String(e))}
 $('songs').value=selected
}
const localToken=document.querySelector('meta[name=piano-local]')?.content;
let libraryReady,storeMode='Opening library…',unconfirmed=new Set(),pendingWrites=0,queue=Promise.resolve();
function status17(note=''){
 const label=unconfirmed.size?unconfirmed.size+' unsaved • Back up before closing':pendingWrites?'Saving…':storeMode;
 $('storage17').textContent=label;
 $('details17').textContent=note||label+' • '+imports.length+' imported';
 $('backup17').disabled=!imports.length;
 $('retry17').hidden=!unconfirmed.size;
 if(localToken)$('storeHelp').textContent='Start.py saves imported music in your user data folder, separate from the app. Restore merges a backup with your current library.';
 $('storage17').style.color=unconfirmed.size?'#a23c1c':'#086e61';
}
function runLibrary(fn){
 const task=queue.then(async()=>{await libraryReady;pendingWrites++;status17();
 try{await fn()}finally{pendingWrites--;status17()}});
 queue=task.catch(e=>{status17(e.message);notify(e.message)});
 return queue;
}
window.addEventListener('beforeunload',e=>{if(pendingWrites||unconfirmed.size){e.preventDefault();e.returnValue=''}});
function encode17(buffer){
 const a=new Uint8Array(buffer),parts=[];
 for(let i=0;i<a.length;i+=24576)parts.push(btoa(String.fromCharCode(...a.subarray(i,i+24576))));
 return parts.join('');
}
async function disk(op,item={}){
 const row={op,id:String(item.id),name:item.name};
 if(op==='add'||op==='migrate')row.data=encode17(item.data);
 const result=await fetch('/library',{method:'POST',headers:{'X-Piano-Local':localToken,'Content-Type':'application/json'},body:JSON.stringify(row)});
 if(!result.ok)throw Error('Disk save failed. Check Start.py and available space.');
 return op==='read'?result.arrayBuffer():result.json();
}
function browserOpen(){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open('PianoStudio',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('songs',{keyPath:'id'});
  req.onerror=req.onblocked=()=>reject(Error('Browser library unavailable'));
  req.onsuccess=()=>{db=req.result;db.onversionchange=()=>db.close();resolve()};
 });
}
function browserOp(action,item){
 return new Promise((resolve,reject)=>{
   const tx=db.transaction('songs',action==='getAll'?'readonly':'readwrite');
   const store=tx.objectStore('songs');
   const req=action==='getAll'?store.getAll():action==='remove'?store.delete(item.id):store.put(item);
   tx.oncomplete=()=>resolve(req.result);
   tx.onabort=()=>reject(tx.error||Error('Could not commit library change'));
 });
}
async function openLibrary(){
 let rows=[],browserOK=false;
 try{await browserOpen();rows=await browserOp('getAll');browserOK=true}catch{}
 if(localToken){
   try{
     const existing=new Set((await disk('list')).map(n=>n.id));
     for(const row of rows)if(!existing.has(String(row.id)))await disk('migrate',row);
     const items=await disk('list');
     for(const item of items)item.data=await disk('read',item);
     imports=items;storeMode='Saved on computer';
   }catch{imports=rows;storeMode='Disk unavailable • restart Start.py';notify(storeMode)}
 }else{
   imports=rows;
   storeMode=browserOK?'Browser library':'Session only • back up your songs';
 }
 refresh();status17();
}
async function save(item,op='add'){
 if(localToken)await disk(op,item);
 else await browserOp(op,item);
 unconfirmed.delete(item.id);
}
function rename17(item){
 const name=prompt('Song name',item.name)?.trim().slice(0,200);
 if(!name||name===item.name)return;
 runLibrary(async()=>{
   if(!unconfirmed.has(item.id))await save({...item,name},'rename');
   item.name=name;refresh()
 });
}
function remove17(item){
 if(!confirm('Remove '+item.name+' from this library?'))return;
 runLibrary(async()=>{
   const i=imports.indexOf(item)+3;if(i<3)return;
   if(!unconfirmed.has(item.id))await save(item,'remove');
   unconfirmed.delete(item.id);imports.splice(i-3,1);
   if(selected===i)load(0);else if(selected>i)selected--;
   refresh()
 });
}
function add(files){
 if(!localToken)navigator.storage?.persist?.().catch(()=>{});
 return runLibrary(async()=>{
   let first=null,index=0,errors=[],saved=0;
   for(const file of files)try{
     if(file.size>16000000)throw Error('16 MB limit');
     const data=await file.arrayBuffer(),parsed=readSong(data);
     const name=file.restoreName||file.name.replace(/\.[^.]+$/i,'')||file.name;
     const item={data,name,id:crypto.randomUUID?.()||String(Date.now())+'-'+Math.random()};
     if(file.restoreName&&imports.some(q=>q.name===name&&q.data.byteLength===data.byteLength&&new Uint8Array(q.data).every((v,i)=>v===file.bytes[i])))continue;
     try{await save(item);saved++}catch{unconfirmed.add(item.id)}
     if(!first){first=parsed;index=names().length}
     imports.push(item)
   }catch(e){errors.push(file.name+' — '+String(e))}
   if(first){refresh();load(index,first)}
   const message=errors.length?errors.join(' • '):unconfirmed.size?'Unsaved songs. Open Songs and back up before closing.':saved?saved+' saved • '+storeMode:'Already in your library';
   notify(message);$('details17').textContent=message;
 });
}
$('backup17').onclick=async()=>{
 await queue;
 const chunks=['{"format":"PianoStudio-1","songs":['];
 imports.forEach((s,i)=>{if(i)chunks.push(',');chunks.push(JSON.stringify({name:s.name,data:encode17(s.data)}))});
 chunks.push(']}');
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(chunks,{type:'application/json'}));
 a.download='Piano-Studio-Library-'+new Date().toISOString().slice(0,10)+'.json';a.click();
 setTimeout(()=>URL.revokeObjectURL(a.href),60000);
};
$('restore17').onclick=()=>$('archive17').click();
$('archive17').onchange=async e=>{
 const file=e.target.files[0];e.target.value='';if(!file)return;
 try{
   const pack=JSON.parse(await file.text());
   if(pack.format!=='PianoStudio-1'||!Array.isArray(pack.songs))throw Error();
   const files=pack.songs.map(s=>{
     if(typeof s.name!=='string'||!s.name.trim()||typeof s.data!=='string'||s.data.length>21333336)throw Error();
     const str=atob(s.data),bytes=new Uint8Array(str.length);
     for(let i=0;i<bytes.length;i++)bytes[i]=str.charCodeAt(i);
     return {name:s.name,restoreName:s.name,size:bytes.length,bytes,arrayBuffer:async()=>bytes.buffer};
   });
   $('library').close();await add(files);
 }catch{$('details17').textContent='Choose a valid Piano Studio library backup.'}
};
$('retry17').onclick=()=>runLibrary(async()=>{
 for(const item of imports)if(unconfirmed.has(item.id))await save(item);
});
$('files').onchange=e=>{add([...e.target.files]);e.target.value=''};
$('add').onclick=()=>$('files').click();
$('storage17').onclick=$('manage').onclick=()=>$('library').showModal();$('close').onclick=()=>$('library').close();
$('versionBadge').onclick=()=>$('versions').showModal();$('closeVersions').onclick=()=>$('versions').close();
$('songs').onchange=e=>load(+e.target.value);
document.ondragover=e=>{e.preventDefault();document.body.classList.add('drag')};
document.ondragleave=e=>{if(!e.relatedTarget)document.body.classList.remove('drag')};
document.ondrop=e=>{e.preventDefault();document.body.classList.remove('drag');$('library').close();add([...e.dataTransfer.files])};
$('play').onclick=toggle;$('restart').onclick=()=>sync(0);
$('seek').oninput=e=>sync(+e.target.value);
$('speed').oninput=()=>{let t=position();speed=+$('speed').value;$('rate').textContent=speed.toFixed(2)+'×';sync(t)};
$('rate').onclick=()=>{$('speed').value=1;$('speed').oninput()};
try{
 if($('keyNums')&&localStorage.getItem('studioKeyNums')==='off')$('keyNums').checked=false;
 if($('keyHints')&&localStorage.getItem('studioKeyHints')==='off')$('keyHints').checked=false;
}catch{}
for(let id of ['hands','full','digits','keyNums','keyHints'])if($(id))$(id).onchange=()=>{
 if(id==='keyNums')try{localStorage.setItem('studioKeyNums',$('keyNums').checked?'on':'off')}catch{}
 if(id==='keyHints')try{localStorage.setItem('studioKeyHints',$('keyHints').checked?'on':'off')}catch{}
 if(id==='full'&&table&&$('rangeKeys')){
   if($('full').checked){
     if(+$('rangeKeys').value<52)prevCamRange=$('rangeKeys').value;
     $('rangeKeys').value='52';
   }else if(+$('rangeKeys').value===52){
     $('rangeKeys').value=prevCamRange||'15';
   }
 }
 keySignature=null;layout();render();
};
document.onkeydown=e=>{
 if(live)return liveKey(e);
 if(handlePianoKey(e))return;
 if(['repeat','demoMode','playMode'].includes(e.target.id))return;
 if(e.target===$('humanLabel')&&e.code==='Space')return;
 if($('scan').open||$('library').open||$('versions').open||e.target.tagName==='SELECT'||e.repeat)return;
 if(e.code==='Space'){e.preventDefault();toggle()}
 if(e.code==='Home'){e.preventDefault();sync(0)}
};
for(const button of $('sound').children)button.onclick=()=>{
 const t=position();
 soundMode=button.dataset.sound;
 for(const option of $('sound').children)option.setAttribute('aria-pressed',String(option===button));
 sync(t);
};
let humanEnabled=true;
try{humanEnabled=localStorage.getItem('studioHumanize')!=='off'}catch{}
function showHuman(){
 $('humanLabel').setAttribute('aria-pressed',String(humanEnabled));
 $('humanState').textContent=humanEnabled?'On':'Off';
}
showHuman();
$('humanLabel').onclick=$('simplify').onchange=event=>{
 const changeHuman=event.currentTarget===$('humanLabel');
 if(changeHuman)humanEnabled=!humanEnabled;
 const t=position(),resume=playing;
 try{
   const version=selected<3?preset(selected):readSong(imports[selected-3].data);
   song=version;
   layout();
   sync(Math.min(t,song.duration),resume);
 }catch(error){
   if(changeHuman)humanEnabled=!humanEnabled;
   else event.target.checked=!event.target.checked;
   notify(String(error));
 }
 if(changeHuman){
   showHuman();
   try{localStorage.setItem('studioHumanize',humanEnabled?'on':'off')}catch{}
 }
};
function changeMeasure(step) {
 const current=after(song.bars,song.beat(position())+.00001,'b')-1;
 const target=song.bars[clamp(current+step,0,song.bars.length-1)];
 sync(song.seconds(target.b));
}
$('prevBar').onclick=()=>changeMeasure(-1);
$('nextBar').onclick=()=>changeMeasure(1);
for(const button of $('parts').children)button.onclick=()=>{
 const t=position();
 part=Number(button.dataset.part);
 for(const option of $('parts').children)option.setAttribute('aria-pressed',String(option===button));
 sync(t);
};
for(const button of $('quick').children)button.onclick=()=>{
 $('speed').value=button.dataset.rate;
 $('speed').oninput();
};
function noteText(p){
 return ['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'][p%12]+(Math.floor(p/12)-1)
}
function updateToolbar(t,active){
 const write=(id,text)=>{if($(id).textContent!==text)$(id).textContent=text};
 const tempo=song.tempo[Math.max(0,after(song.tempo,t)-1)];
 write('tempo','♩ '+Math.round(60*speed/tempo.s)+' BPM');
 const describe=notes=>notes.slice(0,5).map(noteText).join('  ')+(notes.length>5?' +'+(notes.length-5):'');
 write('now',describe([...active.keys()])||'—');
 const strikes=part===-1?song.strikes:song.byHand[part];
 let j=after(strikes,playing?t+.002:t-.00001);

 const nextNotes=[], onset=strikes[j]?.t;
 while(j<strikes.length && strikes[j].t<=onset+.018){
   const note=strikes[j++];
   if(part===-1||note.h===part)nextNotes.push(note.p);
 }
 write('upcoming',describe(nextNotes)||'—');
 for(const option of $('quick').children){
   const selected=String(Number(option.dataset.rate)===speed);
   if(option.getAttribute('aria-pressed')!==selected)option.setAttribute('aria-pressed',selected);
 }
}

let following=true,steps=[],step=0,baseNote=60,lhBase=48,rhBase=60,vpShift=0,kbMode='spatial',advance,completed=false,kbActive=false,sustainDown=false;
const pressed=new Map(),achieved=new Set(),sustainedVoices=[];
// 1. Spatial 2-Hand Piano (default): true Left-to-Right physical correspondence on MacBook!
//    Left half of MacBook = Left Hand (C3..B3: Z-M white, S D G H J black).
//    Right half of MacBook = Right Hand (C4..C5: Y-\ white, 7 8 0 - = black).
//    Zero hand overlap, zero backwards jump, zero Shift keys needed for black keys!
const lhMap={
 KeyZ:[0,'Z'],KeyS:[1,'S'],KeyX:[2,'X'],KeyD:[3,'D'],KeyC:[4,'C'],
 KeyV:[5,'V'],KeyG:[6,'G'],KeyB:[7,'B'],KeyH:[8,'H'],KeyN:[9,'N'],KeyJ:[10,'J'],KeyM:[11,'M']
};
const rhMap={
 KeyY:[0,'Y'],Digit7:[1,'7'],KeyU:[2,'U'],Digit8:[3,'8'],KeyI:[4,'I'],
 KeyO:[5,'O'],Digit0:[6,'0'],KeyP:[7,'P'],Minus:[8,'-'],BracketLeft:[9,'['],Equal:[10,'='],BracketRight:[11,']'],Backslash:[12,'\\']
};
// 2. 61-Key VirtualPiano / AutoPiano standard layout (C2..C7 = 5 full octaves at once, Shift = black keys).
const vp61White=[
 ['Digit1',0,'1'],['Digit2',2,'2'],['Digit3',4,'3'],['Digit4',5,'4'],['Digit5',7,'5'],['Digit6',9,'6'],['Digit7',11,'7'],
 ['Digit8',12,'8'],['Digit9',14,'9'],['Digit0',16,'0'],
 ['KeyQ',17,'Q'],['KeyW',19,'W'],['KeyE',21,'E'],['KeyR',23,'R'],['KeyT',24,'T'],['KeyY',26,'Y'],['KeyU',28,'U'],['KeyI',29,'I'],['KeyO',31,'O'],['KeyP',33,'P'],
 ['KeyA',35,'A'],['KeyS',36,'S'],['KeyD',38,'D'],['KeyF',40,'F'],['KeyG',41,'G'],['KeyH',43,'H'],['KeyJ',45,'J'],['KeyK',47,'K'],['KeyL',48,'L'],
 ['KeyZ',50,'Z'],['KeyX',52,'X'],['KeyC',53,'C'],['KeyV',55,'V'],['KeyB',57,'B'],['KeyN',59,'N'],['KeyM',60,'M']
];
const vp61ByCode=Object.fromEntries(vp61White.map(([code,semi])=>[code,semi]));
// 3. GarageBand / Musicca 1-Row continuous chromatic piano (A-' white, W E T Y U O P ] black).
const gbMap={
 KeyA:[0,'A'],KeyW:[1,'W'],KeyS:[2,'S'],KeyE:[3,'E'],KeyD:[4,'D'],
 KeyF:[5,'F'],KeyT:[6,'T'],KeyG:[7,'G'],KeyY:[8,'Y'],KeyH:[9,'H'],KeyU:[10,'U'],KeyJ:[11,'J'],
 KeyK:[12,'K'],KeyO:[13,'O'],KeyL:[14,'L'],KeyP:[15,'P'],Semicolon:[16,';'],Quote:[17,"'"],BracketRight:[18,']']
};
function activeKbRange(){
 if(kbMode==='vp61'){const b=36+vpShift*12;return [Math.max(21,b),Math.min(108,b+60)]}
 if(kbMode==='garage'){return [Math.max(21,rhBase),Math.min(108,rhBase+18)]}
 return [Math.max(21,lhBase),Math.min(108,rhBase+12)];
}
const kbHintText={
 spatial:'Left half: Z–M (+ S D G H J)  •  Right half: Y–\\ (+ 7 8 0 - =)  •  ←/→ both • `/Tab LH • ↓/↑ RH • Space sustain',
 vp61:'5 octaves (VirtualPiano / AutoPiano): 1–0, Q–P, A–L, Z–M  •  Shift = black keys  •  ←/→ shift 88-key range  •  Space sustain',
 garage:'GarageBand 1-Row: A–\' white (+ W E T Y U O P ] black)  •  ←/→ or Z/X shift 88-key range  •  Space sustain'
};
function updateOctLabel(){
 if($('lhGroup'))$('lhGroup').hidden=kbMode!=='spatial';
 if($('lhLabel'))$('lhLabel').textContent='LH '+(lhBase<=12?'A0':noteText(lhBase));
 if($('octLabel')){
   if(kbMode==='vp61'){
     const b=36+vpShift*12;
     $('octLabel').textContent=(b<24?'A0':noteText(b))+'–'+noteText(Math.min(108,b+60));
   }else if(kbMode==='garage'){
     $('octLabel').textContent=noteText(rhBase);
   }else{
     $('octLabel').textContent='RH '+noteText(rhBase);
   }
 }
 if($('hint'))$('hint').textContent=kbHintText[kbMode]||kbHintText.spatial;
}
function setSustain(on){
 if(sustainDown===on)return;
 sustainDown=on;
 if(!on){
   while(sustainedVoices.length)fadeOutVoice(sustainedVoices.pop());
 }
 const el=$('foot2');
 if(el&&live){
   const face=el.querySelector('.pedalFace');
   el.setAttribute('transform',on?'scale(1 .82)':'scale(1 1)');
   if(face){face.setAttribute('fill',on?'url(#pedalCyan)':'url(#gold)');face.setAttribute('filter',on?'url(#cyanGlow)':'')}
   el.nextElementSibling.setAttribute('fill',on?'#38f3ff':'#36466b');
   $('pedtext').textContent=on?'Sustain':'Released';
 }
 queueGuideFrame();
}
const mark=(id,on)=>$(id).setAttribute('aria-pressed',String(on));
$('repeat').onclick=()=>{repeating=!repeating;mark('repeat',repeating);$('repeat').textContent=repeating?'↻ Repeat on':'↻ Repeat';notify(repeating?'Song repeat on':'Song repeat off')};
function isDown(p){for(const v of pressed.values())if(v.p===p)return true;return false}
function liveMap(){
 const a=new Map();
 if(following&&!completed)for(const n of steps[step]||[])a.set(n.p,n.h);
 for(const {p} of pressed.values())if(!a.has(p))a.set(p,Number(p>=60));
 return a;
}
function guidePoses(){
 if(!following||completed||!steps[step])return [null,null];
 const group=steps[step],t=group.at(-1).t+.0001;
 return pairPoses(song.poses,t,new Map(group.map(n=>[n.p,n.h])));
}
function updateOctave(){
 const group=steps[step]||[];
 if(!following||!group.length)return;
 if(kbMode==='vp61'){
   const lo=Math.min(...group.map(n=>n.p)),hi=Math.max(...group.map(n=>n.p));
   const curLo=36+vpShift*12,curHi=curLo+60;
   if(lo<curLo)vpShift=clamp(vpShift-1,-2,1);
   else if(hi>curHi)vpShift=clamp(vpShift+1,-2,1);
   baseNote=clamp(60+vpShift*12,24,96);
   return;
 }
 const lhNotes=group.filter(n=>n.h===0).map(n=>n.p);
 const rhNotes=group.filter(n=>n.h===1).map(n=>n.p);
 if(lhNotes.length&&lhNotes.some(p=>p<lhBase||p>lhBase+11)){
   lhBase=clamp(Math.floor(Math.min(...lhNotes)/12)*12,12,84);
 }
 if(rhNotes.length&&rhNotes.some(p=>p<rhBase||p>rhBase+(kbMode==='garage'?18:12))){
   rhBase=clamp(Math.floor(Math.min(...rhNotes)/12)*12,24,96);
 }
 baseNote=rhBase;
}
function refreshGuide(){
 const group=steps[step]||[],names=group.filter(n=>!achieved.has(n.p)).map(n=>noteText(n.p));
 $('lessonCount').textContent=following?'Step '+(step+1)+' / '+steps.length:'Free play';
 $('challenge').textContent=following?(completed?'Song complete':names.slice(0,9).join('  ·  ')+(names.length>9?' +'+(names.length-9):'')||'Well played'):'Play any note';
 $('prompt').textContent=following?(completed?'Press Restart to play again.':'Play the colored notes together or one at a time. Your keys turn gold.'):'Lift a finger and tap the table, or play by touch, keyboard or MIDI.';
 $('backStep').disabled=!following||!step;
 $('nextStep').disabled=!following;
 $('nextStep').textContent=completed?'Restart':'Next';
 updateOctLabel();
 if(live)render();
}
function goStep(i){
 clearTimeout(advance);advance=null;achieved.clear();completed=i>=steps.length;
 step=clamp(i,0,Math.max(0,steps.length-1));const prevBase=baseNote;updateOctave();if(table&&prevBase!==baseNote)layout();refreshGuide()
}
function resetGuide(){
 silence();steps=[];
 for(const n of song.strikes){
   if(!steps.length||n.t-steps.at(-1)[0].t>.018)steps.push([]);
   steps.at(-1).push(n);
 }
 goStep(0);
}
function pressNote(id,p,velocity=90,allowDemo=false){
 if((!live&&!allowDemo)||$('scan').open||$('library').open||$('versions').open||p<21||p>108||!Number.isInteger(p)||pressed.get(id)?.p===p)return;
 releaseNote(id);
 const voice={p};pressed.set(id,voice);
 if(live&&id!=='sound-test'&&following&&!completed&&steps[step]?.some(n=>n.p===p)){
   achieved.add(p);
   if(!advance&&steps[step].every(n=>achieved.has(n.p)))advance=setTimeout(()=>goStep(step+1),240);
 }
 function soundNow(){
   if(pressed.get(id)!==voice)return;
   const q=Math.round(p/3)*3,source=audio.createBufferSource(),gain=audio.createGain();
   source.buffer=buffers[q];source.playbackRate.value=2**((p-q)/12);
   gain.gain.value=.78*Math.sqrt(velocity/100);source.connect(gain);gain.connect(master);
   if(soundMode==='piano')gain.connect(room);
   Object.assign(voice,{source,gain});source.start();
 }
 if(audio?.state==='running'&&buffers[Math.round(p/3)*3])soundNow();else init().then(soundNow).catch(()=>notify('Click Play to allow audio.'));
 queueGuideFrame();
}
let guideFrame;
function queueGuideFrame(){
 if(!guideFrame)guideFrame=requestAnimationFrame(()=>{guideFrame=0;if(live)refreshGuide();else render()});
}
function fadeOutVoice(v){
 if(v?.source){
   try{
     v.gain.gain.setTargetAtTime(0,audio.currentTime,soundMode==='piano'?.14:.036);
     v.source.stop(audio.currentTime+.85);
   }catch{}
 }
}
function releaseNote(id){
 const v=pressed.get(id);if(!v)return;pressed.delete(id);
 if(sustainDown&&id.startsWith('kb/')){
   sustainedVoices.push(v);
 }else{
   fadeOutVoice(v);
 }
 queueGuideFrame();
}
function silence(){
 setSustain(false);
 while(sustainedVoices.length)fadeOutVoice(sustainedVoices.pop());
 for(const id of [...pressed.keys()])releaseNote(id);
}
function setLive(on){
 if(on===live)return;
 if(on){
   sync(position(),false);init().catch(()=>notify('Audio unavailable.'));
 }else{clearTimeout(advance);silence();stopFeed();detachMidi()}
 live=on;
 document.querySelector('main').classList.toggle('live',on);
 mark('demoMode',!on);mark('playMode',on);
 document.querySelector('.nowLabel').textContent=on?'You play':'Playing';
 if(on){
   resetGuide();
   navigator.mediaDevices?.enumerateDevices().then(devices=>{
     if(!live||media)return;
     const prior=$('device').value;
     $('device').replaceChildren(new Option('Default camera',''));
     devices.filter(d=>d.kind==='videoinput'&&d.deviceId).forEach((d,i)=>$('device').add(new Option(d.label||'Camera '+(i+1),d.deviceId)));
     if(prior)$('device').value=prior;
   }).catch(()=>{});
 }
 layout();render();
}
$('demoMode').onclick=()=>setLive(false);
$('playMode').onclick=()=>setLive(true);
$('backStep').onclick=()=>goStep(step-1);
$('nextStep').onclick=()=>goStep(completed?0:step+1);
for(const id of ['guideMode','freeMode'])$(id).onclick=()=>{
 following=id==='guideMode';mark('guideMode',following);mark('freeMode',!following);
 silence();layout();goStep(step)
};
function shiftOctave(which,delta){
 if(kbMode==='vp61'){
   vpShift=clamp(vpShift+delta,-2,1);
   baseNote=clamp(60+vpShift*12,24,96);
 }else if(kbMode==='garage'){
   rhBase=clamp(rhBase+delta*12,12,96);baseNote=rhBase;
 }else{
   if(which==='lh'||which==='both')lhBase=clamp(lhBase+delta*12,12,84);
   if(which==='rh'||which==='both'){rhBase=clamp(rhBase+delta*12,24,96);baseNote=rhBase}
 }
 if(table&&count<52)camLeft=clamp(left+delta*7,0,52-count);
 kbActive=true;
 updateOctLabel();
 if(live){layout();refreshGuide()}
 else{keySignature=null;render()}
}
try{
 const savedKb=localStorage.getItem('studioKbMode');
 if(savedKb&&['spatial','vp61','garage'].includes(savedKb)){
   kbMode=savedKb;
   if($('kbLayout'))$('kbLayout').value=savedKb;
 }
}catch{}
if($('kbLayout'))$('kbLayout').onchange=()=>{
 kbMode=$('kbLayout').value;
 try{localStorage.setItem('studioKbMode',kbMode)}catch{}
 silence();kbActive=true;updateOctLabel();layout();render();
};
updateOctLabel();
function handlePianoKey(e){
 if(e.ctrlKey||e.altKey||e.metaKey||$('scan').open||$('library').open||$('versions').open)return false;
 const tag=e.target?.tagName;
 if(tag==='SELECT'||tag==='TEXTAREA'||(tag==='INPUT'&&['text','search','number','email','url','password'].includes(e.target.type)))return false;
 const c=e.code;
 // Hold Space in Play mode for real piano Sustain Pedal.
 if(live&&c==='Space'){
   e.preventDefault();
   if(!e.repeat)setSustain(true);
   return true;
 }
 if(e.repeat)return false;
 // Full 88-key range shifting:
 if(c==='ArrowLeft'){e.preventDefault();shiftOctave(e.shiftKey?'lh':'both',-1);return true}
 if(c==='ArrowRight'){e.preventDefault();shiftOctave(e.shiftKey?'lh':'both',1);return true}
 if(c==='ArrowDown'){e.preventDefault();shiftOctave('rh',-1);return true}
 if(c==='ArrowUp'){e.preventDefault();shiftOctave('rh',1);return true}
 if(kbMode==='spatial'){
   if(c==='Backquote'){e.preventDefault();shiftOctave('lh',-1);return true}
   if(c==='Tab'){e.preventDefault();shiftOctave('lh',1);return true}
   if(c in lhMap){
     e.preventDefault();kbActive=true;
     const p=lhBase+lhMap[c][0];
     if(p>=21&&p<=108)pressNote('kb/'+c,p,92,true);
     return true;
   }
   if(c in rhMap){
     e.preventDefault();kbActive=true;
     const p=rhBase+rhMap[c][0];
     if(p>=21&&p<=108)pressNote('kb/'+c,p,94,true);
     return true;
   }
   return false;
 }
 if(kbMode==='vp61'){
   if(c in vp61ByCode){
     e.preventDefault();kbActive=true;
     let p=36+vpShift*12+vp61ByCode[c];
     if(e.shiftKey&&keys[p+1]?.black)p++;
     if(p>=21&&p<=108)pressNote('kb/'+c,p,93,true);
     return true;
   }
   return false;
 }
 // GarageBand 1-Row layout
 if(c==='KeyZ'){e.preventDefault();shiftOctave('rh',-1);return true}
 if(c==='KeyX'){e.preventDefault();shiftOctave('rh',1);return true}
 if(c in gbMap){
   e.preventDefault();kbActive=true;
   const p=rhBase+gbMap[c][0];
   if(p>=21&&p<=108)pressNote('kb/'+c,p,93,true);
   return true;
 }
 return false;
}
function liveKey(e){
 handlePianoKey(e);
}
window.addEventListener('keyup',e=>{
 const c=e.code;
 if(c==='Space'&&sustainDown)setSustain(false);
 releaseNote('kb/'+c);
 releaseNote(c);
});
window.addEventListener('blur',()=>{
 setSustain(false);
 for(const id of [...pressed.keys()])if(id.startsWith('kb/'))releaseNote(id);
});
if($('lhDown'))$('lhDown').onclick=()=>shiftOctave('lh',-1);
if($('lhUp'))$('lhUp').onclick=()=>shiftOctave('lh',1);
$('octDown').onclick=()=>shiftOctave('rh',-1);
$('octUp').onclick=()=>shiftOctave('rh',1);
function hit(x,y){
 if(y<topY||y>topY+kh||x<10||x>W-10)return;
 const u=(x-10)/unit+left;
 const pitches=keys.slice(21).filter(k=>k.x>left&&k.x<left+count);
 return (y<topY+.615*kh&&pitches.find(k=>k.black&&Math.abs(k.x-u)<.306)||pitches.find(k=>!k.black&&Math.abs(k.x-u)<=.5))?.p;
}
function touch(e){
 if(!live||$('scan').open||$('versions').open)return;
 const r=canvas.getBoundingClientRect(),cx=e.clientX-r.left,cy=e.clientY-r.top;
 // Clicking/dragging on the top 88-key mini-map in camera mode jumps smoothly across all 88 keys!
 if(table&&count<52&&cy>=0&&cy<=24&&cx>=10&&cx<=W-10){
   const ratio=clamp((cx-12)/Math.max(1,W-24),0,1);
   camLeft=clamp(Math.round(ratio*52-count/2),0,52-count);
   keySignature=null;layout();render();return;
 }
 const p=hit(camUnprojectX(cx,cy),cy);
 const id='ptr'+e.pointerId;
 if(p)pressNote(id,p);else releaseNote(id)
}
canvas.onpointerdown=e=>{if(live){canvas.setPointerCapture(e.pointerId);touch(e)}};
canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId))touch(e)};
canvas.onpointerup=canvas.onlostpointercapture=canvas.onpointercancel=e=>releaseNote('ptr'+e.pointerId);
let midiAccess;
function detachMidi(){
 if(midiAccess)for(const input of midiAccess.inputs.values())input.onmidimessage=null;
 if(midiAccess)midiAccess.onstatechange=null;
 midiAccess=null;for(const id of [...pressed.keys()])if(id.startsWith('midi/'))releaseNote(id);
 mark('midiIn',false);$('midiIn').textContent='Connect MIDI';
}
$('midiIn').onclick=async()=>{
 if(midiAccess)return detachMidi();
 try{
   const access=await navigator.requestMIDIAccess();if(!live)return;
   midiAccess=access;
   const attach=()=>{
     for(const id of [...pressed.keys()])if(id.startsWith('midi/'))releaseNote(id);
     for(const input of access.inputs.values())input.onmidimessage=e=>{
       const [cmd,p,v]=e.data,id='midi/'+input.id+'/'+(cmd&15)+'/'+p;
       if((cmd&240)===144&&v)pressNote(id,p,v);
       else if([128,144].includes(cmd&240))releaseNote(id);
     };
     mark('midiIn',true);$('midiIn').textContent=access.inputs.size?'Disconnect MIDI':'Waiting for MIDI';
   };
   access.onstatechange=attach;attach()
 }catch{notify('MIDI unavailable. Try Chrome using Start.py and allow MIDI access.')}
};
const feed=$('feed'),overlay=$('tracking'),tracking=overlay.getContext('2d');
const main=document.querySelector('main');
let media=null,camEpoch=0,camFrame,worker,watchdog,busy=false,table=false,frameTicket,cal=null,calTimer;
let tracks=[],fitted=[],recent=[],avgMs=0,frameCount=0,statStart=0,visionDelegate='';
// Desk surface plane calibration (inspired by Paper-Piano & Virtual_Piano_With_Computer_Vision)
let surfaceLevel=null,surfaceScan=null,surfaceTimer=null;
const taps=[4,8,12,16,20];
function tableLayout(){
 const stage=$('stage');
 const fullCam=table&&+$('rangeKeys')?.value>=36;
 stage.style.maxWidth=table&&!fullCam?Math.floor(stage.clientHeight*feed.videoWidth/feed.videoHeight)+'px':'';
}
function resetAir(){
 lastTap=outsideTap=-Infinity;
 for(const id of [...pressed.keys()])if(id.startsWith('air/'))releaseNote(id);
 tracks=[];recent=[];tapRipples=[];cal=null;clearTimeout(calTimer);$('calibrate').textContent='Calibrate';
 surfaceScan=null;clearTimeout(surfaceTimer);
 if($('setSurface'))$('setSurface').textContent=surfaceLevel!=null?'Reset surface':'Set surface';
 tracking.clearRect(0,0,overlay.width,overlay.height);
}
function stopFeed(){
 flowCount=flowStart=avgMs=0;visionDelegate='';camEpoch++;cancelAnimationFrame(camFrame);if(frameTicket!=null)feed.cancelVideoFrameCallback?.(frameTicket);
 clearTimeout(watchdog);worker?.terminate();worker=null;busy=false;
 media?.getTracks().forEach(t=>t.stop());media=null;feed.srcObject=null;
 table=false;main.classList.remove('table');surfaceLevel=null;resetAir();fitted=[];
 $('stats').textContent='';$('webcam').textContent='Start camera';
 $('camNote').textContent='Aim a camera down at your table from slightly behind your hands.';
 if(live){layout();render()}
}
function changeTable(){
 if($('rangeKeys')&&$('full')){
   const rc=+$('rangeKeys').value;
   if(rc>=52){$('full').checked=true;camLeft=0}
   else{$('full').checked=false;prevCamRange=String(rc)}
 }
 if($('camAngle')){
   camTilt=+$('camAngle').value||0;
   try{localStorage.setItem('studioCamTilt',String(camTilt))}catch{}
 }
 resetAir();if(table){keySignature=null;layout();render()}
}
try{
 const savedTilt=localStorage.getItem('studioCamTilt');
 if(savedTilt!=null&&$('camAngle')){$('camAngle').value=savedTilt;camTilt=+savedTilt||0}
}catch{}
for(const id of ['keyY','keyH','rangeKeys','camAngle'])if($(id))$(id).oninput=changeTable;
function vecDelta(a,b){return a.map((v,i)=>v-b[i])}
function dot(a,b){return a.reduce((s,v,i)=>s+v*b[i],0)}
// One-Euro adaptive low-pass filter (Casiez et al., CHI 2012): eliminates
// stationary landmark jitter while keeping zero lag during fast finger taps.
function oneEuroAlpha(cutoff,dt){
 const tau=1/(2*Math.PI*cutoff);
 return 1/(1+tau/dt);
}
function makeEuro(minCutoff=1.1,beta=10,dCutoff=1){
 return {minCutoff,beta,dCutoff,x:null,dx:0};
}
function euroStep(f,val,dt){
 if(f.x===null){f.x=val;f.dx=0;return val}
 const rawDx=(val-f.x)/dt;
 const aD=oneEuroAlpha(f.dCutoff,dt);
 f.dx+=aD*(rawDx-f.dx);
 const cutoff=f.minCutoff+f.beta*Math.abs(f.dx);
 const aX=oneEuroAlpha(cutoff,dt);
 f.x+=aX*(val-f.x);
 return f.x;
}
function smoothModel(tr,rawPoints,dt){
 // Steady One-Euro smoothing for visual 21-joint skeleton & rock-steady key aiming.
 if(!tr.lmFilters)tr.lmFilters=Array.from({length:21},()=>[makeEuro(2.0,32,1.5),makeEuro(2.0,32,1.5)]);
 return rawPoints.map((p,idx)=>{
   const fl=tr.lmFilters[idx];
   return {x:euroStep(fl[0],p.x,dt),y:euroStep(fl[1],p.y,dt)};
 });
}
function smoothTapModel(tr,rawPoints,dt){
 // Snappy, lightly-filtered coordinates solely for fingertip up-down tap impulse detection
 // so crisp 40-60ms downward fingertip taps preserve >95% of their real speed.
 if(!tr.tapFilters)tr.tapFilters=Array.from({length:21},()=>[makeEuro(5.0,110,2.0),makeEuro(5.0,110,2.0)]);
 return rawPoints.map((p,idx)=>{
   const fl=tr.tapFilters[idx];
   return {x:euroStep(fl[0],p.x,dt),y:euroStep(fl[1],p.y,dt)};
 });
}
// Clean unmodified upright canvas (used only when flipY is true so MediaPipe always
// sees natural right-side-up hands with zero filters or distortion).
const flipCanvas=document.createElement('canvas'),flipCtx=flipCanvas.getContext('2d');
function trackerSource(){
 if(!flipY)return {src:feed,upright:false};
 const vw=feed.videoWidth||1280,vh=feed.videoHeight||720;
 const fw=Math.min(640,vw),fh=Math.round(fw*vh/vw);
 if(flipCanvas.width!==fw||flipCanvas.height!==fh){flipCanvas.width=fw;flipCanvas.height=fh}
 flipCtx.setTransform(flipX?-1:1,0,0,-1,flipX?fw:0,fh);
 flipCtx.drawImage(feed,0,0,fw,fh);
 return {src:flipCanvas,upright:true};
}
function computeDepth3D(world,side,mirrored=false){
 if(!world||world.length<21)return null;
 const w=world[0],iM=world[5],pM=world[17];
 const ax=iM.x-w.x,ay=iM.y-w.y,az=iM.z-w.z;
 const bx=pM.x-w.x,by=pM.y-w.y,bz=pM.z-w.z;
 let nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx;
 const nLen=Math.hypot(nx,ny,nz);
 if(nLen<1e-6)return null;
 nx/=nLen;ny/=nLen;nz/=nLen;
 // Piano playing shows the back of the hand to the camera with the palm facing away (+Z
 // in MediaPipe worldLandmarks) toward the desk/keys. Orient N so +depth3D ALWAYS means
 // pressing DOWN toward the keys regardless of camera angle, 180° rotation, or label swaps.
 if(Math.abs(nz)>=.08){
   if(nz<0){nx=-nx;ny=-ny;nz=-nz}
 }else{
   const sign=(side===1?1:-1)*(mirrored?-1:1);
   if(sign<0){nx=-nx;ny=-ny;nz=-nz}
 }
 return taps.map((tipIdx,idx)=>{
   if(idx===0){
     const tx=mix(world[4].x,world[3].x,.22)-world[2].x;
     const ty=mix(world[4].y,world[3].y,.22)-world[2].y;
     const tz=mix(world[4].z,world[3].z,.22)-world[2].z;
     return tx*nx+ty*ny+tz*nz;
   }
   const tip=world[tipIdx],mcp=world[tipIdx-3];
   return (tip.x-mcp.x)*nx+(tip.y-mcp.y)*ny+(tip.z-mcp.z)*nz;
 });
}
const handEdges=[[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[0,17],[17,18],[18,19],[19,20]];
const mcpRoots=[2,5,9,13,17];
function describeHand(points,sideLabel='',tr=null,upright=false,world=null,dt=.033,tapPoints=null){
 const aspect=feed.videoHeight/feed.videoWidth||.5625;
 const gravSign=$('orientation')?.value==='vertical'?-1:1;
 const dispX=p=>(upright?p.x:(flipX?1-p.x:p.x));
 const dispY=p=>(upright?p.y:(flipY?1-p.y:p.y));
 const physX=p=>(upright?(flipX?1-p.x:p.x):p.x);
 const rawYOf=p=>(upright?(flipY?1-p.y:p.y):p.y);
 const mp=tapPoints||points;
 const rxy=mp.map(p=>[physX(p),rawYOf(p)*aspect*gravSign]);
 const wx=dispX(points[0]),wy=dispY(points[0]);
 const wristClipped=wy<.05||wy>.95||wx<.03||wx>.97;
 // Anchor ONLY on the 4 rigid MCP knuckles (5, 9, 13, 17) so a clipped wrist at the bottom
 // edge of a MacBook front camera NEVER causes false jumps or resets!
 const knuckleIdx=[5,9,13,17];
 const palmX=knuckleIdx.reduce((s,k)=>s+rxy[k][0],0)/4;
 const palmY=knuckleIdx.reduce((s,k)=>s+rxy[k][1],0)/4;
 const knuckleW=Math.hypot(rxy[17][0]-rxy[5][0],rxy[17][1]-rxy[5][1]);
 const wristSpan=!wristClipped?Math.hypot(rxy[9][0]-rxy[0][0],rxy[9][1]-rxy[0][1]):0;
 const rawSpan=Math.max(.04,Math.max(knuckleW*1.28,wristSpan));
 const size=tr?(tr.spanSmooth=tr.spanSmooth?mix(tr.spanSmooth,rawSpan,.05):rawSpan):rawSpan;
 const sx5=dispX(points[5]),sx17=dispX(points[17]);
 const side=sideLabel==='Left'?0:sideLabel==='Right'?1:(sx5<sx17?1:0);
 const mirrored=upright&&!flipX&&flipY;
 // Only trust 3D worldLandmarks palm-normal when the whole hand (including wrist) is cleanly in frame.
 const rawD3=!wristClipped?computeDepth3D(world,side,mirrored):null;
 let d3=null;
 if(rawD3){
   if(tr){
     if(!tr.d3Filters)tr.d3Filters=Array.from({length:5},()=>makeEuro(2.4,180,2.0));
     d3=rawD3.map((val,i)=>euroStep(tr.d3Filters[i],val,dt));
   }else d3=rawD3;
 }
 const skeleton=points.map(p=>[dispX(p)*W,dispY(p)*H]);
 const fingers=taps.map((f,i)=>{
   const anchorY=mix(palmY,rxy[mcpRoots[i]][1],.45);
   if(i===0){
     const padUX=mix(dispX(points[4]),dispX(points[3]),.22);
     const padUY=mix(dispY(points[4]),dispY(points[3]),.22);
     const padPX=mix(rxy[4][0],rxy[3][0],.22);
     const padPY=mix(rxy[4][1],rxy[3][1],.22);
     const padRawY=mix(rawYOf(mp[4]),rawYOf(mp[3]),.22)*gravSign;
     const relX=(padPX-palmX)/size;
     const relY=(padPY-anchorY)/size;
     return {x:padUX*W,y:padUY*H,v:[relX,relY],abs:[padPX/size,padPY/size],rawY:padRawY,depth3D:d3?d3[0]:null};
   }
   const tip=rxy[f];
   return {
     x:dispX(points[f])*W,
     y:dispY(points[f])*H,
     v:[(tip[0]-palmX)/size,(tip[1]-anchorY)/size],
     abs:[tip[0]/size,tip[1]/size],
     rawY:rawYOf(mp[f])*gravSign,
     depth3D:d3?d3[i]:null
   };
 });
 return {x:dispX(points[9]),y:dispY(points[9]),palmX,palmY,fingers,skeleton,side,sideLabel,size,wristClipped};
}
function calibrationText(){
 if(cal||surfaceScan)return;
 const mode=$('tapMode')?.value||'tap';
 if(!$('air').checked)return $('camNote').textContent='View only. Enable Sound to play.';
 if(mode==='touch')$('camNote').textContent='Touch keys • Hover above the dashed line and dip a fingertip onto any key.';
 else if(mode==='surface')$('camNote').textContent=surfaceLevel!=null?'Desk surface ready • Hover above desk, press down onto the surface to play.':'Desk surface • Click Set surface while resting fingertips on the desk.';
 else $('camNote').textContent=fitted.length?'Calibrated • Tap any fingertip down to play.':'Fingertip tap • Tap any fingertip down to play (keep wrists in frame).';
}
if($('setSurface'))$('setSurface').onclick=()=>{
 init().catch(()=>notify('Click Test sound to enable audio.'));
 if(!table)return;
 if(surfaceScan){surfaceScan=null;clearTimeout(surfaceTimer);$('setSurface').textContent=surfaceLevel!=null?'Reset surface':'Set surface';calibrationText();return}
 cal=null;clearTimeout(calTimer);$('calibrate').textContent='Calibrate';
 if($('tapMode')){$('tapMode').value='surface';try{localStorage.setItem('studioTapMode','surface')}catch{}}
 surfaceLevel=null;surfaceScan={samples:[]};
 $('setSurface').textContent='Cancel';
 $('camNote').textContent='Rest all fingertips lightly on your desk for 1.5 seconds…';
 surfaceTimer=setTimeout(()=>{
   if(!surfaceScan)return;
   const vals=surfaceScan.samples.sort((a,b)=>a-b);
   surfaceScan=null;
   if(vals.length>=5){
     surfaceLevel=vals[Math.floor(vals.length*.55)];
     $('setSurface').textContent='Reset surface';
     calibrationText();
     notify('Desk surface saved! Hover slightly above the desk and press down to play.');
   }else{
     $('setSurface').textContent='Set surface';
     $('camNote').textContent='No fingertips detected. Keep your whole hand in view and try Set surface again.';
   }
 },1500);
};
$('calibrate').onclick=()=>{
 init().catch(()=>notify('Click Test sound to enable audio.'));
 if(!table)return;
 if(cal){resetAir();calibrationText();return}
 resetAir();$('air').checked=true;fitted=[];cal={phase:0,frames:[]};
 $('calibrate').textContent='Cancel';
 function collect(){
   if(!cal)return;
   const now=performance.now(),frames=cal.frames.filter(a=>now-a.t<800);
   if(frames.length<3){cal.frames=[];$('camNote').textContent='Keep your whole hand in view. '+(cal.phase?'Lift only your fingertips.':'Rest fingertips on the table.');calTimer=setTimeout(collect,1000);return}
   const average=side=>{
     const list=frames.flatMap(a=>a.hands.filter(b=>b.side===side));
     if(list.length<3)return null;
     return taps.map((_,i)=>[0,1].map(j=>{
       const a=list.map(h=>h.fingers[i].v[j]).sort((a,b)=>a-b);return a[Math.floor(a.length/2)];
     }));
   };
   const pose=[average(0),average(1)];
   if(!cal.phase){
     cal={phase:1,rest:pose,frames:[]};
     $('camNote').textContent='Now raise all fingertips about 2 cm. Keep wrists still for 2 seconds.';
     calTimer=setTimeout(collect,2200);return;
   }
   for(const side of [0,1]){
     const rest=cal.rest[side],up=pose[side];
     if(!rest||!up)continue;
     const axes=rest.map((r,i)=>vecDelta(r,up[i]));
     const good=axes.filter(a=>Math.hypot(...a)>.05);
     if(!good.length)continue;
     const mean=good.reduce((a,b)=>a.map((v,i)=>v+b[i]/good.length),[0,0]);
     fitted[side]=axes.map((axis,i)=>{
       if(Math.hypot(...axis)<.035)return null;
       const d=Math.hypot(...axis)>.05?axis:mean;
       return {r:rest[i],d,len:Math.max(.004,dot(d,d))};
     });
   }
   cal=null;resetAir();calibrationText();
   if(!fitted.some(Boolean))$('camNote').textContent='Auto mode active. Try a higher lift to calibrate.';
 }
 $('camNote').textContent='Rest fingertips on the table for 2 seconds. Keep wrists still.';
 calTimer=setTimeout(collect,2200);
};
let lastTap=-Infinity, outsideTap=-Infinity, lastTapPitch='', lastHint='';
let tapRipples=[];
try{
 const savedSens=localStorage.getItem('studioTapSens28');
 if(savedSens&&+savedSens>=1&&+savedSens<=9)$('sensitivity').value=savedSens;
}catch{}
function showSens(){if($('sensVal'))$('sensVal').textContent=$('sensitivity').value}
showSens();
$('sensitivity').oninput=()=>{
 showSens();
 try{localStorage.setItem('studioTapSens28',$('sensitivity').value)}catch{}
};
try{
 const savedMode=localStorage.getItem('studioTapMode');
 if(savedMode&&['tap','surface','touch'].includes(savedMode)&&$('tapMode'))$('tapMode').value=savedMode;
}catch{}
if($('tapMode'))$('tapMode').onchange=()=>{
 resetAir();
 calibrationText();
 try{localStorage.setItem('studioTapMode',$('tapMode').value)}catch{}
};
function cameraHit(x,y,strict=false,isThumb=false,prevKey=undefined){
 const ux=typeof camUnprojectX==='function'?camUnprojectX(x,y):x;
 const edgeTop=strict?0:Math.min(26,kh*.10);
 const edgeBottom=strict?0:(isThumb?Math.min(44,kh*.18):Math.min(26,kh*.10));
 const edgeX=strict?0:Math.min(18,unit*.28);
 if(y<topY-edgeTop||y>topY+kh+edgeBottom||ux<10-edgeX||ux>W-10+edgeX)return undefined;
 const cx=clamp(ux,10,W-10),cy=clamp(y,topY,topY+kh);
 const fresh=hit(cx,cy);
 // Magnetic key-border hysteresis (±14% of key width) prevents flickering between adjacent keys.
 if(!strict&&prevKey!=null&&fresh&&fresh!==prevKey&&keys[prevKey]){
   const pk=keys[prevKey],u=(cx-10)/unit+left;
   if(pk.black){
     if(cy<topY+.65*kh&&Math.abs(pk.x-u)<.365)return prevKey;
   }else{
     const onBlack=keys[fresh]?.black;
     if(!onBlack&&Math.abs(pk.x-u)<.62)return prevKey;
   }
 }
 return fresh;
}
function tapStatus(message){
 if(message!==lastHint||$('camNote').textContent!==message)$('camNote').textContent=message;
 lastHint=message;
}
function tapFeedback(hands,now){
 if(cal||surfaceScan||!table||$('calibrate').disabled)return;
 if(!$('air').checked)return tapStatus('View only. Enable Sound to play.');
 if(audio?.state!=='running')return tapStatus('Audio paused. Click Test sound to enable it.');
 if(now-lastTap<750)return tapStatus('Playing • '+lastTapPitch);
 if(now-outsideTap<1200)return tapStatus('Tap outside the keys. Adjust Position, Height, or Angle.');
 if(!hands.length)return tapStatus('No hand detected. Show your hands clearly in good light.');
 if(!hands.some(h=>h.fingers.some(f=>cameraHit(f.x,f.y))))return tapStatus('Fingertips outside the keys. Adjust Position, Height, or Angle.');
 const mode=$('tapMode')?.value||'tap';
 if(mode==='touch')return tapStatus('Touch keys • Hover above the line and dip a fingertip onto any key.');
 if(mode==='surface')return tapStatus(surfaceLevel!=null?'Desk surface • Hover above desk, press down onto the surface to play.':'Desk surface • Click Set surface while resting fingertips on the desk.');
 const calibrated=hands.every(h=>fitted[h.side]);
 tapStatus((calibrated?'Calibrated':'Fingertip tap')+' • Move any fingertip down to click a key'+(count<52?' (or hold ◀ / ▶ edges to shift 88 keys)':' (All 88 keys)')+'.');
}
// Hybrid 2D + Metric 3D Palm-Normal fingertip impulse detector (v34):
// - Combines physical 2D downward motion (+rawY) with MediaPipe metric 3D palm-normal
//   depth (worldLandmarks in meters) so steep top-down laptop cameras catch straight-down
//   taps reliably while staying 100% silent on lifts, sideways movement, and stationary jitter.
// - Full 2-, 3-, 4-, and 5-finger chord support with chord-safe neighbor suppression.
const tipScale=[.72,1,1,.95,.90];
function resetStroke(tr,now){
 tr.previousAt=now;tr.palmHist=[];tr.movedAt=now;
 tr.f.forEach((f,i)=>{
   releaseNote('air/'+tr.id+'/'+i);
   Object.assign(f,{
     lock:false,lockLow:0,lockLow3D:0,lockX:0,charge:0,lifting:false,hist:[],
     aimKey:undefined,aimX:0,aimAt:-Infinity,
     rearmAfter:0,lastValidKey:undefined,lastValidAt:-Infinity
   });
 });
}
function prepareStroke(tr,hand,now,profile=null){
 const gap=now-(tr.previousAt??-Infinity);
 const palmJump=tr.prevPalm?Math.hypot(hand.palmX-tr.prevPalm[0],hand.palmY-tr.prevPalm[1])/hand.size:Infinity;
 tr.prevPalm=[hand.palmX,hand.palmY];tr.previousAt=now;
 // Hard-reset only on tracking drop (>320ms) or instant teleport (>0.35 palm spans in 1 frame).
 if(gap>320||palmJump>.35){resetStroke(tr,now);return null}

 const s=+$('sensitivity').value;
 // Responsive fingertip up-down click thresholds calibrated for angled MacBook front cameras
 const baseTravel=.072-.0062*s; // s=5 -> 0.041 spans (~6-7px angled tap); s=1 -> 0.066; s=9 -> 0.016
 const baseVel=.62-.052*s;      // s=5 -> 0.36 spans/s (~1.8px/frame); s=1 -> 0.57; s=9 -> 0.15
 const travelThresh=tipScale.map(sc=>baseTravel*sc);
 const velThresh=tipScale.map(sc=>baseVel*sc);
 // Metric 3D palm-normal depth thresholds (meters & meters/sec, active when whole hand is unclipped)
 const baseD3Travel=.0205-.0015*s; // s=5 -> 1.30 cm; s=1 -> 1.90 cm; s=9 -> 0.70 cm
 const baseD3Vel=.205-.016*s;      // s=5 -> 12.5 cm/s; s=1 -> 18.9 cm/s; s=9 -> 6.1 cm/s
 const d3TravelThresh=tipScale.map(sc=>baseD3Travel*sc);
 const d3VelThresh=tipScale.map(sc=>baseD3Vel*sc);

 const pos=hand.fingers.map(({v},i)=>{
   const fit=profile?.[i];
   return fit?dot(v,fit.d)/Math.sqrt(fit.len):v[1];
 });
 const absX=hand.fingers.map((f,i)=>f.abs?f.abs[0]:(hand.palmX/hand.size+f.v[0]));
 const absY=hand.fingers.map((f,i)=>f.abs?f.abs[1]:(hand.palmY/hand.size+pos[i]));
 const has3D=hand.fingers.every(f=>f.depth3D!=null);
 const d3Pos=hand.fingers.map(f=>f.depth3D??0);

 // Track rigid knuckle-bar velocity over a crisp ~30-75ms stride (zero sluggish post-stop lockout).
 if(!tr.palmHist)tr.palmHist=[];
 tr.palmHist.push({t:now,x:hand.palmX,y:hand.palmY});
 while(tr.palmHist.length>1&&now-tr.palmHist[0].t>90)tr.palmHist.shift();
 let pRef=tr.palmHist[0];
 for(let j=tr.palmHist.length-2;j>=0;j--){
   pRef=tr.palmHist[j];
   if(now-pRef.t>=28)break;
 }
 const dtP=(now-pRef.t)/1000;
 const palmSpeedX=dtP>=.012?Math.abs(hand.palmX-pRef.x)/hand.size/dtP:0;
 const palmVelY=dtP>=.012?(hand.palmY-pRef.y)/hand.size/dtP:0;

 // Lifting the whole hand UP or gliding sideways across the keyboard must NEVER trigger notes.
 const movingSideways=palmSpeedX>.92;
 const liftingHand=palmVelY<-.52;
 if(movingSideways||liftingHand){
   tr.movedAt=now;
   tr.f.forEach((f,i)=>{
     if(f.lock){releaseNote('air/'+tr.id+'/'+i);f.lock=false;f.rearmAfter=now+55}
     f.charge=0;f.lifting=liftingHand;f.aimKey=undefined;
     f.hist=[{t:now,p:pos[i],ax:absX[i],ay:absY[i],d3:d3Pos[i]}];
   });
   return null;
 }

 // Update each fingertip's 320ms rolling history for 2D relative, 2D physical, and 3D palm-normal depth.
 const rawRelTravel=[],rawRelVel=[],absTravel=[],absVel=[],rawD3Travel=[],rawD3Vel=[];
 for(let i=0;i<5;i++){
   const f=tr.f[i];
   if(!f.hist)f.hist=[];
   f.hist.push({t:now,p:pos[i],ax:absX[i],ay:absY[i],d3:d3Pos[i]});
   while(f.hist.length>1&&now-f.hist[0].t>320)f.hist.shift();
   let minP=pos[i],minAY=absY[i],minD3=d3Pos[i];
   for(const h of f.hist){
     if(h.p<minP)minP=h.p;
     if(h.ay<minAY)minAY=h.ay;
     if(has3D&&h.d3<minD3)minD3=h.d3;
   }
   rawRelTravel.push(pos[i]-minP);
   absTravel.push(absY[i]-minAY);
   rawD3Travel.push(has3D?d3Pos[i]-minD3:0);
   let ref=f.hist[0];
   for(let j=f.hist.length-2;j>=0;j--){
     ref=f.hist[j];
     if(now-ref.t>=28)break;
   }
   const dtSec=(now-ref.t)/1000;
   rawRelVel.push(dtSec>=.012?(pos[i]-ref.p)/dtSec:0);
   absVel.push(dtSec>=.012?(absY[i]-ref.ay)/dtSec:0);
   rawD3Vel.push(has3D&&dtSec>=.012?(d3Pos[i]-ref.d3)/dtSec:0);
 }

 // Gentle noise-floor subtraction: uses only the calmest finger (capped at 30%) so real
 // taps and 2-, 3-, 4-, and 5-key chords always fire cleanly without getting swallowed!
 const settled=now-(tr.movedAt??-Infinity)>=160&&palmSpeedX<.55;
 let chordDown=0,d3ChordDown=0;
 if(settled){
   for(let i=0;i<5;i++){
     if(rawRelTravel[i]>=travelThresh[i]*.35&&rawRelVel[i]>=velThresh[i]*.30&&
        absTravel[i]>=travelThresh[i]*.85&&absVel[i]>=velThresh[i]*.85)chordDown++;
     if(has3D&&rawD3Travel[i]>=d3TravelThresh[i]*.88&&rawD3Vel[i]>=d3VelThresh[i]*.85)d3ChordDown++;
   }
 }
 const minT=clamp(Math.min(...rawRelTravel),0,baseTravel*.30);
 const minV=clamp(Math.min(...rawRelVel),0,baseVel*.30);
 const relTravel=rawRelTravel.map(v=>Math.max(0,v-minT));
 const relVel=rawRelVel.map(v=>Math.max(0,v-minV));
 const minD3T=has3D&&d3ChordDown<4?clamp(Math.min(...rawD3Travel),0,baseD3Travel*.30):0;
 const minD3V=has3D&&d3ChordDown<4?clamp(Math.min(...rawD3Vel),0,baseD3Vel*.30):0;
 const d3Travel=rawD3Travel.map(v=>Math.max(0,v-minD3T));
 const d3Vel=rawD3Vel.map(v=>Math.max(0,v-minD3V));

 const chordGain=chordDown>=4?.86:chordDown>=2?.95:0;
 const d3ChordGain=d3ChordDown>=4?.92:1;

 const rawScore=[];
 for(let i=0;i<5;i++){
   // 2D score: fingertip ITSELF must move physically downward (+rawY).
   let sc2=0;
   if(absVel[i]>=velThresh[i]*.38&&absTravel[i]>=travelThresh[i]*.38){
     const activeInChord=chordGain&&rawRelTravel[i]>=travelThresh[i]*.35&&rawRelVel[i]>=velThresh[i]*.30;
     const effTravel=activeInChord?Math.max(relTravel[i],absTravel[i]*chordGain):relTravel[i];
     const effVel=activeInChord?Math.max(relVel[i],absVel[i]*chordGain):relVel[i];
     sc2=Math.min(effTravel/travelThresh[i],effVel/velThresh[i]);
   }
   // 3D metric palm-normal score: catches straight-down foreshortened taps on steep top-down
   // cameras while muting whenever the fingertip is visibly moving UP in 2D.
   let sc3=0;
   if(has3D&&absVel[i]>=-velThresh[i]*.18&&rawD3Vel[i]>0){
     sc3=Math.min((d3Travel[i]*d3ChordGain)/d3TravelThresh[i],(d3Vel[i]*d3ChordGain)/d3VelThresh[i]);
   }
   // Cooperative fusion: if both 2D and 3D confirm a downward strike simultaneously, boost gently.
   const coop=(sc2>.35&&sc3>.35)?.72*(sc2+sc3):0;
   rawScore.push(Math.max(sc2,sc3,coop));
 }

 // Chord-safe neighbor suppression: NEVER suppress any finger >= 1.45; only suppress weak
 // sympathetic bleed (< 1.45) next to a much stronger tendon-coupled neighbor (1-2, 2-3, 3-4).
 const score=rawScore.map((sc,i)=>{
   if(i===0||sc>=1.45)return sc;
   const leftN=i>1?rawScore[i-1]:0,rightN=i<4?rawScore[i+1]:0;
   const strongNeighbor=Math.max(leftN,rightN);
   if(strongNeighbor>=1.35&&strongNeighbor>sc*1.75)return sc*.25;
   return sc;
 });

 return {pos,absX,absY,rawVel:absVel,travel:relTravel,vel:relVel,has3D,d3Pos,d3Vel:rawD3Vel,d3TravelThresh,d3VelThresh,score,travelThresh,velThresh};
}
function checkFinger(f,i,id,p,now,st,x,y){
 const pos=st.pos[i],ax=st.absX[i],ay=st.absY[i],rawVel=st.rawVel[i],sc=st.score[i];
 const travelThresh=st.travelThresh[i],velThresh=st.velThresh[i];
 const has3D=st.has3D,d3=st.d3Pos[i],d3Vel=st.d3Vel[i];
 const d3TravelThresh=st.d3TravelThresh[i],d3VelThresh=st.d3VelThresh[i];
 f.charge=clamp(sc,0,1);
 f.lifting=!f.lock&&(rawVel<-velThresh*.45||(has3D&&d3Vel<-d3VelThresh*.45));

 if(p){f.lastValidKey=p;f.lastValidAt=now}

 // Hold note while fingertip stays down; release cleanly the moment it lifts back up (2D or 3D) or leaves key.
 if(f.lock){
   f.lockLow=Math.max(f.lockLow,ay);
   if(has3D)f.lockLow3D=Math.max(f.lockLow3D??d3,d3);
   const lifted2D=(f.lockLow-ay)>=travelThresh*.38||rawVel<=-velThresh*.45;
   const lifted3D=has3D&&((f.lockLow3D-d3)>=d3TravelThresh*.38||d3Vel<=-d3VelThresh*.45);
   const movedOff=!p||(Math.abs(p-f.key)>1&&Math.abs(x-(f.lockX??x))>unit*.7);
   if(lifted2D||lifted3D||movedOff||now-f.last>1100){
     releaseNote(id);
     f.lock=false;f.rearmAfter=now+55;
     f.hist=[{t:now,p:pos,ax,ay,d3}];
   }
   return;
 }

 // Preserve aimed key (both black and white) as the fingertip begins dipping down so fast strikes don't drift.
 if(sc>=.35&&(now-(f.aimAt||0)>260||!f.aimKey)){
   f.aimKey=p;f.aimX=x;f.aimAt=now;
 }else if(sc<.20){
   f.aimKey=undefined;
 }

 // Fire immediately on crisp downward fingertip tap impulse!
 if(sc>=1&&now>=(f.rearmAfter||0)&&now-f.last>=55){
   const aimMargin=keys[f.aimKey]?.black?unit*.38:unit*.32;
   const aimedKey=f.aimKey&&Math.abs(x-f.aimX)<aimMargin;
   let pitch=aimedKey?f.aimKey:(p||f.aimKey);
   if(!pitch&&now-f.lastValidAt<160)pitch=f.lastValidKey;
   if(!pitch){outsideTap=now;return}
   f.lock=true;f.lockLow=ay;f.lockLow3D=d3;f.lockX=x;f.last=now;f.key=pitch;
   f.hist=[{t:now,p:pos,ax,ay,d3}];f.aimKey=undefined;
   const velMidi=clamp(Math.round(72+Math.min(1,(sc-1)/1.4)*44),68,118);
   pressNote(id,pitch,velMidi);
   if(pressed.has(id)){
     lastTap=now;lastTapPitch=noteText(pitch);
     tapRipples.push({x,y,t:now,pitch});
   }
 }
}
let soundTestTimer;
async function testSound(){
 try{
   await init();if(!live)return;
   clearTimeout(soundTestTimer);
   releaseNote('sound-test');
   pressNote('sound-test',60,100);
   soundTestTimer=setTimeout(()=>releaseNote('sound-test'),470);
   if(!cal)tapStatus('Test sound • C4. If silent, check the tab and speaker volume.');
 }catch{notify('Audio unavailable. Check your browser sound settings.')}
}
$('soundTest').onclick=testSound;

function checkTouchFinger(f,id,p,now,x,y){
 f.charge=0;
 if(p){
   if(f.touchCand===p)f.touchFrames=(f.touchFrames||0)+1;
   else{f.touchCand=p;f.touchFrames=1}
   f.missFrames=0;
   if(f.touchFrames>=2&&f.touchKey!==p){
     if(f.touchKey!=null)releaseNote(id);
     f.touchKey=p;f.last=now;
     if(!isDown(p)){
       pressNote(id,p,96);
       if(pressed.has(id)){
         lastTap=now;lastTapPitch=noteText(p);
         tapRipples.push({x,y,t:now,pitch:p});
       }
     }
   }
 }else{
   f.touchFrames=0;f.touchCand=undefined;
   f.missFrames=(f.missFrames||0)+1;
   if(f.touchKey!=null&&f.missFrames>=2){
     releaseNote(id);f.touchKey=undefined;
   }
 }
}

function checkSurfaceFinger(f,id,p,rawY,now,x,y){
 // Desk surface plane mode (inspired by MustafaLotfi/Paper-Piano & kunal0230/main.py):
 // Hover slightly above your scanned desk surface -> silent (move anywhere freely);
 // press any 1-5 fingertips down onto the desk surface -> plays immediately!
 if(surfaceLevel==null){f.charge=0;return}
 const s=+$('sensitivity').value;
 const pressMargin=.002+.0035*s;   // s=5 -> 0.0195 above surface triggers touch
 const releaseMargin=pressMargin+.014;
 const depth=rawY-(surfaceLevel-pressMargin);
 f.charge=clamp(1+(rawY-surfaceLevel)/.04,0,1);
 f.lifting=!f.surfDown&&rawY<surfaceLevel-releaseMargin;
 if(depth>=0&&p){
   if(!f.surfDown&&now-f.last>=75){
     f.surfDown=true;f.surfKey=p;f.last=now;
     pressNote(id,p,96);
     if(pressed.has(id)){
       lastTap=now;lastTapPitch=noteText(p);
       tapRipples.push({x,y,t:now,pitch:p});
     }
   }
 }else if(f.surfDown&&(rawY<surfaceLevel-releaseMargin||!p||(p!==f.surfKey&&Math.abs(x-(f.surfX??x))>unit*.65))){
   releaseNote(id);f.surfDown=false;f.surfKey=undefined;
 }
 if(f.surfDown)f.surfX??=x;else f.surfX=undefined;
}

let edgeShiftDir=0,edgeShiftStart=0,edgeShiftCooldown=0;
function trackHands(points,now=performance.now(),worlds=[],sides=[],upright=false){
 flowCount++;
 if(!flowStart)flowStart=now;
 if(now-flowStart>=1100){
   const fps=Math.round(1000*flowCount/(now-flowStart));
   $('stats').textContent=fps+' fps · '+Math.round(avgMs)+' ms'+(visionDelegate?' · '+visionDelegate:'');
   flowStart=now;flowCount=0;
 }
 const seen=new Set(),c=tracking,describedHands=[];
 const mode=$('tapMode')?.value||'tap';
 const touchMode=mode==='touch',surfaceMode=mode==='surface';
 c.clearRect(0,0,W,H);
 if(touchMode){
   c.save();
   c.setLineDash([6,5]);c.strokeStyle='rgba(97,255,218,.55)';c.lineWidth=1.5;
   c.beginPath();c.moveTo(10,topY-1);c.lineTo(W-10,topY-1);c.stroke();
   c.restore();
 }
 let edgeHit=0;
 const padW=Math.min(48,W*.065),padY=topY+kh*.18,padH=kh*.64;
 points.forEach((rawModel,idx)=>{
   const sideLabel=sides[idx]||'';
   const rawX=rawModel[9].x,rawY=rawModel[9].y;
   let tr=tracks.filter(q=>!seen.has(q)).sort((a,b)=>{
     const sideBonusA=sideLabel&&a.sideLabel&&a.sideLabel===sideLabel?0:.12;
     const sideBonusB=sideLabel&&b.sideLabel&&b.sideLabel===sideLabel?0:.12;
     return (Math.hypot(a.x-rawX,a.y-rawY)+sideBonusA)-(Math.hypot(b.x-rawX,b.y-rawY)+sideBonusB);
   })[0];
   if(!tr||Math.hypot(tr.x-rawX,tr.y-rawY)>.32){
     tr={id:++trackID,sideLabel,side:sideLabel==='Left'?0:1,f:taps.map(()=>({armed:false,last:-Infinity}))};
     tracks.push(tr);
   }
   const dt=clamp((now-(tr.time??(now-33)))/1000,.012,.14);
   seen.add(tr);
   const model=smoothModel(tr,rawModel,dt);
   const tapModel=smoothTapModel(tr,rawModel,dt);
   const hand=describeHand(model,sideLabel,tr,upright,worlds[idx]||null,dt,tapModel);
   describedHands.push(hand);
   if(surfaceScan){
     hand.fingers.forEach(fg=>surfaceScan.samples.push(fg.rawY));
   }
   Object.assign(tr,{x:rawX,y:rawY,side:hand.side,sideLabel:sideLabel||tr.sideLabel,time:now});
   const profile=fitted[tr.side];

   // Draw full 21-joint whole-hand skeleton subtly so you can verify accurate whole-hand tracking,
   // while ONLY the 5 fingertips decide key presses!
   if(hand.skeleton){
     c.save();
     c.strokeStyle=hand.side===0?'rgba(96,174,255,.48)':'rgba(84,235,204,.48)';
     c.lineWidth=1.8;c.lineCap='round';
     for(const [a,b] of handEdges){
       const pa=hand.skeleton[a],pb=hand.skeleton[b];
       c.beginPath();c.moveTo(pa[0],pa[1]);c.lineTo(pb[0],pb[1]);c.stroke();
     }
     c.fillStyle=hand.side===0?'rgba(140,200,255,.55)':'rgba(130,248,224,.55)';
     for(let j=0;j<21;j++){
       if(taps.includes(j))continue;
       const pj=hand.skeleton[j];
       c.beginPath();c.arc(pj[0],pj[1],2.4,0,Math.PI*2);c.fill();
     }
     c.restore();
   }

   const stroke=!cal&&!surfaceScan&&$('air').checked&&mode==='tap'?prepareStroke(tr,hand,now,profile):null;
   hand.fingers.forEach(({x,y,rawY:fRawY},i)=>{
     const f=tr.f[i],id='air/'+tr.id+'/'+i;
     if(f.sx==null||Math.hypot(x-f.sx,y-f.sy)>1.4){f.sx=x;f.sy=y}
     // Hands-free 88-key edge air-shift detection when zoomed (< 52 white keys).
     if(count<52&&!cal&&!surfaceScan&&f.sy>=padY&&f.sy<=padY+padH){
       if(left>0&&f.sx<=padW)edgeHit=-1;
       else if(left+count<52&&f.sx>=W-padW)edgeHit=1;
     }
     const p=cameraHit(f.sx,f.sy,touchMode,i===0,f.hoverKey);
     f.hoverKey=p;
     if(!cal&&!surfaceScan&&$('air').checked){
       if(touchMode)checkTouchFinger(f,id,p,now,f.sx,f.sy);
       else if(surfaceMode)checkSurfaceFinger(f,id,p,fRawY,now,f.sx,f.sy);
       else if(stroke)checkFinger(f,i,id,p,now,stroke,f.sx,f.sy);
     }
     // Softly highlight the exact hovered key under this fingertip (matching perspective Angle if set).
     if(p&&!pressed.has(id)){
       const k=keys[p];
       const kx=10+(k.x-left)*unit,kw=unit*(k.black?.612:1)-2,khKey=kh*(k.black?.615:1);
       c.save();
       const hf=f.lifting?'rgba(97,255,218,.28)':'rgba(97,255,218,.18)';
       if(camTilt){
         quad(c,camProjectX(kx-kw/2,topY),camProjectX(kx+kw/2,topY),topY,camProjectX(kx-kw/2,topY+khKey),camProjectX(kx+kw/2,topY+khKey),topY+khKey,hf);
       }else{
         c.fillStyle=hf;c.beginPath();c.roundRect(kx-kw/2,topY,kw,khKey,3);c.fill();
       }
       c.restore();
     }
     const radius=clamp(unit*.13,4.8,10.5);
     const isPressed=pressed.has(id);
     // Tap-charge ring around ONLY the fingertip pointer showing exact up-down click progress.
     if(!touchMode&&!isPressed&&p&&(f.charge||0)>.18){
       c.save();
       c.beginPath();c.arc(f.sx,f.sy,radius+3.5,-Math.PI/2,-Math.PI/2+Math.PI*2*f.charge);
       c.strokeStyle='rgba(255,182,68,.95)';c.lineWidth=2.5;c.stroke();
       c.restore();
     }
     c.beginPath();c.arc(f.sx,f.sy,radius,0,Math.PI*2);
     c.fillStyle=isPressed?'#ffb644':f.lifting?'#61ffda':p?'#ffffffeb':'#ffffff66';c.fill();
     c.strokeStyle=isPressed?'#7a4400':p?'#0a4f46':'#123c44';c.lineWidth=p?2.2:1.5;c.stroke();
     if(isPressed&&p){
       c.save();
       c.font='700 11px system-ui';c.textAlign='center';
       c.fillStyle='#102e34';c.fillText(noteText(p),f.sx+1,f.sy-radius-5);
       c.fillStyle='#ffe2a8';c.fillText(noteText(p),f.sx,f.sy-radius-6);
       c.restore();
     }
   });
 });
 // Draw hands-free ◀ / ▶ 88-key octave shift edge pads when zoomed (< 52 white keys).
 if(count<52){
   if(edgeHit&&now>=edgeShiftCooldown){
     if(edgeShiftDir!==edgeHit){edgeShiftDir=edgeHit;edgeShiftStart=now}
     const prog=clamp((now-edgeShiftStart)/450,0,1);
     if(prog>=1){
       camLeft=clamp(left+edgeHit*7,0,52-count);
       edgeShiftDir=0;edgeShiftCooldown=now+650;
       keySignature=null;layout();render();
     }
   }else edgeShiftDir=0;
   const drawEdgePad=(isLeft)=>{
     const enabled=isLeft?left>0:left+count<52;
     if(!enabled)return;
     const px=isLeft?6:W-padW-6,activeDir=isLeft?-1:1;
     const prog=edgeShiftDir===activeDir?clamp((now-edgeShiftStart)/450,0,1):0;
     c.save();
     box(c,px,padY,padW,padH,10,prog>0?'rgba(16,169,145,.52)':'rgba(12,26,36,.36)');
     if(prog>0){
       box(c,px,padY+padH*(1-prog),padW,padH*prog,10,'rgba(97,255,218,.58)');
     }
     c.fillStyle='#ffffff';c.font='700 13px system-ui';c.textAlign='center';
     c.fillText(isLeft?'◀':'▶',px+padW/2,padY+padH/2-2);
     c.font='600 9px system-ui';
     c.fillText('Oct',px+padW/2,padY+padH/2+11);
     c.restore();
   };
   drawEdgePad(true);drawEdgePad(false);
 }
 if(cal&&describedHands.length)cal.frames.push({t:now,hands:describedHands});
 tapRipples=tapRipples.filter(r=>now-r.t<240);
 for(const r of tapRipples){
   const u=(now-r.t)/240;
   c.save();
   c.beginPath();c.arc(r.x,r.y,clamp(unit*.14,6,12)+u*clamp(unit*.45,14,26),0,Math.PI*2);
   c.strokeStyle='rgba(255,182,68,'+(1-u).toFixed(2)+')';c.lineWidth=2.5;c.stroke();
   c.restore();
 }
 tapFeedback(describedHands,now);
 // Keep hand filter tracks alive briefly across 1-2 dropped frames so dots don't reset/jump.
 tracks=tracks.filter(tr=>{
   const age=now-tr.time;
   if(age>=200)taps.forEach((_,i)=>releaseNote('air/'+tr.id+'/'+i));
   return age<360;
 });
}
let trackID=0;let flowCount=0,flowStart=0;

function videoLoop(token,detect){
 let lastTime=-1;
 const tick=()=>{
   if(token!==camEpoch)return;
   if(feed.requestVideoFrameCallback)frameTicket=feed.requestVideoFrameCallback(tick);
   else camFrame=requestAnimationFrame(tick);
   if(feed.readyState<2||feed.currentTime===lastTime||!table)return;
   lastTime=feed.currentTime;
   if(busy)return;
   busy=true;
   detect(performance.now());
 };
 tick();
}
let liveGpuTrackerPromise=null,liveGpuClock=0;
function getLiveGpuTracker(){
 if(liveGpuTrackerPromise)return liveGpuTrackerPromise;
 liveGpuTrackerPromise=(async()=>{
   const unpack=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
   const [js,wasm]=['text/javascript','application/wasm'].map((type,i)=>URL.createObjectURL(new Blob([unpack(scanAssets[i])],{type})));
   try{
     return await StudioHands.HandLandmarker.createFromOptions(
       {wasmLoaderPath:js,wasmBinaryPath:wasm},
       {
         baseOptions:{modelAssetBuffer:unpack(scanAssets[2]),delegate:'GPU'},
         numHands:2,runningMode:'VIDEO',
         minTrackingConfidence:.5,minHandPresenceConfidence:.5,minHandDetectionConfidence:.5
       }
     );
   }finally{URL.revokeObjectURL(js);URL.revokeObjectURL(wasm)}
 })().catch(err=>{liveGpuTrackerPromise=null;throw err});
 return liveGpuTrackerPromise;
}

function runVision(token){
 let directStarted=false,cpuFallback=false;
 const receive=(points,time,worlds=[],sides=[],delegate='',upright=false)=>{
   if(token!==camEpoch)return;
   busy=false;const now=performance.now(),ms=now-time;
   avgMs=avgMs?avgMs*.8+.2*ms:ms;
   if(delegate)visionDelegate=delegate;
   trackHands(ms<550?points:[],now,worlds,sides,upright);
   clearTimeout(watchdog);
   watchdog=setTimeout(()=>{if(token===camEpoch)trackHands([],performance.now()+210)},700);
 };

 async function startCpuBackup(error){
   if(token!==camEpoch||cpuFallback)return;
   cpuFallback=true;console.warn('Using main-thread CPU detector',String(error));
   worker?.terminate();worker=null;
   cancelAnimationFrame(camFrame);if(frameTicket!=null)feed.cancelVideoFrameCallback?.(frameTicket);
   busy=false;visionDelegate='CPU';
   try{
     const detector=await window.getHandDetector();if(token!==camEpoch)return;
     const small=document.createElement('canvas'),s=small.getContext('2d');
     small.width=Math.min(416,feed.videoWidth||640);small.height=Math.round(small.width*(feed.videoHeight||360)/(feed.videoWidth||640));
     calibrationText();$('calibrate').disabled=false;if($('setSurface'))$('setSurface').disabled=false;
     videoLoop(token,time=>{
       const {src,upright}=trackerSource();
       s.drawImage(src,0,0,small.width,small.height);
       try{
         const res=detector.detect(small);
         receive(res.landmarks||[],time,res.worldLandmarks||[],(res.handedness||[]).map(h=>h?.[0]?.categoryName||''),'CPU',upright);
       }catch{resetAir();$('camNote').textContent='Tracking unavailable. Try restarting camera.'}
     });
   }catch{if(token===camEpoch)$('camNote').textContent='Video only. Enable hardware acceleration and try Chrome.'}
 }

 function startDirectGpu(fallbackToWorker){
   if(token!==camEpoch||directStarted)return Promise.resolve(false);
   directStarted=true;
   return getLiveGpuTracker().then(tracker=>{
     if(token!==camEpoch)return false;
     worker?.terminate();worker=null;
     cancelAnimationFrame(camFrame);if(frameTicket!=null)feed.cancelVideoFrameCallback?.(frameTicket);
     busy=false;avgMs=0;
     visionDelegate='GPU (direct)';
     calibrationText();$('calibrate').disabled=false;if($('setSurface'))$('setSurface').disabled=false;
     videoLoop(token,time=>{
       try{
         const t0=performance.now();
         const {src,upright}=trackerSource();
         const res=tracker.detectForVideo(src,liveGpuClock=Math.max(liveGpuClock+1,Math.round(t0)));
         receive(res.landmarks||[],t0,res.worldLandmarks||[],(res.handedness||[]).map(h=>h?.[0]?.categoryName||''),'GPU (direct)',upright);
       }catch(err){
         console.warn('Direct GPU tracking failed',err);
         liveGpuTrackerPromise=null;
         startCpuBackup(err);
       }
     });
     return true;
   }).catch(err=>{
     directStarted=false;
     console.warn('Direct GPU unavailable',err);
     if(fallbackToWorker)fallbackToWorker();
     else startCpuBackup(err);
     return false;
   });
 }

 // Primary path (v39): Direct GPU inference first (zero ImageBitmap transfer overhead on MacBook
 // Chrome, 23-30fps / ~20-27ms), with seamless fallback to off-thread Worker GPU / CPU!
 let workerStarted=false;
 function startWorkerFallback(){
   if(token!==camEpoch||workerStarted)return;
   workerStarted=true;
   cancelAnimationFrame(camFrame);if(frameTicket!=null)feed.cancelVideoFrameCallback?.(frameTicket);
   busy=false;
   const url=URL.createObjectURL(new Blob([visionWorker],{type:'text/javascript'}));
   const w=worker=new Worker(url);URL.revokeObjectURL(url);
   w.onerror=e=>startCpuBackup(e.message);
   w.onmessage=({data})=>{
     if(token!==camEpoch||worker!==w)return;
     if(data.error)return startCpuBackup(data.error);
     if(data.ready){
       const del=data.delegate||'CPU';
       visionDelegate=del+' (worker)';
       calibrationText();$('calibrate').disabled=false;if($('setSurface'))$('setSurface').disabled=false;
       const targetW=del==='GPU'?640:480;
       videoLoop(token,time=>{
         const vw=feed.videoWidth||960,vh=feed.videoHeight||540;
         const width=Math.min(targetW,vw),height=Math.round(width*vh/vw);
         const bmp=width<vw?createImageBitmap(feed,{resizeWidth:width,resizeHeight:height,resizeQuality:'medium'}):createImageBitmap(feed);
         bmp.then(frame=>{
           if(token!==camEpoch||worker!==w){frame.close();return}
           w.postMessage({frame,time,flipX,flipY},[frame]);
         }).catch(err=>startCpuBackup(err));
       });
       return;
     }
     receive(data.points||[],data.time,data.world||[],data.sides||[],(data.delegate||'CPU')+' (worker)',!!data.upright);
   };
   w.postMessage({assets:scanAssets});
 }
 getLiveGpuTracker().then(tracker=>{
   if(token!==camEpoch)return;
   directStarted=true;
   visionDelegate='GPU (direct)';
   calibrationText();$('calibrate').disabled=false;if($('setSurface'))$('setSurface').disabled=false;
   let gpuFrames=0;
   videoLoop(token,time=>{
     try{
       const t0=performance.now();
       const {src,upright}=trackerSource();
       const res=tracker.detectForVideo(src,liveGpuClock=Math.max(liveGpuClock+1,Math.round(t0)));
       gpuFrames++;
       receive(res.landmarks||[],t0,res.worldLandmarks||[],(res.handedness||[]).map(h=>h?.[0]?.categoryName||''),'GPU (direct)',upright);
       if(gpuFrames===18&&avgMs>68){
         console.warn('Direct GPU slow ('+Math.round(avgMs)+'ms), switching to background worker');
         startWorkerFallback();
       }
     }catch(err){
       console.warn('Direct GPU failed, switching to background worker',err);
       liveGpuTrackerPromise=null;
       startWorkerFallback();
     }
   });
 }).catch(err=>{
   console.warn('Direct GPU unavailable, using background worker',err);
   startWorkerFallback();
 });
}
async function startFeed(){
 init().catch(()=>notify('Click Test sound to enable audio.'));
 stopFeed();const token=camEpoch,id=$('device').value;usingDefault=!id;
 const requestedView=$('orientation').value;
 $('webcam').textContent='Cancel';
 try{
   const stream=await navigator.mediaDevices.getUserMedia({video:{deviceId:id?{exact:id}:undefined,width:{ideal:960},height:{ideal:540},frameRate:{ideal:60}},audio:false});
   if(token!==camEpoch||!live){stream.getTracks().forEach(t=>t.stop());return}
   media=stream;feed.srcObject=stream;await feed.play();if(token!==camEpoch)return;
   table=true;main.classList.add('table');layout();render();$('calibrate').disabled=true;if($('setSurface'))$('setSurface').disabled=true;$('webcam').textContent='Stop camera';
   const devices=await navigator.mediaDevices.enumerateDevices();if(token!==camEpoch)return;
   $('device').replaceChildren(new Option('Default camera',''));
   devices.filter(d=>d.kind==='videoinput').forEach((d,i)=>$('device').add(new Option(d.label||'Camera '+(i+1),d.deviceId)));
   $('device').value=stream.getVideoTracks()[0].getSettings().deviceId||'';
   restoreView(requestedView);
   stream.getVideoTracks()[0].onended=()=>{if(token===camEpoch)stopFeed()};
   $('camNote').textContent='Starting hand tracking…';
   avgMs=0;frameCount=0;statStart=performance.now();
   runVision(token);

 }catch(e){
   if(token!==camEpoch)return;
   if(media&&feed.videoWidth){$('camNote').textContent='Video only. Tracking unavailable.';return}
   stopFeed();notify('Camera unavailable. Allow access in Chrome or try Start.py.');
 }
}
$('webcam').onclick=()=>media||$('webcam').textContent==='Cancel'?stopFeed():startFeed();
// Display and hit testing use the same transform. Keep motion calibration
// in the camera's native coordinates so changing views never reverses taps.
let flipX=false,flipY=false;
const videoX=x=>(flipX?1-x:x)*W;
const videoY=y=>(flipY?1-y:y)*H;
const viewKey=()=> 'piano-view-'+($('device').value||'default');
function applyView(mode){
 flipX=mode==='front'||mode==='horizontal';
 flipY=mode==='front'||mode==='vertical';
 $('orientation').value=mode;
 feed.style.transform='scale('+(flipX?-1:1)+','+(flipY?-1:1)+')';
 if(table){
   fitted=[];surfaceLevel=null;
   resetAir();
   if(!$('calibrate').disabled)calibrationText();
 }
}
function restoreView(fallback='front'){
 let mode;
 try{mode=localStorage.getItem(viewKey())}catch{}
 applyView(['front','normal','horizontal','vertical'].includes(mode)?mode:fallback);
}
$('orientation').onchange=()=>{
 const mode=$('orientation').value;
 applyView(mode);
 try{
   localStorage.setItem(viewKey(),mode);
   if(media&&media.getVideoTracks()[0]?.getSettings().deviceId===$('device').value&&usingDefault)localStorage.setItem('piano-view-default',mode);
 }catch{}
};
let usingDefault=false;
restoreView();
$('device').onchange=()=>{restoreView($('device').value?'normal':'front');startFeed()};
$('air').onchange=()=>{resetAir();calibrationText()};
window.addEventListener('blur',silence);
document.addEventListener('visibilitychange',()=>{if(document.hidden){stopFeed();silence()}});
window.addEventListener('pagehide',()=>{stopFeed();silence();detachMidi()});

window.onresize=()=>{layout();render()};
refresh();load(0);loop();setInterval(()=>pump(),30);
libraryReady=openLibrary();

StudioHands.setup(handModels).then(engine=>{
 mountHands(engine);
 render();
}).catch(error=>{
 console.warn('3D hand renderer unavailable',error);
 notify('WebGL 2 unavailable. Showing the lightweight hands.');
});
