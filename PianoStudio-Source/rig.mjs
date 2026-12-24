// Adapted for local MIDI playback from sunstrikes/auto-fingering (Apache 2.0).
import {solveFingering} from './auto-fingering-master/src/solver/solveFingering.ts';
import {BLACK_TIP_Y,WHITE_TIP_Y,PIANO_KEYS_Y,PIANO_WHITE_KEY_H,PIANO_BLACK_KEY_H,REAL_WHITE_KEY_WIDTH_MM} from './auto-fingering-master/src/solver/handKinematics.ts';
import {indexSkeletonBones} from './auto-fingering-master/src/handSim/threeHandRuntime.ts';
import {HAND_OVERLAY_UNIFIED_OPACITY} from './auto-fingering-master/src/handSim/threeHandMath.ts';
export const opacity=HAND_OVERLAY_UNIFIED_OPACITY;
export function suggest(groups){
 let uid=0;
 const source=new Map(), slices=[];
 const held=[[],[]];
 let segmentStart=0,phraseId=0;
 for(const group of groups){
   const onset=group[0].t;
   if(onset-segmentStart>12||slices.length>=128*(phraseId+1)){
     phraseId++;
     segmentStart=onset;
   }
   for(const h of [0,1]){
     const chord=group.filter(n=>n.h===h);
     if(!chord.length)continue;
     const hand=h?'RH':'LH';
     const onsetTick=Math.round(onset*1000);
     held[h]=held[h].filter(q=>q.endTick>onsetTick&&!chord.some(n=>n.p===q.midi));
     if(chord.length>5||chord.at(-1).p-chord[0].p>12)continue;
     const notes=chord.map(n=>{
       const noteUid=String(++uid);
       source.set(noteUid,n);
       return {noteUid,hand,midi:n.p,onsetTick,onsetSec:onset,durationSec:n.u-onset,
         durationTick:Math.max(1,Math.round(n.u*1000)-onsetTick),measureIndex:Math.floor(n.b/4),
         voice:'1',staff:h?1:2,isGrace:false,isTieStop:false,isTieStart:false};
     });
     slices.push({hand,sliceId:hand+uid,onsetTick,onsetSec:onset,measureIndex:notes[0].measureIndex,
       isGrace:false,phraseId,notes,heldNotes:held[h].slice(-5)});
     held[h].push(...notes.map(n=>({noteUid:n.noteUid,midi:n.midi,onsetTick,endTick:onsetTick+n.durationTick})));
   }
 }
 if(!slices.length)return;
 const solution=solveFingering(slices);
 for(const [id,f] of Object.entries(solution.fingerByNoteUid)){
   if(source.has(id))source.get(id).preferred=f-1;
 }
}
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const quat=()=>new T.Quaternion();
const up=vec(0,1,0);
const pitch=REAL_WHITE_KEY_WIDTH_MM/1000;
const limit=(n,min,max)=>Math.max(min,Math.min(max,n));

// A chain bends in a plane through its base joint and the requested key.
// Solve the coupled interphalangeal bends first, then rotate the whole
// chain towards the key. Bone lengths stay identical to the GLB rest rig.
function pointFinger(chain, goal) {
  const {bones,lengths,thumb}=chain;
  const delta=goal.clone().sub(bones[0].getWorldPosition(vec()));
  const reach=delta.length();
  const axis=delta.normalize();
  const dorsal=up.clone().addScaledVector(axis,-axis.y).normalize();
  const ratio=thumb ? .72 : .61;
  let low=0, high=thumb ? 1.05 : 1.56;
  const [a,b,c]=lengths;
  for(let i=0;i<12;i++){
    const angle=(low+high)*.5;
    const squared=a*a+b*b+c*c+2*(a*b*Math.cos(angle)+b*c*Math.cos(ratio*angle)+a*c*Math.cos((1+ratio)*angle));
    if(squared>reach*reach) low=angle;
    else high=angle;
  }
  const bend=(low+high)*.5;
  const distal=(1+ratio)*bend;
  const start=Math.atan2(b*Math.sin(bend)+c*Math.sin(distal),a+b*Math.cos(bend)+c*Math.cos(distal));
  const angles=[start,start-bend,start-distal];
  let parent=bones[0].parent.getWorldQuaternion(quat());
  bones.forEach((bone,i)=>{
    const direction=axis.clone().multiplyScalar(Math.cos(angles[i])).addScaledVector(dorsal,Math.sin(angles[i]));
    const world=quat().setFromUnitVectors(chain.axes[i],direction).multiply(chain.rest[i]);
    bone.quaternion.copy(parent.clone().invert().multiply(world));
    parent=world;
  });
  return bones[2].localToWorld(vec(0,chain.original[2],0));
}

async function makeRig(scene,encoded,h,sites) {
  const source=typeof encoded==='string'?Uint8Array.from(atob(encoded),char=>char.charCodeAt(0)):encoded;
  const model=(await new GLTFLoader().parseAsync(source.buffer,'')).scene;
  const prefix=h?'rh_':'lh_';
  const skeleton=indexSkeletonBones(model);
  const bone=name=>skeleton.bonesByName.get(prefix+name);
  const wrist=bone('forearm');
  scene.add(model);
  model.updateMatrixWorld(true);
  // Preserve the GLB rig's exact exported rest orientation so subtle 3D wrist
  // roll/dip/yaw never flips or reverses the hand!
  const wristWorldRest=wrist.getWorldQuaternion(quat());
  const wristParentInv=wrist.parent.getWorldQuaternion(quat()).invert();
  const chains=Array.from({length:5},(_,i)=>{
    const names=i===0?['mc','pp','dp']:['pp','mp','dp'];
    const bones=names.map(s=>bone('f'+(i+1)+'_'+s));
    const site=sites[i+1];
    const lengths=[bones[1].position.length(),bones[2].position.length(),site.localPosBoneM[1]];
    const rest=bones.map(b=>b.getWorldQuaternion(quat()));
    const axes=rest.map(q=>up.clone().applyQuaternion(q));
    return {bones,original:lengths,baseRadius:site.padRadiusM,lengths,axes,rest,thumb:i===0,radius:site.padRadiusM,total:lengths.reduce((a,b)=>a+b)};
  });
  model.traverse(obj=>{
    if(!obj.isMesh)return;
    obj.frustumCulled=false;
    // Z-buffered single-shell 3D translucent glass shader:
    // opaque depth-test (transparent:false, depthWrite:true, DoubleSide) ensures ZERO
    // hollow/inside-out triangle artifacts on both left & right hands, while outputting
    // premultiplied Fresnel alpha directly to the alpha-enabled WebGL canvas!
    const mat=new T.MeshPhongMaterial({
      color:0x4a78a8,specular:0xffffff,shininess:82,
      transparent:false,depthWrite:true,side:T.DoubleSide
    });
    mat.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace(
        '#include <dithering_fragment>',
        `#include <dithering_fragment>
        vec3 nView = normalize(normal);
        vec3 vView = normalize(vViewPosition);
        float ndotv = clamp(abs(dot(nView, vView)), 0.0, 1.0);
        float rim = pow(1.0 - ndotv, 2.0);
        float edgeGlow = pow(1.0 - ndotv, 3.8);
        vec3 coreTint = vec3(0.24, 0.42, 0.64);
        vec3 rimCol = vec3(0.90, 0.97, 1.00);
        vec3 warmTrace = vec3(1.00, 0.56, 0.18) * edgeGlow * 0.20;
        vec3 shaded = outgoingLight * 0.72 + coreTint * 0.28;
        vec3 glass = mix(shaded, rimCol, rim * 0.76) + warmTrace;
        float alpha = clamp(0.34 + 0.60 * rim, 0.34, 0.94);
        gl_FragColor = vec4(glass * alpha, alpha);`
      );
    };
    obj.material=mat;
  });
  return {model,wrist,wristWorldRest,wristParentInv,chains};
}

export async function setup(assets){
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:false});
 // Oblique ~16° pianist-POV orthographic camera: shows genuine 3D finger arches,
 // raised knuckles, and visible vertical lift/strike motion while keeping the y=0
 // keybed plane 100% pixel-aligned with every piano key!
 const tilt=0.28, cosT=Math.cos(tilt), sinT=Math.sin(tilt);
 const camera=new T.OrthographicCamera(0,1,0,-1,.01,4);
 camera.position.set(0,cosT,sinT);
 camera.up.set(0,0,-1);
 camera.lookAt(0,0,0);
 const scene=new T.Scene();
 scene.add(new T.HemisphereLight(0xeef6ff,0x1f3352,1.25));
 const key=new T.DirectionalLight(0xffffff,2.25);
 key.position.set(-.55,1.1,-.45);
 const rim=new T.DirectionalLight(0x9ed8ff,1.65);
 rim.position.set(1.0,.35,.55);
 const bounce=new T.DirectionalLight(0xffb86c,.45);
 bounce.position.set(0,-.4,.6);
 scene.add(key,rim,bounce);
 const hands=await Promise.all(assets.map((asset,h)=>makeRig(scene,asset.data,h,asset.sites)));
 const profiles=[null,null];
 function fit(h,p){
   profiles[h]=p;
   const {wrist,chains}=hands[h];
   const size=p?.size??1;
   const palm=p?.palm??1;
   wrist.scale.setScalar(size*palm);
   chains.forEach((c,f)=>{
     const ratio=p?.ratios[f]??1;
     c.bones[0].scale.setScalar(ratio/palm);
     c.lengths=c.original.map(v=>v*ratio*size);
     c.total=c.lengths.reduce((x,y)=>x+y);
     c.radius=c.baseRadius*size*ratio;
   });
 }
 async function replace(h,bytes){
   if(bytes){
     const view=new DataView(bytes.buffer);
     if(view.getUint32(0,true)!==0x46546c67||view.getUint32(4,true)!==2)throw Error('Use GLB 2.0');
     const doc=JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+view.getUint32(12,true))));
     if(doc.buffers?.length!==1||doc.buffers[0].uri!=null||doc.images?.length||doc.nodes?.length>120||!doc.skins?.length||doc.accessors?.some(a=>!(a.count>=0&&a.count<=1000000)))throw Error('Use the untextured, rigged GLB template.');
     const prefix=h?'rh_':'lh_';
     if(!doc.nodes.some(n=>n.name===prefix+'forearm'))throw Error('Choose the matching side and template skeleton.');
   }
   const next=await makeRig(new T.Scene(),bytes||assets[h].data,h,assets[h].sites);
   let skin=false;
   next.model.traverse(o=>{if(o.isSkinnedMesh&&o.skeleton.bones.includes(next.wrist))skin=true});
   if(!skin||next.chains.some(c=>!(c.total>.035&&c.total<.16)))throw Error('Keep the template skeleton, skin and metre scale.');
   const old=hands[h].model;
   scene.remove(old);
   old.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();o.skeleton?.dispose()}});
   scene.add(next.model);
   hands[h]=next;
   fit(h,profiles[h]);
 }
 let lastSize='';
 function draw(ctx,poses,{W,H,dpr,unit,left,topY,kh},measureOnly=false) {
   const size=[W,H,dpr,unit].join('/');
   const px=unit/pitch;
   if(lastSize!==size){
     renderer.setPixelRatio(Math.min(1.5,dpr));
     renderer.setSize(W,H,false);
     camera.right=W/px;
     camera.bottom=-(H/px)*cosT;
     camera.updateProjectionMatrix();
     lastSize=size;
   }
   const marks=[];
   const deltaQ=quat(), deltaE=new T.Euler();
   hands.forEach(({model,wrist,wristWorldRest,wristParentInv,chains},h)=>{
     const pose=poses[h];
     model.visible=!!pose;
     if(!pose)return;
     // Apply gentle 3D pianist wrist roll/dip/yaw ON TOP of the GLB rest quaternion
     // in world space so the hand always stays naturally oriented and upright!
     const dir=h?1:-1;
     let pressSum=0,biasSum=0,weightSum=0;
     pose.tips.forEach((tip,f)=>{
       const w=tip.contact?1.4:tip.press*.8+.15;
       pressSum+=tip.press;
       biasSum+=((tip.x-pose.center)*dir)*w;
       weightSum+=w;
     });
     const avgPress=pressSum/5;
     const roll=limit(-(biasSum/Math.max(1,weightSum))*dir*.045,-.12,.12);
     const pitchDip=limit((avgPress-.2)*.10,-.05,.08);
     const yaw=limit(((h?34:18)-pose.center)*.006,-.10,.10);
     deltaQ.setFromEuler(deltaE.set(pitchDip,yaw,roll,'YXZ'));
     const x0=10+(pose.center-left)*unit;
     wrist.position.set(x0/px,.050+(pose.arch||0)-avgPress*.006,0);
     wrist.quaternion.copy(wristParentInv).multiply(deltaQ).multiply(wristWorldRest);
     model.updateMatrixWorld(true);
     const targets=chains.map((chain,f)=>{
       const tip=pose.tips[f];
       const root=chain.bones[0].getWorldPosition(vec());
       const x=(10+(tip.x-left)*unit)/px;
       // Higher arched 3D hover & expressive lift arcs so vertical finger strokes pop in 3D!
       const height=chain.radius+.013*tip.black+.025*(1-tip.press)+.020*tip.lift;
       const horizontal=x-root.x;
       const lateralSq=horizontal**2+(height-root.y)**2;
       const maxForward=Math.sqrt(Math.max(.00016,chain.total**2-lateralSq));
       const minForward=Math.sqrt(Math.max(.00010,(chain.total*(f===0 ? .767 : .54))**2-lateralSq));
       const keyDepth=Math.max(.71,(WHITE_TIP_Y[f+1]-PIANO_KEYS_Y)/PIANO_WHITE_KEY_H);
       const blackDepth=.615*(BLACK_TIP_Y[f+1]-PIANO_KEYS_Y)/PIANO_BLACK_KEY_H;
       const y=(topY+kh*(keyDepth+(blackDepth-keyDepth)*tip.black)+tip.press*Math.min(5,unit*.1))/px;
       return {root,x,height,y,maxForward,minForward,tip};
     });
     let z=(topY+kh*.77)/px+.134;
     for (const q of targets) {
       const bound=q.y-q.root.z+q.maxForward-.001;
       z=Math.min(z,bound+.038*(1-q.tip.intent));
     }
     wrist.position.z=z;
     model.updateMatrixWorld(true);
     targets.forEach(({root,x,height,y,maxForward,tip},f)=>{
       const chain=chains[f];
       const base=z+root.z;
       const depth=limit(y,base-maxForward+.0002,base-targets[f].minForward);
       const actual=pointFinger(chain,vec(x,height,depth));
       const kx=actual.x*px, kz=actual.z*px;
       const ndc=actual.clone().project(camera);
       const ax=(ndc.x*.5+.5)*W, ay=(.5-ndc.y*.5)*H;
       const on=tip.contact && Math.abs(actual.y-chain.radius-.013*tip.black)<.0025 && Math.abs(kx-x*px)<unit*.23 &&
        (tip.black>.5 ? kz<topY+kh*.615 : kz>topY+kh*.615 && kz<topY+kh+6);
       marks.push({x:ax,y:ay,kx,kz,h,f,contact:on,p:tip.pitch,height:actual.y-chain.radius});
     });
   });
   if(measureOnly)return marks;
   renderer.render(scene,camera);

   return marks;
 }
 function preview(c,h,saved,draft){
   const old=profiles[h];
   try{
     renderer.setPixelRatio(1);
     renderer.setSize(230,256,false);
     camera.right=.216;camera.bottom=-.24*cosT;camera.updateProjectionMatrix();
     hands.forEach((v,i)=>v.model.visible=i===h);
     const {model,wrist,wristWorldRest,wristParentInv,chains}=hands[h];
     [saved,draft].forEach((p,i)=>{
       fit(h,p);
       wrist.position.set(.108,.045,.211);
       wrist.quaternion.copy(wristParentInv).multiply(wristWorldRest);
       model.updateMatrixWorld(true);
       chains.forEach((chain,f)=>{
         const root=chain.bones[0].getWorldPosition(vec());
         const direction=vec((h?1:-1)*[-.82,-.15,0,.14,.32][f],-.14,-1).normalize();
         pointFinger(chain,root.addScaledVector(direction,chain.total*.988));
       });
       renderer.render(scene,camera);
       c.drawImage(renderer.domElement,i*450,0,230,256);
       c.fillStyle='#17554d';c.font='bold 25px system-ui';c.fillText(i?'New fit':'Saved fit',i*450+226,51);
       c.font='21px system-ui';
       ['Size','Palm','Middle finger'].forEach((name,j)=>{
         c.fillText(name,i*450+226,96+58*j);
         c.fillText(Math.round(100*[p.size,p.palm,p.ratios[2]][j])+'%',i*450+226,121+58*j);
       });
     });
   }finally{fit(h,old);lastSize=''}
 }
 return {draw,renderer,fit,replace,preview};
}

export {unzipSync} from 'fflate';
export {HandLandmarker} from '@mediapipe/tasks-vision';
