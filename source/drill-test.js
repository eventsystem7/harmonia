const D=require('/home/claude/site/drill.js'),fs=require('fs'),cp=require('child_process'),SR=44100;
const L={};for(const id of ['bouzouki','oud','steel','nylon','mandolin','violin','piano']){const g={};new Function('self','window','SND','globalThis',fs.readFileSync(`/home/claude/site/snd-${id}.js`,'utf8')).call(g,g,g,g.SND,g);const S=(g.SND||{})[id];if(!S){console.log('no',id,Object.keys(g));continue}L[id]=S.map(([m,s])=>{fs.writeFileSync('/tmp/a.bin',Buffer.from(s,'base64'));const b=cp.execSync('ffmpeg -v error -i /tmp/a.bin -f f32le -ac 1 -ar 44100 -',{maxBuffer:1e9});const x=new Float32Array(b.buffer,b.byteOffset,b.length>>2);let mx=0;for(let i=0;i<Math.min(x.length,22050);i++)mx=Math.max(mx,Math.abs(x[i]));let k=0;while(k<x.length&&Math.abs(x[k])<mx*.04)k++;return{m,x:x.slice(Math.max(0,k-130))}})}
let seed=5;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
function synth(id,notes,noise=.004){const T=notes.at(-1).t+notes.at(-1).d+1.2,y=new Float32Array(T*SR|0);for(const n of notes){const z=L[id].reduce((a,b)=>Math.abs(b.m-n.m)<Math.abs(a.m-n.m)?b:a),r=2**((n.m-z.m)/12),o=(n.t+.3)*SR|0,len=(n.d*1.0+.05)*SR|0;for(let i=0;i<len+4000&&o+i<y.length;i++){const p=i*r,j=p|0;if(j+1>=z.x.length)break;const e=i<len?1:Math.exp(-(i-len)/1500);y[o+i]+=(z.x[j]*(1-p+j)+z.x[j+1]*(p-j))*e*.7*(n.v||1)}}
 for(let i=y.length-1;i>4000;i--)y[i]+=.12*y[i-2205]+.08*y[i-3700];for(let i=0;i<y.length;i++)y[i]+=noise*(rnd()*2-1);return y}
const SC=[0,2,3,5,7,8,11,12];
function phrase(){const n=7+Math.floor(rnd()*5),o=[];let t=0,d=3;for(let i=0;i<n;i++){d=Math.max(0,Math.min(7,d+Math.floor(rnd()*5)-2));const l=[.5,.5,.5,1,.25][Math.floor(rnd()*5)];o.push({t,d:l,p:[57+SC[d]]});t+=l}return o}
const R={};for(const id in L)for(const [nm,q] of [['50',.95],['100',.48]])for(let r=0;r<8;r++){const A=phrase(),k=(R[id+nm]??={clean:0,n:0,note:0,notes:0,time:0,wrongFound:0,wrongs:0,missF:0,miss:0,falseP:0}),W=A.map(x=>({t:x.t*q,d:x.d*q,p:x.p}));
 const lat=.05+rnd()*.15,play=A.map(x=>({t:x.t*q+lat+(rnd()-.5)*.05,d:x.d*q,m:x.p[0],v:.7+rnd()*.5}));
 const run=pl=>D.grade(W,D.hear(synth(id,pl),SR,Math.min(...A.flatMap(x=>x.p)),Math.max(...A.flatMap(x=>x.p))).map(n=>({...n,t:n.t-.3,e:n.e-.3})),q);
 const g=run(play);k.n++;k.clean+=g.pass;k.note+=g.pitch;k.notes+=g.n;k.time+=g.time;
 const wi=1+Math.floor(rnd()*(A.length-2)),bad=play.map((x,i)=>i===wi?{...x,m:x.m+(rnd()<.5?1:-1)*(1+Math.floor(rnd()*2))}:x),b=run(bad);k.wrongs++;k.wrongFound+=['wrong','miss'].includes(b.notes[wi].k);k.falseP+=b.notes.filter((x,i)=>i!==wi&&['wrong','miss'].includes(x.k)).length;
 const ms=run(play.filter((_,i)=>i!==wi));k.miss++;k.missF+=['wrong','miss','held'].includes(ms.notes[wi].k)}
console.table(R);
