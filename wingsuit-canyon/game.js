(function(){
"use strict";
const $=id=>document.getElementById(id);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const QS=new URLSearchParams(location.search);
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
  isHost:false,room:"",meta:null,players:{},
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
  FB.players.on("value",snap=>{S.players=snap.val()||{};renderLobby();updateRankBar();if(S.mode==="result")renderResult();});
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

/* ================= 3D 월드 ================= */
let renderer,scene,camera,player,snow,snowPos,speedLines,ringMeshes=[],coinMeshes=[],spireMeshes=[],wallGroup,finishGate;
const SEG=40,SEG_LEN=50;
function canyonHalf(z){return 17+Math.sin(z*0.008)*4+Math.sin(z*0.021+1.7)*2.2;}
function canyonCenter(z){return Math.sin(z*0.0045)*10+Math.sin(z*0.011+0.6)*4;}
function makeWallSegment(z0){
  // 좌/우 암벽: 층층이 쌓인 버텍스 컬러 지오메트리
  const group=new THREE.Group();
  const rows=7,cols=5;
  [-1,1].forEach(side=>{
    const pos=[],col=[],idx=[];
    const rock=new THREE.Color(0x5b6b7d),rock2=new THREE.Color(0x3d4c5e),snowC=new THREE.Color(0xeef6ff),shadow=new THREE.Color(0x2c3a4a);
    for(let r=0;r<=rows;r++){
      for(let c=0;c<=cols;c++){
        const z=z0+(c/cols)*SEG_LEN;
        const h=(r/rows)*46;
        const jitter=Math.sin(z*0.35+r*2.1+side)*1.6+Math.sin(z*0.09+r)*2.4;
        const x=canyonCenter(z)+side*(canyonHalf(z)+r*3.4+jitter*(r/rows));
        pos.push(x,h-6,z);
        let cc;
        if(r>=rows-1)cc=snowC;else if(r%2===0)cc=rock;else cc=rock2;
        if(r===0)cc=shadow;
        const v=0.92+((Math.sin(z*1.7+r*7.3)*0.5+0.5)*0.16);
        col.push(cc.r*v,cc.g*v,cc.b*v);
      }
    }
    for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
      const a=r*(cols+1)+c,b=a+1,d=a+cols+1,e=d+1;
      if(side<0)idx.push(a,d,b,b,d,e);else idx.push(a,b,d,b,e,d);
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));
    g.setAttribute("color",new THREE.Float32BufferAttribute(col,3));
    g.setIndex(idx);g.computeVertexNormals();
    group.add(new THREE.Mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.95,flatShading:true})));
  });
  // 바닥 눈길 (수평면: y=-6 고정, z를 앞뒤로 — 노멀이 위(+Y)를 향한다)
  const fg=new THREE.PlaneGeometry(90,SEG_LEN,8,4);
  const fp=fg.attributes.position;
  const fcol=[];
  const snowFloor=new THREE.Color(0xcfe4f5);
  for(let i=0;i<fp.count;i++){
    const lx=fp.getX(i),ly=fp.getY(i),z=z0+SEG_LEN/2-ly;
    fp.setX(i,canyonCenter(z)+lx);fp.setY(i,-6);fp.setZ(i,z);
    const fv=0.99-clamp((Math.abs(lx)/canyonHalf(z)-0.42)/0.9,0,1)*0.30-((Math.sin(z*0.26+lx*0.17)*0.5+0.5)*0.10);
    fcol.push(snowFloor.r*fv,snowFloor.g*fv,snowFloor.b*fv);
  }
  fg.setAttribute("color",new THREE.Float32BufferAttribute(fcol,3));
  fg.computeVertexNormals();
  const floor=new THREE.Mesh(fg,new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.92,side:THREE.DoubleSide}));
  floor.rotation.x=0;group.add(floor);
  group.userData.z0=z0;
  return group;
}
function buildPlayer(){
  const g=new THREE.Group();
  const orange=new THREE.MeshStandardMaterial({color:0xff6a00,roughness:0.55});
  const dark=new THREE.MeshStandardMaterial({color:0x1c2733,roughness:0.6});
  const body=new THREE.Mesh(new THREE.CapsuleGeometry(0.34,1.15,6,12),orange);
  body.rotation.x=Math.PI/2;g.add(body);
  const head=new THREE.Mesh(new THREE.SphereGeometry(0.30,20,16),new THREE.MeshStandardMaterial({color:0xf2c49b,roughness:0.6}));
  head.position.set(0,0.08,0.95);g.add(head);
  const helmet=new THREE.Mesh(new THREE.SphereGeometry(0.335,20,12,0,Math.PI*2,0,Math.PI*0.55),new THREE.MeshStandardMaterial({color:0x111c28,roughness:0.35}));
  helmet.position.copy(head.position);g.add(helmet);
  const goggle=new THREE.Mesh(new THREE.TorusGeometry(0.24,0.055,8,20),new THREE.MeshStandardMaterial({color:0x0ea5e9,roughness:0.2,emissive:0x0369a1}));
  goggle.position.set(0,0.10,1.18);g.add(goggle);
  // 윙 막 (좌우)
  [-1,1].forEach(side=>{
    const shape=new THREE.Shape();
    shape.moveTo(0,0.55);shape.lineTo(side*1.85,0.15);shape.lineTo(side*1.7,-0.75);shape.lineTo(side*0.42,-0.95);shape.lineTo(0,-0.55);shape.closePath();
    const geo=new THREE.ShapeGeometry(shape);
    const wing=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:0xff7a1a,roughness:0.6,side:THREE.DoubleSide,emissive:0x431407}));
    wing.rotation.x=-Math.PI/2;wing.position.y=-0.02;g.add(wing);
    const arm=new THREE.Mesh(new THREE.CapsuleGeometry(0.11,1.5,4,8),orange);
    arm.rotation.z=side*Math.PI/2.25;arm.position.set(side*0.95,0.02,0.25);g.add(arm);
    const leg=new THREE.Mesh(new THREE.CapsuleGeometry(0.13,0.95,4,8),dark);
    leg.rotation.x=Math.PI/2;leg.position.set(side*0.22,-0.02,-1.05);g.add(leg);
  });
  return g;
}
function initGL(){
  renderer=new THREE.WebGLRenderer({canvas:$("gl"),antialias:true,powerPreference:"high-performance"});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
  scene=new THREE.Scene();
  scene.background=new THREE.Color(0x9fd3f2);
  scene.fog=new THREE.Fog(0xc4e2f5,90,340);
  camera=new THREE.PerspectiveCamera(64,innerWidth/innerHeight,0.1,600);
  const sun=new THREE.DirectionalLight(0xfff2d8,2.6);sun.position.set(60,90,-40);scene.add(sun);
  scene.add(new THREE.HemisphereLight(0xbfe3ff,0x5b7a99,1.15));
  // 태양 스프라이트
  const sunSpr=new THREE.Group();
  const sc=document.createElement("canvas");sc.width=sc.height=128;
  const sx=sc.getContext("2d"),gr=sx.createRadialGradient(64,64,0,64,64,64);
  gr.addColorStop(0,"rgba(255,250,226,0.95)");gr.addColorStop(0.32,"rgba(255,238,190,0.46)");gr.addColorStop(0.64,"rgba(255,230,165,0.13)");gr.addColorStop(1,"rgba(255,230,165,0)");
  sx.fillStyle=gr;sx.fillRect(0,0,128,128);
  const sunTex=new THREE.CanvasTexture(sc);sunTex.colorSpace=THREE.SRGBColorSpace;
  const sunHalo=new THREE.Mesh(new THREE.PlaneGeometry(130,130),new THREE.MeshBasicMaterial({map:sunTex,transparent:true,depthWrite:false,fog:false,toneMapped:false,side:THREE.DoubleSide}));
  sunHalo.position.z=2;sunSpr.add(sunHalo);
  const sunCore=new THREE.Mesh(new THREE.CircleGeometry(13,32),new THREE.MeshBasicMaterial({color:0xfffdf0,fog:false,side:THREE.DoubleSide,toneMapped:false}));
  sunSpr.add(sunCore);
  sunSpr.position.set(90,95,420);sunSpr.name="sun";scene.add(sunSpr);
  wallGroup=new THREE.Group();scene.add(wallGroup);
  for(let i=0;i<SEG;i++)wallGroup.add(makeWallSegment(i*SEG_LEN-SEG_LEN));
  player=buildPlayer();scene.add(player);
  // 눈 입자
  const N=900;snowPos=new Float32Array(N*3);
  for(let i=0;i<N;i++){snowPos[i*3]=(Math.random()-0.5)*90;snowPos[i*3+1]=Math.random()*45;snowPos[i*3+2]=Math.random()*220-30;}
  const sg=new THREE.BufferGeometry();sg.setAttribute("position",new THREE.BufferAttribute(snowPos,3));
  snow=new THREE.Points(sg,new THREE.PointsMaterial({color:0xffffff,size:0.35,transparent:true,opacity:0.85}));
  scene.add(snow);
  // 바람 줄기
  const ln=70,lp=new Float32Array(ln*6);
  for(let i=0;i<ln;i++){
    const x=(Math.random()-0.5)*46,y=Math.random()*34+2,z=Math.random()*160;
    lp.set([x,y,z,x,y,z+3.5],i*6);
  }
  const lg=new THREE.BufferGeometry();lg.setAttribute("position",new THREE.BufferAttribute(lp,3));
  speedLines=new THREE.LineSegments(lg,new THREE.LineBasicMaterial({color:0xffffff,transparent:true,opacity:0}));
  scene.add(speedLines);
  buildCourse(S.seed);
  resize();addEventListener("resize",resize);
  requestAnimationFrame(loop);
}
function resize(){if(!renderer)return;renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();}

/* 코스: 링·금화·바위 첨탑 (시드 고정 = 전원 같은 코스) */
let courseItems=[];
function buildCourse(seed){
  ringMeshes.forEach(m=>scene.remove(m));coinMeshes.forEach(m=>scene.remove(m));spireMeshes.forEach(m=>scene.remove(m));
  if(finishGate)scene.remove(finishGate);
  ringMeshes=[];coinMeshes=[];spireMeshes=[];courseItems=[];
  const rnd=mulberry(seed*7919+13);
  const ringMat=new THREE.MeshStandardMaterial({color:0x22d3ee,emissive:0x0891b2,emissiveIntensity:1.6,roughness:0.3});
  const coinMat=new THREE.MeshStandardMaterial({color:0xffc21a,emissive:0x92600a,emissiveIntensity:0.9,metalness:0.75,roughness:0.25});
  const rockMat=new THREE.MeshStandardMaterial({color:0x54677c,roughness:0.95,flatShading:true});
  for(let z=90;z<GOAL-40;z+=62+rnd()*36){
    const cx=canyonCenter(z)+(rnd()-0.5)*canyonHalf(z)*0.9;
    const cy=7+rnd()*17;
    const ring=new THREE.Mesh(new THREE.TorusGeometry(3.4,0.32,12,36),ringMat.clone());
    ring.position.set(cx,cy,z);scene.add(ring);ringMeshes.push(ring);
    courseItems.push({type:"ring",x:cx,y:cy,z:z,mesh:ring,done:false});
  }
  for(let z=60;z<GOAL-20;z+=34+rnd()*30){
    const side=rnd()<0.5?-1:1;
    const cx=canyonCenter(z)+side*(canyonHalf(z)-2.2-rnd()*2);
    const cy=5+rnd()*20;
    const coin=new THREE.Mesh(new THREE.CylinderGeometry(1.05,1.05,0.22,24),coinMat);
    coin.rotation.x=Math.PI/2;coin.position.set(cx,cy,z);scene.add(coin);coinMeshes.push(coin);
    courseItems.push({type:"coin",x:cx,y:cy,z:z,mesh:coin,done:false});
  }
  for(let z=130;z<GOAL-60;z+=85+rnd()*55){
    const cx=canyonCenter(z)+(rnd()-0.5)*canyonHalf(z)*1.1;
    const h=10+rnd()*16;
    const sp=new THREE.Mesh(new THREE.ConeGeometry(2.6+rnd()*1.6,h,7),rockMat);
    sp.position.set(cx,h/2-4,z);scene.add(sp);spireMeshes.push(sp);
    const cap=new THREE.Mesh(new THREE.ConeGeometry(1.5,3.4,7),new THREE.MeshStandardMaterial({color:0xeef6ff,roughness:0.9,flatShading:true}));
    cap.position.set(cx,h-4.6,z);scene.add(cap);spireMeshes.push(cap);
    courseItems.push({type:"spire",x:cx,y:h-4,z:z,mesh:sp,done:false});
  }
  finishGate=new THREE.Group();
  const fm=new THREE.MeshStandardMaterial({color:0x111c28,roughness:0.5});
  [-1,1].forEach(s=>{
    const pole=new THREE.Mesh(new THREE.CylinderGeometry(0.5,0.5,34,10),fm);
    pole.position.set(canyonCenter(GOAL)+s*(canyonHalf(GOAL)-1),13,GOAL);finishGate.add(pole);
  });
  const banner=new THREE.Mesh(new THREE.BoxGeometry(canyonHalf(GOAL)*2,3.2,0.4),new THREE.MeshStandardMaterial({color:0xff7a1a,emissive:0x7c2d12,emissiveIntensity:0.7}));
  banner.position.set(canyonCenter(GOAL),29,GOAL);finishGate.add(banner);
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
  const list=Object.values(S.players);
  $("roomCode").textContent=S.room||"----";
  $("playerCount").textContent="참가자 "+list.length+"명 / 최대 96명";
  $("playerList").innerHTML=list.map(p=>"<span>"+escapeHtml(p.name||"익명")+"</span>").join("");
  $("lobbyKicker").textContent=S.isHost?"진행자 대기실":"참가자 대기실";
  $("lobbyTitle").textContent=S.isHost?"방이 열렸습니다":"입장 완료";
  $("lobbySub").textContent=S.isHost?"참가자에게 방 코드를 알려주세요. 전원 동시 출발합니다.":"진행자가 시작하면 3·2·1 후 동시 출발합니다.";
  $("hostSettings").style.display=S.isHost?"block":"none";
  $("startBtn").style.display=S.isHost?"block":"none";
  syncSeg($("speedSeg"),S.speedLevel);syncSeg($("timeSeg"),S.timeLimit);
  $("settingNote").textContent="적용 설정: 속도 "+S.speedLevel+"단계(최고 "+SPEED_LEVELS[S.speedLevel]+"km/h) · 제한시간 "+(S.timeLimit===90?"1분 30초":S.timeLimit===60?"1분":S.timeLimit+"초")+(S.isHost?" — 바꾸면 전원에게 동일 적용됩니다.":"");
}
function syncSeg(seg,val){seg.querySelectorAll("button").forEach(b=>b.classList.toggle("on",Number(b.dataset.v)===Number(val)));}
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
async function createRoom(){
  if(!getName())return;
  initAudio();startMusic();
  if(!FB.ok){toast("실시간 연결이 안 돼 방을 만들 수 없어요. 연습 모드를 이용해 주세요");return;}
  S.isHost=true;S.room=roomCode();S.players={};
  bindRoom(S.room);
  await FB.meta.set({state:"wait",round:1,speedLevel:S.speedLevel,timeLimit:S.timeLimit,seed:Math.floor(Math.random()*1e6),hostUid:S.uid,createdAt:Date.now()});
  await FB.players.child(S.uid).set({name:S.name,score:0,dist:0,joinedAt:Date.now(),host:true});
  gotoLobby("방 코드 "+S.room+" — 참가자에게 알려주세요");
}
async function joinRoom(codeOverride){
  if(!getName())return;
  initAudio();startMusic();
  const code=(codeOverride||$("codeIn").value).trim().toUpperCase().replace(/[^A-Z0-9]/g,"");
  if(code.length<4){toast("방 코드를 입력해 주세요");return;}
  if(!FB.ok){toast("실시간 연결이 안 돼 입장할 수 없어요");return;}
  const snap=await FB.db.ref("rooms/wingsuit-canyon/"+code).once("value");
  const room=snap.val();
  if(!room||!room.meta){toast("방을 찾을 수 없어요. 코드를 확인해 주세요");return;}
  const count=room.players?Object.keys(room.players).length:0;
  const already=room.players&&room.players[S.uid];
  if(count>=MAX_PLAYERS&&!already){toast("방이 가득 찼습니다. 한 방에는 최대 96명까지 들어갈 수 있어요");return;}
  S.isHost=false;S.room=code;bindRoom(code);
  await FB.players.child(S.uid).set({name:S.name,score:0,dist:0,joinedAt:Date.now()});
  gotoLobby("입장 완료 — 진행자가 시작하면 동시 출발합니다");
}
$("hostBtn").addEventListener("click",createRoom);
$("joinBtn").addEventListener("click",()=>joinRoom());
$("practiceBtn").addEventListener("click",()=>{if(!getName())return;initAudio();startMusic();S.mode="practice";show("v-practice");});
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
  S.room="";S.isHost=false;S.mode="entry";show("v-entry");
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
$("homeBtn").addEventListener("click",()=>{S.mode="entry";show("v-entry");});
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
        }else if(it.type==="coin"&&d2<6.5){
          it.done=true;S.coins++;S.score+=1;sfx("coin");pop("금화 +1","#FBBF24");it.mesh.visible=false;
        }else if(it.type==="spire"&&d2<7&&S.y<it.y+2&&S.hitCd<=0){
          it.done=true;S.hits++;S.score-=0.5;S.hitCd=1.1;S.shake=0.8;sfx("hit");pop("충돌 -0.5","#FCA5A5");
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
  const pz=racing?S.dist:0;
  const px=racing?S.x:canyonCenter(6)+Math.sin(t*0.7)*2;
  const py=racing?S.y:15+Math.sin(t*1.4)*0.7;
  player.position.set(px,py,pz);
  const iv=inputVec();
  player.rotation.z=lerp(player.rotation.z,-iv.x*0.85,Math.min(1,dt*6));
  player.rotation.x=lerp(player.rotation.x,iv.y*0.38,Math.min(1,dt*6));
  player.rotation.y=lerp(player.rotation.y,-iv.x*0.3,Math.min(1,dt*6));
  // 벽 재활용
  wallGroup.children.forEach(seg=>{
    if(seg.userData.z0+SEG_LEN<pz-SEG_LEN){
      const nz=seg.userData.z0+SEG*SEG_LEN;
      const fresh=makeWallSegment(nz);
      wallGroup.remove(seg);wallGroup.add(fresh);
    }
  });
  // 링·금화 애니메이션
  ringMeshes.forEach((m,i)=>{if(Math.abs(m.position.z-pz)<260){m.rotation.z+=dt*0.7;const s=1+Math.sin(t*3+i)*0.04;m.scale.set(s,s,s);}});
  coinMeshes.forEach(m=>{if(Math.abs(m.position.z-pz)<260)m.rotation.y+=dt*3.2;});
  // 눈
  const sp=snow.geometry.attributes.position;
  for(let i=0;i<sp.count;i++){
    let y=sp.getY(i)-dt*3.2;if(y<0)y=45;
    sp.setY(i,y);
    let z=sp.getZ(i);if(z<pz-30)z+=220;if(z>pz+220)z-=220;
    sp.setZ(i,z);
  }
  sp.needsUpdate=true;
  snow.position.x=px*0.6;
  // 바람 줄기
  const lp=speedLines.geometry.attributes.position;
  const spdK=S.mode==="race"?clamp(S.speed/68,0,1):0;
  speedLines.material.opacity=spdK*0.55;
  if(spdK>0.05){
    for(let i=0;i<lp.count;i+=2){
      let z=lp.getZ(i)-dt*(30+S.speed*1.6);
      if(z<pz-6){z=pz+150+Math.random()*30;lp.setX(i,px+(Math.random()-0.5)*46);lp.setY(i,py+(Math.random()-0.5)*30);lp.setX(i+1,lp.getX(i));lp.setY(i+1,lp.getY(i));}
      lp.setZ(i,z);lp.setZ(i+1,z+3.5+spdK*5);
    }
    lp.needsUpdate=true;
  }
  // 카메라
  const camTx=px-iv.x*2.2,camTy=py+3.4;
  camX=lerp(camX,camTx,Math.min(1,dt*4.5));camY=lerp(camY,camTy,Math.min(1,dt*4.5));
  S.shake=Math.max(0,S.shake-dt*1.6);
  const shx=(Math.random()-0.5)*S.shake,shy=(Math.random()-0.5)*S.shake;
  camera.position.set(camX+shx,camY+shy,pz-11.5);
  camera.lookAt(px+iv.x*3,py-0.6,pz+22);
  camera.rotation.z+=-iv.x*0.07;
  const fovT=64+spdK*16;
  if(Math.abs(camera.fov-fovT)>0.1){camera.fov=lerp(camera.fov,fovT,Math.min(1,dt*4));camera.updateProjectionMatrix();}
  const sun=scene.getObjectByName("sun");
  if(sun)sun.position.set(px+90,95,pz+420);
  renderer.render(scene,camera);
}

/* ================= 시작 ================= */
try{const n=localStorage.getItem("wc_name");if(n)$("nameIn").value=n;}catch(e){}
initFB();initGL();
const qRoom=(QS.get("room")||"").toUpperCase();
if(qRoom)$("codeIn").value=qRoom;
if(QS.get("host")==="1"){/* 진행자 주소로 들어온 경우 */}
window.__WC={S,FB,createRoom,joinRoom,startCountdown,sortedPlayers};
})();
