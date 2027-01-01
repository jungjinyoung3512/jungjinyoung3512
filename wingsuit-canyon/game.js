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
  rings:0,coins:0,hits:0,score:0,hitCd:0,shake:0,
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
let skyDome,peakRing,hazeBand,sunSpr,sunLight,rimLight,hemiLight,trails=[],sparkPts,sparkGeo,sparkData=[];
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
      let r=lerp(244,190,shade),g=lerp(249,214,shade),bl=lerp(255,238,shade);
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

  // 4) 윙슈트 날개 막 — 앞전 앰버 → 뒤쪽 딥 오렌지 + 시접(리브)
  TEX.wing=makeCanvasTex(paintCanvas(256,256,(x,w,h)=>{
    const gr=x.createLinearGradient(0,h,0,0);
    gr.addColorStop(0,"#ffc15a");gr.addColorStop(0.22,"#ff9a2e");gr.addColorStop(0.6,"#ff7a1a");gr.addColorStop(1,"#d9520a");
    x.fillStyle=gr;x.fillRect(0,0,w,h);
    x.strokeStyle="rgba(90,25,0,0.28)";x.lineWidth=2;
    for(let k=-6;k<=6;k++){x.beginPath();x.moveTo(128+k*6,h*0.9);x.quadraticCurveTo(128+k*26,h*0.45,128+k*44,-10);x.stroke();}
    const hi=x.createLinearGradient(0,h-26,0,h);hi.addColorStop(0,"rgba(255,240,200,0)");hi.addColorStop(1,"rgba(255,244,214,0.85)");
    x.fillStyle=hi;x.fillRect(0,h-26,w,26);
  }),true);
  TEX.wing.repeat.set(0.25,0.588);TEX.wing.offset.set(0.5,0.588);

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

  // 8) 하늘 돔 그라데이션 — 천정 딥 알파인 블루 → 클리어 스카이 → 지평선 아이스/골드
  TEX.sky=makeCanvasTex(paintCanvas(8,512,(x,w,h)=>{
    const gr=x.createLinearGradient(0,0,0,h);
    gr.addColorStop(0.00,"#143b64");
    gr.addColorStop(0.10,"#1e4e79");
    gr.addColorStop(0.24,"#2f74ac");
    gr.addColorStop(0.37,"#4a92cd");
    gr.addColorStop(0.45,"#5aa4db");
    gr.addColorStop(0.495,"#a8cfee");
    gr.addColorStop(0.512,"#dbeeff");
    gr.addColorStop(0.532,"#ffeed6");
    gr.addColorStop(0.575,"#f8dcbe");
    gr.addColorStop(0.68,"#cdbfb6");
    gr.addColorStop(0.82,"#9da6b3");
    gr.addColorStop(1.00,"#7f8fa1");
    x.fillStyle=gr;x.fillRect(0,0,w,h);
  }),true,false);

  // 9) 지평선 헤이즈 밴드
  TEX.haze=makeCanvasTex(paintCanvas(8,256,(x,w,h)=>{
    const gr=x.createLinearGradient(0,0,0,h);
    gr.addColorStop(0.00,"rgba(255,232,200,0)");
    gr.addColorStop(0.30,"rgba(255,232,204,0.10)");
    gr.addColorStop(0.44,"rgba(255,236,214,0.42)");
    gr.addColorStop(0.50,"rgba(255,242,226,0.62)");
    gr.addColorStop(0.56,"rgba(255,236,214,0.44)");
    gr.addColorStop(0.72,"rgba(236,226,220,0.16)");
    gr.addColorStop(1.00,"rgba(220,220,226,0.05)");
    x.fillStyle=gr;x.fillRect(0,0,w,h);
  }),true,false);
  TEX.haze.wrapS=THREE.RepeatWrapping;TEX.haze.wrapT=THREE.ClampToEdgeWrapping;
}

function buildMaterials(){
  MAT.rock=new THREE.MeshStandardMaterial({map:TEX.rockMap,bumpMap:TEX.rockBump,bumpScale:0.7,roughnessMap:TEX.rockRough,roughness:1.0,metalness:0.04,vertexColors:true});
  MAT.snow=new THREE.MeshStandardMaterial({map:TEX.snowMap,bumpMap:TEX.snowBump,bumpScale:0.85,roughnessMap:TEX.snowRough,roughness:0.92,metalness:0.10,vertexColors:true,side:THREE.DoubleSide});
}

/* ---- 협곡 세그먼트(좌·우 암벽 + 바닥 눈길) ---- */
const W_ROWS=16,W_COLS=12;
function makeWallSegment(z0){
  const group=new THREE.Group();
  const rockA=new THREE.Color(0x5a6470),rockB=new THREE.Color(0xa3adb8),snowC=new THREE.Color(0xf3f9ff),deepC=new THREE.Color(0x22303f),snowShade=new THREE.Color(0xb9d2ee),coolC=new THREE.Color(0x4a6a90);
  [-1,1].forEach(side=>{
    const pos=[],uv=[],idx=[];
    for(let r=0;r<=W_ROWS;r++){
      const hf=r/W_ROWS,h=hf*48-6;
      for(let c=0;c<=W_COLS;c++){
        const z=z0+(c/W_COLS)*SEG_LEN;
        // 자연 암벽: 수직 버트레스(세로 기둥) + 불규칙 암석 덩어리 + 잔굴곡 — 가로 퇴적 줄무늬 없음
        const butt=Math.sin(z*0.115+side*1.3)*Math.sin(hf*1.35+side*0.6)*1.5+Math.sin(z*0.045+side*2.1+hf*0.55)*1.1;
        const chunk=(wfbm(z*0.055+side*9.3,hf*2.6+side*4.1,3,23)-0.5)*4.4*Math.pow(hf,0.8);
        const fine=(wfbm(z*0.19+side*5.1,hf*3.4+side*2.7,2,131)-0.5)*1.3*Math.pow(hf,0.6);
        const x=canyonCenter(z)+side*(canyonHalf(z)+hf*24.5+(butt+chunk+fine)*Math.pow(hf,0.72));
        pos.push(x,h,z);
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
        const ny=nrm.getY(i);
        // 바위 색: 큰 덩어리 얼룩 + 세로 골 명암 (층 무늬 없음)
        const vn=wfbm(z*0.045+side*3.3,h*0.06,3,57);
        const vst=wfbm(z*0.17+side*7.7,h*0.035,2,83);
        const rc=rockA.clone().lerp(rockB,clamp(vn*0.8+vst*0.35-0.05,0,1));
        // 높이별 그늘 + 세로 골 밝기 변화
        let sh=0.42+0.58*smoothstep(-0.12,0.42,hf);
        sh*=0.80+0.42*vst;
        sh*=0.86+0.26*clamp(ny*0.5+0.5,0,1);
        if(side<0){sh*=1.02;}else{sh*=0.92;rc.lerp(coolC,0.14);} // 해 질 녘 태양: 왼쪽 벽이 빛을 받음
        const cc=rc.multiplyScalar(clamp(sh,0,1.15));
        // 눈: 높은 곳 불규칙 스노우 캡 + 세로 골(눈이 흘러내린 통로) + 위를 향한 선반에 자연스러운 적설
        const sn=wfbm(z*0.035+side*13.7,h*0.055,3,41);
        const tongue=wfbm(z*0.15+side*6.1,h*0.04,3,73);
        const snowLine=0.52+(sn-0.5)*0.34-(tongue-0.5)*0.26;
        let snowK=smoothstep(snowLine-0.02,snowLine+0.14,hf);
        const shelf=clamp((ny-0.18)/0.55,0,1)*smoothstep(0.22,0.52,hf)*(0.35+0.65*wfbm(z*0.11+side*2.2,h*0.09,2,97));
        snowK=Math.max(snowK,shelf*0.92);
        cc.lerp(snowC.clone().multiplyScalar(0.90+0.14*vn),clamp(snowK,0,1));
        cc.lerp(snowShade,clamp(snowK,0,1)*(1-smoothstep(0.75,1.0,hf))*0.30); // 꼭대기 눈은 밝게
        // 바닥 가까운 깊은 파란 그늘
        cc.lerp(deepC,(1-smoothstep(0.0,0.30,hf))*0.46);
        col.push(cc.r,cc.g,cc.b);
      }
    }
    g.setAttribute("color",new THREE.Float32BufferAttribute(col,3));
    group.add(new THREE.Mesh(g,MAT.rock));
  });
  // 바닥 눈길 (수평면: y≈-6, z를 앞뒤로 — 노멀이 위(+Y))
  const fg=new THREE.PlaneGeometry(92,SEG_LEN,18,10);
  const fp=fg.attributes.position;
  const fcol=[],fuv=[];
  for(let i=0;i<fp.count;i++){
    const lx=fp.getX(i),ly=fp.getY(i),z=z0+SEG_LEN/2-ly;
    const und=(wfbm(lx*0.055+z*0.012,z*0.05,2,77)-0.5)*0.9;   // 완만한 눈 언덕(사스트루기)
    fp.setX(i,canyonCenter(z)+lx);fp.setY(i,-6+und);fp.setZ(i,z);
    fuv.push(lx/16,z/16);
    const e=clamp((Math.abs(lx)/canyonHalf(z)-0.34)/0.85,0,1);
    const shF=1-0.40*e*e-0.10*(wfbm(lx*0.05,z*0.04,2,91)-0.5);
    // 가장자리로 갈수록 짙은 파란 그림자
    fcol.push(shF*lerp(1.0,0.66,e),shF*lerp(1.0,0.80,e),shF*lerp(1.0,1.02,e));
  }
  fg.setAttribute("color",new THREE.Float32BufferAttribute(fcol,3));
  fg.setAttribute("uv",new THREE.Float32BufferAttribute(fuv,2));
  fg.computeVertexNormals();
  const floor=new THREE.Mesh(fg,MAT.snow);
  group.add(floor);
  group.userData.z0=z0;
  return group;
}
function disposeSegment(seg){
  seg.traverse(o=>{if(o.isMesh&&o.geometry)o.geometry.dispose();});
}

/* ---- 하늘 돔 + 원거리 설산 링 + 헤이즈 + 태양 ---- */
function buildSky(){
  // 1) 구형 스카이 돔 (카메라를 따라다님)
  const sg=new THREE.SphereGeometry(520,32,24);
  const sm=new THREE.MeshBasicMaterial({map:TEX.sky,side:THREE.BackSide,fog:false,depthWrite:false,toneMapped:false});
  skyDome=new THREE.Mesh(sg,sm);skyDome.renderOrder=-10;skyDome.frustumCulled=false;scene.add(skyDome);

  // 2) 원거리 설산 봉우리 실루엣 링 (2겹 레이어로 패럴랙스 깊이감)
  peakRing=new THREE.Group();
  const hazeMix=new THREE.Color(0xcfe0f2);
  const sunDir=new THREE.Vector3(0.30,0.30,0.90).normalize();
  const rand=mulberry(20270101);
  const layers=[
    {r:470,hMin:72,hMax:128,n:54,tint:0.32,wMin:58,wMax:118,yBase:-46},
    {r:344,hMin:30,hMax:62,n:44,tint:0.14,wMin:36,wMax:76,yBase:-46}
  ];
  layers.forEach((L,li)=>{
    for(let i=0;i<L.n;i++){
      const ang=(i/L.n)*Math.PI*2+rand()*0.14;
      const rad=L.r+rand()*30-15;
      const hgt=L.hMin+rand()*(L.hMax-L.hMin);
      const wid=L.wMin+rand()*(L.wMax-L.wMin);
      const geo=new THREE.ConeGeometry(wid,hgt,7,3).toNonIndexed();
      const p=geo.attributes.position,nm=geo.attributes.normal;
      // 봉우리 불규칙 능선(정상은 날카롭게, 중턱은 울퉁불퉁)
      for(let k=0;k<p.count;k++){
        const yy=p.getY(k),ty=clamp((yy+hgt/2)/hgt,0,1);
        const wob=1+(wnoise(k*0.37+i,li*9+3,5)-0.5)*0.46*(1-ty*0.4);
        const yw=(wnoise(k*0.21+i*3,li+7,9)-0.5)*ty*(1-ty)*hgt*0.30;
        p.setX(k,p.getX(k)*wob);p.setZ(k,p.getZ(k)*wob);p.setY(k,yy+yw);
      }
      geo.rotateY(rand()*Math.PI);geo.computeVertexNormals();
      const cols=new Float32Array(p.count*3);
      for(let k=0;k<p.count;k++){
        const yy=p.getY(k),ty=clamp((yy+hgt/2)/hgt,0,1);
        const nx=nm.getX(k),ny=nm.getY(k),nz=nm.getZ(k);
        const lit=clamp(0.42+0.72*(nx*sunDir.x+ny*sunDir.y+nz*sunDir.z),0,1.25);
        // 정상부는 눈(밝음), 아래는 푸른 암석 — 경계선은 능선따라 들쭉날쭉
        const nb=wnoise(k*0.11+i*5,li*3+1,13);
        const snowK=smoothstep(0.56+(nb-0.5)*0.20,0.70+(nb-0.5)*0.20,ty);
        const rock=new THREE.Color(0x2f5688).multiplyScalar((0.54+0.46*lit)*(0.86+0.28*wnoise(k*0.73+i*3,li*5+2,19)));
        const snow=new THREE.Color(0x9dc0e8).lerp(new THREE.Color(0xeef6ff),0.15+lit*0.30).multiplyScalar((0.62+0.32*lit)*(0.88+0.24*wnoise(k*0.61+i*7,li*3+4,23)));
        const c=rock.lerp(snow,snowK);
        // 대기 원근: 멀수록 지평선 헤이즈 색으로 섞음
        c.lerp(hazeMix,clamp(L.tint+(0.5-ty)*0.16,0,0.5));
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

  // 3) 지평선 헤이즈 밴드(따뜻한 태양빛 안개)
  const hz=new THREE.Mesh(new THREE.CylinderGeometry(300,300,190,48,1,true),new THREE.MeshBasicMaterial({map:TEX.haze,transparent:true,depthWrite:false,fog:false,side:THREE.BackSide,toneMapped:false,opacity:0.95}));
  hz.renderOrder=1;hz.frustumCulled=false;
  hazeBand=hz;scene.add(hz);

  // 4) 태양 글로우
  sunSpr=new THREE.Group();
  const halo=new THREE.Sprite(new THREE.SpriteMaterial({map:TEX.glow,color:0xffcf96,transparent:true,opacity:0.8,blending:THREE.AdditiveBlending,depthWrite:false,depthTest:false,fog:false,toneMapped:false}));
  halo.scale.set(140,140,1);halo.renderOrder=2;
  const core=new THREE.Sprite(new THREE.SpriteMaterial({map:TEX.glow,color:0xfff6e2,transparent:true,opacity:1,blending:THREE.NormalBlending,depthWrite:false,depthTest:false,fog:false,toneMapped:false}));
  core.scale.set(24,24,1);core.renderOrder=3;
  sunSpr.add(halo);sunSpr.add(core);sunSpr.name="sun";
  scene.add(sunSpr);
}

/* ---- 윙슈트 캐릭터 ---- */
function buildPlayer(){
  const g=new THREE.Group();
  const suit=new THREE.MeshStandardMaterial({color:0xff6a00,roughness:0.42,metalness:0.06,emissive:0x4a1500,emissiveIntensity:0.55});
  const dark=new THREE.MeshStandardMaterial({color:0x16202c,roughness:0.42,metalness:0.25});
  const white=new THREE.MeshStandardMaterial({color:0xf6fafe,roughness:0.38,emissive:0x24384c,emissiveIntensity:0.3});
  const helmetMat=new THREE.MeshStandardMaterial({color:0x0d1722,roughness:0.18,metalness:0.65});
  const lensMat=new THREE.MeshStandardMaterial({color:0x0a2f4d,roughness:0.05,metalness:0.95,emissive:0x1fa4e8,emissiveIntensity:0.95});
  const wingMat=new THREE.MeshStandardMaterial({map:TEX.wing,side:THREE.DoubleSide,roughness:0.42,metalness:0.08,emissive:0x5a1e00,emissiveIntensity:0.5});
  // 몸통: 매끈한 유선형 (Lathe)
  const prof=[[0.05,-1.34],[0.19,-1.18],[0.30,-0.86],[0.365,-0.45],[0.40,0.02],[0.36,0.42],[0.26,0.68],[0.16,0.84]].map(p=>new THREE.Vector2(p[0],p[1]));
  const bodyGeo=new THREE.LatheGeometry(prof,18);bodyGeo.rotateX(Math.PI/2);
  const body=new THREE.Mesh(bodyGeo,suit);g.add(body);
  // 등 흰 스트라이프
  const stripe=new THREE.Mesh(new THREE.CapsuleGeometry(0.05,1.05,4,8),white);stripe.rotation.x=Math.PI/2;stripe.position.set(0,0.355,0.0);g.add(stripe);
  const hipBand=new THREE.Mesh(new THREE.TorusGeometry(0.34,0.045,8,24),white);hipBand.rotation.y=0;hipBand.position.set(0,0,-0.5);g.add(hipBand);
  hipBand.scale.set(1,1,0.9);
  // 머리·헬멧·핀·고글
  const head=new THREE.Mesh(new THREE.SphereGeometry(0.29,20,16),new THREE.MeshStandardMaterial({color:0xf0c19a,roughness:0.65}));
  head.position.set(0,0.07,0.98);g.add(head);
  const helmet=new THREE.Mesh(new THREE.SphereGeometry(0.33,22,16,0,Math.PI*2,0,Math.PI*0.62),helmetMat);
  helmet.position.set(0,0.085,0.965);helmet.rotation.x=-0.10;g.add(helmet);
  const hstripe=new THREE.Mesh(new THREE.TorusGeometry(0.325,0.035,8,26),white);hstripe.position.set(0,0.09,0.955);hstripe.rotation.x=0.1;hstripe.scale.set(1,0.34,1);g.add(hstripe);
  const fin=new THREE.Mesh(new THREE.BoxGeometry(0.05,0.15,0.5),dark);fin.position.set(0,0.375,0.76);fin.rotation.x=-0.28;g.add(fin);
  const goggle=new THREE.Mesh(new THREE.TorusGeometry(0.245,0.05,10,28),dark);goggle.position.set(0,0.085,1.17);g.add(goggle);
  const lens=new THREE.Mesh(new THREE.CircleGeometry(0.235,28),lensMat);lens.position.set(0,0.085,1.178);g.add(lens);
  const glint=new THREE.Mesh(new THREE.PlaneGeometry(0.4,0.15),new THREE.MeshBasicMaterial({map:TEX.streak,transparent:true,opacity:0.9,blending:THREE.AdditiveBlending,depthWrite:false,fog:false,toneMapped:false,color:0xcfeeff}));
  glint.position.set(0.02,0.11,1.19);glint.rotation.z=0.55;g.add(glint);
  // 팔·손·다리·부츠·윙
  [-1,1].forEach(side=>{
    const arm=new THREE.Mesh(new THREE.CapsuleGeometry(0.088,1.5,6,10),suit);
    arm.rotation.z=side*Math.PI/2.15;arm.rotation.y=-side*0.10;arm.position.set(side*0.92,0.02,0.3);g.add(arm);
    const hand=new THREE.Mesh(new THREE.SphereGeometry(0.1,12,10),dark);hand.position.set(side*1.86,0.015,0.1);g.add(hand);
    const thigh=new THREE.Mesh(new THREE.CapsuleGeometry(0.15,0.42,6,10),suit);thigh.rotation.x=Math.PI/2;thigh.position.set(side*0.19,0.0,-0.55);g.add(thigh);
    const shin=new THREE.Mesh(new THREE.CapsuleGeometry(0.125,0.95,6,10),dark);shin.rotation.x=Math.PI/2;shin.position.set(side*0.19,0.0,-1.05);g.add(shin);
    const boot=new THREE.Mesh(new THREE.CapsuleGeometry(0.11,0.3,4,8),new THREE.MeshStandardMaterial({color:0x0b1118,roughness:0.5}));boot.rotation.x=Math.PI/2;boot.position.set(side*0.19,0.0,-1.6);g.add(boot);
    const shape=new THREE.Shape();
    shape.moveTo(0,0.7);
    shape.quadraticCurveTo(side*0.9,0.62,side*1.45,0.36);
    shape.quadraticCurveTo(side*1.9,0.2,side*1.98,0.14);
    shape.quadraticCurveTo(side*1.92,-0.28,side*1.66,-0.72);
    shape.quadraticCurveTo(side*1.25,-0.62,side*0.55,-1.0);
    shape.quadraticCurveTo(side*0.25,-0.88,0,-0.66);
    shape.closePath();
    const wg=new THREE.ShapeGeometry(shape,6);wg.computeVertexNormals();
    const wing=new THREE.Mesh(wg,wingMat);wing.rotation.x=-Math.PI/2;wing.position.y=0.01;g.add(wing);
    const tip=new THREE.Object3D();tip.position.set(side*1.93,0.03,0.02);tip.name=side<0?"tipL":"tipR";g.add(tip);
  });
  return g;
}

/* ---- 날개 끝 비행운(콘트레일: 거리 기반 수증기 퍼프 체인 — 프레임률과 무관하게 이어짐) ---- */
const TRAIL_N=64;
function makeTrail(){
  const geo=new THREE.BufferGeometry();
  const pos=new Float32Array(TRAIL_N*3);
  const aIdx=new Float32Array(TRAIL_N);
  for(let i=0;i<TRAIL_N;i++)aIdx[i]=i;
  geo.setAttribute("position",new THREE.BufferAttribute(pos,3));
  geo.setAttribute("aIdx",new THREE.BufferAttribute(aIdx,1));
  const mat=new THREE.ShaderMaterial({
    uniforms:{uOpacity:{value:0},uLen:{value:8},uPower:{value:0},uH:{value:innerHeight*renderer.getPixelRatio()},uColor:{value:new THREE.Color(0.965,0.99,1.0)}},
    vertexShader:"attribute float aIdx; uniform float uLen; uniform float uH; uniform float uPower; varying float vAge; void main(){ vec4 mv=modelViewMatrix*vec4(position,1.0); float dist=max(0.001,-mv.z); gl_Position=projectionMatrix*mv; float age=clamp(aIdx/max(uLen,1.0),0.0,1.0); vAge=age; float ws=(0.74+0.42*uPower-0.38*age)*uH*0.5*projectionMatrix[1][1]/dist; gl_PointSize=clamp(ws,1.0,240.0); }",
    fragmentShader:"uniform float uOpacity; uniform vec3 uColor; varying float vAge; void main(){ vec2 d=gl_PointCoord-0.5; float r=length(d)*2.0; if(r>1.0) discard; float rr=1.0-r; float a=pow(rr,1.05)*pow(max(0.0,1.0-vAge),0.8)*uOpacity; if(a<0.004) discard; vec3 col=mix(vec3(0.10,0.50,0.94),vec3(0.88,0.96,1.0),smoothstep(0.70,1.0,rr)); gl_FragColor=vec4(col,a); }",
    transparent:true,depthWrite:false
  });
  const mesh=new THREE.Points(geo,mat);mesh.frustumCulled=false;mesh.renderOrder=6;
  scene.add(mesh);
  return {mesh,mat,hist:[],init:false};
}
const _tipV=new THREE.Vector3();
function pushTrailPoints(h,px,py,pz,maxLen){
  if(!h.length){h.push({x:px,y:py,z:pz});return;}
  const hd=h[0];
  const d=Math.hypot(px-hd.x,py-hd.y,pz-hd.z);
  if(d<0.10){h[0]={x:px,y:py,z:pz};return;}
  const steps=Math.min(10,Math.max(1,Math.ceil(d/0.6)));
  const add=[];
  for(let k=0;k<steps;k++){
    const t=k/steps;
    add.push({x:px+(hd.x-px)*t,y:py+(hd.y-py)*t,z:pz+(hd.z-pz)*t});
  }
  h.unshift.apply(h,add);
  // 꼬리 길이 제한(미터)
  let acc=0;
  for(let i=1;i<h.length;i++){
    acc+=Math.hypot(h[i].x-h[i-1].x,h[i].y-h[i-1].y,h[i].z-h[i-1].z);
    if(acc>maxLen||i>=TRAIL_N){h.length=i;break;}
  }
}
function updateTrails(dt,flying,spdK){
  if(!trails.length)return;
  const op=flying?clamp(0.46+spdK*0.36,0,0.86):0;
  const maxLen=7+spdK*40;
  for(let ti=0;ti<trails.length;ti++){
    const tr=trails[ti];
    tr.mat.uniforms.uOpacity.value=lerp(tr.mat.uniforms.uOpacity.value,op,Math.min(1,dt*9));
    tr.mat.uniforms.uPower.value=spdK;
    if(tr.mat.uniforms.uOpacity.value<0.01&&!flying){tr.mesh.visible=false;continue;}
    tr.mesh.visible=true;
    const tip=player.getObjectByName(ti===0?"tipL":"tipR");
    if(!tip)continue;
    tip.getWorldPosition(_tipV);
    const h=tr.hist;
    if(!flying)h.length=0;
    const tx=_tipV.x,ty=_tipV.y+0.02,tz=_tipV.z;
    pushTrailPoints(h,tx,ty,tz,maxLen);
    const n=Math.max(1,h.length-1);
    tr.mat.uniforms.uLen.value=n;
    const arr=tr.mesh.geometry.attributes.position.array;
    for(let i=0;i<TRAIL_N;i++){
      const p=h[Math.min(i,h.length-1)]||{x:tx,y:ty,z:tz};
      arr[i*3]=p.x;arr[i*3+1]=p.y-0.015*i;arr[i*3+2]=p.z;
    }
    tr.mesh.geometry.attributes.position.needsUpdate=true;
  }
}

/* ---- 획득 스파크 버스트 ---- */
const SPK=240,SPK_C1=new THREE.Color(0x8ff2ff),SPK_C2=new THREE.Color(0xffffff),SPK_G1=new THREE.Color(0xffd257),SPK_G2=new THREE.Color(0xffa31a);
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

function initGL(){
  renderer=new THREE.WebGLRenderer({canvas:$("gl"),antialias:true,powerPreference:"high-performance"});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.10;
  scene=new THREE.Scene();
  scene.background=new THREE.Color(0xcfe2f3);
  scene.fog=new THREE.FogExp2(0xdbe6f1,0.0030);
  camera=new THREE.PerspectiveCamera(62,innerWidth/innerHeight,0.1,1100);
  buildTextures();buildMaterials();
  buildSky();
  // 3점 조명: 따뜻한 알파인/해 질 녘 태양 + 시원한 하늘/대지 헤미 + 은은한 역광 림
  sunLight=new THREE.DirectionalLight(0xffe2bd,2.0);
  sunLight.position.set(150,95,300);scene.add(sunLight);scene.add(sunLight.target);
  hemiLight=new THREE.HemisphereLight(0x9cc4e8,0x3c5068,1.0);scene.add(hemiLight);
  rimLight=new THREE.DirectionalLight(0xa9d6ff,0.95);
  rimLight.position.set(-90,80,-140);scene.add(rimLight);scene.add(rimLight.target);
  wallGroup=new THREE.Group();scene.add(wallGroup);
  for(let i=0;i<SEG;i++)wallGroup.add(makeWallSegment(i*SEG_LEN-SEG_LEN));
  player=buildPlayer();scene.add(player);
  // 눈 입자: 둥근 소프트 글로우 눈송이 (셰이더 — 가까워도 거대한 사각형이 되지 않게 크기 상한)
  const N=1000;snowPos=new Float32Array(N*3);const sSize=new Float32Array(N);
  for(let i=0;i<N;i++){snowPos[i*3]=(Math.random()-0.5)*95;snowPos[i*3+1]=Math.random()*48-2;snowPos[i*3+2]=Math.random()*230-30;sSize[i]=0.22+Math.random()*0.60;}
  const sg=new THREE.BufferGeometry();sg.setAttribute("position",new THREE.BufferAttribute(snowPos,3));sg.setAttribute("aSize",new THREE.BufferAttribute(sSize,1));
  snow=new THREE.Points(sg,new THREE.ShaderMaterial({
    uniforms:{uH:{value:innerHeight*renderer.getPixelRatio()}},
    vertexShader:"attribute float aSize; uniform float uH; varying float vA; void main(){ vec4 mv=modelViewMatrix*vec4(position,1.0); float dist=max(0.001,-mv.z); gl_Position=projectionMatrix*mv; float s=aSize*uH*0.5*projectionMatrix[1][1]/dist; gl_PointSize=clamp(s,1.4,20.0*"+renderer.getPixelRatio()+".0); vA=smoothstep(0.4,3.2,dist)*(1.0-smoothstep(120.0,220.0,dist)); }",
    fragmentShader:"varying float vA; void main(){ vec2 d=gl_PointCoord-0.5; float r=length(d)*2.0; float a=pow(max(0.0,1.0-r),2.4)*vA*0.92; if(a<0.006) discard; gl_FragColor=vec4(0.97,0.99,1.0,a); }",
    transparent:true,depthWrite:false
  }));
  snow.frustumCulled=false;scene.add(snow);
  // 바람 줄기(스피드라인)
  const ln=110,lp=new Float32Array(ln*6);
  for(let i=0;i<ln;i++){
    const x=(Math.random()-0.5)*52,y=Math.random()*34+2,z=Math.random()*160;
    lp.set([x,y,z,x,y,z+3.5],i*6);
  }
  const lg=new THREE.BufferGeometry();lg.setAttribute("position",new THREE.BufferAttribute(lp,3));
  speedLines=new THREE.LineSegments(lg,new THREE.LineBasicMaterial({color:0xeaf7ff,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}));
  speedLines.frustumCulled=false;scene.add(speedLines);
  trails=[makeTrail(),makeTrail()];
  initSparks();
  buildCourse(S.seed);
  resize();addEventListener("resize",resize);
  requestAnimationFrame(loop);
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
  const rockA=new THREE.Color(0x808c9b),rockB=new THREE.Color(0xc2ccd6),snowC=new THREE.Color(0xf4f9ff),deep=new THREE.Color(0x2b3d52);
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
  for(let z=90;z<GOAL-40;z+=62+rnd()*36){
    const cx=canyonCenter(z)+(rnd()-0.5)*canyonHalf(z)*0.9;
    const cy=7+rnd()*17;
    const rm=new THREE.MeshStandardMaterial({color:0x3fe3ff,emissive:0x12b4e6,emissiveIntensity:1.6,roughness:0.22,metalness:0.35});
    const ring=new THREE.Mesh(new THREE.TorusGeometry(3.4,0.34,14,48),rm);
    ring.position.set(cx,cy,z);
    // 링 안쪽 은은한 회전/맥동 발광
    const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:TEX.glow,color:0x3fd0ff,transparent:true,opacity:0.20,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}));
    glow.scale.set(6.2,6.2,1);glow.renderOrder=4;ring.add(glow);ring.userData.glow=glow;
    scene.add(ring);ringMeshes.push(ring);
    courseItems.push({type:"ring",x:cx,y:cy,z:z,mesh:ring,done:false});
  }
  const coinFaceMat=new THREE.MeshStandardMaterial({map:TEX.coinFace,metalness:0.85,roughness:0.2,emissive:0x8a5200,emissiveIntensity:0.55});
  const coinEdgeMat=new THREE.MeshStandardMaterial({map:TEX.coinEdge,metalness:0.9,roughness:0.26,emissive:0x6b3d00,emissiveIntensity:0.45});
  const coinGeo=new THREE.CylinderGeometry(1.05,1.05,0.22,32);coinGeo.rotateX(Math.PI/2);
  for(let z=60;z<GOAL-20;z+=34+rnd()*30){
    const side=rnd()<0.5?-1:1;
    const cx=canyonCenter(z)+side*(canyonHalf(z)-2.2-rnd()*2);
    const cy=5+rnd()*20;
    const coin=new THREE.Mesh(coinGeo,[coinEdgeMat,coinFaceMat,coinFaceMat]);
    coin.position.set(cx,cy,z);
    // 금화 회전 광택(별 반짝임)
    const glint=new THREE.Sprite(new THREE.SpriteMaterial({map:TEX.star,color:0xfff3c4,transparent:true,opacity:0.7,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}));
    glint.position.set(0.45,0.45,0.35);glint.scale.set(0.9,0.9,1);glint.renderOrder=5;coin.add(glint);coin.userData.glint=glint;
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
  S.finished=false;S.finishMs=0;S.rings=0;S.coins=0;S.hits=0;S.score=0;S.hitCd=0;S.shake=0;
  courseItems.forEach(it=>{it.done=false;if(it.mesh)it.mesh.visible=true;
    if(it.type==="ring"&&it.mesh.material.emissive)it.mesh.material.emissive.setHex(0x0891b2);});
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
let lastT=performance.now(),camX=0,camY=20;
function updateRankBar(){
  if(S.mode!=="race"||!S.room)return;
  const list=sortedPlayers();
  const my=list.findIndex(p=>p.uid===S.uid);
  const top=list.slice(0,5);
  $("rankbar").innerHTML="<div style='font-weight:900;color:var(--ice)'>실시간 순위 · 내 순위 "+(my+1)+"/"+list.length+"</div>"+
    top.map((p,i)=>"<div"+(p.uid===S.uid?' class="me"':"")+">"+(i+1)+". "+escapeHtml(p.name||"익명")+" "+Number(p.score||0).toFixed(1)+"점</div>").join("");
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
      sparkBurst(S.x,S.y,S.dist+0.5,14,new THREE.Color(0xffffff),new THREE.Color(0xbfe3ff),1.1);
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
          it.done=true;S.rings++;S.score+=0.5;sfx("ring");pop("링 +0.5","#67E8F9");
          it.mesh.material.emissive.setHex(0x16a34a);
          sparkBurst(it.x,it.y,it.z,30,SPK_C1,SPK_C2,1.3);
        }else if(it.type==="coin"&&d2<6.5){
          it.done=true;S.coins++;S.score+=1;sfx("coin");pop("금화 +1","#FBBF24");it.mesh.visible=false;
          sparkBurst(it.x,it.y,it.z,20,SPK_G1,SPK_G2,1.0);
        }else if(it.type==="spire"&&d2<7&&S.y<it.y+2&&S.hitCd<=0){
          it.done=true;S.hits++;S.score-=0.5;S.hitCd=1.1;S.shake=0.8;sfx("hit");pop("충돌 -0.5","#FCA5A5");
          sparkBurst(it.x,it.y-2,it.z,16,new THREE.Color(0xffffff),new THREE.Color(0xbfe3ff),1.0);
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
  const pz=racing?S.dist:0;
  const px=racing?S.x:canyonCenter(6)+Math.sin(t*0.7)*2;
  const py=racing?S.y:15+Math.sin(t*1.4)*0.7;
  player.position.set(px,py,pz);
  const iv=inputVec();
  const spdK=flying?clamp(S.speed/68,0,1):0;
  // 날카롭고 쾌감 있는 롤·피치 뱅킹
  const latNorm=clamp(S.vx/Math.max(1,26+S.speed*0.35),-1,1);
  const bankT=flying?(-iv.x*0.95-latNorm*0.28):(-iv.x*0.5);
  player.rotation.z=lerp(player.rotation.z,bankT,Math.min(1,dt*7.5));
  player.rotation.x=lerp(player.rotation.x,iv.y*0.5,Math.min(1,dt*7.5));
  player.rotation.y=lerp(player.rotation.y,-iv.x*0.34,Math.min(1,dt*7.5));
  // 벽 재활용
  for(let i=wallGroup.children.length-1;i>=0;i--){
    const seg=wallGroup.children[i];
    if(seg.userData.z0+SEG_LEN<pz-SEG_LEN){
      const nz=seg.userData.z0+SEG*SEG_LEN;
      const fresh=makeWallSegment(nz);
      wallGroup.remove(seg);disposeSegment(seg);wallGroup.add(fresh);
    }
  }
  // 링·금화 애니메이션
  for(let i=0;i<ringMeshes.length;i++){
    const m=ringMeshes[i];
    if(Math.abs(m.position.z-pz)<280){
      m.rotation.z+=dt*0.55;
      const s=1+Math.sin(t*3+i)*0.045;m.scale.set(s,s,s);
      m.material.emissiveIntensity=1.35+Math.sin(t*4.2+i*1.7)*0.55;
      const g=m.userData.glow;
      if(g){const gs=5.6+Math.sin(t*3.2+i)*0.7;g.scale.set(gs,gs,1);g.material.opacity=0.15+0.07*Math.sin(t*4.4+i);}
    }
  }
  for(let i=0;i<coinMeshes.length;i++){
    const m=coinMeshes[i];
    if(Math.abs(m.position.z-pz)<280){
      m.rotation.y+=dt*3.2;
      const g=m.userData.glint;
      if(g){const k=0.55+0.75*Math.pow(0.5+0.5*Math.sin(t*6.2+i*2.1),3);g.scale.set(k,k,1);g.material.opacity=0.25+0.65*k;}
    }
  }
  // 눈 (둥근 소프트 글로우 눈송이)
  {
    const sp=snow.geometry.attributes.position;
    for(let i=0;i<sp.count;i++){
      let y=sp.getY(i)-dt*3.2;if(y<-2)y=46;
      sp.setY(i,y);
      let z=sp.getZ(i);if(z<pz-30)z+=230;if(z>pz+200)z-=230;
      sp.setZ(i,z);
    }
    sp.needsUpdate=true;
    snow.position.x=px*0.6;
  }
  // 바람 줄기(스피드라인)
  {
    const lp=speedLines.geometry.attributes.position;
    speedLines.material.opacity=spdK*0.85;
    speedLines.visible=spdK>0.02;
    if(spdK>0.02){
      const len=3.0+spdK*16;
      for(let i=0;i<lp.count;i+=2){
        let z=lp.getZ(i)-dt*(34+S.speed*1.9);
        if(z<pz-8){z=pz+120+Math.random()*40;lp.setX(i,px+(Math.random()-0.5)*54);lp.setY(i,py+(Math.random()-0.5)*30);lp.setX(i+1,lp.getX(i));lp.setY(i+1,lp.getY(i));}
        lp.setZ(i,z);lp.setZ(i+1,z+len);
      }
      lp.needsUpdate=true;
    }
  }
  // 비행운·스파크
  updateTrails(dt,flying,spdK);
  updateSparks(dt);
  // 카메라 (속도 비례 동적 FOV + 뱅킹 롤)
  const camTx=px-iv.x*2.4,camTy=py+3.5;
  camX=lerp(camX,camTx,Math.min(1,dt*5));camY=lerp(camY,camTy,Math.min(1,dt*5));
  S.shake=Math.max(0,S.shake-dt*1.6);
  const shx=(Math.random()-0.5)*S.shake,shy=(Math.random()-0.5)*S.shake;
  camera.position.set(camX+shx,camY+shy,pz-11.2);
  camera.lookAt(px+iv.x*3.4,py-0.6,pz+24);
  camera.rotation.z+=-iv.x*0.105-latNorm*0.03;
  const fovT=62+spdK*24+(racing?2:0);
  if(Math.abs(camera.fov-fovT)>0.1){camera.fov=lerp(camera.fov,fovT,Math.min(1,dt*4.5));camera.updateProjectionMatrix();}
  // 하늘·설산·헤이즈·태양 따라오기 + 3점 조명
  if(skyDome)skyDome.position.copy(camera.position);
  if(peakRing)peakRing.position.set(camera.position.x,0,camera.position.z);
  if(hazeBand)hazeBand.position.set(camera.position.x,camera.position.y,camera.position.z);
  if(sunSpr)sunSpr.position.set(camera.position.x+150,camera.position.y+105,camera.position.z+470);
  if(sunLight){sunLight.position.set(px+150,py+95,pz+300);sunLight.target.position.set(px,py,pz);sunLight.target.updateMatrixWorld();}
  if(rimLight){rimLight.position.set(px-90,py+80,pz-140);rimLight.target.position.set(px,py,pz);rimLight.target.updateMatrixWorld();}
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
