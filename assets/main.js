{
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const mouse=matchMedia('(hover:hover) and (pointer:fine)').matches;
const TAU=Math.PI*2, rad=Math.PI/180;

/* 화면에 보일 때만 그리는 루프 */
const loop=(el,draw)=>{
  let on=false,id=0,seen=false;
  const tick=t=>{draw(t);id=on&&!calm?requestAnimationFrame(tick):0};
  const set=v=>{on=v;if(on&&!id)id=requestAnimationFrame(tick)};
  const io=new IntersectionObserver(e=>{seen=e[e.length-1].isIntersecting;set(seen&&!document.hidden)});
  io.observe(el);
  document.addEventListener('visibilitychange',()=>set(seen&&!document.hidden));
  return ()=>{if(calm)requestAnimationFrame(draw)};
};

/* 지구 위 점: land.js의 2도 격자에서 육지만 고른다 */
const isLand=(lat,lon)=>{
  const j=Math.min(89,Math.max(0,Math.floor((90-lat)/2))), i=Math.floor((lon+180)/2)%180;
  return parseInt(LAND[(j*180+i)>>2],16)>>(3-(j*180+i)%4)&1;
};
const xyz=(lat,lon,r=1)=>{const a=lat*rad,b=lon*rad;return[r*Math.cos(a)*Math.sin(b),r*Math.sin(a),r*Math.cos(a)*Math.cos(b)]};
const landDots=n=>{
  const out=[];
  for(let i=0;i<n;i++){
    const lat=Math.asin(1-2*(i+.5)/n)/rad, lon=((i*137.50776)%360)-180;
    if(lat>-60&&isLand(lat,lon))out.push([lat,lon]);
  }
  return out;
};

/* ---------- 첫 화면: 원자 → 지구본 → 책 ---------- */
const atoms=()=>{
  const cv=$('#atoms'),stage=$('#stage'),gl=cv.getContext('webgl',{alpha:true,antialias:false,premultipliedAlpha:true});
  if(!gl)return;
  const N=innerWidth<720?760:1000, WHITE=[1,1,1], GOLD=[1,.72,.05], PALE=[.62,.7,.86], INK=[.06,.1,.2];
  let seed=235;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;

  /* 원자: 우라늄-235처럼 양성자 92 + 중성자 143, 나머지는 궤도 */
  const atom=[],core=[];
  for(let i=0;i<235;i++)core.push([rnd()-.5,rnd()-.5,rnd()-.5]);
  for(let n=0;n<70;n++)for(let i=0;i<235;i++){
    const a=core[i];for(let k=0;k<3;k++)a[k]*=.985;
    for(let j=0;j<i;j++){const b=core[j],x=a[0]-b[0],y=a[1]-b[1],z=a[2]-b[2],d=Math.hypot(x,y,z)+1e-6;
      if(d<.2){const h=(.2-d)/d/2;a[0]+=x*h;a[1]+=y*h;a[2]+=z*h;b[0]-=x*h;b[1]-=y*h;b[2]-=z*h}}
  }
  core.forEach((p,i)=>atom.push({p,r:.122,c:i<92?GOLD:WHITE}));
  const per=(N-235)/3;
  for(let i=235;i<N;i++){
    const o=i%3,n=Math.floor((i-235)/3),a=n/per*TAU,R=[1.35,1.6,1.85][o],t=[.5,-.42,.12][o],z=[.5,-.38,.06][o];
    const x=R*Math.cos(a),y0=R*Math.sin(a),y=y0*Math.sin(t),zz=y0*Math.cos(t),big=n%Math.ceil(per/2)===20+o*30;
    atom.push({p:[x*Math.cos(z)-y*Math.sin(z),x*Math.sin(z)+y*Math.cos(z),zz],r:big?.1:.021,c:big?GOLD:PALE});
  }
  /* 지구본 */
  const dots=landDots(N*3.6|0),globe=[];
  for(let i=0;i<N;i++){
    const d=dots[(i*7919)%dots.length],dup=i>=dots.length;
    globe.push({p:dup?[(rnd()-.5)*.9,(rnd()-.5)*.9,(rnd()-.5)*.9]:xyz(d[0],d[1],1.3),r:dup?.02:.045+rnd()*.012,c:i%17===0?GOLD:i%3?WHITE:PALE});
  }
  /* 펼친 책 */
  const book=[],cols=Math.ceil(Math.sqrt(N*1.55)),rows=Math.ceil(N/cols);
  for(let i=0;i<N;i++){
    const c=i%cols,row=Math.floor(i/cols),u=(c+.5)/cols*2-1,v=(row+.5)/rows*2-1,a=Math.abs(u),line=row%3===1&&a>.14&&a<.86;
    book.push({p:[u*1.66,.4*Math.sin(Math.pow(a,.62)*Math.PI)-.1+a*.1,v*1.06],r:line?.036:.047,c:line?(u>0&&v<-.3?GOLD:INK):WHITE});
  }
  const shapes=[atom,globe,book],tilt=[.18,.36,.95];

  const P=new Float32Array(N*3),V=new Float32Array(N*3),C=new Float32Array(N*3),S=new Float32Array(N),buf=new Float32Array(N*7);
  for(let i=0;i<N;i++){const a=atom[i];for(let k=0;k<3;k++){P[i*3+k]=a.p[k]*1.8;C[i*3+k]=a.c[k]}S[i]=a.r}
  const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);return o};
  const pr=gl.createProgram();
  gl.attachShader(pr,sh(gl.VERTEX_SHADER,`attribute vec3 p;attribute float r;attribute vec3 c;uniform vec3 u;varying vec3 vc;varying float fog,px;
    void main(){float w=6.-p.z;gl_Position=vec4(p.x*u.x/w,p.y*u.y/w,0.,1.);px=r*u.y/w*u.z;gl_PointSize=px+2.;vc=c;fog=clamp(.5+p.z*.36,0.,1.);}`));
  gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,`precision mediump float;varying vec3 vc;varying float fog,px;
    void main(){vec2 q=(gl_PointCoord*2.-1.)*(px+2.)/px;q.y=-q.y;float d=dot(q,q);float a=clamp((1.-sqrt(d))*px*.5+.5,0.,1.);if(a<=0.)discard;
    vec3 n=vec3(q,sqrt(max(0.,1.-d)));vec3 l=normalize(vec3(-.45,.75,.6));float k=dot(n,l);
    vec3 s=vc*mix(vec3(.2,.26,.42),vec3(1.06),smoothstep(-.55,.75,k));
    s+=pow(max(0.,dot(n,normalize(l+vec3(0.,0.,1.)))),46.)*.55+vec3(.1,.15,.28)*pow(1.-n.z,3.);
    s=mix(s*vec3(.42,.5,.74),s,fog);gl_FragColor=vec4(s*a,a);}`));
  gl.linkProgram(pr);
  if(!gl.getProgramParameter(pr,gl.LINK_STATUS)){console.error(gl.getProgramInfoLog(pr));return}
  gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,buf.byteLength,gl.DYNAMIC_DRAW);
  [['p',3,0],['r',1,12],['c',3,16]].forEach(([n,s,o])=>{const l=gl.getAttribLocation(pr,n);gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,s,gl.FLOAT,false,28,o)});
  const U=gl.getUniformLocation(pr,'u');
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);

  let f=4,asp=1,mode=0,spin=0,rx=.18,last=0,yaw=0,pit=0;
  const m={x:9,y:9,on:false},aim={x:0,y:0},idx=[...Array(N).keys()];
  const draw=t=>{
    const dt=Math.min(.034,(t-last)/1000||.016);last=t;
    if(!calm)spin+=dt*.26;
    const sw=mode===2?(calm?0:Math.sin(t/1900)*.2):spin;
    if(calm)rx=tilt[mode];
    yaw+=(aim.x*.5-yaw)*.06;pit+=(aim.y*.3-pit)*.06;rx+=(tilt[mode]-rx)*.06;
    const a=sw+yaw,b=rx+pit,ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b),T=shapes[mode],R=.62,D=Math.exp(-7*dt);
    for(let i=0;i<N;i++){
      const j=i*3,g=T[i],q=g.p,x=q[0]*ca+q[2]*sa,z0=-q[0]*sa+q[2]*ca,y=q[1]*cb-z0*sb,z=q[1]*sb+z0*cb;
      if(calm){P[j]=x;P[j+1]=y;P[j+2]=z;S[i]=g.r;for(let k=0;k<3;k++)C[j+k]=g.c[k];continue}
      const k=32+(i%9)*4;
      let ax=(x-P[j])*k,ay=(y-P[j+1])*k,az=(z-P[j+2])*k;
      if(m.on){
        const w=(6-P[j+2])/f,dx=P[j]-m.x*w,dy=P[j+1]-m.y*w,d=Math.hypot(dx,dy)+.001;
        if(d<R){const h=(1-d/R)*95;ax+=dx/d*h;ay+=dy/d*h;az+=h*.55}
      }
      V[j]=(V[j]+ax*dt)*D;V[j+1]=(V[j+1]+ay*dt)*D;V[j+2]=(V[j+2]+az*dt)*D;
      P[j]+=V[j]*dt;P[j+1]+=V[j+1]*dt;P[j+2]+=V[j+2]*dt;
      S[i]+=(g.r-S[i])*.07;for(let c=0;c<3;c++)C[j+c]+=(g.c[c]-C[j+c])*.07;
    }
    idx.sort((p,q)=>P[p*3+2]-P[q*3+2]);
    for(let n=0;n<N;n++){const i=idx[n],o=n*7,j=i*3;buf[o]=P[j];buf[o+1]=P[j+1];buf[o+2]=P[j+2];buf[o+3]=S[i];buf[o+4]=C[j];buf[o+5]=C[j+1];buf[o+6]=C[j+2]}
    gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform3f(U,f/asp,f,cv.height);
    gl.bufferSubData(gl.ARRAY_BUFFER,0,buf);gl.drawArrays(gl.POINTS,0,N);
  };
  const redraw=loop(cv,draw);
  const ro=new ResizeObserver(()=>{
    const d=Math.min(devicePixelRatio||1,2),w=cv.clientWidth,h=cv.clientHeight;
    if(!w||!h)return;
    cv.width=w*d;cv.height=h*d;gl.viewport(0,0,cv.width,cv.height);asp=w/h;f=3.75*Math.min(1,asp*.86);redraw();
  });
  ro.observe(cv);

  const at=e=>{const r=cv.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*2-1,y=1-(e.clientY-r.top)/r.height*2;m.x=x*asp;m.y=y;m.on=true;aim.x=x;aim.y=-y};
  const off=()=>{m.on=false;aim.x=aim.y=0};
  stage.addEventListener('pointermove',at);
  stage.addEventListener('pointerleave',off);
  stage.addEventListener('pointercancel',off);
  stage.addEventListener('pointerup',e=>{if(e.pointerType!=='mouse')off()});
  /* 누르면 흩어졌다가 다시 모인다 */
  cv.addEventListener('pointerdown',e=>{at(e);for(let i=0;i<N*3;i+=3){const l=Math.hypot(P[i],P[i+1],P[i+2])+.2;for(let k=0;k<3;k++)V[i+k]+=P[i+k]/l*7}});

  const btn=$$('.modes button'),say=$('#say');
  const go=i=>{mode=i;btn.forEach((b,k)=>b.setAttribute('aria-pressed',k===i));say.textContent=btn[i].dataset.say;redraw()};
  const auto=calm?0:setInterval(()=>{if(!document.hidden&&scrollY<innerHeight)go((mode+1)%3)},6500);
  btn.forEach((b,i)=>b.addEventListener('click',()=>{clearInterval(auto);go(i)}));
};

/* ---------- 여정: 점으로 그린 지구본 ---------- */
const world=()=>{
  const cv=$('#globe'),g=cv.getContext('2d'),btn=$$('#places button');
  const dots=landDots(9000).map(d=>xyz(d[0],d[1])),SEOUL=[37.57,126.98];
  const spots=btn.map(b=>({lat:+b.dataset.lat,lon:+b.dataset.lon}));
  let W=0,cur=btn.findIndex(b=>b.getAttribute('aria-pressed')==='true'),lon=spots[cur].lon-60,lat=20,drag=null,hold=0,arc=0;
  let goal={lon:spots[cur].lon-12,lat:30};
  const draw=t=>{
    if(!W)return;
    if(!drag&&t>hold){const d=((goal.lon-lon)%360+540)%360-180;lon+=d*(calm?1:.05);lat+=(goal.lat-lat)*(calm?1:.05)}
    arc=calm?1:Math.min(1,arc+.014);
    const R=W*.44,c=W/2,a=-lon*rad,b=lat*rad,ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b);
    const pj=p=>{const x=p[0]*ca+p[2]*sa,z=-p[0]*sa+p[2]*ca;return[c+x*R,c-(p[1]*cb-z*sb)*R,p[1]*sb+z*cb]};
    g.clearRect(0,0,W,W);
    const s=g.createRadialGradient(c-R*.4,c-R*.5,R*.1,c,c,R);s.addColorStop(0,'#2b436f');s.addColorStop(.6,'#1b2d4f');s.addColorStop(1,'#121f38');
    g.fillStyle=s;g.beginPath();g.arc(c,c,R,0,TAU);g.fill();
    g.fillStyle='#dbe4f5';
    for(const d of dots){const q=pj(d);if(q[2]<.02)continue;g.globalAlpha=.25+q[2]*.75;g.beginPath();g.arc(q[0],q[1],W*.0036*(.55+q[2]*.6),0,TAU);g.fill()}
    g.globalAlpha=1;
    /* 서울에서 떠나는 길 */
    const A=xyz(...SEOUL),B=xyz(spots[cur].lat,spots[cur].lon),w=Math.acos(Math.min(1,A[0]*B[0]+A[1]*B[1]+A[2]*B[2]));
    g.strokeStyle='#f5b70a';g.lineWidth=W*.005;g.lineCap='round';g.beginPath();let pen=false;
    for(let i=0;i<=70*arc;i++){
      const u=i/70,k=(1+Math.sin(u*Math.PI)*w*.13)/Math.sin(w),q=pj(A.map((v,j)=>(v*Math.sin((1-u)*w)+B[j]*Math.sin(u*w))*k));
      if(q[2]<0&&Math.hypot(q[0]-c,q[1]-c)<R){pen=false;continue}
      pen?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]);pen=true;
    }
    g.stroke();
    const pin=(la,lo,r,col)=>{const q=pj(xyz(la,lo,1.005));if(q[2]<0)return null;g.fillStyle=col;g.beginPath();g.arc(q[0],q[1],r,0,TAU);g.fill();return q};
    spots.forEach((p,i)=>i!==cur&&pin(p.lat,p.lon,W*.0085,'#f5b70a'));
    const name=(q,txt)=>{
      if(!q)return;
      const fs=Math.max(15*(W/cv.clientWidth),W*.026);g.font=`700 ${fs}px "Wanted Sans Variable",sans-serif`;
      const tw=g.measureText(txt).width,x=q[0]+tw+fs*2>W?q[0]-tw-fs*1.3:q[0]+fs*1.3;
      g.fillStyle='rgba(10,18,33,.88)';g.beginPath();g.roundRect(x-fs*.5,q[1]-fs*.85,tw+fs,fs*1.7,fs*.85);g.fill();
      g.fillStyle='#fff';g.textBaseline='middle';g.fillText(txt,x,q[1]+fs*.04);
    };
    name(pin(...SEOUL,W*.0085,'#fff'),'서울');
    const pulse=calm?.5:(t/1500)%1,q=pin(spots[cur].lat,spots[cur].lon,W*.014,'#fff');
    if(q){g.strokeStyle=`rgba(255,255,255,${1-pulse})`;g.lineWidth=W*.004;g.beginPath();g.arc(q[0],q[1],W*(.014+pulse*.035),0,TAU);g.stroke();name(q,btn[cur].textContent)}
  };
  const redraw=loop(cv,draw);
  const ro=new ResizeObserver(()=>{W=cv.width=cv.height=Math.round(cv.clientWidth*Math.min(devicePixelRatio||1,2));redraw()});ro.observe(cv);
  const pick=i=>{
    cur=i;arc=0;hold=0;const p=spots[i],b=btn[i];goal={lon:p.lon+(p.lon<0?-14:14),lat:Math.min(42,p.lat*.62)};
    btn.forEach((x,k)=>x.setAttribute('aria-pressed',k===i));
    $('#pname').textContent=b.textContent;$('#ptext').textContent=b.dataset.t;$('#plink').href=b.dataset.u;redraw();
  };
  btn.forEach((b,i)=>b.addEventListener('click',()=>pick(i)));
  cv.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY};cv.setPointerCapture(e.pointerId)});
  cv.addEventListener('pointermove',e=>{if(!drag)return;const k=110/cv.clientWidth;lon-=(e.clientX-drag.x)*k;lat=Math.max(-50,Math.min(70,lat+(e.clientY-drag.y)*k));drag={x:e.clientX,y:e.clientY};redraw()});
  const end=()=>{drag=null;hold=performance.now()+3500};
  cv.addEventListener('pointerup',end);cv.addEventListener('pointercancel',end);
};

/* ---------- 메뉴 ---------- */
const nav=$('#nav'),menu=$('#menu');
const open=v=>{nav.classList.toggle('open',v);menu.setAttribute('aria-expanded',v);menu.textContent=v?'닫기':'메뉴'};
menu.addEventListener('click',()=>open(!nav.classList.contains('open')));
nav.addEventListener('click',()=>open(false));
addEventListener('keydown',e=>{if(e.key==='Escape'&&nav.classList.contains('open')){open(false);menu.focus()}});

/* ---------- 책 추천 탭 ---------- */
const tabs=$$('#tabs button'),panels=$$('.panel');
const show=i=>tabs.forEach((b,k)=>{const on=k===i;b.setAttribute('aria-selected',on);b.tabIndex=on?0:-1;panels[k].hidden=!on});
tabs.forEach((b,i)=>{
  b.addEventListener('click',()=>show(i));
  b.addEventListener('keydown',e=>{const d={ArrowRight:1,ArrowLeft:-1}[e.key];if(d){const n=(i+d+tabs.length)%tabs.length;show(n);tabs[n].focus()}});
});
show(0);

/* ---------- 마우스 효과 ---------- */
if(mouse&&!calm){
  /* 빛이 커서를 따라온다 */
  $$('.journey').forEach(el=>{
    el.addEventListener('pointermove',e=>{const r=el.getBoundingClientRect();el.style.setProperty('--x',e.clientX-r.left+'px');el.style.setProperty('--y',e.clientY-r.top+'px')});
  });
  /* 책이 커서를 향해 기운다 */
  $$('.shelf').forEach(el=>{
    const v=$('.vol',el);
    el.addEventListener('pointermove',e=>{const r=el.getBoundingClientRect();v.style.setProperty('--ry',((e.clientX-r.left)/r.width-.5)*56-10+'deg');v.style.setProperty('--rx',(.5-(e.clientY-r.top)/r.height)*26+'deg')});
    el.addEventListener('pointerleave',()=>{v.style.setProperty('--ry','-24deg');v.style.setProperty('--rx','4deg')});
  });
  /* 버튼이 커서에 끌린다 */
  $$('.buy .main').forEach(el=>{
    el.addEventListener('pointermove',e=>{const r=el.getBoundingClientRect();el.style.transform=`translate(${(e.clientX-r.left-r.width/2)*.18}px,${(e.clientY-r.top-r.height/2)*.18}px)`});
    el.addEventListener('pointerleave',()=>{el.style.transform=''});
  });
  /* 따라다니는 점 */
  const cur=$('#cursor'),lab=$('span',cur);let x=0,y=0,tx=0,ty=0,run=0;
  const move=()=>{x+=(tx-x)*.2;y+=(ty-y)*.2;cur.style.transform=`translate(${x}px,${y}px)`;run=Math.abs(tx-x)+Math.abs(ty-y)>.1?requestAnimationFrame(move):0};
  addEventListener('pointermove',e=>{
    tx=e.clientX;ty=e.clientY;
    if(!cur.classList.contains('on')){x=tx;y=ty;cur.classList.add('on')}
    const el=e.target.closest?e.target:document.body,t=el.closest('[data-cursor]');
    document.body.classList.toggle('gold-near',!!el.closest('.gold,footer'));
    cur.classList.toggle('tiny',!t&&!!el.closest('a,button'));
    cur.classList.toggle('label',!!t);if(t)lab.textContent=t.dataset.cursor;
    if(!run)run=requestAnimationFrame(move);
  });
  document.documentElement.addEventListener('pointerleave',()=>cur.classList.remove('on'));
}

/* ---------- 스크롤 ---------- */
if(!calm){
  const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}}));
  $$('.book,.next,.month,.tabs,.posts,.atlas,.about>div').forEach(el=>{el.classList.add('rise');io.observe(el)});
  const count=new IntersectionObserver(es=>es.forEach(e=>{
    if(!e.isIntersecting)return;
    count.unobserve(e.target);
    const el=e.target,to=+el.dataset.n,dec=to%1?1:0,t0=performance.now();
    const step=t=>{const k=Math.max(0,Math.min(1,(t-t0)/1300)),v=to*(1-Math.pow(1-k,4));el.textContent=k<1?v.toFixed(dec):to;if(k<1)requestAnimationFrame(step)};
    requestAnimationFrame(step);
  }),{threshold:.6});
  $$('[data-n]').forEach(el=>count.observe(el));
}

atoms();world();
}
