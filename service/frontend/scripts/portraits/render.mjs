// node service/frontend/scripts/portraits/render.mjs [에디터 id]
// 원화는 그대로 두고 두 크기의 무한 반복 WebP를 오프라인에서 렌더링한다.
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { cast } from './cast.mjs';

const dir = fileURLToPath(new URL('../../public/characters/', import.meta.url));
const size = 720;
const clamp = (v) => Math.min(1, Math.max(0, v));
function smooth(v) {
  const x = clamp(v);
  return x*x*(3-2*x);
}

function sample(src, x, y, channel) {
  const i = ((y|0)*size + (x|0))*3 + channel;
  const u = x%1, v = y%1;
  const j = i + size*3;
  return (src[i]*(1-u)+src[i+3]*u)*(1-v) + (src[j]*(1-u)+src[j+3]*u)*v;
}

function lidColor(src,x,y,c) {
  let sum=0;
  for(let d=-4;d<=4;d++) sum+=sample(src,x+d,y,c)*(5-Math.abs(d));
  return sum/25;
}

// 눈꼬리를 축으로 삼아 홍채를 흰자 안에서만 이동한다. 깜빡일 때는 윗눈꺼풀이
// 안구를 덮고, 속눈썹은 아래로 내려가며 눈꼬리에서 얇아진다.
function drawEye(src, out, [x0,y0,x1,y1,cx,cy,up,down,lash], blink, dx, dy) {
  if (!blink && !dx && !dy) return;
  for (let x=x0; x<=x1; x++) {
    const u = (x-x0)/(x1-x0);
    const arch = 4*u*(1-u);
    const axis = y0+(y1-y0)*u;
    const top = axis-up*arch, bottom = axis+down*arch;
    const edge = top+(up+down*0.78)*arch*blink;
    const thickness = lash*0.49*arch**0.7;
    for (let y=Math.floor(top-7); y<=bottom+3; y++) {
      const i = (y*size+x)*3;
      const inside = smooth((y-top-0.6)/2)*smooth((bottom-y+1)/2);
      const iris = inside*smooth((19-Math.hypot(x-cx,y-cy))/8)*smooth(arch*3);
      const lid = smooth((y-top+6)/4)*smooth(edge-y+1)*smooth(arch*4)*smooth(blink*3);
      const line = smooth(thickness+0.8-Math.abs(y-edge))*smooth(arch*4)*smooth(blink*3)*0.88;
      const fold = clamp((y-top+5)/(edge-top+6));
      for (let c=0; c<3; c++) {
        const gaze = sample(src,x-dx,y-dy,c);
        let color = src[i+c]+(gaze-src[i+c])*iris;
        const skin = lidColor(src,x,top-7,c)*(1-fold) + lidColor(src,x,bottom+2,c)*fold;
        color += (skin*(1-0.11*fold)-color)*lid;
        const ink = sample(src,cx,cy,c)*0.72;
        out[i+c] = Math.round(color+(ink-color)*line);
      }
    }
  }
}

// Precompute the influence of each lock. A gust travels from roots to ends.
// Longer locks lag behind the short fringe, with a smaller secondary swing.
function hairRig(locks) {
  const points = new Map();
  for (const [k,[ax,ay,bx,by,radius,amplitude]] of locks.entries()) {
    const vx=bx-ax, vy=by-ay, len=Math.hypot(vx,vy);
    const nx=vy/len, ny=-vx/len;
    for (let y=Math.max(0,ay-radius); y<=by+radius; y++) {
      for (let x=Math.min(ax,bx)-radius; x<=Math.max(ax,bx)+radius; x++) {
        const t = clamp(((x-ax)*vx+(y-ay)*vy)/(len*len));
        const weight = smooth(1-Math.hypot(x-ax-t*vx,y-ay-t*vy)/radius);
        if (!weight || !t) continue;
        const i = (y*size+x)*3;
        const p = points.get(i) ?? {x,y,i,weight:0,bones:[]};
        p.weight += weight;
        p.bones.push({nx,ny,force:weight*amplitude*t*t, lag:k*0.49+t*len/165});
        points.set(i,p);
      }
    }
  }
  return [...points.values()];
}

function drawHair(src,out,rig,phase) {
  const gust = 0.38+0.62*Math.sin(phase/2)**2;
  if (!gust) return;
  for (const {x,y,i,weight,bones} of rig) {
    let dx=0,dy=0;
    for (const {nx,ny,force,lag} of bones) {
      const bend=force*gust*(0.76*Math.sin(phase*2-lag)+0.24*Math.sin(phase*4-lag*1.5));
      dx+=nx*bend;
      dy+=ny*bend;
    }
    const scale=Math.max(1,weight);
    if (Math.abs(dx)+Math.abs(dy)<0.1) continue;
    for(let c=0;c<3;c++) out[i+c]=Math.round(sample(src,x-dx/scale,y-dy/scale,c));
  }
}

async function render(id,{frames,blinks,glance:[start,dx,dy],eyes,hair}) {
  const src = await sharp(dir+id+'.webp').removeAlpha().raw().toBuffer();
  if (src.length !== size*size*3) throw Error(id+' needs a 720px square RGB portrait');
  const rig = hairRig(hair);
  const sizes = [160,576];
  const buffers = sizes.map(w=>Buffer.alloc(w*w*3*frames));
  for (let f=0; f<frames; f++) {
    const frame = Buffer.from(src);
    drawHair(src,frame,rig,2*Math.PI*f/frames);
    const blink = Math.max(...blinks.map(at=>smooth(1-Math.abs(f-at)/(f<at?1.5:2.6))));
    const look = smooth((f-start)/2)*smooth((start+19-f)/2);
    for (const eye of eyes) drawEye(src,frame,eye,blink,dx*look,dy*look);
    for (const [j,w] of sizes.entries()) {
      const data = await sharp(frame,{raw:{width:size,height:size,channels:3}}).resize(w).raw().toBuffer();
      data.copy(buffers[j],f*w*w*3);
    }
  }
  for (const [j,w] of sizes.entries()) {
    const raw = {width:w,height:w*frames,pageHeight:w,channels:3};
    const target = dir+'motion/'+id+(j?'':'-small')+'.webp';
    await sharp(buffers[j],{raw}).webp({quality:j?85:77,effort:4,loop:0,delay:Array(frames).fill(63)}).toFile(target);
    const meta = await sharp(target).metadata();
    console.log(id,w,meta.pages,meta.delay.reduce((a,b)=>a+b,0));
  }
}
await mkdir(dir+'motion',{recursive:true});
for (const [id,config] of Object.entries(cast)) {
  if (!process.argv[2] || id===process.argv[2]) await render(id,config);
}
