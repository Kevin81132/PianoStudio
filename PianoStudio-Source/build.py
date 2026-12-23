from pathlib import Path as P
import base64,json,shutil,subprocess,os
os.chdir(P(__file__).resolve().parent)
tool=P('node_modules/.bin')/('esbuild.cmd' if os.name=='nt' else 'esbuild')
for src,dest,opts in [('worker16.js','worker16.min.js',[]),('rig.mjs','rig.min.js',['--define:import.meta.env.VITE_BUNDLE_PRIOR=undefined','--global-name=StudioHands'])]:
 subprocess.run([str(tool),src,'--bundle','--format=iife','--minify','--outfile='+dest]+opts,check=True)

s={f.stem:base64.b64encode(f.read_bytes()).decode() for f in P('samples').glob('*.mp3')}
v=P('node_modules/vexflow/build/cjs/vexflow-bravura.js').read_text().split('//# sourceMappingURL')[0]
m=P('node_modules/midi-file/lib/midi-parser.js').read_text().split('module.exports')[0]
out=P('dist/PianoStudio')
shutil.copytree('templates',out,dirs_exist_ok=True)
(out/'Piano Studio.html').write_text(P('page').read_text()+'\n<script>'+v+'\n</script><script>\n'+m+'\nconst samples='+json.dumps(s)+';\n</script><script>\n'+P('app.js').read_text()+'\n</script></html>')
folder=P('auto-fingering-master/public/assets/hands')
manifest=json.loads((folder/'hand-manifest.json').read_text())
assets=[dict(data=base64.b64encode((folder/('hand-'+side+'.glb')).read_bytes()).decode(),sites=manifest['hands'][key]['sites']['tip']) for side,key in [('left','LH'),('right','RH')]]
html=out/'Piano Studio.html'
html.write_text(html.read_text().replace('<script>\n'+P('app.js').read_text(),'<script>'+P('rig.min.js').read_text()+'\n</script><script>const handModels='+json.dumps(assets)+';</script><script>\n'+P('app.js').read_text()))
from html import escape
file=out/'Piano Studio.html'
file.write_text(file.read_text().replace('</dialog>','<details><summary>Music samples and software credits</summary><pre style="white-space:pre-wrap">'+escape((out/'Credits.txt').read_text())+'</pre></details></dialog>',1))
wasm=P('node_modules/@mediapipe/tasks-vision/wasm')
files=[wasm/'vision_wasm_internal.js',wasm/'vision_wasm_internal.wasm',P('hand.task')]
file.write_text(file.read_text().replace('</html>', '<script>const visionWorker='+json.dumps(P('worker16.min.js').read_text()).replace('</','<\\/')+';const scanAssets='+json.dumps([base64.b64encode(f.read_bytes()).decode() for f in files])+';\n'+P('scan.js').read_text()+'</script></html>'))
import zipfile
with zipfile.ZipFile(out.parent/'PianoStudio.zip','w',zipfile.ZIP_DEFLATED) as z:
 for f in [out/p.name for p in P('templates').iterdir()]+[html]:z.write(f,'PianoStudio/'+f.name)
