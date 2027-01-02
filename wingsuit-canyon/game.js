(function(){
"use strict";
const $=id=>document.getElementById(id);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const smoothstep=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
const QS=new URLSearchParams(location.search);
const FIXED_ROOM="JY96"; // PPT QR 기본 고정 방 — 참가자·진행자 모두 코드 입력 없이 이 방으로 자동 연결
const qRoom=(QS.get("room")||"").toUpperCase().replace(/[^A-Z0-9]/g,"").slice(0,6);
const JOIN_ROOM=qRoom||FIXED_ROOM; // ?room=XXXX 가 있으면 그 방을 우선 사용
const qHost=QS.get("host")==="1";
const FB_CONFIG={
    apiKey: "AIzaSyATHgKSeMI0Xmw1sC01FuQXbnXeS9zkTYA",
    authDomain: "jy-run-100m.firebaseapp.com",
    databaseURL: "https://jy-run-100m-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId: "jy-run-100m",
    storageBucket: "jy-run-100m.firebasestorage.app",
    messagingSenderId: "977342156141",
    appId: "1:977342156141:web:f9842fcc67a819ce621e64"
  };
const MAX_PLAYERS=96, GOAL=1000;
const SPEED_LEVELS={1:176,2:209,3:245}; // 최고 km/h
function toast(m){const t=$("toast");t.textContent=m;t.classList.add("on");clearTimeout(toast._t);toast._t=setTimeout(()=>t.classList.remove("on"),2400);}
function newUid(){return "p"+Math.random().toString(36).slice(2,10);}
function roomCode(){const c="ABCDEFGHJKMNPQRSTUVWXYZ23456789";let s="";for(let i=0;i<4;i++)s+=c[Math.floor(Math.random()*c.length)];return s;}
function mulberry(seed){let a=seed>>>0;return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}

const S={
  uid:newUid(),name:"",mode:"entry", // entry|lobby|practice|count|race|result
  isHost:false,room:"",meta:null,players:{},joined:false,seenInRoom:false,
  speedLevel:2,timeLimit:60,
  dist:0,x:0,y:14,vx:0,vy:0,speed:0,elapsed:0,finished:false,finishMs:0,
  rings:0,coins:0,hits:0,score:0,hitCd:0,shake:0,boost:0,
  tiltOn:false,tiltX:0,tiltY:0,tiltBase:null,tiltSeen:false,
  keys:{},drag:null,btn:{},seed:1,writeAcc:0,muted:false,startedAt:0
};

/* ================= Firebase ================= */
const FB={ok:false,db:null,root:null,meta:null,players:null};
function initFB(){
  if(typeof firebase==="undefined"||!firebase.initializeApp){$("netTag").textContent="오프라인";return;}
  try{
    if(!firebase.apps.length)firebase.initializeApp(FB_CONFIG);
    FB.db=firebase.database();FB.ok=true;
    FB.db.ref(".info/connected").on("value",s=>{$("netTag").textContent=s.val()===true?"실시간 연결":"연결 중…";});
  }catch(e){$("netTag").textContent="오프라인";}
}
function bindRoom(code){
  if(!FB.ok)return;
  if(FB.root){FB.meta.off();FB.players.off();}
  FB.root=FB.db.ref("rooms/wingsuit-canyon/"+code);
  FB.meta=FB.root.child("meta");FB.players=FB.root.child("players");
  FB.meta.on("value",snap=>onMeta(snap.val()||{}));
  FB.players.on("value",snap=>{
    S.players=snap.val()||{};
    if(S.players[S.uid])S.seenInRoom=true;
    // 진행자가 '대기실 비우기(새 경기)'로 참가자를 정리하면 참가자 화면은 입장 화면으로 돌아간다
    if(S.joined&&!S.isHost&&S.mode==="lobby"&&S.seenInRoom&&!S.players[S.uid]){
      S.joined=false;S.seenInRoom=false;S.mode="entry";show("v-entry");
      toast("대기실이 새로 정리됐어요 — 닉네임을 넣고 다시 입장해 주세요");
      return;
    }
    renderLobby();updateRankBar();if(S.mode==="result")renderResult();
  });
}
function writeMe(data){
  if(!FB.ok||!FB.players||S.mode==="practice")return;
  try{FB.players.child(S.uid).update(Object.assign({name:S.name,updatedAt:Date.now()},data));}catch(e){}
}
function onMeta(m){
  const prev=S.meta;S.meta=m;
  if(m.speedLevel)S.speedLevel=Number(m.speedLevel);
  if(m.timeLimit)S.timeLimit=Number(m.timeLimit);
  renderLobby();
  if(m.state==="count"&&m.startAt&&S.mode==="lobby"){
    S.seed=Number(m.seed)||1;buildCourse(S.seed);
    startCountdown(Number(m.startAt));
  }
  if(m.state==="wait"&&(S.mode==="result"||S.mode==="race")){
    gotoLobby("다음 경기를 준비합니다");
  }
}

/* ================= 오디오: 바람 + 신나는 음악 ================= */
const AU={ctx:null,master:null,windGain:null,windFilter:null,step:0,nextNote:0,timer:null};
function initAudio(){
  if(AU.ctx){if(AU.ctx.state==="suspended")AU.ctx.resume();return;}
  try{
    const C=window.AudioContext||window.webkitAudioContext;if(!C)return;
    AU.ctx=new C();
    AU.master=AU.ctx.createGain();AU.master.gain.value=S.muted?0:0.9;AU.master.connect(AU.ctx.destination);
    // 바람: 노이즈 + 밴드패스
    const len=AU.ctx.sampleRate*2,buf=AU.ctx.createBuffer(1,len,AU.ctx.sampleRate),d=buf.getChannelData(0);
    let last=0;for(let i=0;i<len;i++){const w=Math.random()*2-1;last=(last+0.02*w)/1.02;d[i]=last*3.2;}
    const src=AU.ctx.createBufferSource();src.buffer=buf;src.loop=true;
    AU.windFilter=AU.ctx.createBiquadFilter();AU.windFilter.type="bandpass";AU.windFilter.frequency.value=500;AU.windFilter.Q.value=0.7;
    AU.windGain=AU.ctx.createGain();AU.windGain.gain.value=0;
    src.connect(AU.windFilter);AU.windFilter.connect(AU.windGain);AU.windGain.connect(AU.master);src.start();
  }catch(e){}
}
function tone(freq,t,dur,type,vol,slideTo){
  if(!AU.ctx)return;const o=AU.ctx.createOscillator(),g=AU.ctx.createGain();
  o.type=type||"sine";o.frequency.setValueAtTime(freq,t);
  if(slideTo)o.frequency.exponentialRampToValueAtTime(slideTo,t+dur);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+0.02);g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
  o.connect(g);g.connect(AU.master);o.start(t);o.stop(t+dur+0.05);
}
function noiseHit(t,dur,vol,freq){
  if(!AU.ctx)return;const len=AU.ctx.sampleRate*dur,buf=AU.ctx.createBuffer(1,len,AU.ctx.sampleRate),d=buf.getChannelData(0);
  for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*(1-i/len);
  const s=AU.ctx.createBufferSource();s.buffer=buf;
  const f=AU.ctx.createBiquadFilter();f.type="lowpass";f.frequency.value=freq||1200;
  const g=AU.ctx.createGain();g.gain.value=vol;
  s.connect(f);f.connect(g);g.connect(AU.master);s.start(t);
}
// 신나는 132BPM: C–G–Am–F, 패드+아르페지오+베이스+타악+리드
const CHORDS=[[261.6,329.6,392],[196,246.9,293.7],[220,261.6,329.6],[174.6,220,261.6]];
const BASS=[130.8,98,110,87.3];
function musicStep(step,t,intensity){
  const bar=Math.floor(step/16)%4,beat=step%16,ch=CHORDS[bar];
  if(beat%4===0){noiseHit(t,0.12,0.5*intensity,300);tone(BASS[bar]/2,t,0.22,"sine",0.5*intensity,BASS[bar]/4);} // 킥
  if(beat%8===4)noiseHit(t,0.09,0.28*intensity,3500); // 스네어
  if(beat%2===0)noiseHit(t,0.03,0.10*intensity,8000); // 하이햇
  if(beat%2===0)tone(BASS[bar],t,0.16,"triangle",0.30*intensity);
  const arp=[0,1,2,1][Math.floor(beat/2)%4];
  if(beat%2===0)tone(ch[arp]*2,t,0.14,"square",0.055*intensity);
  if(beat===0)ch.forEach(f=>tone(f,t,1.7,"sawtooth",0.028*intensity));
  const leadSeq=[2,-1,1,-1,2,-1,1,0];
  const li=leadSeq[Math.floor(beat/2)%8];
  if(beat%2===0&&li>=0&&intensity>0.55)tone(ch[li]*4,t,0.2,"triangle",0.09*intensity);
}
function startMusic(){
  initAudio();if(!AU.ctx||AU.timer)return;
  AU.step=0;AU.nextNote=AU.ctx.currentTime+0.06;
  const spb=60/132/4;
  AU.timer=setInterval(()=>{
    if(!AU.ctx)return;
    while(AU.nextNote<AU.ctx.currentTime+0.18){
      const racing=S.mode==="race"||S.mode==="count";
      const intensity=racing?clamp(0.55+S.speed/90,0.55,1):0.4;
      musicStep(AU.step,AU.nextNote,intensity);
      AU.step++;AU.nextNote+=spb;
    }
  },40);
}
function sfx(kind){
  if(!AU.ctx)return;const t=AU.ctx.currentTime;
  if(kind==="ring"){tone(880,t,0.25,"sine",0.22);tone(1318,t+0.07,0.3,"sine",0.2);}
  else if(kind==="coin"){tone(1568,t,0.12,"square",0.10);tone(2093,t+0.06,0.22,"square",0.10);}
  else if(kind==="hit"){noiseHit(t,0.25,0.5,500);tone(90,t,0.3,"sine",0.5,45);}
  else if(kind==="finish"){[523,659,784,1047].forEach((f,i)=>tone(f,t+i*0.13,0.5,"triangle",0.22));}
  else if(kind==="count"){tone(440,t,0.15,"square",0.14);}
  else if(kind==="go"){tone(880,t,0.4,"square",0.18);}
}
$("muteBtn").addEventListener("click",()=>{
  S.muted=!S.muted;$("muteBtn").textContent=S.muted?"🔇":"🔊";
  if(AU.master)AU.master.gain.value=S.muted?0:0.9;
});

/* ================= 기울기 조종 ================= */
function onTilt(e){
  if(e.gamma===null||e.beta===null)return;
  if(!S.tiltBase)S.tiltBase={g:e.gamma,b:e.beta};
  S.tiltSeen=true;
  const dg=e.gamma-S.tiltBase.g,db=e.beta-S.tiltBase.b;
  const dz=v=>Math.abs(v)<2.5?0:(v-Math.sign(v)*2.5);
  S.tiltX=clamp(dz(dg)/22,-1,1);
  S.tiltY=clamp(dz(db)/20,-1,1);
  $("tiltDot").style.left=(27+S.tiltX*24)+"px";
  $("tiltDot").style.top=(15+S.tiltY*12)+"px";
  if(S.tiltOn)$("tiltState").textContent="기울기 조종 켜짐 · 좌우 "+Math.round(dg)+"° 상하 "+Math.round(db)+"°";
}
async function enableTilt(){
  initAudio();
  const btn=$("tiltBtn");
  try{
    if(typeof DeviceOrientationEvent!=="undefined"&&typeof DeviceOrientationEvent.requestPermission==="function"){
      const r=await DeviceOrientationEvent.requestPermission();
      if(r!=="granted"){$("tiltTitle").textContent="기울기 권한이 거부됐어요";$("tiltSub").textContent="드래그·버튼으로 조종할 수 있어요";$("tiltState").textContent="권한 거부 — 드래그·화면 버튼으로 조종하세요";return false;}
    }
    window.addEventListener("deviceorientation",onTilt);
    S.tiltBase=null;S.tiltSeen=false;
    $("tiltTitle").textContent="센서 확인 중…";$("tiltSub").textContent="폰을 살짝 기울여 보세요";
    setTimeout(()=>{
      if(S.tiltSeen){S.tiltOn=true;btn.classList.add("on");$("tiltTitle").textContent="기울기 조종 켜짐 ✓";$("tiltSub").textContent="폰을 기울여 협곡을 날아보세요";}
      else{$("tiltTitle").textContent="기울기 신호가 오지 않아요";$("tiltSub").textContent="이 브라우저가 센서를 막았을 수 있어요 — 드래그로 조종하세요";$("tiltState").textContent="신호 없음 — 드래그·화면 버튼으로 조종하세요";}
    },1200);
    return true;
  }catch(e){
    $("tiltTitle").textContent="기울기를 켤 수 없어요";$("tiltSub").textContent="드래그·버튼으로 조종할 수 있어요";
    return false;
  }
}
$("tiltBtn").addEventListener("click",enableTilt);

/* ================= 3D 유틸: 절차적 노이즈 / 캔버스 텍스처 ================= */
function h2(ix,iy,seed){
  let h=Math.imul(ix|0,374761393)+Math.imul(iy|0,668265263)+Math.imul(seed|0,1274126177);
  h=Math.imul(h^(h>>>13),1274126177);h^=h>>>16;
  return (h>>>0)/4294967296;
}
// 타일 경계에서 이어지는(주기적) 밸류 노이즈 — 반복 텍스처용
function pnoise(x,y,px,py,seed){
  const xi=Math.floor(x),yi=Math.floor(y),xf=x-xi,yf=y-yi;
  const u=xf*xf*(3-2*xf),v=yf*yf*(3-2*yf);
  const mx=(a,p)=>{a%=p;return a<0?a+p:a;};
  const x0=mx(xi,px),x1=mx(xi+1,px),y0=mx(yi,py),y1=mx(yi+1,py);
  const a=h2(x0,y0,seed),b=h2(x1,y0,seed),c=h2(x0,y1,seed),d=h2(x1,y1,seed);
  return (a+(b-a)*u)+((c-a)+(a-b-c+d)*u)*v;
}
function pfbm(u,v,fu,fv,oct,seed){
  let s=0,amp=0.5,n=0;
  for(let i=0;i<oct;i++){s+=amp*pnoise(u*fu,v*fv,fu,fv,seed+i*31);n+=amp;amp*=0.5;fu*=2;fv*=2;}
  return s/n;
}
// 월드 좌표용(비주기) 밸류 노이즈
function wnoise(x,y,seed){
  const xi=Math.floor(x),yi=Math.floor(y),xf=x-xi,yf=y-yi;
  const u=xf*xf*(3-2*xf),v=yf*yf*(3-2*yf);
  const a=h2(xi,yi,seed),b=h2(xi+1,yi,seed),c=h2(xi,yi+1,seed),d=h2(xi+1,yi+1,seed);
  return (a+(b-a)*u)+((c-a)+(a-b-c+d)*u)*v;
}
function wfbmC(v,x,y){return clamp(0.35+0.9*wfbm(x*14,y*3,2,641)*v*2.0,0,1);}
function wfbm(x,y,oct,seed){
  let s=0,amp=0.5,n=0;
  for(let i=0;i<oct;i++){s+=amp*wnoise(x,y,seed+i*17);n+=amp;amp*=0.5;x*=2;y*=2;}
  return s/n;
}

/* ================= 3D 월드 ================= */
let renderer,scene,camera,player,snow,snowPos,speedLines,ringMeshes=[],coinMeshes=[],spireMeshes=[],wallGroup,finishGate;
let skyDome,peakRing,hazeBand,sunSpr,sunLight,rimLight,hemiLight,warmFill,radialLines,trails=[],sparkPts,sparkGeo,sparkData=[];
const TEX={},MAT={};
const SEG=40,SEG_LEN=50;
function canyonHalf(z){return 17+Math.sin(z*0.008)*4+Math.sin(z*0.021+1.7)*2.2;}
function canyonCenter(z){return Math.sin(z*0.0045)*10+Math.sin(z*0.011+0.6)*4;}

function makeCanvasTex(cv,srgb,repeat){
  const t=new THREE.CanvasTexture(cv);
  t.wrapS=t.wrapT=repeat===false?THREE.ClampToEdgeWrapping:THREE.RepeatWrapping;
  if(srgb)t.colorSpace=THREE.SRGBColorSpace;
  if(renderer&&renderer.capabilities.getMaxAnisotropy)t.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
  return t;
}
function paintCanvas(w,h,fn){const c=document.createElement("canvas");c.width=w;c.height=h;fn(c.getContext("2d"),w,h);return c;}

/* ---- 절차적 PBR 텍스처: 알파인 화강암 암벽(자연 바위 결·세로 절리) / 설면(사스트루기·반짝임) ---- */
function buildTextures(){
  // 1) 협곡 암벽 — 알파인 화강암: 다중 옥타브 바위 결 + 세로 방향 암석 절리·균열 (수평 퇴적층/벽돌 줄무늬 없음)
  const RW=512,RH=512,TAU=Math.PI*2;
  const rockC=paintCanvas(RW,RH,()=>{}),bumpC=paintCanvas(RW,RH,()=>{}),roughC=paintCanvas(RW,RH,()=>{});
  const rx=rockC.getContext("2d"),bx=bumpC.getContext("2d"),ux=roughC.getContext("2d");
  const rImg=rx.createImageData(RW,RH),bImg=bx.createImageData(RW,RH),uImg=ux.createImageData(RW,RH);
  const rD=rImg.data,bD=bImg.data,uD=uImg.data;
  // 세로 절리(균열) 목록: 불규칙한 가로 위치 + 위아래로 살짝 흔들리며 길게 이어지다 끊기는 직선 균열
  const cracks=[];
  for(let k=0;k<4;k++){
    cracks.push({u:(k+0.16+0.68*h2(k,3,911))/4,w:0.0024+0.0026*h2(k,5,913),
      amp:0.008+0.012*h2(k,7,917),f1:1+Math.floor(h2(k,9,919)*2),ph1:h2(k,11,923)*TAU,
      f2:2+Math.floor(h2(k,13,929)*2),ph2:h2(k,15,937)*TAU,seg:100+k*7,lo:0.30,hi:0.46,str:1.0});
  }
  for(let k=0;k<10;k++){
    cracks.push({u:(k+0.10+0.80*h2(k,23,941))/10,w:0.0011+0.0012*h2(k,25,947),
      amp:0.004+0.007*h2(k,27,953),f1:1+Math.floor(h2(k,29,967)*2),ph1:h2(k,31,971)*TAU,
      f2:2+Math.floor(h2(k,33,977)*2),ph2:h2(k,35,983)*TAU,seg:300+k*5,lo:0.40,hi:0.56,str:0.50});
  }
  for(let y=0;y<RH;y++){
    const fy=y/RH;
    // 절리별 세로 흔들림·끊김 정도는 y마다 한 번만 계산
    const cw=[];const cm=[];
    for(let k=0;k<cracks.length;k++){
      const c=cracks[k];
      cw.push(c.amp*Math.sin(fy*TAU*c.f1+c.ph1)+c.amp*0.45*Math.sin(fy*TAU*c.f2+c.ph2));
      const seg=pnoise(k*1.7+0.3,fy*3,97,3,c.seg);
      cm.push(smoothstep(c.lo,c.hi,seg)*c.str);
    }
    for(let x=0;x<RW;x++){
      const fx=x/RW;
      // 큰 암질 덩어리(등방 다중 옥타브) — 화강암의 밝고 어두운 반점
      const mass=pfbm(fx,fy,3,3,4,101);
      const mott=pfbm(fx,fy,7,7,3,157);
      // 세로로 뻗은 바위 면·골 (가로 주파수 높음 · 세로 주파수 낮음 = 수직 줄무늬)
      const ribs=pfbm(fx,fy,9,2,3,211);
      const ribs2=pfbm(fx,fy,17,3,2,239);
      // 세로 절리·균열 세기
      let crack=0;
      for(let k=0;k<cracks.length;k++){
        const c=cracks[k];
        if(cm[k]<=0)continue;
        let du=fx-c.u-cw[k];du-=Math.round(du);
        const d=Math.abs(du)/c.w;
        if(d<1.7){const core=Math.exp(-d*d*2.1)*cm[k];if(core>crack)crack=core;}
      }
      crack=clamp(crack,0,1);
      // 화강암 결정 입자
      const grain=pfbm(fx,fy,48,48,2,503);
      const fine=pfbm(fx,fy,96,96,1,541);
      // 높이(범프): 큰 덩어리 + 수직 골 + 입자 − 균열 홈
      let hh=0.42*mass+0.24*mott+0.12*ribs+0.06*ribs2+0.12*grain+0.06*fine-0.26*crack;
      hh=clamp(hh,0,1);
      // 색: 밝은 화강암 ~ 그늘진 푸른 회색, 수직 골은 살짝 어둡게, 균열은 짙게
      const tt=clamp(0.20+0.50*mass+0.22*mott+0.10*(ribs-0.5)+0.06*(ribs2-0.5)+0.10*(grain-0.5)-0.34*crack,0,1);
      let r=lerp(84,192,tt),g=lerp(100,205,tt),bl=lerp(122,224,tt);
      const warm=(mass-0.5)*20+(mott-0.5)*10;
      r+=warm;g+=warm*0.55;bl-=warm*0.45;
      const i=(y*RW+x)*4;
      rD[i]=clamp(r,0,255);rD[i+1]=clamp(g,0,255);rD[i+2]=clamp(bl,0,255);rD[i+3]=255;
      const bh=clamp(36+hh*216,0,255);
      bD[i]=bD[i+1]=bD[i+2]=bh;bD[i+3]=255;
      const ro=clamp(138+(1-hh)*100+(grain-0.5)*26+(fine-0.5)*12,0,255);
      uD[i]=uD[i+1]=uD[i+2]=ro;uD[i+3]=255;
    }
  }
  rx.putImageData(rImg,0,0);bx.putImageData(bImg,0,0);ux.putImageData(uImg,0,0);
  TEX.rockMap=makeCanvasTex(rockC,true);TEX.rockBump=makeCanvasTex(bumpC,false);TEX.rockRough=makeCanvasTex(roughC,false);

  // 2) 바닥 눈길 — 바람에 날린 사스트루기 물결 + 미세 얼음 반짝임 + 파란 그늘
  const SW=256;
  const snowC=paintCanvas(SW,SW,()=>{}),sbC=paintCanvas(SW,SW,()=>{}),srC=paintCanvas(SW,SW,()=>{});
  const sx=snowC.getContext("2d"),sbx=sbC.getContext("2d"),srx=srC.getContext("2d");
  const sImg=sx.createImageData(SW,SW),sB=sbx.createImageData(SW,SW),sR=srx.createImageData(SW,SW);
  const sD=sImg.data,sBD=sB.data,sRD=sR.data;
  for(let y=0;y<SW;y++){
    const fv=y/SW;
    for(let x=0;x<SW;x++){
      const fu=x/SW;
      const warp=pfbm(fu,fv,3,2,3,71);
      const rip=0.5+0.5*Math.sin((fu*9+warp*1.9)*Math.PI*2);        // z 방향으로 뻗은 물결 마루
      const rip2=pfbm(fu,fv,16,3,3,811);                              // 잔물결
      const patch=pfbm(fu,fv,3,3,3,907);                              // 큰 그늘 패치
      const grain=pfbm(fu,fv,40,40,2,977);
      let hh=0.52*rip+0.33*rip2+0.15*grain;
      // 마루(밝은 능선) vs 골(푸른 그늘)
      const shade=clamp(smoothstep(0.62,0.18,rip)*0.62+smoothstep(0.55,0.25,patch)*0.42+ (1-rip2)*0.12,0,1);
      let r=lerp(252,206,shade),g=lerp(241,186,shade),bl=lerp(233,206,shade);
      const i=(y*SW+x)*4;
      sD[i]=clamp(r,0,255);sD[i+1]=clamp(g,0,255);sD[i+2]=clamp(bl,0,255);sD[i+3]=255;
      const bh=clamp(40+hh*215,0,255);
      sBD[i]=sBD[i+1]=sBD[i+2]=bh;sBD[i+3]=255;
      const ro=clamp(96+(1-rip)*100+(grain-0.5)*26,0,255);            // 얼음 마루는 매끄럽게(반짝)
      sRD[i]=sRD[i+1]=sRD[i+2]=ro;sRD[i+3]=255;
    }
  }
  sx.putImageData(sImg,0,0);sbx.putImageData(sB,0,0);srx.putImageData(sR,0,0);
  // 얼음 반짝임(작은 별가루)
  for(let k=0;k<90;k++){
    const px=Math.random()*SW,py=Math.random()*SW,rr=0.9+Math.random()*1.8;
    const gr=sx.createRadialGradient(px,py,0,px,py,rr*2.2);
    gr.addColorStop(0,"rgba(255,255,255,1)");gr.addColorStop(0.4,"rgba(236,250,255,0.85)");gr.addColorStop(1,"rgba(236,250,255,0)");
    sx.fillStyle=gr;sx.beginPath();sx.arc(px,py,rr*2.2,0,6.283);sx.fill();
    sbx.fillStyle="rgba(255,255,255,0.9)";sbx.beginPath();sbx.arc(px,py,rr,0,6.283);sbx.fill();
  }
  TEX.snowMap=makeCanvasTex(snowC,true);TEX.snowBump=makeCanvasTex(sbC,false);TEX.snowRough=makeCanvasTex(srC,false);

  // 3) 소프트 글로우 / 별 반짝임 / 고글 반사 스트릭
  TEX.glow=makeCanvasTex(paintCanvas(128,128,(x)=>{
    const gr=x.createRadialGradient(64,64,0,64,64,64);
    gr.addColorStop(0,"rgba(255,255,255,1)");gr.addColorStop(0.22,"rgba(255,255,255,0.72)");gr.addColorStop(0.5,"rgba(255,255,255,0.26)");gr.addColorStop(0.78,"rgba(255,255,255,0.07)");gr.addColorStop(1,"rgba(255,255,255,0)");
    x.fillStyle=gr;x.fillRect(0,0,128,128);
  }),false,false);
  TEX.star=makeCanvasTex(paintCanvas(128,128,(x)=>{
    const gr=x.createRadialGradient(64,64,0,64,64,40);
    gr.addColorStop(0,"rgba(255,255,255,1)");gr.addColorStop(0.3,"rgba(255,255,255,0.55)");gr.addColorStop(1,"rgba(255,255,255,0)");
    x.fillStyle=gr;x.fillRect(0,0,128,128);
    x.translate(64,64);
    for(let k=0;k<4;k++){
      x.rotate(Math.PI/4);x.fillStyle="rgba(255,255,255,0.9)";
      x.beginPath();x.moveTo(0,-62);x.lineTo(5,0);x.lineTo(0,62);x.lineTo(-5,0);x.closePath();x.fill();
    }
  }),false,false);
  TEX.streak=makeCanvasTex(paintCanvas(64,16,(x)=>{
    const gr=x.createLinearGradient(0,0,64,0);
    gr.addColorStop(0,"rgba(255,255,255,0)");gr.addColorStop(0.45,"rgba(255,255,255,0.95)");gr.addColorStop(0.6,"rgba(255,255,255,0.8)");gr.addColorStop(1,"rgba(255,255,255,0)");
    x.fillStyle=gr;x.fillRect(0,5,64,6);
  }),false,false);

  // 4) 윙슈트 멤브레인(웹) — 비비드 오렌지 #FF5B1F: 앞전 밝은 주황 → 뒤쪽 딥 오렌지 → 검정 트림 + 솔기·주름
  TEX.wing=makeCanvasTex(paintCanvas(256,256,(x,w,h)=>{
    // 캔버스 위(y=0)=뒷전(v=1), 아래(y=h)=앞전(v=0)
    const gr=x.createLinearGradient(0,0,0,h);
    gr.addColorStop(0.000,"#1c1316");           // 뒷전 검정 트림
    gr.addColorStop(0.075,"#7e2508");
    gr.addColorStop(0.16,"#c9380c");
    gr.addColorStop(0.46,"#f24e16");
    gr.addColorStop(0.82,"#ff6424");
    gr.addColorStop(1.000,"#ff7a33");
    x.fillStyle=gr;x.fillRect(0,0,w,h);
    // 세로 솔기(리브) — 뒤쪽으로 벌어지는 곡선
    for(let k=0;k<9;k++){
      const x0=(k+0.5)/9*w;
      x.strokeStyle="rgba(110,26,0,0.44)";x.lineWidth=2.4;
      x.beginPath();x.moveTo(x0,h);x.quadraticCurveTo(x0+(x0-128)*0.25,h*0.55,x0+(x0-128)*0.55,h*0.07);x.stroke();
      x.strokeStyle="rgba(255,190,130,0.26)";x.lineWidth=1.2;
      x.beginPath();x.moveTo(x0+2.5,h);x.quadraticCurveTo(x0+(x0-128)*0.25+2.5,h*0.55,x0+(x0-128)*0.55+2.5,h*0.07);x.stroke();
    }
    // 미세 주름(가로 사선)
    for(let k=0;k<7;k++){
      const yy=h*(0.14+k*0.12);
      x.strokeStyle="rgba(90,20,0,0.20)";x.lineWidth=1.4;
      x.beginPath();x.moveTo(0,yy);x.quadraticCurveTo(w*0.5,yy+10-((k%2)*18),w,yy-4);x.stroke();
    }
    // 반사 하이라이트(앞전)
    const hi=x.createLinearGradient(0,h-30,0,h);
    hi.addColorStop(0,"rgba(255,235,200,0)");hi.addColorStop(1,"rgba(255,225,180,0.42)");
    x.fillStyle=hi;x.fillRect(0,h-30,w,30);
  }),true,false);

  // 5) 금화 — 앞뒤 문양 + 톱니 옆면
  TEX.coinFace=makeCanvasTex(paintCanvas(256,256,(x)=>{
    const gr=x.createRadialGradient(110,96,10,128,128,128);
    gr.addColorStop(0,"#fff1b8");gr.addColorStop(0.35,"#ffd34d");gr.addColorStop(0.75,"#e9a112");gr.addColorStop(1,"#a86a05");
    x.fillStyle=gr;x.fillRect(0,0,256,256);
    x.strokeStyle="rgba(120,70,0,0.85)";x.lineWidth=14;x.beginPath();x.arc(128,128,104,0,6.283);x.stroke();
    x.strokeStyle="rgba(255,246,200,0.9)";x.lineWidth=4;x.beginPath();x.arc(128,128,96,0,6.283);x.stroke();
    // 별 문양
    x.translate(128,128);x.beginPath();
    for(let k=0;k<10;k++){const a=-Math.PI/2+k*Math.PI/5,r=k%2?28:64;x.lineTo(Math.cos(a)*r,Math.sin(a)*r);}
    x.closePath();x.fillStyle="rgba(150,90,0,0.85)";x.fill();
    x.fillStyle="rgba(255,248,214,0.75)";x.beginPath();
    for(let k=0;k<10;k++){const a=-Math.PI/2+k*Math.PI/5,r=k%2?24:56;x.lineTo(Math.cos(a)*r,Math.sin(a)*r);}
    x.closePath();x.fill();
  }),true,false);
  TEX.coinEdge=makeCanvasTex(paintCanvas(64,16,(x)=>{
    x.fillStyle="#d99a12";x.fillRect(0,0,64,16);
    for(let k=0;k<16;k++){x.fillStyle=k%2?"#ffe07a":"#9c6408";x.fillRect(k*4,0,2,16);}
  }),true);

  // 6) 결승 배너 — 오렌지/골드 + 체커 + "1,000m FINISH"
  TEX.banner=makeCanvasTex(paintCanvas(2048,300,(x,w,h)=>{
    const gr=x.createLinearGradient(0,0,w,0);
    gr.addColorStop(0,"#e87200");gr.addColorStop(0.28,"#ff9a1f");gr.addColorStop(0.5,"#ffe07a");gr.addColorStop(0.72,"#ff9a1f");gr.addColorStop(1,"#e87200");
    x.fillStyle=gr;x.fillRect(0,0,w,h);
    const vg=x.createLinearGradient(0,0,0,h);
    vg.addColorStop(0,"rgba(70,25,0,0.42)");vg.addColorStop(0.42,"rgba(60,20,0,0)");vg.addColorStop(0.6,"rgba(255,255,255,0.10)");vg.addColorStop(1,"rgba(70,25,0,0.45)");
    x.fillStyle=vg;x.fillRect(0,0,w,h);
    // 체커 스트립
    const cs=25;
    for(let yy=0;yy<2;yy++)for(let xx=0;xx<w/cs;xx++){x.fillStyle=(xx+yy)%2?"#10161f":"#f6f8fb";x.fillRect(xx*cs,yy*cs,cs,cs);}
    for(let yy=0;yy<2;yy++)for(let xx=0;xx<w/cs;xx++){x.fillStyle=(xx+yy)%2?"#10161f":"#f6f8fb";x.fillRect(xx*cs,h-(2-yy)*cs,cs,cs);}
    // 텍스트
    x.textAlign="center";x.textBaseline="middle";
    x.font="900 40px Pretendard, Arial, sans-serif";
    x.fillStyle="rgba(60,26,0,0.82)";x.fillText("W I N G S U I T   C A N Y O N",w/2,86);
    x.font="900 168px Pretendard, Arial, sans-serif";
    x.lineWidth=20;x.strokeStyle="rgba(48,20,0,0.92)";x.strokeText("1,000m FINISH",w/2,176);
    x.fillStyle="#ffffff";x.fillText("1,000m FINISH",w/2,176);
  }),true,false);

  // 7) 결승선 체커 (바닥)
  TEX.checker=makeCanvasTex(paintCanvas(256,32,(x,w,h)=>{
    for(let yy=0;yy<2;yy++)for(let xx=0;xx<16;xx++){x.fillStyle=(xx+yy)%2?"#111a24":"#f1f5f9";x.fillRect(xx*16,yy*16,16,16);}
  }),true);

  // 8) 골든아워 스카이 돔 — 딥 네이비-인디고 상단 → 바이올렛 → 앰버/피치 노을 구름 → 타오르는 골드 지평선
  const SKW=640,SKH=320;
  TEX.sky=makeCanvasTex(paintCanvas(SKW,SKH,(x,w,h)=>{
    const img=x.createImageData(w,h),d=img.data;
    const stops=[[0.00,[8,12,38]],[0.10,[15,18,56]],[0.22,[36,26,84]],[0.34,[82,42,108]],[0.43,[132,56,104]],[0.485,[196,84,86]],[0.515,[245,134,70]],[0.535,[255,178,96]],[0.565,[255,208,150]],[0.62,[176,116,126]],[0.74,[84,66,98]],[1.00,[30,26,48]]];
    const grad=vv=>{
      let a=stops[0],b=stops[stops.length-1];
      for(let i=0;i<stops.length-1;i++){if(vv>=stops[i][0]&&vv<=stops[i+1][0]){a=stops[i];b=stops[i+1];break;}}
      const k=clamp((vv-a[0])/Math.max(1e-5,b[0]-a[0]),0,1);
      return [lerp(a[1][0],b[1][0],k),lerp(a[1][1],b[1][1],k),lerp(a[1][2],b[1][2],k)];
    };
    const sunU=0.238,sunV=0.535;
    let br=0,bg=0,bb=0;
    for(let y=0;y<h;y++){
      const vv=y/h;const gcol=grad(vv);br=gcol[0];bg=gcol[1];bb=gcol[2];
      const band=smoothstep(0.12,0.24,vv)*(1-smoothstep(0.545,0.60,vv));
      for(let xx=0;xx<w;xx++){
        const u=xx/w;
        let du=u-sunU;du-=Math.round(du);
        const dv=vv-sunV;
        const ang=Math.sqrt(du*du*2.0+dv*dv*1.15);
        const glow=Math.exp(-ang*ang*26.0);
        let r=br+glow*92,g=bg+glow*58,b=bb+glow*22;
        if(band>0.002){
          const warp=pfbm(u,vv,4,7,3,311);
          const streak=pfbm(u+warp*0.07,vv*0.9+warp*0.22,9,30,4,421);      // 길게 흐르는 권운
          const puff=pfbm(u+warp*0.05,vv+warp*0.08,11,17,4,523);              // 뭉게구름
          let dens=(streak*0.62+puff*0.55-0.56);
          dens=smoothstep(0.015,0.24,dens)*band;
          if(dens>0.002){
            // 태양 쪽 얇은 가장자리가 붉게 타오름 (역광)
            const l=clamp(0.10+glow*1.5+0.30*smoothstep(0.40,0.545,vv)+(puff-0.5)*0.3,0,1);
            const sh=[46,30,66],mid=[176,74,78],lit=[255,150,88],hot=[255,236,196];
            let cr,cg,cb;
            if(l<0.5){const k=l/0.5;cr=lerp(sh[0],mid[0],k);cg=lerp(sh[1],mid[1],k);cb=lerp(sh[2],mid[2],k);}
            else if(l<0.85){const k=(l-0.5)/0.35;cr=lerp(mid[0],lit[0],k);cg=lerp(mid[1],lit[1],k);cb=lerp(mid[2],lit[2],k);}
            else{const k=(l-0.85)/0.15;cr=lerp(lit[0],hot[0],k);cg=lerp(lit[1],hot[1],k);cb=lerp(lit[2],hot[2],k);}
            r=lerp(r,cr,dens*0.92);g=lerp(g,cg,dens*0.92);b=lerp(b,cb,dens*0.92);
          }
        }
        // 태양 원반
        const disc=Math.exp(-ang*ang*1400.0);
        r=clamp(r+disc*150,0,255);g=clamp(g+disc*130,0,255);b=clamp(b+disc*90,0,255);
        const i=(y*w+xx)*4;d[i]=r;d[i+1]=g;d[i+2]=b;d[i+3]=255;
      }
    }
    x.putImageData(img,0,0);
  }),true,false);

  // 9) 지평선 노을 헤이즈 밴드 (따뜻한 주황-장미 안개)
  TEX.haze=makeCanvasTex(paintCanvas(8,256,(x,w,h)=>{
    const gr=x.createLinearGradient(0,0,0,h);
    gr.addColorStop(0.00,"rgba(255,150,100,0)");
    gr.addColorStop(0.26,"rgba(255,150,104,0.10)");
    gr.addColorStop(0.42,"rgba(255,162,110,0.40)");
    gr.addColorStop(0.50,"rgba(255,196,140,0.62)");
    gr.addColorStop(0.58,"rgba(236,140,120,0.42)");
    gr.addColorStop(0.74,"rgba(170,110,140,0.16)");
    gr.addColorStop(1.00,"rgba(120,90,140,0.05)");
    x.fillStyle=gr;x.fillRect(0,0,w,h);
  }),true,false);
  TEX.haze.wrapS=THREE.RepeatWrapping;TEX.haze.wrapT=THREE.ClampToEdgeWrapping;

  // 10) 계곡 강물 — 노을이 내려앉은 반사 띠 (u: 강폭, v: 흐름 방향)
  TEX.river=makeCanvasTex(paintCanvas(128,256,(x,w,h)=>{
    const img=x.createImageData(w,h),d=img.data;
    for(let y=0;y<h;y++){
      const vv=y/h;
      for(let xx=0;xx<w;xx++){
        const u=xx/w;
        const col=Math.exp(-Math.pow((u-0.5)*2.4,2));                 // 가운데 태양 반사 기둥
        const st=pfbm(u,vv,4,12,3,71);
        const rip=0.5+0.5*Math.sin((u*7+st*2.2+vv*3)*6.28318);
        const fine=pfbm(u,vv,10,36,2,137);
        let l=clamp(col*(0.30+0.95*st)+0.16*rip*fine+0.05*Math.pow(rip,4),0,1);
        let r,g,b;
        if(l<0.35){const k=l/0.35;r=lerp(18,64,k);g=lerp(20,44,k);b=lerp(52,92,k);}
        else{const k=(l-0.35)/0.65;r=lerp(64,255,k);g=lerp(44,196,k);b=lerp(92,120,k);}
        const i=(y*w+xx)*4;d[i]=r;d[i+1]=g;d[i+2]=b;d[i+3]=255;
      }
    }
    x.putImageData(img,0,0);
  }),true);

  // 11) 황금 링 빛줄기 플레어 — 회전하는 방사형 스파크 링
  TEX.ringFlare=makeCanvasTex(paintCanvas(256,256,(x,w,h)=>{
    x.clearRect(0,0,w,h);
    x.globalCompositeOperation="lighter";
    const cx=128,cy=128;
    const gr=x.createRadialGradient(cx,cy,58,cx,cy,124);
    gr.addColorStop(0,"rgba(255,180,60,0)");gr.addColorStop(0.62,"rgba(255,170,60,0.22)");gr.addColorStop(0.80,"rgba(255,220,140,0.75)");gr.addColorStop(0.88,"rgba(255,170,60,0.35)");gr.addColorStop(1,"rgba(255,150,40,0)");
    x.fillStyle=gr;x.beginPath();x.arc(cx,cy,126,0,6.2832);x.fill();
    const rnd=mulberry(4242);
    for(let k=0;k<26;k++){
      const a=(k/26)*6.2832+rnd()*0.15;
      const r0=96+rnd()*8,r1=r0+22+rnd()*30;
      const g2=x.createLinearGradient(cx+Math.cos(a)*r0,cy+Math.sin(a)*r0,cx+Math.cos(a)*r1,cy+Math.sin(a)*r1);
      g2.addColorStop(0,"rgba(255,240,190,0.95)");g2.addColorStop(1,"rgba(255,160,50,0)");
      x.strokeStyle=g2;x.lineWidth=1.6+rnd()*2.6;x.beginPath();x.moveTo(cx+Math.cos(a)*r0,cy+Math.sin(a)*r0);x.lineTo(cx+Math.cos(a)*r1,cy+Math.sin(a)*r1);x.stroke();
      const sx=cx+Math.cos(a)*r0,sy=cy+Math.sin(a)*r0;
      const sg=x.createRadialGradient(sx,sy,0,sx,sy,5);sg.addColorStop(0,"rgba(255,250,220,1)");sg.addColorStop(1,"rgba(255,190,90,0)");
      x.fillStyle=sg;x.beginPath();x.arc(sx,sy,5,0,6.2832);x.fill();
    }
    x.globalCompositeOperation="source-over";
  }),false,false);

}

function buildMaterials(){
  MAT.rock=new THREE.MeshStandardMaterial({map:TEX.rockMap,bumpMap:TEX.rockBump,bumpScale:0.7,roughnessMap:TEX.rockRough,roughness:1.0,metalness:0.04,vertexColors:true});
  MAT.snow=new THREE.MeshStandardMaterial({map:TEX.snowMap,bumpMap:TEX.snowBump,bumpScale:0.85,roughnessMap:TEX.snowRough,roughness:0.86,metalness:0.06,vertexColors:true,side:THREE.DoubleSide});
  MAT.river=new THREE.MeshStandardMaterial({map:TEX.river,emissiveMap:TEX.river,emissive:0xffa24a,emissiveIntensity:1.15,color:0xffffff,roughness:0.22,metalness:0.55,side:THREE.DoubleSide});
}


/* ---- 협곡 세그먼트(좌·우 암벽 + 바닥 눈길 + 계곡 반사 강물) ---- */
const W_ROWS=16,W_COLS=12;
function wallNodeX(z,hf,side){
  const butt=Math.sin(z*0.115+side*1.3)*Math.sin(hf*1.35+side*0.6)*1.5+Math.sin(z*0.045+side*2.1+hf*0.55)*1.1;
  const chunk=(wfbm(z*0.055+side*9.3,hf*2.6+side*4.1,3,23)-0.5)*4.4*Math.pow(hf,0.8);
  const fine=(wfbm(z*0.19+side*5.1,hf*3.4+side*2.7,2,131)-0.5)*1.3*Math.pow(hf,0.6);
  return canyonCenter(z)+side*(canyonHalf(z)+hf*24.5+(butt+chunk+fine)*Math.pow(hf,0.72));
}
function makeWallSegment(z0){
  const group=new THREE.Group();
  const rockA=new THREE.Color(0x3f4466),rockB=new THREE.Color(0xb9a6ab),snowC=new THREE.Color(0xfff0dc),deepC=new THREE.Color(0x1c1b3c),snowShade=new THREE.Color(0x9c8fc4),coolC=new THREE.Color(0x3b4a86),warmC=new THREE.Color(0xffa76a);
  [-1,1].forEach(side=>{
    const pos=[],uv=[],idx=[];
    for(let r=0;r<=W_ROWS;r++){
      const hf=r/W_ROWS,h=hf*48-6;
      for(let c=0;c<=W_COLS;c++){
        const z=z0+(c/W_COLS)*SEG_LEN;
        pos.push(wallNodeX(z,hf,side),h,z);
        uv.push(z/17,(h+6)/13);
      }
    }
    for(let r=0;r<W_ROWS;r++)for(let c=0;c<W_COLS;c++){
      const a=r*(W_COLS+1)+c,b=a+1,d=a+W_COLS+1,e=d+1;
      if(side<0)idx.push(a,d,b,b,d,e);else idx.push(a,b,d,b,e,d);
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));
    g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
    g.setIndex(idx);g.computeVertexNormals();
    const nrm=g.attributes.normal,col=[];
    for(let r=0;r<=W_ROWS;r++){
      const hf=r/W_ROWS,h=hf*48-6;
      for(let c=0;c<=W_COLS;c++){
        const i=r*(W_COLS+1)+c;
        const z=z0+(c/W_COLS)*SEG_LEN;
        const ny=nrm.getY(i),nz=nrm.getZ(i);
        const sunF=clamp(nz*0.55+0.42,0,1);           // 협곡 끝 석양(+Z)을 향한 면 = 따뜻한 빛
        const vn=wfbm(z*0.045+side*3.3,h*0.06,3,57);
        const vst=wfbm(z*0.17+side*7.7,h*0.035,2,83);
        const rc=rockA.clone().lerp(rockB,clamp(vn*0.8+vst*0.35-0.05,0,1));
        let sh=0.42+0.58*smoothstep(-0.12,0.42,hf);
        sh*=0.80+0.42*vst;
        sh*=0.80+0.34*clamp(ny*0.5+0.5,0,1);
        rc.multiplyScalar(clamp(sh,0,1.15));
        rc.lerp(warmC,sunF*0.42);                      // 노을 받은 면: 따뜻한 앰버
        rc.lerp(coolC,(1-sunF)*0.34);                  // 그늘진 면: 차가운 딥블루
        // 눈: 높은 곳 + 세로 통로 + 선반
        const sn=wfbm(z*0.035+side*13.7,h*0.055,3,41);
        const tongue=wfbm(z*0.15+side*6.1,h*0.04,3,73);
        const snowLine=0.43+(sn-0.5)*0.34-(tongue-0.5)*0.26;
        let snowK=smoothstep(snowLine-0.02,snowLine+0.14,hf);
        const shelf=clamp((ny-0.18)/0.55,0,1)*smoothstep(0.16,0.46,hf)*(0.35+0.65*wfbm(z*0.11+side*2.2,h*0.09,2,97));
        snowK=Math.max(snowK,shelf*0.92);
        const sc=snowC.clone().multiplyScalar(0.86+0.16*vn);
        sc.lerp(warmC,sunF*0.14+0.08*smoothstep(0.55,1,hf));
        sc.lerp(snowShade,(1-sunF)*0.36);
        const cc=rc.lerp(sc,clamp(snowK,0,1));
        cc.lerp(deepC,(1-smoothstep(0.0,0.30,hf))*0.52);
        col.push(cc.r,cc.g,cc.b);
      }
    }
    g.setAttribute("color",new THREE.Float32BufferAttribute(col,3));
    group.add(new THREE.Mesh(g,MAT.rock));
  });
  // 바닥 눈길 (V자 계곡 바닥: 가운데 강물 홈이 파인 눈둑)
  const fg=new THREE.PlaneGeometry(92,SEG_LEN,22,10);
  const fp=fg.attributes.position;
  const fcol=[],fuv=[];
  for(let i=0;i<fp.count;i++){
    const lx=fp.getX(i),ly=fp.getY(i),z=z0+SEG_LEN/2-ly;
    const und=(wfbm(lx*0.055+z*0.012,z*0.05,2,77)-0.5)*0.9;
    const dip=1.25*Math.exp(-(lx*lx)/(3.1*3.1));
    fp.setX(i,canyonCenter(z)+lx);fp.setY(i,-6+und-dip);fp.setZ(i,z);
    fuv.push(lx/16,z/16);
    const e=clamp((Math.abs(lx)/canyonHalf(z)-0.30)/0.85,0,1);
    const bank=Math.exp(-(lx*lx)/(3.4*3.4));
    const r=(1-0.32*e*e)*(1-0.20*bank),g2=(1-0.42*e*e)*(1-0.26*bank),b2=(1-0.30*e*e)*(1-0.08*bank);
    fcol.push(clamp(r,0,1),clamp(g2,0,1),clamp(b2,0,1));
  }
  fg.setAttribute("color",new THREE.Float32BufferAttribute(fcol,3));
  fg.setAttribute("uv",new THREE.Float32BufferAttribute(fuv,2));
  fg.computeVertexNormals();
  const floor=new THREE.Mesh(fg,MAT.snow);
  group.add(floor);
  // 계곡 강물 — 노을빛이 반사되는 좁은 띠 (uv v = z 방향으로 흐름)
  {
    const RN=12,rp=[],ruv=[],ri=[];
    for(let r2=0;r2<=RN;r2++){
      const z=z0+(r2/RN)*SEG_LEN,cx=canyonCenter(z);
      for(let c2=0;c2<=1;c2++){
        const s=c2?1:-1;
        rp.push(cx+s*2.75,-6.36,z);
        ruv.push(c2?1:0,z/16);
      }
    }
    for(let r2=0;r2<RN;r2++){const a=r2*2,b=a+1,d=a+2,e=a+3;ri.push(a,d,b,b,d,e);}
    const rg=new THREE.BufferGeometry();
    rg.setAttribute("position",new THREE.Float32BufferAttribute(rp,3));
    rg.setAttribute("uv",new THREE.Float32BufferAttribute(ruv,2));
    rg.setIndex(ri);rg.computeVertexNormals();
    group.add(new THREE.Mesh(rg,MAT.river));
  }
  group.userData.z0=z0;
  return group;
}
function disposeSegment(seg){
  seg.traverse(o=>{if(o.isMesh&&o.geometry)o.geometry.dispose();});
}

/* ---- 골든아워 하늘 돔 + 원거리 설산 3겹 + 헤이즈 + 타오르는 태양 ---- */
function buildSky(){
  // 1) 스카이 돔 (카메라 추적) — 노을 구름이 구워진 절차적 텍스처
  const sg=new THREE.SphereGeometry(520,48,32);
  const sm=new THREE.MeshBasicMaterial({map:TEX.sky,side:THREE.BackSide,fog:false,depthWrite:false,toneMapped:false});
  skyDome=new THREE.Mesh(sg,sm);skyDome.renderOrder=-10;skyDome.frustumCulled=false;scene.add(skyDome);

  // 2) 원거리 설산 파노라마 — 3겹 레이어, 협곡 끝 석양을 등진 역광 실루엣
  peakRing=new THREE.Group();
  const sunDir=new THREE.Vector3(0.10,0.20,0.975).normalize();
  const rand=mulberry(20270103);
  const layers=[
    {r:486,hMin:66,hMax:122,n:48,tint:0.34,wMin:70,wMax:140,yBase:-46,bright:0.82},
    {r:372,hMin:40,hMax:80,n:40,tint:0.16,wMin:48,wMax:98,yBase:-46,bright:0.64},
    {r:296,hMin:22,hMax:50,n:32,tint:0.04,wMin:32,wMax:66,yBase:-46,bright:0.48}
  ];
  layers.forEach((L,li)=>{
    for(let i=0;i<L.n;i++){
      // 협곡 정면(ang≈0, +Z) 근처에 봉우리를 몰아 태양을 병풍처럼 감싼다
      let ang=(i/L.n)*Math.PI*2+rand()*0.13;
      if(li<2&&i%3===0)ang=(rand()-0.5)*0.55;
      const rad=L.r+rand()*30-15;
      const cluster=Math.exp(-Math.pow(Math.sin(ang/2)*2.2,2));
      const hgt=(L.hMin+rand()*(L.hMax-L.hMin))*(0.62+0.52*cluster+0.5*rand());
      const wid=L.wMin+rand()*(L.wMax-L.wMin);
      const geo=new THREE.ConeGeometry(wid,hgt,9,4).toNonIndexed();
      const p=geo.attributes.position;
      for(let k=0;k<p.count;k++){
        const yy=p.getY(k),ty=clamp((yy+hgt/2)/hgt,0,1);
        const px0=p.getX(k),pz0=p.getZ(k);
        const nA=wnoise(px0*0.75+i*4.3,pz0*0.75+li*3.1+ty*6.0,5);
        const nB=wnoise(px0*0.35+pz0*0.2+i*1.9,ty*4.5+li*2.7,11);
        const wob=1+(nA-0.5)*0.85*(1-ty*0.35)+(nB-0.5)*0.4;
        const yw=(nB-0.5)*ty*(1-ty)*hgt*0.35;
        p.setX(k,px0*wob);p.setZ(k,pz0*wob);p.setY(k,yy+yw);
      }
      geo.rotateY(rand()*Math.PI);geo.computeVertexNormals();
      const nm=geo.attributes.normal;
      const cols=new Float32Array(p.count*3);
      const rockSh=new THREE.Color(0x25254f),rockLit=new THREE.Color(0x9a5a50);
      const snowSh=new THREE.Color(0x6a679e),snowLit=new THREE.Color(0xffc085),hazeC=new THREE.Color(0xc98774);
      for(let k=0;k<p.count;k++){
        const yy=p.getY(k),ty=clamp((yy+hgt/2)/hgt,0,1);
        const nx=nm.getX(k),ny=nm.getY(k),nz=nm.getZ(k);
        const lit=clamp(nx*sunDir.x+ny*sunDir.y+nz*sunDir.z,-0.4,1);
        const nb=wnoise(k*0.11+i*5,li*3+1,13);
        const snowK=smoothstep(0.56+(nb-0.5)*0.24,0.72+(nb-0.5)*0.24,ty);
        const litK=clamp(0.30+lit*0.9,0,1);
        const rock=rockSh.clone().lerp(rockLit,litK*0.75);
        const snow=snowSh.clone().lerp(snowLit,clamp(0.25+litK*0.85,0,1));
        const c=rock.lerp(snow,snowK).multiplyScalar(L.bright*(0.72+0.38*clamp(lit+0.4,0,1)));
        c.lerp(hazeC,clamp(L.tint+(0.5-ty)*0.14,0,0.62));
        cols[k*3]=c.r;cols[k*3+1]=c.g;cols[k*3+2]=c.b;
      }
      geo.setAttribute("color",new THREE.BufferAttribute(cols,3));
      const m=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({vertexColors:true,fog:false}));
      m.position.set(Math.sin(ang)*rad,L.yBase+hgt/2,Math.cos(ang)*rad);
      m.rotation.y=rand()*Math.PI;
      peakRing.add(m);
    }
  });
  scene.add(peakRing);

  // 3) 지평선 노을 헤이즈 밴드
  const hz=new THREE.Mesh(new THREE.CylinderGeometry(300,300,190,48,1,true),new THREE.MeshBasicMaterial({map:TEX.haze,transparent:true,depthWrite:false,fog:false,side:THREE.BackSide,toneMapped:false,opacity:0.92}));
  hz.renderOrder=1;hz.frustumCulled=false;
  hazeBand=hz;scene.add(hz);

  // 4) 타오르는 태양(정면 협곡 끝 역광) — 헤일로 + 미드글로우 + 수평 렌즈 플레어 + 코어
  sunSpr=new THREE.Group();
  const mkSun=(tex,color,op,sc,rot)=>{
    const s=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,color:color,transparent:true,opacity:op,blending:THREE.AdditiveBlending,depthWrite:false,depthTest:false,fog:false,toneMapped:false,rotation:rot||0}));
    s.scale.set(sc[0],sc[1],1);return s;
  };
  const halo=mkSun(TEX.glow,0xff7e2c,0.70,[150,150]);halo.renderOrder=2;
  const mid=mkSun(TEX.glow,0xffbf68,0.95,[54,54]);mid.renderOrder=3;
  const streak=mkSun(TEX.streak,0xffa85a,0.55,[230,14]);streak.renderOrder=3;
  const core=mkSun(TEX.glow,0xfff6dc,1.0,[17,17]);core.renderOrder=4;
  sunSpr.add(halo);sunSpr.add(mid);sunSpr.add(streak);sunSpr.add(core);
  sunSpr.userData={mid,core,halo,streak};
  scene.add(sunSpr);
}

/* ---- 윙슈트 캐릭터 v5: 사람 비율의 입체 인체 + 주름/패널 윙슈트 멤브레인 ---- */
function makeMembraneGeo(NU,NV,fn){
  const pos=[],uv=[],idx=[];
  for(let iu=0;iu<=NU;iu++)for(let iv=0;iv<=NV;iv++){
    const p=fn(iu/NU,iv/NV);
    pos.push(p[0],p[1],p[2]);uv.push(p[3],p[4]);
  }
  for(let iu=0;iu<NU;iu++)for(let iv=0;iv<NV;iv++){
    const a=iu*(NV+1)+iv,b=a+1,c=a+NV+1,d=c+1;
    idx.push(a,c,b,b,c,d);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(idx);g.computeVertexNormals();
  return g;
}
function buildPlayer(){
  const g=new THREE.Group();
  const rig=new THREE.Group();g.add(rig);
  const mesh=(geo,mat)=>new THREE.Mesh(geo,mat);
  const suit=new THREE.MeshStandardMaterial({color:0xff5b1f,roughness:0.5,metalness:0.05,emissive:0x421100,emissiveIntensity:0.42});
  const suitD=new THREE.MeshStandardMaterial({color:0xd2450f,roughness:0.52,metalness:0.05,emissive:0x2e0a00,emissiveIntensity:0.32});
  const black=new THREE.MeshStandardMaterial({color:0x101116,roughness:0.56,metalness:0.16});
  const darkMatte=new THREE.MeshLambertMaterial({color:0x0e0f14});
  const white=new THREE.MeshStandardMaterial({color:0xe9e4dc,roughness:0.42,metalness:0.05,emissive:0x262421,emissiveIntensity:0.22});
  const helmetMat=new THREE.MeshStandardMaterial({color:0x0b0e12,roughness:0.14,metalness:0.8});
  const lensMat=new THREE.MeshStandardMaterial({color:0x120e12,roughness:0.05,metalness:0.92,emissive:0x5a2408,emissiveIntensity:0.28});
  const webMat=new THREE.MeshStandardMaterial({map:TEX.wing,color:0xf2e9e2,side:THREE.DoubleSide,roughness:0.56,metalness:0.03,emissive:0x4a1400,emissiveIntensity:0.24});

  // 몸통(가슴~골반) — 유선형 사람 몸통
  const torsoGeo=new THREE.CapsuleGeometry(0.235,0.5,6,16);torsoGeo.rotateX(Math.PI/2);
  const torso=mesh(torsoGeo,suit);torso.position.set(0,0.01,0.30);torso.scale.set(1.26,0.86,1.0);rig.add(torso);
  // 등판(에어 인테이크 배낭) + 검은 흡기구
  const packGeo=new THREE.CapsuleGeometry(0.13,0.30,4,10);packGeo.rotateX(Math.PI/2);
  const pack=mesh(packGeo,suitD);pack.position.set(0,0.235,0.36);pack.scale.set(1.25,0.72,1.0);rig.add(pack);
  [-1,1].forEach(s=>{const vent=mesh(new THREE.BoxGeometry(0.055,0.035,0.16),black);vent.position.set(s*0.085,0.345,0.40);rig.add(vent);});
  // 하네스 스트랩(검정 X자 + 허리 벨트 + 가슴 흰 스트랩)
  [-1,1].forEach(s=>{const st=mesh(new THREE.BoxGeometry(0.042,0.026,0.74),black);st.position.set(s*0.02,0.215,0.28);st.rotation.y=s*0.62;rig.add(st);});
  const belt=mesh(new THREE.TorusGeometry(0.285,0.024,8,24),black);belt.position.set(0,-0.01,0.0);belt.scale.set(1.24,0.84,1);rig.add(belt);
  const chestStrap=mesh(new THREE.BoxGeometry(0.55,0.028,0.05),white);chestStrap.position.set(0,0.20,0.55);rig.add(chestStrap);
  // 어깨 + 목
  [-1,1].forEach(s=>{const sh=mesh(new THREE.SphereGeometry(0.155,14,12),suit);sh.position.set(s*0.335,0.04,0.585);rig.add(sh);});
  const neckGeo=new THREE.CylinderGeometry(0.092,0.105,0.18,12);neckGeo.rotateX(Math.PI/2);
  const neck=mesh(neckGeo,black);neck.position.set(0,0.06,0.86);rig.add(neck);

  // 머리 그룹(헬멧+바이저) — 목 피벗
  const headG=new THREE.Group();headG.position.set(0,0.065,0.92);rig.add(headG);
  const helmet=mesh(new THREE.SphereGeometry(0.215,22,18),helmetMat);helmet.position.set(0,0.03,0.12);helmet.scale.set(1.0,1.04,1.10);headG.add(helmet);
  const visor=mesh(new THREE.SphereGeometry(0.165,18,12),lensMat);visor.position.set(0,0.045,0.33);visor.scale.set(0.80,0.60,0.62);headG.add(visor);
  const visorRim=mesh(new THREE.TorusGeometry(0.168,0.017,6,22),black);visorRim.position.set(0,0.045,0.332);visorRim.scale.set(0.81,0.62,1);headG.add(visorRim);
  const glint=mesh(new THREE.PlaneGeometry(0.26,0.07),new THREE.MeshBasicMaterial({map:TEX.streak,transparent:true,opacity:0.85,blending:THREE.AdditiveBlending,depthWrite:false,fog:false,toneMapped:false,color:0xffe2b8}));
  glint.position.set(0.02,0.075,0.345);glint.rotation.z=0.5;headG.add(glint);

  // 팔(어깨 피벗) + 손목 윙 멤브레인
  const arms={};
  [-1,1].forEach(side=>{
    const arm=new THREE.Group();arm.position.set(side*0.335,0.04,0.585);rig.add(arm);
    const upGeo=new THREE.CapsuleGeometry(0.083,0.80,5,12);upGeo.rotateZ(Math.PI/2);
    const upper=mesh(upGeo,suit);upper.position.set(side*0.47,0,0);arm.add(upper);
    const cuffW=mesh(new THREE.TorusGeometry(0.088,0.022,6,16),white);cuffW.rotation.y=Math.PI/2;cuffW.position.set(side*0.44,0,0);arm.add(cuffW);
    const cuffB=mesh(new THREE.TorusGeometry(0.082,0.024,6,16),black);cuffB.rotation.y=Math.PI/2;cuffB.position.set(side*0.85,0,0);arm.add(cuffB);
    const glove=mesh(new THREE.SphereGeometry(0.092,12,10),darkMatte);glove.position.set(side*1.02,0.004,0.012);glove.scale.set(1.28,0.72,1.05);arm.add(glove);
    // 윙 멤브레인(팔~몸통): 앞전=팔 라인, 뒷전=손목→골반 라인, 처짐(billow)·물결 주름·박쥐날개 스캘럽
    const hipLocal=[side*(-0.10),-0.052,-0.56],wristTrail=[side*0.96,-0.048,-0.84];
    const mg=makeMembraneGeo(10,6,(u,v)=>{
      const lx=side*(0.15+0.74*u),lz=0.02;
      const tx=lerp(hipLocal[0],wristTrail[0],u),tz=lerp(hipLocal[2],wristTrail[2],u)-0.075*Math.pow(Math.sin(u*Math.PI*5),2)*v;
      const x=lerp(lx,tx,v),z=lerp(lz,tz,v);
      const y=-0.03+0.115*Math.sin(v*Math.PI)*(0.30+0.70*u)+0.024*Math.sin(u*Math.PI*6)*v-0.05*v;
      return [x,y,z,u,v];
    });
    arm.add(mesh(mg,webMat));
    const tip=new THREE.Object3D();tip.position.set(side*1.02,0,0.0);tip.name=side<0?"tipL":"tipR";arm.add(tip);
    arms[side]=arm;
  });

  // 다리(고관절 피벗) + 다리 윙 멤브레인 + 부츠
  const legs={};
  [-1,1].forEach(side=>{
    const leg=new THREE.Group();leg.position.set(side*0.155,0.0,0.02);rig.add(leg);
    const thGeo=new THREE.CapsuleGeometry(0.135,0.42,5,12);thGeo.rotateX(Math.PI/2);
    const thigh=mesh(thGeo,suit);thigh.position.set(side*0.03,0,-0.36);leg.add(thigh);
    const knee=mesh(new THREE.SphereGeometry(0.124,12,10),suit);knee.position.set(side*0.04,0,-0.72);leg.add(knee);
    const kb=mesh(new THREE.TorusGeometry(0.132,0.02,6,16),white);kb.position.set(side*0.04,0,-0.72);leg.add(kb);
    const caGeo=new THREE.CapsuleGeometry(0.098,0.40,5,12);caGeo.rotateX(Math.PI/2);
    const calf=mesh(caGeo,suitD);calf.position.set(side*0.045,-0.005,-1.02);leg.add(calf);
    const guard=mesh(new THREE.BoxGeometry(0.12,0.045,0.34),black);guard.position.set(side*0.045,-0.085,-1.0);leg.add(guard);
    const tg=mesh(new THREE.TorusGeometry(0.14,0.022,6,16),black);tg.position.set(side*0.03,0,-0.22);leg.add(tg);
    const bootMat=darkMatte;
    const bootGeo=new THREE.CapsuleGeometry(0.108,0.18,4,12);bootGeo.rotateX(Math.PI/2);
    const boot=mesh(bootGeo,bootMat);boot.position.set(side*0.05,-0.012,-1.36);leg.add(boot);
    const sole=mesh(new THREE.BoxGeometry(0.12,0.028,0.22),darkMatte);sole.position.set(side*0.05,-0.10,-1.36);leg.add(sole);
    // 다리 윙 멤브레인(몸통 옆~발목): 안쪽=가운데 솔기, 바깥=허벅지→발목
    const mg=makeMembraneGeo(10,5,(u,v)=>{
      const z=-0.02-1.24*u;
      const inner=side*(-0.13),outer=side*(0.245*(1-u)+0.115*u);
      const x=lerp(inner,outer,v);
      const y=-0.012-0.075*Math.sin(v*Math.PI)*(1.0-0.42*u)+0.02*Math.sin(u*Math.PI*5)*v;
      const zz=z+0.06*Math.pow(Math.sin(u*Math.PI*5),2)*v*0.5;
      return [x,y,zz,v,u*0.92+0.08];
    });
    leg.add(mesh(mg,webMat));
    const ft=new THREE.Object3D();ft.position.set(side*0.05,0.0,-1.56);ft.name=side<0?"footL":"footR";leg.add(ft);
    legs[side]=leg;
  });

  g.userData={rig,arms,legs,head:headG};
  return g;
}

/* ---- 2중 비행운: 양 손목(날개 끝) 굵은 2줄 + 양 발끝 가는 2줄 (화이트-골드 와류) ---- */
const TRAIL_N=80;
const TRAIL_DEFS=[
  {name:"tipL",size:0.78,op:0.82,warm:0.22},
  {name:"tipR",size:0.78,op:0.82,warm:0.22},
  {name:"footL",size:0.56,op:0.62,warm:0.12},
  {name:"footR",size:0.56,op:0.62,warm:0.12}
];
function makeTrail(def){
  const geo=new THREE.BufferGeometry();
  const pos=new Float32Array(TRAIL_N*3);
  const aIdx=new Float32Array(TRAIL_N);
  for(let i=0;i<TRAIL_N;i++)aIdx[i]=i;
  geo.setAttribute("position",new THREE.BufferAttribute(pos,3));
  geo.setAttribute("aIdx",new THREE.BufferAttribute(aIdx,1));
  const mat=new THREE.ShaderMaterial({
    uniforms:{uOpacity:{value:0},uLen:{value:8},uPower:{value:0},uH:{value:innerHeight*renderer.getPixelRatio()},uSize:{value:def.size},uWarm:{value:def.warm}},
    vertexShader:"attribute float aIdx; uniform float uLen; uniform float uH; uniform float uPower; uniform float uSize; varying float vAge; void main(){ vec4 mv=modelViewMatrix*vec4(position,1.0); float dist=max(0.001,-mv.z); gl_Position=projectionMatrix*mv; float age=clamp(aIdx/max(uLen,1.0),0.0,1.0); vAge=age; float ws=(0.60+0.40*uPower-0.34*age)*uSize*uH*0.5*projectionMatrix[1][1]/dist; ws*=clamp((dist-1.2)/3.0,0.0,1.0); gl_PointSize=clamp(ws,1.0,110.0); }",
    fragmentShader:"uniform float uOpacity; uniform float uWarm; varying float vAge; void main(){ vec2 d=gl_PointCoord-0.5; float r=length(d)*2.0; if(r>1.0) discard; float rr=1.0-r; float a=pow(rr,1.12)*pow(max(0.0,1.0-vAge*0.92),0.8)*uOpacity; if(a<0.004) discard; vec3 warm=vec3(1.0,0.93,0.80); vec3 white=vec3(0.98,0.99,1.0); vec3 col=mix(warm,white,smoothstep(0.35,0.92,rr)); gl_FragColor=vec4(col*(1.0+0.18*uWarm*(1.0-vAge)),a); }",
    transparent:true,depthWrite:false
  });
  const mesh=new THREE.Points(geo,mat);mesh.frustumCulled=false;mesh.renderOrder=6;
  scene.add(mesh);
  return {mesh,mat,hist:[],def};
}
const _tipV=new THREE.Vector3();
function pushTrailPoints(h,px,py,pz,maxLen){
  if(!h.length){h.push({x:px,y:py,z:pz});return;}
  const hd=h[0];
  const d=Math.hypot(px-hd.x,py-hd.y,pz-hd.z);
  if(d<0.07){h[0]={x:px,y:py,z:pz};return;}
  const steps=Math.min(12,Math.max(1,Math.ceil(d/0.38)));
  const add=[];
  for(let k=0;k<steps;k++){const t=k/steps;add.push({x:px+(hd.x-px)*t,y:py+(hd.y-py)*t,z:pz+(hd.z-pz)*t});}
  h.unshift.apply(h,add);
  let acc=0;
  for(let i=1;i<h.length;i++){
    acc+=Math.hypot(h[i].x-h[i-1].x,h[i].y-h[i-1].y,h[i].z-h[i-1].z);
    if(acc>maxLen||i>=TRAIL_N){h.length=i;break;}
  }
}
function updateTrails(dt,flying,spdK,boost){
  if(!trails.length)return;
  const bk=boost||0;
  const maxLen=10+spdK*44+bk*16;
  for(let ti=0;ti<trails.length;ti++){
    const tr=trails[ti],def=tr.def;
    const op=flying?clamp((0.40+spdK*0.42+bk*0.25)*def.op,0,0.96):0;
    tr.mat.uniforms.uOpacity.value=lerp(tr.mat.uniforms.uOpacity.value,op,Math.min(1,dt*9));
    tr.mat.uniforms.uPower.value=spdK+bk*0.5;
    if(tr.mat.uniforms.uOpacity.value<0.01&&!flying){tr.mesh.visible=false;continue;}
    tr.mesh.visible=true;
    const tip=player.getObjectByName(def.name);
    if(!tip)continue;
    tip.getWorldPosition(_tipV);
    const h=tr.hist;
    if(!flying)h.length=0;
    const tx=_tipV.x,ty=_tipV.y,tz=_tipV.z;
    pushTrailPoints(h,tx,ty,tz,maxLen);
    const n=Math.max(1,h.length-1);
    tr.mat.uniforms.uLen.value=n;
    const arr=tr.mesh.geometry.attributes.position.array;
    for(let i=0;i<TRAIL_N;i++){
      const p=h[Math.min(i,h.length-1)]||{x:tx,y:ty,z:tz};
      arr[i*3]=p.x;arr[i*3+1]=p.y-0.012*i;arr[i*3+2]=p.z;
    }
    tr.mesh.geometry.attributes.position.needsUpdate=true;
  }
}

/* ---- 획득 스파크 버스트 ---- */
const SPK=240,SPK_C1=new THREE.Color(0xfff3dd),SPK_C2=new THREE.Color(0xffd9a8),SPK_G1=new THREE.Color(0xffe08a),SPK_G2=new THREE.Color(0xffa31a);
function initSparks(){
  const pos=new Float32Array(SPK*3),col=new Float32Array(SPK*3),al=new Float32Array(SPK),sz=new Float32Array(SPK);
  for(let i=0;i<SPK;i++){pos[i*3+1]=-9999;}
  sparkGeo=new THREE.BufferGeometry();
  sparkGeo.setAttribute("position",new THREE.BufferAttribute(pos,3));
  sparkGeo.setAttribute("aColor",new THREE.BufferAttribute(col,3));
  sparkGeo.setAttribute("aAlpha",new THREE.BufferAttribute(al,1));
  sparkGeo.setAttribute("aSize",new THREE.BufferAttribute(sz,1));
  const mat=new THREE.ShaderMaterial({
    uniforms:{uH:{value:innerHeight*renderer.getPixelRatio()}},
    vertexShader:"attribute vec3 aColor; attribute float aAlpha; attribute float aSize; uniform float uH; varying vec3 vC; varying float vA; void main(){ vec4 mv=modelViewMatrix*vec4(position,1.0); gl_Position=projectionMatrix*mv; float s=aSize*uH*0.5*projectionMatrix[1][1]/max(0.1,-mv.z); gl_PointSize=clamp(s,1.0,44.0); vC=aColor; vA=aAlpha; }",
    fragmentShader:"varying vec3 vC; varying float vA; void main(){ vec2 d=gl_PointCoord-0.5; float r=length(d)*2.0; float a=pow(max(0.0,1.0-r),2.2); if(a*vA<0.01) discard; gl_FragColor=vec4(vC*a*vA,vA*a); }",
    transparent:true,depthWrite:false,blending:THREE.AdditiveBlending
  });
  sparkPts=new THREE.Points(sparkGeo,mat);sparkPts.frustumCulled=false;sparkPts.renderOrder=7;scene.add(sparkPts);
  sparkData=[];
  for(let i=0;i<SPK;i++)sparkData.push({life:0,max:1,vx:0,vy:0,vz:0});
}
function sparkBurst(x,y,z,n,c1,c2,spread){
  if(!sparkGeo)return;
  const pos=sparkGeo.attributes.position.array,col=sparkGeo.attributes.aColor.array,al=sparkGeo.attributes.aAlpha.array,sz=sparkGeo.attributes.aSize.array;
  let spawned=0;
  for(let i=0;i<SPK&&spawned<n;i++){
    const d=sparkData[i];if(d.life>0)continue;
    const th=Math.random()*Math.PI*2,ph=Math.acos(Math.random()*2-1),sp=(2.4+Math.random()*7.5)*(spread||1);
    d.vx=Math.sin(ph)*Math.cos(th)*sp;d.vy=Math.sin(ph)*Math.sin(th)*sp*0.8+1.4;d.vz=Math.cos(ph)*sp*0.9+2.5;
    d.max=d.life=0.34+Math.random()*0.46;
    pos[i*3]=x;pos[i*3+1]=y;pos[i*3+2]=z;
    const c=Math.random()<0.5?c1:c2;col[i*3]=c.r;col[i*3+1]=c.g;col[i*3+2]=c.b;
    al[i]=1;sz[i]=0.18+Math.random()*0.30;
    spawned++;
  }
  sparkAlive=1;
  sparkGeo.attributes.position.needsUpdate=true;sparkGeo.attributes.aColor.needsUpdate=true;
  sparkGeo.attributes.aAlpha.needsUpdate=true;sparkGeo.attributes.aSize.needsUpdate=true;
}
let sparkAlive=0;
function updateSparks(dt){
  if(!sparkGeo)return;
  let any=sparkAlive>0;
  const pos=sparkGeo.attributes.position.array,al=sparkGeo.attributes.aAlpha.array;
  if(!any)return;
  let alive=0;
  for(let i=0;i<SPK;i++){
    const d=sparkData[i];if(d.life<=0)continue;
    d.life-=dt;
    if(d.life<=0){al[i]=0;continue;}
    alive++;
    d.vx*=1-1.2*dt;d.vz*=1-1.2*dt;d.vy=d.vy*(1-1.2*dt)-4.5*dt;
    pos[i*3]+=d.vx*dt;pos[i*3+1]+=d.vy*dt;pos[i*3+2]+=d.vz*dt;
    al[i]=Math.pow(d.life/d.max,1.15);
  }
  sparkAlive=alive;
  sparkGeo.attributes.position.needsUpdate=true;sparkGeo.attributes.aAlpha.needsUpdate=true;
}

/* ---- InstancedMesh 로우폴리 전나무(눈 덮인 가지 + 어두운 송진색) ---- */
function makeFirGeo(){
  const pos=[],col=[];
  const resin=new THREE.Color(0x28381f),resinD=new THREE.Color(0x162114),snowCol=new THREE.Color(0x9aaaa8),trunkC=new THREE.Color(0x2a1c16);
  const push=(g,colorFn)=>{
    const ng=g.index?g.toNonIndexed():g;
    const p=ng.attributes.position;
    for(let i=0;i<p.count;i+=3){
      for(let k=0;k<3;k++){
        const x=p.getX(i+k),y=p.getY(i+k),z=p.getZ(i+k);
        pos.push(x,y,z);const c=colorFn(x,y,z);col.push(c.r,c.g,c.b);
      }
    }
  };
  const tr=new THREE.CylinderGeometry(0.15,0.22,1.2,5,1,false);tr.translate(0,0.55,0);
  push(tr,()=>trunkC);
  const tiers=[{b:0.85,h:2.4,r:1.32},{b:2.2,h:2.2,r:1.04},{b:3.35,h:2.1,r:0.72}];
  tiers.forEach((t,ti)=>{
    const g=new THREE.ConeGeometry(t.r,t.h,6,1,false);g.translate(0,t.b+t.h/2,0);g.rotateY(ti*0.55);
    push(g,(x,y,z)=>{
      const ty=clamp((y-t.b)/t.h,0,1);
      return resinD.clone().lerp(resin,0.30+0.70*ty).lerp(snowCol,Math.pow(ty,1.6)*0.55);
    });
  });
  const geo=new THREE.BufferGeometry();
  geo.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute("color",new THREE.Float32BufferAttribute(col,3));
  geo.computeVertexNormals();
  return geo;
}
function buildTrees(){
  const geo=makeFirGeo();
  const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.92,metalness:0.0,flatShading:true});
  const N=1050;
  const inst=new THREE.InstancedMesh(geo,mat,N);
  const rnd=mulberry(77003),dummy=new THREE.Object3D();
  let k=0;
  for(let i=0;i<N;i++){
    const z=-30+rnd()*(GOAL+280);
    const side=rnd()<0.5?-1:1;
    const hf=0.075+Math.pow(rnd(),1.3)*0.40;
    const h=hf*48-6;
    const x=wallNodeX(z,hf,side)-side*(0.7+rnd()*1.2);
    dummy.position.set(x,h-0.4,z);
    dummy.rotation.set(0,rnd()*Math.PI*2,0);
    const s=0.55+Math.pow(rnd(),1.5)*1.15;
    dummy.scale.set(s,s*(0.9+rnd()*0.4),s);
    dummy.updateMatrix();inst.setMatrixAt(k++,dummy.matrix);
  }
  inst.count=k;inst.instanceMatrix.needsUpdate=true;inst.frustumCulled=false;
  scene.add(inst);
  return inst;
}

/* ---- 방사형 스피드 라인 (카메라 자식 — 링 통과·급강하 순간 화면 가장자리를 스치는 바람줄) ---- */
function buildRadialLines(){
  const NL=28;
  const pos=new Float32Array(NL*6);
  const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.BufferAttribute(pos,3));
  const m=new THREE.LineBasicMaterial({color:0xfff0d2,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,depthTest:false,fog:false,toneMapped:false});
  const ls=new THREE.LineSegments(g,m);ls.frustumCulled=false;ls.renderOrder=9;ls.visible=false;
  camera.add(ls);scene.add(camera);
  const ang=[],ph=[],sp=[];
  for(let i=0;i<NL;i++){ang.push((i/NL)*Math.PI*2+Math.random()*0.18);ph.push(Math.random());sp.push(0.8+Math.random()*1.4);}
  radialLines={ls,geo:g,mat:m,NL,ang,ph,sp};
}
function updateRadialLines(dt,t,intensity){
  if(!radialLines)return;
  const R=radialLines;const on=intensity>0.03;
  R.ls.visible=on;if(!on){R.mat.opacity=0;return;}
  R.mat.opacity=clamp(intensity*0.88,0,0.92);
  const d=3.0,halfH=Math.tan(camera.fov*Math.PI/360)*d,halfW=halfH*camera.aspect;
  const arr=R.geo.attributes.position.array;
  for(let i=0;i<R.NL;i++){
    let p=R.ph[i]+dt*R.sp[i]*(1.6+intensity*1.6);p=p%1;R.ph[i]=p;
    const f=0.58+p*0.95;
    const len=0.10+0.30*p+0.12*intensity;
    const a=R.ang[i]+Math.sin(t*9+i)*0.012;
    const ca=Math.cos(a),sa=Math.sin(a);
    arr[i*6]=ca*halfW*f;arr[i*6+1]=sa*halfH*f;arr[i*6+2]=-d;
    arr[i*6+3]=ca*halfW*(f+len*1.6);arr[i*6+4]=sa*halfH*(f+len*1.6);arr[i*6+5]=-d;
  }
  R.geo.attributes.position.needsUpdate=true;
}

function initGL(){
  renderer=new THREE.WebGLRenderer({canvas:$("gl"),antialias:true,powerPreference:"high-performance"});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.02;
  scene=new THREE.Scene();
  scene.background=new THREE.Color(0x4a3a5c);
  scene.fog=new THREE.FogExp2(0x5c4a66,0.0026);
  camera=new THREE.PerspectiveCamera(64,innerWidth/innerHeight,0.1,1100);
  buildTextures();buildMaterials();
  buildSky();
  // 골든아워 조명: 협곡 끝 따뜻한 오렌지-골드 역광 + 좌상단 차가운 블루-퍼플 필 + 헤미 + 우측 노을 바운스
  sunLight=new THREE.DirectionalLight(0xffa257,2.3);
  sunLight.position.set(40,70,470);scene.add(sunLight);scene.add(sunLight.target);
  rimLight=new THREE.DirectionalLight(0x8ea6ff,0.62);
  rimLight.position.set(-120,110,-160);scene.add(rimLight);scene.add(rimLight.target);
  hemiLight=new THREE.HemisphereLight(0x7c82d6,0x2c2340,0.68);scene.add(hemiLight);
  warmFill=new THREE.DirectionalLight(0xff8a4a,0.5);
  warmFill.position.set(200,10,140);scene.add(warmFill);scene.add(warmFill.target);
  wallGroup=new THREE.Group();scene.add(wallGroup);
  rebuildWalls(-SEG_LEN);
  buildTrees();
  player=buildPlayer();scene.add(player);
  // 눈 입자: 둥근 소프트 글로우 눈송이 (셰이더 — 가까워도 거대한 사각형이 되지 않게 크기 상한)
  const N=1100;snowPos=new Float32Array(N*3);const sSize=new Float32Array(N);
  for(let i=0;i<N;i++){snowPos[i*3]=(Math.random()-0.5)*95;snowPos[i*3+1]=Math.random()*48-2;snowPos[i*3+2]=Math.random()*230-30;sSize[i]=0.22+Math.random()*0.60;}
  const sg=new THREE.BufferGeometry();sg.setAttribute("position",new THREE.BufferAttribute(snowPos,3));sg.setAttribute("aSize",new THREE.BufferAttribute(sSize,1));
  snow=new THREE.Points(sg,new THREE.ShaderMaterial({
    uniforms:{uH:{value:innerHeight*renderer.getPixelRatio()}},
    vertexShader:"attribute float aSize; uniform float uH; varying float vA; void main(){ vec4 mv=modelViewMatrix*vec4(position,1.0); float dist=max(0.001,-mv.z); gl_Position=projectionMatrix*mv; float s=aSize*uH*0.5*projectionMatrix[1][1]/dist; gl_PointSize=clamp(s,1.4,20.0*"+renderer.getPixelRatio()+".0); vA=smoothstep(0.4,3.2,dist)*(1.0-smoothstep(120.0,220.0,dist)); }",
    fragmentShader:"varying float vA; void main(){ vec2 d=gl_PointCoord-0.5; float r=length(d)*2.0; float a=pow(max(0.0,1.0-r),2.4)*vA*0.92; if(a<0.006) discard; gl_FragColor=vec4(1.0,0.95,0.87,a); }",
    transparent:true,depthWrite:false
  }));
  snow.frustumCulled=false;scene.add(snow);
  // 바람 줄기(월드 스피드라인)
  const ln=110,lp=new Float32Array(ln*6);
  for(let i=0;i<ln;i++){
    const x=(Math.random()-0.5)*52,y=Math.random()*34+2,z=Math.random()*160;
    lp.set([x,y,z,x,y,z+3.5],i*6);
  }
  const lg=new THREE.BufferGeometry();lg.setAttribute("position",new THREE.BufferAttribute(lp,3));
  speedLines=new THREE.LineSegments(lg,new THREE.LineBasicMaterial({color:0xfff0d8,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}));
  speedLines.frustumCulled=false;scene.add(speedLines);
  buildRadialLines();
  trails=TRAIL_DEFS.map(d=>makeTrail(d));
  initSparks();
  buildCourse(S.seed);
  resize();addEventListener("resize",resize);
  requestAnimationFrame(loop);
}
function rebuildWalls(baseZ){
  if(!wallGroup)return;
  while(wallGroup.children.length){const s=wallGroup.children.pop();disposeSegment(s);}
  for(let i=0;i<SEG;i++)wallGroup.add(makeWallSegment(baseZ+i*SEG_LEN));
  worldBaseZ=baseZ;
}
function resize(){
  if(!renderer)return;
  renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
  const hpx=innerHeight*renderer.getPixelRatio();
  if(snow)snow.material.uniforms.uH.value=hpx;
  if(sparkPts)sparkPts.material.uniforms.uH.value=hpx;
  trails.forEach(t=>{if(t&&t.mat)t.mat.uniforms.uH.value=hpx;});
}

/* 코스: 링·금화·바위 첨탑 (시드 고정 = 전원 같은 코스) */
let courseItems=[];
function makeSpireGeo(radius,h,seed){
  const g=new THREE.CylinderGeometry(radius*0.03,radius,h,22,18,false);
  const p=g.attributes.position;
  // 뾰족 바위봉우리: 원뿔을 세로 능선·암석 덩어리·불규칙 깎임으로 변형 (가로 고리 없음)
  for(let i=0;i<p.count;i++){
    const yy=p.getY(i),ty=clamp((yy+h/2)/h,0,1);
    let x=p.getX(i),z=p.getZ(i);
    const ang=Math.atan2(z,x);
    const ca=Math.cos(ang),sa=Math.sin(ang);
    // 각도·높이에 따른 암석 덩어리(비주기 wfbm) + 세로 능선(각도 고주파·높이 저주파) + 잔돌기
    const n=wfbm(ca*2.3+seed*3.1+ty*0.6,sa*2.3+ty*1.9+seed*1.7,3,seed*13+3);
    const ridge=wfbm(ca*5.2+seed*0.9,sa*5.2+ty*0.45+seed*2.3,2,seed*17+9);
    const crag=wfbm(ca*8.5+seed*2.1,sa*8.5+ty*0.8+seed*0.4,2,seed*19+15);
    let rr=1+(n-0.5)*0.86*(1-ty*0.30)+(ridge-0.5)*0.48*(1-ty*0.42)+(crag-0.5)*0.26*(1-ty*0.55);
    // 꼭대기로 갈수록 불규칙하게 가늘어지는 뾰족 끝
    rr*=1-0.34*Math.pow(ty,2.2);
    x=x*rr;z=z*rr;
    // 약간 기운 자세(리닝)
    x+=Math.sin(ty*1.9+seed)*0.22*radius*ty;
    z+=Math.cos(ty*1.5+seed*1.3)*0.20*radius*ty;
    p.setX(i,x);p.setZ(i,z);
  }
  // uv: 암벽 텍스처를 원둘레 4회·높이 비례 반복
  const uv=g.attributes.uv;
  for(let i=0;i<uv.count;i++){uv.setXY(i,uv.getX(i)*4,uv.getY(i)*h/9);}
  g.computeVertexNormals();
  // 정점 색: 밝은 화강암 바위 + 윗부분 불규칙 눈 덮임 + 위를 향한 면의 적설
  const nrm=g.attributes.normal;
  const cols=new Float32Array(p.count*3);
  const rockA=new THREE.Color(0x8a8276),rockB=new THREE.Color(0xc9b6a0),snowC=new THREE.Color(0xfff2e2),deep=new THREE.Color(0x272244);
  for(let i=0;i<p.count;i++){
    const px=p.getX(i),py=p.getY(i),pz=p.getZ(i);
    const ty=clamp((py+h/2)/h,0,1);
    const ang=Math.atan2(pz,px);
    const ca=Math.cos(ang),sa=Math.sin(ang);
    const vn=wfbm(ca*2.1+seed+py*0.16,sa*2.1+seed*0.7+py*0.10,3,seed*7+11);
    const vst=wfbm(ca*4.6+seed*1.3,sa*4.6+py*0.12,2,seed*11+5);
    const rc=rockA.clone().lerp(rockB,clamp(vn*0.85+vst*0.30-0.05,0,1));
    const ny=nrm.getY(i);
    const lit=clamp(0.74+0.56*(nrm.getX(i)*0.45+ny*0.35+nrm.getZ(i)*0.55),0.50,1.30);
    rc.multiplyScalar(lit);
    // 윗부분 눈 덮임(불규칙 경계 + 세로로 흘러내리는 눈 자락) + 위를 향한 면의 적설
    const sn=wfbm(ca*2.6+seed*2+ty*0.8,sa*2.6+ty*0.5,2,seed*5+7);
    const tongue=wfbm(ca*6.1+seed*0.6,sa*6.1+ty*0.32,2,seed*9+19);
    const snowLine=0.46+(sn-0.5)*0.42-(tongue-0.5)*0.30;
    let snowK=smoothstep(snowLine-0.03,snowLine+0.12,ty);
    const shelf=clamp((ny-0.14)/0.5,0,1)*smoothstep(0.18,0.48,ty)*(0.35+0.65*sn);
    snowK=Math.max(snowK,shelf*0.92);
    const c=rc.lerp(snowC.clone().multiplyScalar(1.40+0.42*lit),clamp(snowK,0,1));
    c.lerp(deep,(1-smoothstep(0.0,0.3,ty))*0.42);
    cols[i*3]=c.r;cols[i*3+1]=c.g;cols[i*3+2]=c.b;
  }
  g.setAttribute("color",new THREE.BufferAttribute(cols,3));
  return g;
}
function buildFinishGate(){
  const g=new THREE.Group();
  const cz=GOAL,cx=canyonCenter(cz),half=canyonHalf(cz);
  const steel=new THREE.MeshStandardMaterial({color:0x263648,roughness:0.38,metalness:0.68,emissive:0x0a1622,emissiveIntensity:0.45});
  const orangeM=new THREE.MeshStandardMaterial({color:0xff7a1a,roughness:0.42,metalness:0.3,emissive:0x7c2d12,emissiveIntensity:0.85});
  const TH=38,baseY=-6;
  const legG=new THREE.BoxGeometry(0.3,TH,0.3),railX=new THREE.BoxGeometry(1.9,0.15,0.15),railZ=new THREE.BoxGeometry(0.15,0.15,1.9),brG=new THREE.BoxGeometry(0.13,Math.hypot(1.9,5.4),0.13);
  [-1,1].forEach(s=>{
    const tx=cx+s*(half-1.7);
    [[-0.9,-0.9],[0.9,-0.9],[-0.9,0.9],[0.9,0.9]].forEach(([ox,oz])=>{
      const leg=new THREE.Mesh(legG,steel);leg.position.set(tx+ox,baseY+TH/2,cz+oz);g.add(leg);
    });
    for(let y=baseY;y<=baseY+TH-2;y+=5.4){
      [-0.9,0.9].forEach(oz=>{const r=new THREE.Mesh(railX,steel);r.position.set(tx,y,cz+oz);g.add(r);});
      [-0.9,0.9].forEach(ox=>{const r=new THREE.Mesh(railZ,steel);r.position.set(tx+ox,y,cz);g.add(r);});
      [-0.9,0.9].forEach(oz=>{
        const br=new THREE.Mesh(brG,orangeM);br.position.set(tx,y+2.7,cz+oz);
        br.rotation.z=(Math.round((y-baseY)/5.4)%2===0?1:-1)*Math.atan2(1.9,5.4);g.add(br);
      });
    }
    // 꼭대기 비콘(발광 + 글로우 스프라이트 + 포인트 라이트)
    const beacon=new THREE.Mesh(new THREE.CylinderGeometry(0.55,0.72,1.3,12),new THREE.MeshStandardMaterial({color:0xffd27a,emissive:0xff9a2e,emissiveIntensity:2.6,roughness:0.3}));
    beacon.position.set(tx,baseY+TH+0.6,cz);g.add(beacon);
    const bs=new THREE.Sprite(new THREE.SpriteMaterial({map:TEX.glow,color:0xffb347,transparent:true,opacity:0.95,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}));
    bs.position.set(tx,baseY+TH+0.9,cz);bs.scale.set(18,18,1);bs.userData.beacon=1;g.add(bs);
    const pl=new THREE.PointLight(0xffa64d,2.4,80,1.6);pl.position.set(tx,baseY+TH+1,cz);g.add(pl);
  });
  // 아치형 트러스
  const arch=new THREE.Mesh(new THREE.TorusGeometry(half-1.7,0.55,8,52,Math.PI),steel);
  arch.position.set(cx,29.5,cz);arch.scale.y=0.30;g.add(arch);
  const arch2=new THREE.Mesh(new THREE.TorusGeometry(half-1.7,0.22,6,52,Math.PI),orangeM);
  arch2.position.set(cx,30.5,cz);arch2.scale.y=0.30;g.add(arch2);
  // 배너 (앞뒤 모두 읽히게)
  const bMat=new THREE.MeshStandardMaterial({map:TEX.banner,emissive:0xffffff,emissiveMap:TEX.banner,emissiveIntensity:0.55,roughness:0.55,metalness:0.1});
  const bSide=new THREE.MeshStandardMaterial({color:0xd96a08,roughness:0.5,metalness:0.3,emissive:0x5a2200,emissiveIntensity:0.6});
  const bw=(half-1.7)*2*0.86;
  const banner=new THREE.Mesh(new THREE.BoxGeometry(bw,4.6,0.4),[bSide,bSide,bSide,bSide,bMat,bMat]);
  banner.position.set(cx,28.4,cz);g.add(banner);
  // 바닥 결승선 체커
  const line=new THREE.Mesh(new THREE.PlaneGeometry((half-1.7)*2,3.2),new THREE.MeshStandardMaterial({map:TEX.checker,roughness:0.6,emissive:0x202428,emissiveIntensity:0.4}));
  line.rotation.x=-Math.PI/2;line.position.set(cx,-5.45,cz);g.add(line);
  return g;
}
function buildCourse(seed){
  ringMeshes.forEach(m=>scene.remove(m));coinMeshes.forEach(m=>scene.remove(m));spireMeshes.forEach(m=>scene.remove(m));
  if(finishGate)scene.remove(finishGate);
  ringMeshes=[];coinMeshes=[];spireMeshes=[];courseItems=[];
  const rnd=mulberry(seed*7919+13);
  const rockMat=MAT.rock;
  // 통과 링 — 불타는 황금 링: 골드 코어 + 오렌지 발광 + Additive 헤일로 + 회전 빛줄기
  for(let z=90;z<GOAL-40;z+=62+rnd()*36){
    const cx=canyonCenter(z)+(rnd()-0.5)*canyonHalf(z)*0.9;
    const cy=7+rnd()*17;
    const outerMat=new THREE.MeshStandardMaterial({color:0xffd76a,emissive:0xff8c1a,emissiveIntensity:2.1,roughness:0.26,metalness:0.7});
    const ring=new THREE.Mesh(new THREE.TorusGeometry(3.4,0.30,16,56),outerMat);
    ring.position.set(cx,cy,z);
    const innerMat=new THREE.MeshStandardMaterial({color:0xfff3b0,emissive:0xffd166,emissiveIntensity:2.8,roughness:0.2,metalness:0.5});
    const inner=new THREE.Mesh(new THREE.TorusGeometry(3.4,0.13,10,56),innerMat);inner.position.z=0.02;ring.add(inner);
    const halo=new THREE.Sprite(new THREE.SpriteMaterial({map:TEX.glow,color:0xff9a1f,transparent:true,opacity:0.42,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}));
    halo.scale.set(12.5,12.5,1);halo.renderOrder=4;ring.add(halo);
    const flare=new THREE.Sprite(new THREE.SpriteMaterial({map:TEX.ringFlare,color:0xffd27a,transparent:true,opacity:0.85,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}));
    flare.scale.set(10.5,10.5,1);flare.renderOrder=5;ring.add(flare);
    const flare2=new THREE.Sprite(new THREE.SpriteMaterial({map:TEX.ringFlare,color:0xff9a2e,transparent:true,opacity:0.4,blending:THREE.AdditiveBlending,depthWrite:false,fog:false,rotation:0.6}));
    flare2.scale.set(14,14,1);flare2.renderOrder=4;ring.add(flare2);
    ring.userData={glow:halo,flare,flare2,inner,innerMat,outerMat,done:false};
    scene.add(ring);ringMeshes.push(ring);
    courseItems.push({type:"ring",x:cx,y:cy,z:z,mesh:ring,done:false});
  }
  const coinFaceMat=new THREE.MeshStandardMaterial({map:TEX.coinFace,metalness:0.92,roughness:0.16,emissive:0xc97a10,emissiveIntensity:0.85});
  const coinEdgeMat=new THREE.MeshStandardMaterial({map:TEX.coinEdge,metalness:0.94,roughness:0.2,emissive:0x9a5c08,emissiveIntensity:0.7});
  const coinGeo=new THREE.CylinderGeometry(1.05,1.05,0.22,32);coinGeo.rotateX(Math.PI/2);
  for(let z=60;z<GOAL-20;z+=34+rnd()*30){
    const side=rnd()<0.5?-1:1;
    const cx=canyonCenter(z)+side*(canyonHalf(z)-2.2-rnd()*2);
    const cy=5+rnd()*20;
    const coin=new THREE.Mesh(coinGeo,[coinEdgeMat,coinFaceMat,coinFaceMat]);
    coin.position.set(cx,cy,z);
    const aura=new THREE.Sprite(new THREE.SpriteMaterial({map:TEX.glow,color:0xffb030,transparent:true,opacity:0.5,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}));
    aura.scale.set(3.6,3.6,1);aura.renderOrder=4;coin.add(aura);
    const glint=new THREE.Sprite(new THREE.SpriteMaterial({map:TEX.star,color:0xfff3c4,transparent:true,opacity:0.8,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}));
    glint.position.set(0.45,0.45,0.35);glint.scale.set(1.1,1.1,1);glint.renderOrder=5;coin.add(glint);
    coin.userData={glint,aura};
    scene.add(coin);coinMeshes.push(coin);
    courseItems.push({type:"coin",x:cx,y:cy,z:z,mesh:coin,done:false});
  }
  for(let z=130;z<GOAL-60;z+=85+rnd()*55){
    const cx=canyonCenter(z)+(rnd()-0.5)*canyonHalf(z)*1.1;
    const h=10+rnd()*16;
    const rad=2.6+rnd()*1.6;
    const geo=makeSpireGeo(rad,h,Math.floor(z));
    const sp=new THREE.Mesh(geo,rockMat);
    sp.position.set(cx,h/2-4,z);scene.add(sp);spireMeshes.push(sp);
    courseItems.push({type:"spire",x:cx,y:h-4,z:z,mesh:sp,done:false});
  }
  finishGate=buildFinishGate();
  scene.add(finishGate);
}

/* ================= 게임 진행 ================= */
function show(view){
  ["v-entry","v-lobby","v-practice","v-result"].forEach(id=>$(id).classList.toggle("on",id===view));
  document.body.classList.toggle("playing",!view);
}
function pop(txt,color){
  const p=$("pop");p.textContent=txt;p.style.color=color||"#fff";p.classList.add("on");
  clearTimeout(pop._t);pop._t=setTimeout(()=>p.classList.remove("on"),850);
}
function resetRun(){
  S.dist=0;S.x=canyonCenter(0);S.y=15;S.vx=0;S.vy=0;S.speed=0;S.elapsed=0;
  S.finished=false;S.finishMs=0;S.rings=0;S.coins=0;S.hits=0;S.score=0;S.hitCd=0;S.shake=0;S.boost=0;
  courseItems.forEach(it=>{it.done=false;if(it.mesh){it.mesh.visible=true;it.mesh.scale.set(1,1,1);}
    if(it.type==="ring"){const u=it.mesh.userData;if(u&&u.outerMat){u.outerMat.emissive.setHex(0xff8c1a);u.innerMat.emissive.setHex(0xffd166);u.outerMat.emissiveIntensity=2.1;u.done=false;}if(u&&u.flare){u.flare.material.opacity=0.85;u.flare2.material.opacity=0.4;}}});
  // 미리보기 활강으로 월드가 멀리 이동했으면 출발 지점(-50m)부터 다시 세운다
  if(typeof rebuildWalls==="function"&&(0<worldBaseZ+20||0>worldBaseZ+SEG*SEG_LEN-260))rebuildWalls(-SEG_LEN);
}

function startCountdown(startAt){
  S.mode="count";show("");$("hud").classList.add("on");$("touchbtns").classList.add("on");
  if(S.room)$("rankbar").classList.add("on");
  resetRun();startMusic();
  const cd=$("cd");cd.classList.add("on");
  let lastN=99;
  const tick=()=>{
    if(S.mode!=="count"){cd.classList.remove("on");return;}
    const remain=startAt-Date.now();
    if(remain<=0){cd.textContent="GO!";sfx("go");S.mode="race";S.startedAt=performance.now();
      setTimeout(()=>cd.classList.remove("on"),650);return;}
    const n=Math.ceil(remain/1000);
    if(n!==lastN){lastN=n;cd.textContent=n;sfx("count");}
    requestAnimationFrame(tick);
  };
  tick();
}
function endRun(reason){
  if(S.mode!=="race")return;
  S.mode="result";
  $("hud").classList.remove("on");$("touchbtns").classList.remove("on");$("rankbar").classList.remove("on");
  if(reason==="finish"){S.finished=true;S.finishMs=Math.round(S.elapsed*1000);sfx("finish");}
  writeMe({score:S.score,dist:Math.round(S.dist),rings:S.rings,coins:S.coins,hits:S.hits,finished:S.finished,finishMs:S.finishMs,done:true});
  show("v-result");renderResult();
}
function sortedPlayers(){
  let list;
  if(S.room&&Object.keys(S.players).length){
    list=Object.entries(S.players).map(([uid,p])=>Object.assign({uid},p));
    if(!list.some(p=>p.uid===S.uid))list.push({uid:S.uid,name:S.name,score:S.score,dist:Math.round(S.dist),rings:S.rings,coins:S.coins,hits:S.hits,finished:S.finished,finishMs:S.finishMs});
  }else{
    list=[{uid:S.uid,name:S.name||"나",score:S.score,dist:Math.round(S.dist),rings:S.rings,coins:S.coins,hits:S.hits,finished:S.finished,finishMs:S.finishMs}];
  }
  list.sort((a,b)=>{
    if((b.score||0)!==(a.score||0))return (b.score||0)-(a.score||0);
    if((b.dist||0)!==(a.dist||0))return (b.dist||0)-(a.dist||0);
    const fa=a.finishMs||1e12,fb=b.finishMs||1e12;return fa-fb;
  });
  return list;
}
function detail(p){return "링 "+(p.rings||0)+" · 금화 "+(p.coins||0)+" · 충돌 "+(p.hits||0);}
function renderResult(){
  const list=sortedPlayers();
  const myIdx=list.findIndex(p=>p.uid===S.uid);
  $("resultKicker").textContent=S.finished?"완주!":"경기 종료";
  $("resultTitle").textContent=(myIdx>=0?(myIdx+1)+"등 · ":"")+S.score.toFixed(1)+"점";
  $("resultSub").textContent=(S.finished?("1,000m 완주 "+(S.finishMs/1000).toFixed(1)+"초"):("거리 "+Math.round(S.dist)+"m"))+" · "+detail(S)+" · 총 "+list.length+"명";
  $("rankBody").innerHTML=list.map((p,i)=>
    "<tr"+(p.uid===S.uid?' class="me"':"")+"><td>"+(i+1)+"</td><td>"+escapeHtml(p.name||"익명")+(p.finished?" 🏁":"")+"</td><td>"+Number(p.score||0).toFixed(1)+"</td><td>"+Math.round(p.dist||0)+"m</td><td>"+detail(p)+"</td></tr>"
  ).join("");
}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function showAward(bottom){
  const list=sortedPlayers();
  const box=$("awardBox");
  let picks,title;
  if(!bottom){picks=list.slice(0,3).map((p,i)=>({rank:i+1,p}));title="🏆 최종 1~3등";}
  else{picks=list.slice(-3).map((p,i)=>({rank:list.length-Math.min(3,list.length)+i+1,p})).reverse();title="뒤에서 1~3등";}
  const overlap=list.length<6?"<div style='font-size:12px;color:var(--muted)'>참가자 "+list.length+"명이라 순위가 겹칠 수 있어요</div>":"";
  box.innerHTML="<h3>"+title+"</h3>"+picks.map(({rank,p},i)=>
    "<div class='line'>"+(bottom?("뒤에서 "+(i+1)+"등 · 전체 "+rank+"등"):(rank+"등"))+" <b>"+escapeHtml(p.name||"익명")+"</b> "+Number(p.score||0).toFixed(1)+"점 <span style='font-size:12px;color:var(--muted)'>"+detail(p)+"</span></div>"
  ).join("")+overlap;
  box.classList.add("on");
}
$("topBtn").addEventListener("click",()=>showAward(false));
$("bottomBtn").addEventListener("click",()=>showAward(true));

/* ================= 로비 ================= */
function renderLobby(){
  if(S.mode!=="lobby")return;
  const list=Object.values(S.players).filter(p=>p&&!p.host); // 진행자 항목은 참가자 수·명단에서 제외
  $("roomCode").textContent=S.room||"----";
  $("playerCount").textContent="참가자 "+list.length+"명 / 최대 96명";
  $("playerList").innerHTML=list.length?list.map(p=>"<span>"+escapeHtml(p.name||"익명")+"</span>").join(""):"<span style='opacity:.65'>아직 입장한 참가자가 없어요</span>";
  $("lobbyKicker").textContent=S.isHost?"진행자 대기실":"참가자 대기실";
  $("lobbyTitle").textContent=S.isHost?"대기실이 열렸습니다":"출발 대기 중…";
  $("lobbySub").textContent=S.isHost?"참가자에게 QR을 보여 주세요. 3·2·1 출발! 을 누르면 전원 동시 출발합니다.":"";
  $("waitBanner").hidden=S.isHost;
  $("roomCodeBox").style.display=S.isHost?"block":"none";
  $("hostSettings").style.display=S.isHost?"block":"none";
  $("startBtn").style.display=S.isHost?"block":"none";
  $("clearLobbyBtn").style.display=S.isHost?"block":"none";
  $("leaveBtn").style.display=S.isHost?"none":"block";
  $("hostQrBox").hidden=!S.isHost;
  if(S.isHost)renderHostQR();
  syncSeg($("speedSeg"),S.speedLevel);syncSeg($("timeSeg"),S.timeLimit);
  $("settingNote").textContent="적용 설정: 속도 "+S.speedLevel+"단계(최고 "+SPEED_LEVELS[S.speedLevel]+"km/h) · 제한시간 "+(S.timeLimit===90?"1분 30초":S.timeLimit===60?"1분":S.timeLimit+"초")+(S.isHost?" — 바꾸면 전원에게 동일 적용됩니다.":"");
}
function syncSeg(seg,val){seg.querySelectorAll("button").forEach(b=>b.classList.toggle("on",Number(b.dataset.v)===Number(val)));}
/* 진행자 대기실 QR — 참가자 입장 주소는 https://jylab.pages.dev/wingsuit-canyon/?room=XXXX */
function hostJoinUrl(code){return "https://jylab.pages.dev/wingsuit-canyon/?room="+encodeURIComponent(code||"");}
let qrDrawnCode="";
function ensureQR(cb){
  if(typeof qrcode==="function"){cb();return;}
  if(ensureQR._loading){ensureQR._cbs.push(cb);return;}
  ensureQR._loading=true;ensureQR._cbs=[cb];
  const s=document.createElement("script");s.src="qr.js?v=20270102hq2";
  s.onload=()=>{const cbs=ensureQR._cbs||[];ensureQR._cbs=[];ensureQR._loading=false;cbs.forEach(f=>{try{f();}catch(e){}});};
  s.onerror=()=>{ensureQR._cbs=[];ensureQR._loading=false;};
  document.head.appendChild(s);
}
function renderHostQR(){
  const code=S.room||"";if(!code)return;
  const url=hostJoinUrl(code);
  const urlEl=$("hostQrUrl");if(urlEl)urlEl.textContent=url.replace(/^https?:\/\//,"");
  if(qrDrawnCode===code)return;
  ensureQR(()=>{
    if(typeof qrcode!=="function")return;
    const cv=$("hostQr");if(!cv)return;
    const ctx=cv.getContext("2d"),size=cv.width;
    ctx.fillStyle="#FFFFFF";ctx.fillRect(0,0,size,size);
    try{
      const q=qrcode(0,"M");q.addData(url);q.make();
      const n=q.getModuleCount(),quiet=4,total=n+quiet*2,cell=Math.floor(size/total),off=Math.floor((size-cell*total)/2);
      ctx.fillStyle="#0B1725";
      for(let r=0;r<n;r++)for(let c=0;c<n;c++)if(q.isDark(r,c))ctx.fillRect(off+(c+quiet)*cell,off+(r+quiet)*cell,cell,cell);
      qrDrawnCode=code;
    }catch(e){}
  });
}
function startPractice(){
  if(!getName())return;
  initAudio();startMusic();S.mode="practice";show("v-practice");
}
function gotoLobby(msg){
  S.mode="lobby";show("v-lobby");$("hud").classList.remove("on");$("touchbtns").classList.remove("on");$("rankbar").classList.remove("on");
  renderLobby();if(msg)toast(msg);
}
function getName(){
  const n=$("nameIn").value.trim();
  if(!n){toast("닉네임을 입력해 주세요");$("nameIn").focus();return null;}
  S.name=n;try{localStorage.setItem("wc_name",n);}catch(e){}
  return n;
}
/* 진행자 자동 입장 — 고정 방 JY96(또는 ?room=)의 대기실을 클릭 0회로 바로 연다.
   이미 대기 중인 참가자는 절대 날리지 않고 그대로 유지하며, 이전 경기 상태(race/done/count)만 wait로 되돌린다. */
async function hostAutoJoin(){
  if(!FB.ok){toast("실시간 연결이 안 돼 대기실을 열 수 없어요. 잠시 후 새로고침해 주세요");return;}
  const code=qRoom||FIXED_ROOM;
  let nm="진행자";try{nm=localStorage.getItem("wc_name")||"진행자";}catch(e){}
  S.name=nm||"진행자";
  S.isHost=true;S.room=code;S.joined=false;S.seenInRoom=false;
  bindRoom(code);
  const roomRef=FB.db.ref("rooms/wingsuit-canyon/"+code);
  let snap=null;try{snap=await roomRef.once("value");}catch(e){}
  const room=(snap&&snap.val())||{};
  const pm=room.meta||{};
  const players=room.players||{};
  const meta={
    state:"wait",
    round:pm.round||1,
    speedLevel:pm.speedLevel||S.speedLevel,
    timeLimit:pm.timeLimit||S.timeLimit,
    seed:pm.seed||Math.floor(Math.random()*1e6),
    hostUid:S.uid,
    createdAt:pm.createdAt||Date.now(),
    startAt:null
  };
  // 주의: update()에 객체를 넣으면 그 경로 전체가 교체되므로 반드시 uid별 경로 문자열로 써서 참가자 항목을 보존한다
  const patch={meta:meta};
  // 이전에 열려 있던 옛 진행자 항목만 정리하고, 참가자 항목은 하나도 건드리지 않는다
  Object.keys(players).forEach(uid=>{if(uid!==S.uid&&players[uid]&&players[uid].host)patch["players/"+uid]=null;});
  patch["players/"+S.uid]={name:S.name,score:0,dist:0,joinedAt:Date.now(),host:true};
  try{await roomRef.update(patch);}catch(e){}
  gotoLobby("진행자 대기실 연결 완료 — 참가자 QR을 띄우세요");
}
async function createRoom(){return hostAutoJoin();}
async function clearLobby(){
  if(!S.isHost||!FB.ok)return;
  const players=S.players||{};
  const n=Object.keys(players).filter(uid=>uid!==S.uid&&players[uid]&&!players[uid].host).length;
  try{
    await FB.players.set({[S.uid]:{name:S.name,score:0,dist:0,joinedAt:Date.now(),host:true}});
    await FB.meta.update({state:"wait",round:((S.meta&&S.meta.round)||1)+1,seed:Math.floor(Math.random()*1e6),startAt:null});
  }catch(e){}
  toast("대기실을 비웠습니다 ("+n+"명) — 새 참가자를 기다립니다");
}
async function joinRoom(codeOverride){
  if(!getName())return;
  initAudio();startMusic();
  const code=(codeOverride||JOIN_ROOM).trim().toUpperCase().replace(/[^A-Z0-9]/g,"");
  if(code.length<4){toast("대기실 주소를 확인해 주세요");return;}
  if(!FB.ok){toast("실시간 연결이 안 돼 입장할 수 없어요");return;}
  const roomRef=FB.db.ref("rooms/wingsuit-canyon/"+code);
  const snap=await roomRef.once("value");
  let room=snap.val();
  if(!room||!room.meta){
    // 진행자가 아직 화면을 열지 않았어도 참가자가 먼저 와서 대기할 수 있게 기본 대기실을 만들어 둔다
    try{await roomRef.child("meta").update({state:"wait",round:1,speedLevel:S.speedLevel,timeLimit:S.timeLimit,seed:Math.floor(Math.random()*1e6),hostUid:null,createdAt:Date.now()});}catch(e){}
    room=room||{};room.meta=room.meta||{state:"wait"};room.players=room.players||{};
  }
  const count=room.players?Object.keys(room.players).filter(uid=>room.players[uid]&&!room.players[uid].host).length:0;
  const already=room.players&&room.players[S.uid];
  if(count>=MAX_PLAYERS&&!already){toast("방이 가득 찼습니다. 한 방에는 최대 96명까지 들어갈 수 있어요");return;}
  S.isHost=false;S.room=code;S.joined=false;S.seenInRoom=false;bindRoom(code);
  await FB.players.child(S.uid).set({name:S.name,score:0,dist:0,joinedAt:Date.now()});
  S.joined=true;
  gotoLobby("입장 완료 — 진행자가 시작하면 동시 출발합니다");
}
$("hostCreateBtn").addEventListener("click",createRoom);
$("joinMainBtn").addEventListener("click",()=>joinRoom(JOIN_ROOM));
$("clearLobbyBtn").addEventListener("click",clearLobby);
$("practiceLink").addEventListener("click",startPractice);
$("pBackBtn").addEventListener("click",()=>{S.mode="entry";show("v-entry");});
$("pStartBtn").addEventListener("click",()=>{
  S.room="";S.seed=Math.floor(Math.random()*1e6);buildCourse(S.seed);
  startCountdown(Date.now()+3000);
});
$("startBtn").addEventListener("click",async()=>{
  if(!S.isHost||!FB.ok)return;
  initAudio();startMusic();
  const seed=Math.floor(Math.random()*1e6);
  // 참가자 기록 초기화
  const updates={};
  Object.keys(S.players).forEach(uid=>{updates[uid+"/score"]=0;updates[uid+"/dist"]=0;updates[uid+"/rings"]=0;updates[uid+"/coins"]=0;updates[uid+"/hits"]=0;updates[uid+"/finished"]=false;updates[uid+"/finishMs"]=0;updates[uid+"/done"]=false;});
  try{await FB.players.update(updates);}catch(e){}
  await FB.meta.update({state:"count",seed:seed,startAt:Date.now()+3500,speedLevel:S.speedLevel,timeLimit:S.timeLimit});
});
$("leaveBtn").addEventListener("click",async()=>{
  if(FB.ok&&FB.players){try{await FB.players.child(S.uid).remove();}catch(e){}}
  S.joined=false;S.seenInRoom=false;S.room="";S.isHost=false;S.mode="entry";show("v-entry");
});
$("againBtn").addEventListener("click",async()=>{
  $("awardBox").classList.remove("on");
  if(S.room){
    if(S.isHost&&FB.ok){try{await FB.meta.update({state:"wait"});}catch(e){}}
    gotoLobby();
  }else{
    S.seed=Math.floor(Math.random()*1e6);buildCourse(S.seed);
    startCountdown(Date.now()+3000);
  }
});
$("homeBtn").addEventListener("click",()=>{
  if(S.isHost){if(FB.ok)FB.meta.update({state:"wait"});gotoLobby();return;}
  S.mode="entry";show("v-entry");
});
function segWire(seg,fn){seg.querySelectorAll("button").forEach(b=>b.addEventListener("click",()=>{fn(Number(b.dataset.v));syncSeg(seg,b.dataset.v);}));}
segWire($("speedSeg"),v=>{S.speedLevel=v;if(S.isHost&&FB.ok)FB.meta.update({speedLevel:v});renderLobby();});
segWire($("timeSeg"),v=>{S.timeLimit=v;if(S.isHost&&FB.ok)FB.meta.update({timeLimit:v});renderLobby();});
segWire($("pSpeedSeg"),v=>{S.speedLevel=v;});
segWire($("pTimeSeg"),v=>{S.timeLimit=v;});

/* ================= 입력 ================= */
addEventListener("keydown",e=>{S.keys[e.key.toLowerCase()]=true;if(["arrowup","arrowdown","arrowleft","arrowright"," "].includes(e.key.toLowerCase()))e.preventDefault();});
addEventListener("keyup",e=>{S.keys[e.key.toLowerCase()]=false;});
const gl=$("gl");
gl.addEventListener("pointerdown",e=>{S.drag={x:e.clientX,y:e.clientY};});
addEventListener("pointermove",e=>{if(S.drag){S.drag.dx=(e.clientX-S.drag.x)/70;S.drag.dy=(e.clientY-S.drag.y)/70;}});
addEventListener("pointerup",()=>{S.drag=null;});
[["tL","l"],["tR","r"],["tU","u"],["tD","d"]].forEach(([id,k])=>{
  const b=$(id);
  b.addEventListener("pointerdown",e=>{e.preventDefault();S.btn[k]=true;});
  ["pointerup","pointerleave","pointercancel"].forEach(ev=>b.addEventListener(ev,()=>{S.btn[k]=false;}));
});
function inputVec(){
  let x=0,y=0;
  if(S.tiltOn){x+=S.tiltX;y+=S.tiltY;}
  if(S.drag){x+=clamp(S.drag.dx||0,-1,1);y+=clamp(S.drag.dy||0,-1,1);}
  if(S.keys["arrowleft"]||S.keys["a"]||S.btn.l)x-=1;
  if(S.keys["arrowright"]||S.keys["d"]||S.btn.r)x+=1;
  if(S.keys["arrowup"]||S.keys["w"]||S.btn.u)y-=1;
  if(S.keys["arrowdown"]||S.keys["s"]||S.btn.d)y+=1;
  return{x:clamp(x,-1,1),y:clamp(y,-1,1)};
}

/* ================= 메인 루프 ================= */
let lastT=performance.now(),camX=0,camY=20,camRoll=0;
let prevZ=46,worldBaseZ=-SEG_LEN,diveK=0;
function updateRankBar(){
  if(S.mode!=="race"||!S.room)return;
  const list=sortedPlayers();
  const my=list.findIndex(p=>p.uid===S.uid);
  const top=list.slice(0,5);
  $("rankbar").innerHTML="<div style='font-weight:900;color:var(--ice)'>실시간 순위 · 내 순위 "+(my+1)+"/"+list.length+"</div>"+
    top.map((p,i)=>"<div"+(p.uid===S.uid?' class="me"':"")+">"+(i+1)+". "+escapeHtml(p.name||"익명")+" "+Number(p.score||0).toFixed(1)+"점</div>").join("");
}
/* 살아있는 비행 모션 — 공기저항 떨림(flutter), 팔·다리 끝 바람 진동, 급강하·부스트 시 몸을 쭉 뻗고 저속·상승 시 가슴을 여는 자세 */
function animatePlayer(t,dt,st){
  const U=player.userData;if(!U||!U.rig)return;
  const arms=U.arms,legs=U.legs,head=U.head,rig=U.rig;
  const flut=st.flying?(0.35+0.90*st.spdK+0.75*st.bK):0.15;
  const open=st.flying?clamp(1.05-st.spdK*1.55,0,1):0;
  const stretch=st.flying?clamp(st.bK*0.95+((st.iv&&st.iv.y>0.15)?clamp((st.iv.y-0.15)*1.5,0,1)*0.7:0),0,1):0;
  [-1,1].forEach(side=>{
    const arm=arms[side];if(!arm)return;
    const a=0.26-0.42*stretch+0.16*open+0.035*Math.sin(t*9.4+side*1.3)*flut;
    arm.rotation.y=-side*a;
    arm.rotation.z=side*(0.05+0.04*open+0.045*Math.sin(t*11.2+(side>0?0:1.7))*flut+0.03*Math.sin(t*17.3+side));
    arm.rotation.x=0.05*Math.sin(t*13.1+side*2.1)*flut;
    const leg=legs[side];if(!leg)return;
    const sp=0.10+0.16*open-0.075*stretch+0.028*Math.sin(t*10.3+side*2.0)*flut;
    leg.rotation.y=-side*sp;
    leg.rotation.x=0.10*stretch+0.045*Math.sin(t*8.7+side*1.1)*flut;
    leg.rotation.z=side*0.025*Math.sin(t*12.6+side)*flut;
  });
  if(head){
    head.rotation.x=0.10*stretch-0.10*open+0.025*Math.sin(t*2.8);
    head.rotation.y=-st.steerX*0.16;
  }
  rig.rotation.z=0.014*Math.sin(t*21.4)*flut;
  rig.rotation.x=0.012*Math.sin(t*18.1+1)*flut;
  rig.scale.z=1+0.10*stretch;rig.scale.x=1-0.035*stretch;
}
function loop(now){
  requestAnimationFrame(loop);
  const dt=Math.min(0.05,(now-lastT)/1000);lastT=now;
  const t=now/1000;
  if(S.mode==="race"){
    S.elapsed+=dt;
    const maxMs=SPEED_LEVELS[S.speedLevel]/3.6;
    S.speed=lerp(S.speed,maxMs,Math.min(1,dt*0.55));
    const iv=inputVec();
    const lat=26+S.speed*0.35;
    S.vx=lerp(S.vx,iv.x*lat,Math.min(1,dt*5));
    S.vy=lerp(S.vy,-iv.y*lat*0.72,Math.min(1,dt*5));
    S.x+=S.vx*dt;S.y=clamp(S.y+S.vy*dt,3.2,30);
    S.dist+=S.speed*dt;
    S.hitCd=Math.max(0,S.hitCd-dt);
    // 벽 충돌
    const half=canyonHalf(S.dist),center=canyonCenter(S.dist);
    if(Math.abs(S.x-center)>half-1.2&&S.hitCd<=0){
      S.hits++;S.score-=0.5;S.hitCd=1.1;S.shake=0.7;sfx("hit");pop("충돌 -0.5","#FCA5A5");
      sparkBurst(S.x,S.y,S.dist+0.5,14,new THREE.Color(0xfff3dd),new THREE.Color(0xffd9a8),1.1);
      S.x=center+Math.sign(S.x-center)*(half-2.4);S.vx*=-0.35;
    }
    // 아이템
    for(const it of courseItems){
      if(it.done)continue;
      const dz=it.z-S.dist;
      if(dz<-4){it.done=true;continue;}
      if(Math.abs(dz)<2.2){
        const dx=S.x-it.x,dy=S.y-it.y,d2=dx*dx+dy*dy;
        if(it.type==="ring"&&d2<11.5){
          it.done=true;if(it.mesh&&it.mesh.userData)it.mesh.userData.done=true;
          S.rings++;S.score+=0.5;S.boost=1.0;sfx("ring");pop("링 통과 +0.5","#FFE08A");
          sparkBurst(it.x,it.y,it.z,36,SPK_G1,SPK_G2,1.4);
        }else if(it.type==="coin"&&d2<6.5){
          it.done=true;S.coins++;S.score+=1;sfx("coin");pop("금화 +1","#FFD166");it.mesh.visible=false;
          sparkBurst(it.x,it.y,it.z,26,SPK_G1,SPK_G2,1.1);
        }else if(it.type==="spire"&&d2<7&&S.y<it.y+2&&S.hitCd<=0){
          it.done=true;S.hits++;S.score-=0.5;S.hitCd=1.1;S.shake=0.8;sfx("hit");pop("충돌 -0.5","#FCA5A5");
          sparkBurst(it.x,it.y-2,it.z,16,new THREE.Color(0xfff3dd),new THREE.Color(0xffd9a8),1.0);
          S.vy=Math.abs(S.vy)+8;
        }
      }
    }
    // HUD
    $("hDist").textContent=Math.min(GOAL,Math.round(S.dist))+"m";
    $("hTime").textContent=Math.max(0,Math.ceil(S.timeLimit-S.elapsed));
    $("hScore").textContent=S.score.toFixed(1);
    $("hSpeed").textContent=Math.round(S.speed*3.6);
    // 서버 보고 (1초 간격 — 96명 부하 제한)
    S.writeAcc+=dt;
    if(S.writeAcc>1){S.writeAcc=0;writeMe({score:S.score,dist:Math.round(S.dist),rings:S.rings,coins:S.coins,hits:S.hits});updateRankBar();}
    if(S.dist>=GOAL)endRun("finish");
    else if(S.elapsed>=S.timeLimit)endRun("time");
  }
  // 바람 소리 세기
  if(AU.windGain){
    const target=(S.mode==="race")?clamp(0.10+S.speed/160,0,0.5):0.015;
    AU.windGain.gain.value=lerp(AU.windGain.gain.value,target,Math.min(1,dt*3));
    AU.windFilter.frequency.value=380+S.speed*9;
  }
  /* 렌더 */
  const racing=S.mode==="race"||S.mode==="count"||S.mode==="result";
  const flying=S.mode==="race";
  const preview=!racing;
  // 입장·대기·연습 설정 화면: 골든아워 협곡을 천천히 활강하는 실시간 미리보기
  if(preview){
    prevZ+=dt*7.2;
    if(prevZ>GOAL-40){prevZ=42;rebuildWalls(prevZ-160);}
  }
  const pz=racing?S.dist:prevZ;
  const px=racing?S.x:canyonCenter(pz+2)+Math.sin(t*0.42)*3.4;
  const py=racing?S.y:13.0+Math.sin(t*0.8)*1.5;
  player.position.set(px,py,pz);
  const iv=inputVec();
  const steerX=flying?iv.x:(preview?Math.sin(t*0.33)*0.45:0);
  const steerY=flying?iv.y:(preview?Math.sin(t*0.5)*0.2:0);
  const spdK=flying?clamp(S.speed/68,0,1):(preview?0.30:0.12);
  if(flying){
    if(iv.y>0.45)diveK=Math.min(1,diveK+dt*3.2);else diveK=Math.max(0,diveK-dt*2.4);
    S.boost=Math.max(0,S.boost-dt*0.70);
  }else{diveK=Math.max(0,diveK-dt*3);}
  const bK=flying?Math.max(S.boost,diveK*0.62):0;
  const latNorm=flying?clamp(S.vx/Math.max(1,26+S.speed*0.35),-1,1):0;
  // 몸 전체: 뱅크 롤 + 피치 + 살짝 고개 숙이는 반응
  const bankT=flying?(-iv.x*0.98-latNorm*0.30):(-steerX*0.58);
  const pitchT=flying?(0.02+iv.y*0.42+0.11*bK-0.05*clamp(1.05-spdK*1.55,0,1)):(0.015+Math.sin(t*0.7)*0.03);
  const yawT=-steerX*0.36;
  player.rotation.z=lerp(player.rotation.z,bankT+0.02*Math.sin(t*19)*spdK,Math.min(1,dt*7.5));
  player.rotation.x=lerp(player.rotation.x,pitchT,Math.min(1,dt*6.5));
  player.rotation.y=lerp(player.rotation.y,yawT,Math.min(1,dt*6.5));
  animatePlayer(t,dt,{flying:flying||preview,preview,spdK,bK,iv,steerX,steerY,latNorm});
  // 벽 재활용
  for(let i=wallGroup.children.length-1;i>=0;i--){
    const seg=wallGroup.children[i];
    if(seg.userData.z0+SEG_LEN<pz-SEG_LEN){
      const nz=seg.userData.z0+SEG*SEG_LEN;
      const fresh=makeWallSegment(nz);
      wallGroup.remove(seg);disposeSegment(seg);wallGroup.add(fresh);
    }
  }
  // 링·금화 애니메이션 (불타는 황금 링 + 회전 빛줄기 / 회전 글로우 아우라 금화)
  for(let i=0;i<ringMeshes.length;i++){
    const m=ringMeshes[i],u=m.userData;
    if(Math.abs(m.position.z-pz)<300){
      if(u.done){
        const k=Math.max(0.001,m.scale.x-dt*2.6);
        m.scale.set(k,k,k);
        u.outerMat.emissive.setHex(0x8dffb0);u.outerMat.emissiveIntensity=1.6+Math.sin(t*20+i)*0.6;
        u.innerMat.emissiveIntensity=3.0;
        if(u.flare)u.flare.material.opacity=Math.max(0,u.flare.material.opacity-dt*2.4);
        if(u.flare2)u.flare2.material.opacity=Math.max(0,u.flare2.material.opacity-dt*1.6);
      }else{
        m.rotation.z+=dt*0.35;
        const s=1+Math.sin(t*3+i)*0.045;m.scale.set(s,s,s);
        u.outerMat.emissiveIntensity=1.9+Math.sin(t*4.2+i*1.7)*0.55;
        u.innerMat.emissiveIntensity=2.6+Math.sin(t*5.1+i)*0.7;
        if(u.glow){const gs=11.5+Math.sin(t*3.2+i)*1.3;u.glow.scale.set(gs,gs,1);u.glow.material.opacity=0.34+0.12*Math.sin(t*4.4+i);}
        if(u.flare){u.flare.material.rotation+=dt*0.5;const fs=9.8+Math.sin(t*2.6+i)*0.8;u.flare.scale.set(fs,fs,1);u.flare.material.opacity=0.70+0.20*Math.sin(t*5.3+i);}
        if(u.flare2)u.flare2.material.rotation-=dt*0.28;
      }
    }
  }
  for(let i=0;i<coinMeshes.length;i++){
    const m=coinMeshes[i];
    if(Math.abs(m.position.z-pz)<300){
      m.rotation.y+=dt*2.6;
      const g=m.userData.glint,a=m.userData.aura;
      if(g){const k=0.55+0.8*Math.pow(0.5+0.5*Math.sin(t*6.2+i*2.1),3);g.scale.set(k*1.15,k*1.15,1);g.material.opacity=0.25+0.7*k;}
      if(a){const s=3.3+0.5*Math.sin(t*4.0+i*1.4);a.scale.set(s,s,1);a.material.opacity=0.36+0.16*Math.sin(t*5.1+i);}
    }
  }
  // 눈 (따뜻한 빛을 받는 소프트 눈송이)
  {
    const sp=snow.geometry.attributes.position;
    const fall=dt*(3.2+spdK*3.0);
    for(let i=0;i<sp.count;i++){
      let y=sp.getY(i)-fall;if(y<-2)y=46;
      sp.setY(i,y);
      let z=sp.getZ(i);if(z<pz-30)z+=230;if(z>pz+200)z-=230;
      sp.setZ(i,z);
    }
    sp.needsUpdate=true;
    snow.position.x=px*0.6;
  }
  // 바람 줄기(월드 스피드라인)
  {
    const lp=speedLines.geometry.attributes.position;
    const slOp=flying?clamp(spdK*0.34+bK*0.26,0,0.60):(preview?0.10:0);
    speedLines.material.opacity=lerp(speedLines.material.opacity,slOp,Math.min(1,dt*6));
    speedLines.visible=speedLines.material.opacity>0.02;
    if(speedLines.visible){
      const len=2.6+spdK*12+bK*6;
      const spd=34+S.speed*1.9+bK*60;
      for(let i=0;i<lp.count;i+=2){
        let z=lp.getZ(i)-dt*spd;
        if(z<pz-8){z=pz+120+Math.random()*40;lp.setX(i,px+(Math.random()-0.5)*54);lp.setY(i,py+(Math.random()-0.5)*30);lp.setX(i+1,lp.getX(i));lp.setY(i+1,lp.getY(i));}
        lp.setZ(i,z);lp.setZ(i+1,z+len);
      }
      lp.needsUpdate=true;
    }
  }
  // 2중 비행운(손목 2줄 + 발끝 2줄)·스파크·방사형 스피드 라인
  updateTrails(dt,flying||preview,spdK,bK);
  updateSparks(dt);
  updateRadialLines(dt,t,flying?clamp(bK*0.95+Math.max(0,spdK-0.55)*0.45,0,1):0);
  // 카메라: 스프링 래그 추격 + 반대쪽 뱅크 + 속도 FOV(64°→76°) + 난기류 셰이크
  S.shake=Math.max(0,S.shake-dt*1.6);
  const back=6.6-bK*0.75+spdK*0.25;
  camX=lerp(camX,px,Math.min(1,dt*3.4));
  camY=lerp(camY,py+1.5,Math.min(1,dt*3.2));
  const shk=(flying?(0.022+0.05*spdK+0.09*bK):(preview?0.008:0.006))+S.shake*0.55;
  const shx=((Math.sin(t*47.3)+Math.sin(t*71.7+1.3))*0.5)*shk+(Math.random()-0.5)*S.shake*0.5;
  const shy=((Math.sin(t*53.1+0.7)+Math.sin(t*79.3))*0.5)*shk+(Math.random()-0.5)*S.shake*0.5;
  camera.position.set(camX-steerX*0.42+shx,camY+shy,pz-back);
  camera.lookAt(px+steerX*0.95+latNorm*0.55,py+0.05+(flying?iv.y*0.8:0),pz+8.0);
  camRoll=lerp(camRoll,-steerX*0.20-latNorm*0.06,Math.min(1,dt*4.2));
  camera.rotation.z+=camRoll;
  const fovT=preview?60:(64+spdK*3+bK*9);
  camera.fov=lerp(camera.fov,fovT,Math.min(1,dt*4.5));camera.updateProjectionMatrix();
  // 하늘·설산·헤이즈·태양 따라오기 + 골든아워 조명
  if(skyDome)skyDome.position.copy(camera.position);
  if(peakRing)peakRing.position.set(camera.position.x,0,camera.position.z);
  if(hazeBand)hazeBand.position.copy(camera.position);
  if(sunSpr)sunSpr.position.set(camera.position.x+42,camera.position.y+52,camera.position.z+470);
  if(sunLight){sunLight.position.set(px+40,py+70,pz+330);sunLight.target.position.set(px,py,pz);sunLight.target.updateMatrixWorld();}
  if(rimLight){rimLight.position.set(px-120,py+110,pz-160);rimLight.target.position.set(px,py,pz);rimLight.target.updateMatrixWorld();}
  if(warmFill){warmFill.position.set(px+200,py+12,pz+140);warmFill.target.position.set(px,py,pz);warmFill.target.updateMatrixWorld();}
  if(hemiLight)hemiLight.position.set(px,py+30,pz);
  if(TEX.river)TEX.river.offset.y=(t*0.10)%1;
  renderer.render(scene,camera);
}

/* ================= 시작 ================= */
try{const n=localStorage.getItem("wc_name");if(n)$("nameIn").value=n;}catch(e){}
initFB();initGL();
/* 입장 화면 모드 — ?host=1(진행자: 클릭 0회 자동 대기실) / 그 외 참가자: 기본 고정 방 JY96(또는 ?room=) 자동 연결, 방 코드 입력칸 없음 */
(function entryMode(){
  if(qHost){
    document.body.classList.add("host-mode");
    $("heroKicker").textContent="WINGSUIT CANYON · 진행자 화면";
    $("heroTitle").innerHTML="진행자 대기실<br><span class=\"hl\">여는 중…</span>";
    $("heroSub").innerHTML="고정 대기실 <b>"+FIXED_ROOM+"</b>에 자동으로 연결합니다.";
    $("tiltBlock").hidden=true;$("hostBlock").hidden=true;
    $("joinMainBtn").hidden=true;$("practiceLink").hidden=true;$("roomBadge").hidden=true;
    $("entryNote").textContent="잠시만 기다리면 진행자 대기실이 바로 열립니다.";
    hostAutoJoin();
  }else{
    // 참가자 모드 — 방 코드 입력칸·방 코드 노출 완전 제거
    document.body.classList.add("qr-mode");
    $("heroSub").innerHTML="링 통과 <b>+0.5점</b> · 절벽 금화 <b>+1점</b> · 충돌 <b>-0.5점</b><br>폰을 기울여 조종하세요. 진행자가 시작하면 3·2·1 후 최대 96명이 동시 출발합니다.";
    $("roomBadgeText").textContent="출발 대기실 연결 가능";
    $("roomBadge").hidden=false;
    $("joinMainBtn").hidden=false;$("joinMainBtn").textContent="대기실 입장!";
    $("practiceLink").hidden=false;
    $("hostBlock").hidden=true;
    $("entryNote").textContent="닉네임을 넣고 대기실 입장! 을 누르면 바로 대기실로 들어갑니다.";
  }
})();
window.__WC={S,FB,createRoom,hostAutoJoin,clearLobby,joinRoom,startCountdown,sortedPlayers,hostJoinUrl,renderLobby,FIXED_ROOM,JOIN_ROOM};
})();
