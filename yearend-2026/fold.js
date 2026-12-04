// 접은 쪽지(러브 노트 접기) 모형 — 시안 페이지와 현장 확인 화면이 같이 쓴다

const ITEMS=[
  {no:'01',ttl:'2026 WRAP-UP',sub:'2026 랩업',head:'2026 WRAP-UP',line:'김도영',tm:'18:15 – 19:00',len:'45분'},
  {no:'02',ttl:'나의 키워드',sub:'2026년을 한 줄로 정리한다면',tm:'19:15 – 20:05',len:'50분'},
  {no:'03',ttl:'아나바다',sub:'아나바다 포인트 경매',head:'아나바다',line:'여름방학에 이어 다시 돌아왔습니다.',tm:'20:15 – 21:55',len:'100분'}
];

/* ═══════════ 종이 한 장 접기 모형 ═══════════
   단위: 띠 폭 = 1. 다 펼친 종이 = x[-4, 5] × y[-0.5, 3.5] (9 × 4, 화면을 세로로 채우고 양옆은 잘림)
   ① 종이를 아래에서 위로 두 번 접어 띠(y[-0.5,0.5])를 만든다  … 접는 선 h1·h2·h3
   ② 띠의 오른쪽을 45°로 앞으로 접어 내린다                      … c1
   ③ 왼쪽을 45°로 뒤로 접어 내린다                                … c2
   ④ 앞의 다리를 45°로 왼쪽으로 넘긴다                            … c3
   ⑤ 전체를 45° 돌려 놓으면 사진의 쪽지 모양
   각 면은 '뿌리 면'에서 자기까지 거치는 접는 선 목록(chain)을 갖고, 그 선들을 축으로만 돈다. */
const XL=-4, XR=5;
const line=(ax,ay,dx,dy)=>{const n=Math.hypot(dx,dy);return {a:[ax,ay],d:[dx/n,dy/n]}};
const CR={
  c1:line(0,-.5, 1,1),      // (0,-.5)–(1,.5)
  c2:line(0,-.5,-1,1),      // (0,-.5)–(-1,.5)
  c3:line(2.3,-.5,-1,1),    // (2.3,-.5)–(1.3,.5)
  h1:line(0,.5,1,0), h2:line(0,1.5,1,0), h3:line(0,2.5,1,0)
};
// ①을 다 하고 난 띠를 쪼갠 면 (띠 접기 단계용)
const STRIP=[
  {poly:[[-1,.5],[1,.5],[0,-.5]],chain:[]},
  {poly:[[0,-.5],[-1,.5],[XL,.5],[XL,-.5]],chain:['c2']},
  {poly:[[0,-.5],[2.3,-.5],[1.3,.5],[1,.5]],chain:['c1']},
  {poly:[[2.3,-.5],[XR,-.5],[XR,.5],[1.3,.5]],chain:['c1','c3']}
];
// 띠 → 종이 단계용 면 (가로 네 칸)
const BANDS=[
  {poly:[[XL,-.5],[XR,-.5],[XR,.5],[XL,.5]],chain:[],inv:y=>y},
  {poly:[[XL,.5],[XR,.5],[XR,1.5],[XL,1.5]],chain:['h1'],inv:y=>1-y},
  {poly:[[XL,1.5],[XR,1.5],[XR,2.5],[XL,2.5]],chain:['h1','h2'],inv:y=>y+2},
  {poly:[[XL,2.5],[XR,2.5],[XR,3.5],[XL,3.5]],chain:['h1','h2','h3'],inv:y=>3-y}
];
// 띠를 접을 때 생긴 자국: 종이 네 칸 모두에 같은 자리로 남는다
const MARKS=[[[0,-.5],[1,.5]],[[0,-.5],[-1,.5]],[[2.3,-.5],[1.3,.5]]];

function rot(p,c,th){              // 점 p를 접는 선 c(종이 평면 위의 축)로 th만큼 돌림 (로드리게스 공식)
  const px=p[0]-c.a[0],py=p[1]-c.a[1],pz=p[2],dx=c.d[0],dy=c.d[1];
  const C=Math.cos(th),S=Math.sin(th),kv=dx*px+dy*py;
  return [c.a[0]+px*C+(dy*pz)*S+dx*kv*(1-C), c.a[1]+py*C+(-dx*pz)*S+dy*kv*(1-C), pz*C+(dx*py-dy*px)*S];
}
function place(p,chain,ang){       // 먼 접는 선부터 차례로
  let q=[p[0],p[1],0];
  for(let i=chain.length-1;i>=0;i--){const k=chain[i];q=rot(q,CR[k],ang[k]*SIGN[k]*Math.PI/180)}
  return q;
}
// 앞으로 접을지(+z) 뒤로 접을지(−z)를 숫자로 확인해서 방향 부호를 정한다
const SIGN={c1:1,c2:1,c3:1,h1:1,h2:1,h3:1};
(function(){
  const want={c1:+1,c2:-1,c3:+1,h1:-1,h2:-1};
  const probe={c1:[3,0],c2:[-2,0],c3:[3.5,0],h1:[0,1],h2:[0,2]};
  for(const k in want){
    const q=rot([probe[k][0],probe[k][1],0],CR[k],Math.PI/2);
    SIGN[k]=Math.sign(q[2])===want[k]?1:-1;
  }
  // c3는 c1로 한 번 뒤집힌 다리 위에서 접히므로, c1까지 거친 최종 위치로 앞/뒤를 판단
  SIGN.c3=1;
  if(place([3.5,0],['c1','c3'],{c1:178,c3:90})[2]<0)SIGN.c3=-1;
  // h3는 h1과 같이 움직이며, 맨 아래 칸(B2)이 제자리에 있어야 한다
  const ref=place([0,3,0],['h1','h2','h3'],{h1:0,h2:180,h3:0});
  let best=1,err=1e9;
  for(const s of [1,-1]){SIGN.h3=s;const q=place([0,3,0],['h1','h2','h3'],{h1:90,h2:180,h3:90});
    const e=Math.hypot(q[0]-ref[0],q[1]-ref[1],q[2]-ref[2]);if(e<err){err=e;best=s}}
  SIGN.h3=best;
})();

const FOLD=178.6, LAYER=179.4;          // 180°에서 살짝 모자라게: 겹친 종이끼리 앞뒤가 섞이지 않게
const TILT=-45;                         // 사진처럼 네모가 위, 다리가 아래 양쪽으로 오게 놓은 각
const LIFT=150;                         // 끼운 띠를 빼낼 때 살짝 들어 올리는 각
const DUR=[520,640,620,620,600,560,640,640];
// 0 뒤로 끼운 띠 빼내기 → 튜토리얼 09번 / 1 그 띠를 펴기 → 08번 / 2 뒤로 접은 왼쪽 펴기 → 07번
// 3 앞으로 접은 오른쪽 펴기 → 긴 띠 / 4 띠를 가로로 놓으며 가운데로 / 5·6 아래로 두 번 펼치기 / 7 화면 채우기
// 단계끼리 30%씩 겹쳐서, 멈췄다 출발하지 않고 한 번에 이어지게
const OVER=.3;
const START=DUR.reduce((a,d,i)=>(a.push(a[i]+d*(1-OVER)),a),[0]);
const TOTAL=START[DUR.length-1]+DUR[DUR.length-1];
const ease=t=>(1-Math.cos(Math.PI*t))/2;
const prog=(ms,i)=>ease(Math.min(1,Math.max(0,(ms-START[i])/DUR[i])));

function stateAt(ms){
  const p=DUR.map((_,i)=>prog(ms,i));
  return {
    band:ms>=START[5],
    ang:{c3:ms<START[1]?FOLD-(FOLD-LIFT)*p[0]:LIFT*(1-p[1]),
         c2:FOLD*(1-p[2]),c1:FOLD*(1-p[3]),
         h1:LAYER*(1-p[5]),h3:LAYER*(1-p[5]),h2:LAYER*(1-p[6])},
    tuck:1-p[0],                                   // 1 = 맨 앞 띠가 맨 뒤에 끼워져 있음
    tilt:TILT*(1-p[4]),
    move:ease(Math.min(1,ms/TOTAL)),
    // 띠가 가로로 놓인 뒤에 크게 키운다 (대각선인 채로 커지면 화면 밖으로 튀어 나감)
    grow:.25*ease(Math.min(1,ms/START[5]))+.75*ease(Math.min(1,Math.max(0,(ms-START[5])/(TOTAL-START[5]))))
  };
}

const hex2rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const shade=(h,k)=>'rgb('+hex2rgb(h).map(v=>Math.round(v*k)).join(',')+')';
const lumi=h=>{const c=hex2rgb(h).map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*c[0]+.7152*c[1]+.0722*c[2]};
const cr=(a,b)=>{const x=lumi(a),y=lumi(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
const inkOn=bg=>cr(bg,'#EFE4D0')>=cr(bg,'#540E07')?'#EFE4D0':'#540E07';
const F=14;                                    // 원근: 종이가 들릴 때 살짝 커 보이게
let C0=[0,0];
let CREASE='line';

/* 종이 결: 단색 면 위에 종이 질감을 얹는다. 쪽지 그룹(g)에 data-tone 이 있으면 그걸, 없으면 TONE 을 쓴다.
   질감은 면 모양 안에만 칠해지고(operator=in), 접힌 면의 명암은 그대로 둔다. */
let TONE='';
const GRAIN_DARK='0 0 0 0 .33 0 0 0 0 .2 0 0 0 0 .11 .55 0 0 0 -.18';   // 바탕 화면 결과 같은 값
const GRAIN_LIGHT='0 0 0 0 1 0 0 0 0 .97 0 0 0 0 .9 0 .5 0 0 -.2';
const toneLayer=(turb,matrix,name)=>`<feTurbulence type="fractalNoise" ${turb} stitchTiles="stitch" result="${name}n"/><feColorMatrix in="${name}n" values="${matrix}" result="${name}c"/><feComposite in="${name}c" in2="SourceGraphic" operator="in" result="${name}"/>`;
const TONES={
  grain:toneLayer('baseFrequency=".8" numOctaves="2"',GRAIN_DARK,'d')+toneLayer('baseFrequency=".8" numOctaves="2" seed="7"',GRAIN_LIGHT,'l'),
  fiber:toneLayer('baseFrequency=".03 .6" numOctaves="2"','0 0 0 0 1 0 0 0 0 .97 0 0 0 0 .9 .7 0 0 0 -.43','l')+toneLayer('baseFrequency=".04 .5" numOctaves="2" seed="3"','0 0 0 0 .3 0 0 0 0 .17 0 0 0 0 .08 .6 0 0 0 -.37','d'),
  mottle:toneLayer('baseFrequency=".006" numOctaves="3"','0 0 0 0 .33 0 0 0 0 .2 0 0 0 0 .11 .4 0 0 0 -.17','d')+toneLayer('baseFrequency=".8" numOctaves="2"','0 0 0 0 .33 0 0 0 0 .2 0 0 0 0 .11 .35 0 0 0 -.12','l'),
  speck:toneLayer('baseFrequency=".9" numOctaves="1" seed="11"','0 0 0 0 .22 0 0 0 0 .12 0 0 0 0 .06 9 0 0 0 -6.1','d')+toneLayer('baseFrequency=".8" numOctaves="2"',GRAIN_DARK,'l')
};
function toneFilter(svg,tone){
  const id='tone-'+tone;
  if(!TONES[tone])return '';
  if(!svg.querySelector('#'+id)){
    let defs=svg.querySelector('defs.tones');
    if(!defs){defs=document.createElementNS('http://www.w3.org/2000/svg','defs');defs.setAttribute('class','tones');svg.prepend(defs)}
    defs.insertAdjacentHTML('beforeend',`<filter id="${id}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">${TONES[tone]}<feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="d"/><feMergeNode in="l"/></feMerge></filter>`);
  }
  return id;
}

// 한 순간의 종이를 그린다. from = 쪽지 자리(px), to = 다 펼쳤을 때 화면을 채우는 자리
function draw(g,color,st,from,to){
  const faces=(st.band?BANDS:STRIP).map(f=>({pts:f.poly.map(p=>place(p,f.chain,st.ang)),f}));
  const t=st.tilt*Math.PI/180,ct=Math.cos(t),sn=Math.sin(t);
  const turn=q=>[q[0]*ct-q[1]*sn,q[0]*sn+q[1]*ct,q[2]];
  faces.forEach(o=>o.pts=o.pts.map(turn));
  let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;
  faces.forEach(o=>o.pts.forEach(q=>{x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);y0=Math.min(y0,q[1]);y1=Math.max(y1,q[1])}));
  // 기준점: 매 순간 모양의 가운데를 다시 재면 종이가 흔들리므로, 처음(쪽지) 가운데 → 마지막(종이) 가운데를 부드럽게 옮긴다
  const bx=C0[0]+((XL+XR)/2-C0[0])*st.move, by=C0[1]+(1.5-C0[1])*st.move;
  const s=from.s+(to.s-from.s)*st.grow;
  const cx=from.x+(to.x-from.x)*st.move, cy=from.y+(to.y-from.y)*st.move;
  const proj=q=>{const k=F/(F-q[2]);return [cx+s*k*(q[0]-bx),cy+s*k*(q[1]-by)]};
  faces.forEach(o=>{
    const [a,b,c]=o.pts;
    const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];
    const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,n=Math.hypot(nx,ny,nz)||1;
    o.light=.8+.2*Math.abs(nz/n) - (nx/n)*.06 - (ny/n)*.04;   // 왼쪽 위에서 오는 빛
    o.z=o.pts.reduce((m,q)=>m+q[2],0)/o.pts.length - (!st.band&&o.f.chain.includes('c3')?6*st.tuck:0);   // 끼운 띠는 맨 뒤로
  });
  faces.sort((p,q)=>p.z-q.z);
  let html='';
  faces.forEach(o=>{
    const d='M'+o.pts.map(q=>proj(q).map(v=>v.toFixed(1)).join(' ')).join('L')+'Z';
    // 접힌 자국 표현 두 가지 (왼쪽 메뉴에서 바꿈)
    //  선:   처음 쪽지에서 보이던 가는 선(종이색보다 6% 진하게)을 끝까지 같은 모양으로
    //  명암: 선은 없이, 펼친 종이가 접혔던 줄을 따라 살짝 오목·볼록한 것을 옅은 그늘로
    // 펼친 종이(띠)의 접힌 선은 빔에서 보이도록 진하고 굵게 (12-02 피드백: 빔에선 거의 안 보임 → 12-03 조금 흐리게)
    const edge=CREASE==='line'?shade(color,o.light*(st.band?.9:.94)):shade(color,o.light),sw=st.band&&CREASE==='line'?1.5:.8;
    html+=`<path d="${d}" fill="${shade(color,o.light)}" stroke="${edge}" stroke-width="${sw}" stroke-linejoin="round"/>`;
    if(st.band&&CREASE==='shade'){
      html+=`<path d="${d}" fill="url(#${BANDS.indexOf(o.f)%2?'valleyTop':'valleyBottom'})"/>`;
    }
    if(st.band&&CREASE==='line'){               // 띠를 접었던 선도 같은 선으로 (네 칸 모두 같은 자리)
      const ys=o.f.poly.map(p=>p[1]),lo=Math.min(...ys),hi=Math.max(...ys);
      MARKS.forEach(m=>{
        const ends=m.map(([x,y])=>[x,o.f.inv(y)]);
        if(!ends.every(e=>e[1]>=lo-1e-6&&e[1]<=hi+1e-6))return;
        const q=ends.map(e=>proj(turn(place(e,o.f.chain,st.ang))));
        html+=`<path d="M${q[0][0].toFixed(1)} ${q[0][1].toFixed(1)}L${q[1][0].toFixed(1)} ${q[1][1].toFixed(1)}" stroke="${edge}" stroke-width="${sw}"/>`;
      });
    }
  });
  const tid=g.ownerSVGElement?toneFilter(g.ownerSVGElement,g.dataset.tone??TONE):'';
  g.innerHTML=tid?`<g filter="url(#${tid})">${html}</g>`:html;
}

// 접힌 쪽지의 가운데 (기준점 출발 위치)
(function(){const st=stateAt(0),t=st.tilt*Math.PI/180,c=Math.cos(t),sn=Math.sin(t);
  const P=STRIP.flatMap(f=>f.poly.map(p=>{const q=place(p,f.chain,st.ang);return [q[0]*c-q[1]*sn,q[0]*sn+q[1]*c]}));
  const xs=P.map(q=>q[0]),ys=P.map(q=>q[1]);C0=[(Math.min(...xs)+Math.max(...xs))/2,(Math.min(...ys)+Math.max(...ys))/2];})();
