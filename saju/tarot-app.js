
(function(){
'use strict';

/* ── 서아 · 속마음 타로 · 무료 1장 → 유료 6장 스프레드 + AI 장문 리딩 + PDF ──
 *   2026-12-13 개편. 무료는 1장, 유료(5,900원)는 무료 카드를 ①번에 둔 채
 *   나머지 5장을 직접 뽑아 6장 스프레드를 완성하고, 워커(/api/tarot-ai-report)가
 *   gpt-4o로 3,000자 안팎의 장문 리딩을 만든다. 리딩은 PDF로 저장할 수 있다.
 */

var C=window.SEOA_CARDS;
var CARDS=C.CARDS, THEMES=C.THEMES, POS=C.POS, FREE_V=C.FREE_V, DEEP_V=C.DEEP_V;

var $=function(id){return document.getElementById(id)};
var state={theme:null,concern:'',deck:[],picks:[],deep:false};
var els=[];

var AI_URL='https://saju-payment.saju-jungjinyoung.workers.dev/api/tarot-ai-report';
var FB_DB='https://jy-run-100m-default-rtdb.asia-southeast1.firebasedatabase.app';
var BANK_CODES_PATH='rooms/saju_bank/codes';
var BANK_ACCOUNT={bank:'신한은행',number:'110-378-485990',holder:'정진영'};
var DEEP_PRICE=5900;
var UNLOCK_KEY='saju_tarot_unlock_v2';
var TOKEN_KEY='saju_tarot_token_v2';
var PENDING_KEY='saju_tarot_pending_v2';
var AI_PREFIX='saju_tarot_ai_v2:';
var AI_CACHE_MS=30*24*60*60*1000;
var TAROT_BIZ={
  name:'스마일브라더',ceo:'정진영',num:'661-48-00393',
  mopt:'제2026-서울중랑-0639호',mail:'star1010245@gmail.com',tel:'010-8544-7009'
};

function shuffle(a){var r=a.slice(),i,j,t;for(i=r.length-1;i>0;i--){j=Math.floor(Math.random()*(i+1));t=r[i];r[i]=r[j];r[j]=t;}return r;}

/* ══ 시작 화면 ═════════════════════════════════════════════════ */
var themeBtns=[].slice.call(document.querySelectorAll('.theme'));
themeBtns.forEach(function(b){
  b.addEventListener('click',function(){
    themeBtns.forEach(function(x){x.classList.remove('on')});
    b.classList.add('on');
    state.theme=b.getAttribute('data-t');
    var btn=$('btnStart'); btn.disabled=false; btn.textContent='카드 스물두 장 펼치기';
  });
});

var ta=$('concern');
ta.addEventListener('input',function(){
  state.concern=ta.value;
  $('concernCnt').textContent=ta.value.length+'/80';
});

/* ══ 카드 부채 ═════════════════════════════════════════════════ */
function buildFan(){
  var fan=$('fan'); fan.innerHTML=''; els=[];
  /* 이미 놓인 카드는 부채에서 뺀다(같은 카드가 두 번 나오지 않게) */
  var used={};
  state.picks.forEach(function(p){ if(p) used[p.c.ko]=1; });
  var pool=CARDS.filter(function(c){ return !used[c.ko]; });
  var order=shuffle(pool);
  state.deck=order.map(function(c){return {c:c,rev:Math.random()<0.5,picked:false}});
  state.deck.forEach(function(item,i){
    var el=document.createElement('div');
    el.className='fcard'; el.setAttribute('role','button'); el.setAttribute('tabindex','0');
    el.setAttribute('aria-label','카드 '+(i+1));
    el.innerHTML='<div class="fc-in">'+
      '<div class="fc-side fc-back"></div>'+
      '<div class="fc-side fc-front'+(item.rev?' rev':'')+'" aria-hidden="true">'+
        '<span class="sym">'+item.c.sym+'</span>'+
        '<span class="nm">'+item.c.ko+'</span>'+
        '<span class="rv">'+(item.rev?'역':'')+'</span>'+
      '</div></div>';
    el.addEventListener('click',function(){pick(i)});
    el.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();pick(i)}});
    fan.appendChild(el);
    els.push(el);
  });
  layoutFan(true);
  window.setTimeout(function(){
    els.forEach(function(el){ el.style.transition=''; el.style.transform=''; el.style.opacity=''; });
  }, 1200);
}

function layoutFan(deal){
  var fan=$('fan'); var W=fan.clientWidth||358; var n=els.length;
  var twoRow = W < 540;
  var cw = twoRow ? 50 : (W<620?54:(W<780?60:64));
  var per = twoRow ? Math.ceil(n/2) : n;
  var rowH = Math.round(cw*1.56);
  var gapY = 10;
  fan.style.setProperty('--fw',cw+'px');
  fan.style.height = twoRow ? (rowH*2 + gapY + 44) + 'px' : (rowH + 78) + 'px';
  els.forEach(function(el,i){
    var row = (twoRow && i >= per) ? 1 : 0;
    var j = row ? (i - per) : i;
    var cnt = row ? (n - per) : per;
    var step = (W - cw - 8) / Math.max(1,(cnt - 1));
    var t = (j/Math.max(1,(cnt-1))) - 0.5;
    var rot = t * 2 * (twoRow ? 16 : 21);
    el.style.setProperty('--cw', cw+'px');
    el.style.setProperty('--rot', rot.toFixed(2)+'deg');
    el.style.left = (4 + j*step) + 'px';
    el.style.bottom = (twoRow ? (row === 0 ? rowH + gapY + 20 : 20) : 30) + 'px';
    el.style.zIndex = String(row ? i + 60 : i + 1);
    if(deal){
      el.style.transition='none';
      el.style.transform='translateY(34px) rotate(0deg) scale(.55)';
      el.style.opacity='0';
    }
  });
  if(deal){
    requestAnimationFrame(function(){
      els.forEach(function(el,i){
        el.style.transition='transform .58s cubic-bezier(.22,.85,.25,1) '+Math.round(i*17)+'ms, filter .3s, opacity .35s '+Math.round(i*12)+'ms';
        el.style.transform='translateY(0) rotate(var(--rot)) scale(1)';
        el.style.opacity='1';
      });
    });
  }
}

function maxPick(){ return state.deep?6:1; }

function updateSlots(){
  var unlocked=isDeepOpen();
  [].slice.call(document.querySelectorAll('#slots .slot')).forEach(function(s,i){
    var item=state.picks[i];
    s.classList.toggle('on',!!item);
    s.classList.toggle('now',!item && i===state.picks.length);
    s.classList.toggle('lock',!item && i>0 && !unlocked);
    s.querySelector('.s-t').textContent=POS[i].t;
    s.querySelector('.s-c').innerHTML=item
      ? item.c.ko+'<span class="s-r">'+(item.rev?'역방향':'정방향')+'</span>'
      : '—';
  });
}

function updateHead(){
  var T=THEMES[state.theme];
  $('pickTheme').textContent=T.name+(state.deep?' · 여섯 장 스프레드':' · 한 장의 거울');
  var n=state.picks.length, max=maxPick();
  var ord=['첫','두','세','네','다섯','여섯'];
  if(n<max){
    $('pickStep').innerHTML='스물두 장 중 <b>'+ord[n]+' 번째</b> 카드를 골라 주세요';
    $('pickPos').textContent=(n+1)+' · '+POS[n].t;
  }else{
    $('pickStep').innerHTML=(state.deep?'여섯 장이 모두 놓였어요':'한 장이 놓였어요')+' · <b>이제 읽어 볼까요</b>';
    $('pickPos').textContent=state.deep?'여섯 장의 거울':'한 장의 거울';
  }
}

function pick(i){
  if(state.picks.length>=maxPick()) return;
  var item=state.deck[i];
  if(!item || item.picked) return;
  item.picked=true;
  state.picks.push(item);
  var el=els[i];
  el.style.zIndex='99';
  el.classList.add('picked');
  setTimeout(function(){ el.classList.add('flip'); },90);
  els.forEach(function(x,j){ if(j!==i && !state.deck[j].picked) x.classList.add('dim'); });
  updateSlots(); updateHead();
  var fanEl=$('fanHint');
  if(state.picks.length>=maxPick()){
    fanEl.textContent=(state.deep?'여섯 장을 모두 뽑았어요':'한 장을 뽑았어요')+' · 아래 버튼을 눌러 주세요';
    var btn=$('btnRead'); btn.disabled=false;
    btn.textContent=state.deep?'서아에게 심층 리딩 받기':'한 장의 거울 읽기';
  }else{
    fanEl.textContent='한 장 더 · 손이 가는 카드를 눌러 주세요';
  }
  if(navigator.vibrate){ try{navigator.vibrate(12)}catch(e){} }
}

/* ══ 리딩 ══════════════════════════════════════════════════════ */
function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')}
function josa(word){var s=String(word),c=s.charCodeAt(s.length-1);if(!(c>=0xAC00&&c<=0xD7A3))return '가';return ((c-0xAC00)%28)?'이':'가';}

function cardBlock(p,i){
  var c=p.c, T=THEMES[state.theme];
  return '<article class="rd">'+
      '<div class="rd-top">'+
        '<div class="rd-mini"><span class="sym'+(p.rev?' rv':'')+'">'+c.sym+'</span><span class="nn">'+esc(c.n)+'</span></div>'+
        '<div><div class="rd-pos">'+(i+1)+' · '+esc(POS[i].t)+'</div>'+
        '<div class="rd-name">'+esc(c.ko)+'</div>'+
        '<div class="rd-meta">'+esc(c.n)+' · '+esc(c.en)+' · <b>'+(p.rev?'역방향':'정방향')+'</b></div></div>'+
      '</div>'+
      '<p class="rd-lead">'+esc(c.t[state.theme])+'</p>'+
      '<p class="rd-body">'+esc(p.rev?c.rv:c.up)+'</p>'+
      '<span class="rd-tag">🔑 '+esc(c.k)+' · 흐름 '+esc(c.tm)+'</span>'+
    '</article>';
}

function renderResult(){
  var T=THEMES[state.theme], picks=state.picks;
  syncUnlockSig();
  $('resTheme').textContent=T.name+(state.deep?' · 여섯 장 스프레드':' · 한 장의 거울');
  var d=new Date();
  $('resDate').textContent=d.getFullYear()+'. '+(d.getMonth()+1)+'. '+d.getDate()+'.';
  var cEl=$('resConcern');
  if(state.concern && state.concern.trim()){ cEl.hidden=false; cEl.textContent='적어 주신 고민 — '+state.concern.trim(); }
  else { cEl.hidden=true; }

  var revN=picks.filter(function(p){return p.rev}).length;
  var vText;
  if(state.deep){
    var band = revN<=0 ? 0 : (revN<=2 ? 1 : (revN<=4 ? 2 : 3));
    vText=(DEEP_V[state.theme]||T.v)[band];
  }
  else { vText=(FREE_V[state.theme]||T.v)[picks[0].rev?1:0]; }
  $('resVerdict').innerHTML='“'+esc(vText)+'”';

  var html='';
  picks.forEach(function(p,i){ html+=cardBlock(p,i); });
  $('resCards').innerHTML=html;

  if(state.deep && picks.length>=6){
    renderSynth();
    $('resFree').hidden=true;
  }else{
    $('resSynth').hidden=true; $('resFinal').hidden=true;
    $('resFree').hidden=false;
    renderFree();
  }
  refreshDeep();
}

/* 무료 한 장 리딩 */
function renderFree(){
  var T=THEMES[state.theme], p=state.picks[0], c=p.c;
  $('resFreeTitle').textContent='서아의 한 장 리딩 — '+c.ko+(p.rev?' (역방향)':'');
  var body='<p><b>'+esc(c.ko)+'</b>'+josa(c.ko)+' 지금 손님의 자리에 놓였어요. '+
      '이 카드는 <b>'+esc(c.k)+'</b>의 결을 가진 카드예요. '+
      (p.rev?'거꾸로 누워 있어서, 그 기운이 겉으로 나오지 못하고 안쪽에서만 맴돌고 있습니다.':'바른 방향으로 누워 있어서, 그 기운이 이미 밖으로 나오고 있습니다.')+'</p>'+
    '<p>'+esc(T.spicy)+'</p>'+
    '<p>이 카드가 가리키는 흐름은 <b>'+esc(c.tm)+'</b>이에요. 그 시간을 어기면 같은 카드도 반대로 읽힙니다.</p>'+
    '<p>여기까지가 한 장이 말해 주는 전부예요. <b>'+esc(c.ko)+'</b> 한 장은 지금 손님이 서 있는 자리만 비춥니다. '+
      '그 자리에서 <b>무엇이 숨어 있고</b>, <b>언제 움직여야 하고</b>, <b>어떤 말이 어긋나게 하는지</b>는 아직 뒤집히지 않은 다섯 장에 있어요.</p>';
  $('resFreeBody').innerHTML=body;
  $('resFreeRemain').innerHTML='🕯️ 좋은 때 · <b>'+esc(c.tm)+'</b> · 이 카드가 가리키는 흐름 안에서 움직이세요.';
}

/* 6장 종합 */
function renderSynth(){
  var T=THEMES[state.theme], picks=state.picks;
  var c1=picks[0].c,c2=picks[1].c,c3=picks[2].c,c4=picks[3].c,c5=picks[4].c,c6=picks[5].c;
  var flow='<div class="flow">'+picks.map(function(p){return '<span>'+esc(p.c.ko)+'</span>'}).join('<i>→</i>')+'</div>';
  var p2='출발점에는 <b>'+esc(c1.ko)+'</b> — '+esc(c1.k)+'. 그 사람(혹은 그 자리)의 속내는 <b>'+esc(c2.ko)+'</b> — '+esc(c2.k)+'. 그 사이에 <b>'+esc(c3.ko)+'</b>'+josa(c3.ko)+' 숨어 있어요. '+
    (picks[1].rev?'속내 카드가 거꾸로라, 그 마음은 말보다 행동에서 새어 나옵니다.':'속내 카드가 바르게 서 있어, 그 마음이 곧 행동으로 나옵니다.');
  var p3='움직일 때는 <b>'+esc(c4.ko)+'</b>가 가리키는 <b>'+esc(c4.tm)+'</b>. 조심할 것은 <b>'+esc(c5.ko)+'</b> — '+esc(c5.k)+'. '+
    '마지막 문은 <b>'+esc(c6.ko)+'</b>, 흐름은 <b>'+esc(c6.tm)+'</b>이에요. '+(picks[5].rev?'문이 거꾸로 서 있어서 정면으로 밀면 걸립니다. 옆에서 손잡이를 찾으세요.':'문이 앞을 향해 있어요. 한 걸음이면 열립니다.');
  var heavies=picks.filter(function(p){return p.c.h}).map(function(p){return p.c.ko});
  var warn=heavies.length? '<div class="warnbox"><b>'+esc(heavies.join(' · '))+'</b>'+josa(heavies[heavies.length-1])+' 이 판에 나왔어요. 이 카드는 위로가 아니라 브레이크예요. 여섯 장 중 이 카드가 나왔다면 한 번은 멈춰서 살펴보세요.</div>':'';
  $('resSynth').innerHTML='<h3>여섯 장이 함께 말하는 것</h3><div class="sub">SIX MIRRORS</div>'+flow+
    '<p>'+p2+'</p><p>'+p3+'</p><p>'+esc(T.spicy)+'</p>'+warn;
  $('resSynth').hidden=false;
  $('resFinal').innerHTML='<div class="lab">결정적 한 수</div><h3>'+esc(T.ft)+'</h3>'+
    '<p>'+esc(T.fb)+'</p>'+
    '<div class="when">🕯️ 좋은 때 · <b>'+esc(c6.tm)+'</b></div>';
  $('resFinal').hidden=false;
}

function goResult(){
  renderResult();
  $('screenPick').hidden=true;
  $('screenResult').hidden=false;
  window.scrollTo({top:0,behavior:'smooth'});
}

/* ══ 흐름 제어 ═════════════════════════════════════════════════ */
$('btnStart').addEventListener('click',function(){
  if(!state.theme){return}
  state.picks=[]; state.deep=false;
  $('screenStart').hidden=true;
  $('screenResult').hidden=true;
  $('screenPick').hidden=false;
  buildFan();
  updateSlots(); updateHead();
  $('btnRead').disabled=true; $('btnRead').textContent='한 장의 거울 읽기';
  $('fanHint').textContent='카드를 한 장 눌러 주세요 · 손이 가는 카드면 충분해요';
  window.scrollTo({top:0,behavior:'auto'});
});

$('btnRead').addEventListener('click',function(){
  if(state.picks.length>=maxPick()) goResult();
});

$('btnResetPick').addEventListener('click',function(){
  state.picks=[]; state.deep=false; AI.reset();
  $('btnRead').disabled=true; $('btnRead').textContent='한 장의 거울 읽기';
  buildFan(); updateSlots(); updateHead();
});

$('btnDrawAgain').addEventListener('click',function(){
  state.picks=[]; state.deep=false; AI.reset();
  $('screenResult').hidden=true;
  $('screenPick').hidden=false;
  $('btnRead').disabled=true; $('btnRead').textContent='한 장의 거울 읽기';
  $('fanHint').textContent='카드를 한 장 눌러 주세요 · 손이 가는 카드면 충분해요';
  buildFan(); updateSlots(); updateHead();
  window.scrollTo({top:0,behavior:'auto'});
});

$('btnAgain').addEventListener('click',function(){
  state.picks=[]; state.deep=false; state.theme=null; state.concern=''; AI.reset();
  themeBtns.forEach(function(x){x.classList.remove('on')});
  var btn=$('btnStart'); btn.disabled=true; btn.textContent='주제를 먼저 골라 주세요';
  ta.value=''; $('concernCnt').textContent='0/80';
  $('screenPick').hidden=true; $('screenResult').hidden=true; $('screenStart').hidden=false;
  window.scrollTo({top:0,behavior:'smooth'});
});

$('btnSaju').addEventListener('click',function(){ location.href='index.html'; });
$('btnCompat').addEventListener('click',function(){ location.href='index.html#compat'; });

/* ══ 이용권 코드 · 잠금 ════════════════════════════════════════ */
  function sha256Hex(str) {
    function rotr(x, n) { return (x >>> n) | (x << (32 - n)); }
    var K = [
      0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
      0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
      0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
      0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
      0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
      0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
      0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
      0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
    ];
    var bytes = [];
    for (var i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i);
      if (c < 0x80) bytes.push(c);
      else if (c < 0x800) { bytes.push(0xc0 | (c >> 6), 0x80 | (c & 63)); }
      else if (c < 0xd800 || c >= 0xe000) { bytes.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63)); }
      else {
        var c2 = str.charCodeAt(++i);
        var cp = 0x10000 + (((c & 0x3ff) << 10) | (c2 & 0x3ff));
        bytes.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 63), 0x80 | ((cp >> 6) & 63), 0x80 | (cp & 63));
      }
    }
    var bitLen = bytes.length * 8;
    bytes.push(0x80);
    while (bytes.length % 64 !== 56) bytes.push(0);
    var hi = Math.floor(bitLen / 0x100000000), lo = bitLen >>> 0;
    bytes.push((hi >>> 24) & 255, (hi >>> 16) & 255, (hi >>> 8) & 255, hi & 255);
    bytes.push((lo >>> 24) & 255, (lo >>> 16) & 255, (lo >>> 8) & 255, lo & 255);

    var h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    for (var off = 0; off < bytes.length; off += 64) {
      var w = new Array(64);
      for (var t = 0; t < 16; t++) {
        w[t] = ((bytes[off + t * 4] << 24) | (bytes[off + t * 4 + 1] << 16) |
                (bytes[off + t * 4 + 2] << 8) | bytes[off + t * 4 + 3]) >>> 0;
      }
      for (t = 16; t < 64; t++) {
        var s0 = (rotr(w[t - 15], 7) ^ rotr(w[t - 15], 18) ^ (w[t - 15] >>> 3)) >>> 0;
        var s1 = (rotr(w[t - 2], 17) ^ rotr(w[t - 2], 19) ^ (w[t - 2] >>> 10)) >>> 0;
        w[t] = (w[t - 16] + s0 + w[t - 7] + s1) >>> 0;
      }
      var a = h[0], b = h[1], cc = h[2], dd = h[3], e = h[4], f = h[5], g = h[6], hh = h[7];
      for (t = 0; t < 64; t++) {
        var S1 = (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) >>> 0;
        var ch = ((e & f) ^ (~e & g)) >>> 0;
        var temp1 = (hh + S1 + ch + K[t] + w[t]) >>> 0;
        var S0 = (rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) >>> 0;
        var maj = ((a & b) ^ (a & cc) ^ (b & cc)) >>> 0;
        var temp2 = (S0 + maj) >>> 0;
        hh = g; g = f; f = e; e = (dd + temp1) >>> 0;
        dd = cc; cc = b; b = a; a = (temp1 + temp2) >>> 0;
      }
      h[0] = (h[0] + a) >>> 0; h[1] = (h[1] + b) >>> 0; h[2] = (h[2] + cc) >>> 0; h[3] = (h[3] + dd) >>> 0;
      h[4] = (h[4] + e) >>> 0; h[5] = (h[5] + f) >>> 0; h[6] = (h[6] + g) >>> 0; h[7] = (h[7] + hh) >>> 0;
    }
    var out = '';
    for (i = 0; i < 8; i++) out += ('00000000' + h[i].toString(16)).slice(-8);
    return out;
  }

function lsGet(k){ try{ return window.localStorage.getItem(k)||''; }catch(e){ return ''; } }
function lsSet(k,v){ try{ window.localStorage.setItem(k,v); }catch(e){} }
function lsDel(k){ try{ window.localStorage.removeItem(k); }catch(e){} }

function pickSig(){
  if(!state.theme || state.picks.length<6) return '';
  return state.theme+'|'+state.picks.map(function(p){return p.c.n+(p.rev?'r':'u')}).join(',');
}
function tokenRegex(tok){ return /^v1\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{16,}$/.test(String(tok||'')); }
function b64urlJson(s){
  var t=String(s).replace(/-/g,'+').replace(/_/g,'/');
  while(t.length%4) t+='=';
  try{ return JSON.parse(decodeURIComponent(escape(atob(t)))); }catch(e){ return null; }
}
function parseTarotToken(tok){
  if(!tokenRegex(tok)) return null;
  var o=b64urlJson(String(tok).split('.')[1]);
  var t=parseInt(o&&o.t,10);
  if(!(t>=1&&t<=3)) return null;
  return {tier:t,exp:parseInt(o.exp,10)||0};
}
function tokenId(tok){ return sha256Hex('bank:'+String(tok)).slice(0,24); }

function unlockState(){
  try{
    var o=JSON.parse(lsGet(UNLOCK_KEY)||'null');
    if(!o||!o.sig) return null;
    if(o.exp && Number(o.exp)*1000<Date.now()) return null;
    return o;
  }catch(e){ return null; }
}
function isUnlocked(){ var o=unlockState(); return !!(o && o.sig===pickSig()); }
function savedToken(){ var t=lsGet(TOKEN_KEY); return tokenRegex(t)?t:''; }

/* 잠금이 열렸는가 — ① 사용권을 이 기기에서 연 리딩이거나,
 * ② ?code=·이어받기 링크로 들어온 유효 형식의 이용권이 있으면 연다.
 *   ②의 진위는 서버(/api/tarot-ai-report)가 서명으로 확인한다. */
function isDeepOpen(){
  if(isUnlocked()) return true;
  var p=pendingToken();
  return !!(p && tokenRegex(String(p.tok||'')));
}
function saveUnlock(tok){
  var info=parseTarotToken(tok)||{};
  lsSet(UNLOCK_KEY,JSON.stringify({sig:pickSig(),exp:info.exp||0,ts:Date.now()}));
  lsSet(TOKEN_KEY,String(tok));
  lsDel(PENDING_KEY);
}
function pendingToken(){
  try{
    var o=JSON.parse(lsGet(PENDING_KEY)||'null');
    if(!o||!o.tok) return null;
    if(o.exp && Number(o.exp)*1000<Date.now()){ lsDel(PENDING_KEY); return null; }
    return o;
  }catch(e){ return null; }
}

/* 등록부에서 1회용으로 가져오기 — 코드가 실제로 입금 확인된 것인지 확인한다 */
function claimToken(tok){
  var id=tokenId(tok);
  var leaf=FB_DB+'/'+BANK_CODES_PATH+'/'+id+'/used.json';
  var recUrl=FB_DB+'/'+BANK_CODES_PATH+'/'+id+'.json';
  return fetch(recUrl).then(function(r){
    if(!r.ok) return {ok:false,code:'NET'};
    return r.json().then(function(rec){
      if(!rec||!rec.t) return {ok:false,code:'NOT_FOUND'};
      if(rec.exp && Number(rec.exp)*1000<Date.now()) return {ok:false,code:'EXPIRED'};
      if(rec.used) return {ok:false,code:'USED'};
      var stamp=Date.now();
      return fetch(leaf,{method:'PUT',headers:{'content-type':'application/json'},body:String(stamp)})
        .then(function(pr){
          if(!pr.ok) return {ok:false,code:'NET'};
          return fetch(leaf).then(function(cr){return cr.json()}).then(function(cur){
            return (Number(cur)===stamp)?{ok:true,rec:rec}:{ok:false,code:'USED'};
          });
        });
    });
  },function(){ return {ok:false,code:'NET'}; });
}

function redeemMessages(errEl,code){
  if(!errEl) return;
  errEl.innerHTML=(code==='USED')
    ? '이미 사용한 이용권 코드예요. 한 코드는 리딩 1건에만 쓸 수 있어요.'
    : (code==='EXPIRED'
      ? '이용권 코드의 유효기간이 지났어요. 다시 요청해 주세요.'
      : (code==='NET'
        ? '연결이 잠시 불안정해요. 조금 뒤에 다시 한 번 눌러 주세요.'
        : '등록되지 않은 코드예요. 입금 확인이 끝났는지 확인해 주세요.'));
}

function redeemTarotCode(raw,errEl){
  var tok=String(raw||'').trim();
  var info=parseTarotToken(tok);
  if(!info){
    if(errEl) errEl.textContent='이용권 코드 형식이 아니에요. 받은 링크를 그대로 열거나, 코드를 붙여넣어 주세요.';
    return Promise.resolve(false);
  }
  if(info.exp && info.exp*1000<Date.now()){
    if(errEl) errEl.textContent='이용권 코드의 유효기간이 지났어요. 다시 요청해 주세요.';
    return Promise.resolve(false);
  }
  if(errEl) errEl.innerHTML='<span class="spinner"></span>이용권 코드를 확인하는 중이에요…';
  return claimToken(tok).then(function(r){
    /* 이미 다른 기기에서 한 번 열었다면(USED) 서버 서명 확인으로 이어 간다 —
       같은 리딩이니 AI 캐시에서 그대로 나온다. */
    if(!r.ok && r.code!=='USED'){ redeemMessages(errEl,r.code); return false; }
    lsSet(TOKEN_KEY,tok);
    lsSet(UNLOCK_KEY,JSON.stringify({sig:pickSig(),exp:info.exp||0,ts:Date.now()}));
    lsDel(PENDING_KEY);
    if(window.SEOA_DEEP && SEOA_DEEP.closePay) SEOA_DEEP.closePay();
    state.deep=true;
    toast('심층 리딩이 열렸어요 — 테이블에서 다섯 장을 더 뽑아 주세요');
    var rest=state.picks.length<6;
    renderResult();
    if(rest) goPickDeep();
    return true;
  });
}

/* 카드 결제(이지페이·KICC) 후 워커(/verify-payment)가 발급한 HMAC 이용권 토큰으로
 * 여섯 장 심층 리딩을 연다 — 계좌이체 이용권 코드와 같은 토큰 형식(v1.…)이다. */
function applyCardToken(tok){
  var info=parseTarotToken(tok);
  if(!info) return false;
  lsSet(TOKEN_KEY,String(tok));
  lsSet(UNLOCK_KEY,JSON.stringify({sig:pickSig(),exp:info.exp||0,ts:Date.now()}));
  lsDel(PENDING_KEY);
  if(window.SEOA_DEEP && SEOA_DEEP.closePay) SEOA_DEEP.closePay();
  state.deep=true;
  toast('카드 결제가 확인되어 심층 리딩이 열렸어요 — 테이블에서 다섯 장을 더 뽑아 주세요');
  var rest=state.picks.length<6;
  renderResult();
  if(rest) goPickDeep();
  return true;
}

/* ══ 유료 화면 전환 ════════════════════════════════════════════ */
function goPickDeep(){
  state.deep=true;
  $('screenResult').hidden=true;
  $('screenPick').hidden=false;
  $('btnRead').disabled=state.picks.length<6;
  $('btnRead').textContent='서아에게 심층 리딩 받기';
  $('fanHint').textContent='남은 자리를 한 장씩 눌러 주세요 · 손이 가는 카드면 충분해요';
  buildFan(); updateSlots(); updateHead();
  window.scrollTo({top:0,behavior:'auto'});
}

/* 여섯 장이 다 놓이면 이 기기의 잠금 서명을 리딩과 맞춰 둔다 */
function syncUnlockSig(){
  if(state.picks.length<6 || !savedToken()) return;
  var o=unlockState();
  var sig=pickSig();
  if(o && o.sig===sig) return;
  var info=parseTarotToken(savedToken())||{};
  lsSet(UNLOCK_KEY,JSON.stringify({sig:sig,exp:info.exp||0,ts:Date.now()}));
}

function refreshDeep(){
  var lock=$('resDeepLock'), spread=$('resSpread'), deepBox=$('resDeep');
  if(!lock||!spread||!deepBox) return;
  /* 이용권을 들고 들어온 경우(코드·이어받기 링크)에는 무료 한 장을 본 뒤 바로 심층으로 잇는다 */
  if(!state.deep && pendingToken() && isDeepOpen()) state.deep=true;
  if(!state.deep){
    lock.hidden=false; spread.hidden=true; deepBox.hidden=true;
    $('resPdf').hidden=true;
    return;
  }
  lock.hidden=true;
  $('resFree').hidden=(state.picks.length>=6);
  if(state.picks.length<6){
    spread.hidden=false; deepBox.hidden=true; $('resPdf').hidden=true;
    renderSpread();
    return;
  }
  spread.hidden=true;
  deepBox.hidden=false;
  runAi(false);
}

function renderSpread(){
  var have=state.picks.length;
  $('spreadTitle').textContent=(have<6)?(6-have)+'장이 남았어요':'여섯 장이 모두 놓였어요';
  $('spreadLead').textContent=(have<6)
    ? '테이블에 남은 '+(6-have)+'자리를 직접 뽑아 주세요. 한 장씩, 손이 가는 대로 고르시면 돼요.'
    : '서아가 여섯 장을 겹쳐 읽고 있어요.';
  var rows='';
  state.picks.forEach(function(p,i){
    rows+='<li><span class="no">'+(i+1)+'</span><span class="nm">'+esc(p.c.ko)+'</span><span class="dir">'+(p.rev?'역방향':'정방향')+'</span></li>';
  });
  for(var i=have;i<6;i++){
    rows+='<li><span class="no">'+(i+1)+'</span><span class="wait">'+esc(POS[i].t)+' — 아직 뒤집히지 않았어요</span></li>';
  }
  $('spreadTable').innerHTML=rows;
  $('btnDrawRest').hidden=(have>=6);
  $('btnDrawRest').textContent='테이블에서 '+(6-have)+'장 더 뽑기';
}

$('btnDrawRest').addEventListener('click',function(){ goPickDeep(); });

/* ══ AI 장문 리딩 ══════════════════════════════════════════════ */
var AI={busy:false,md:'',failed:false,cached:false,err:'',code:''};
AI.reset=function(){ AI.busy=false; AI.md=''; AI.failed=false; AI.cached=false; AI.err=''; AI.code=''; };

function aiKey(){ return AI_PREFIX+pickSig(); }
function loadAiCache(){
  try{
    var o=JSON.parse(lsGet(aiKey())||'null');
    if(o&&o.md&&o.ts&&Date.now()-o.ts<AI_CACHE_MS) return o.md;
  }catch(e){}
  return '';
}
function saveAiCache(md){ try{ lsSet(aiKey(),JSON.stringify({ts:Date.now(),md:md})); }catch(e){} }

function aiCards(){
  return state.picks.slice(0,6).map(function(p,i){ return {pos:i+1,name:p.c.ko,rev:!!p.rev}; });
}

function runAi(force){
  if(state.picks.length<6) return;
  if(AI.busy) return;
  var cached=force?'':loadAiCache();
  if(cached){ AI.md=cached; AI.cached=true; AI.failed=false; renderAi(); return; }
  var tok=savedToken()||((pendingToken()||{}).tok||'');
  if(!tok){ AI.failed=true; AI.err='이용권 코드를 찾지 못했어요. 결제창에서 코드를 다시 넣어 주세요.'; renderAi(); return; }
  AI.busy=true; AI.failed=false; AI.err=''; AI.md=''; AI.cached=false;
  renderAi();
  var ctrl=(typeof AbortController!=='undefined')?new AbortController():null;
  var timer=ctrl?setTimeout(function(){ctrl.abort()},120000):null;
  fetch(AI_URL,{
    method:'POST',
    headers:{'content-type':'application/json'},
    body:JSON.stringify({token:tok,theme:state.theme,concern:state.concern,cards:aiCards()}),
    signal:ctrl?ctrl.signal:undefined
  }).then(function(res){
    return res.json().then(function(b){ return {status:res.status,body:b}; });
  }).then(function(r){
    if(timer) clearTimeout(timer);
    AI.busy=false;
    var b=r.body||{};
    if(!b.ok||!b.reading||!b.reading.markdown){
      AI.failed=true;
      AI.code=b.code||'';
      AI.err=(b.code==='CODE_ALREADY_USED')
        ? '이 이용권은 이미 다른 리딩에 쓰였어요. 카드를 새로 뽑으셨다면 새 이용권이 필요해요.'
        : ((b.code==='TOKEN_EXPIRED'||b.code==='BAD_TOKEN_SIGNATURE'||b.code==='NEED_TOKEN'||b.code==='BAD_TOKEN')
          ? '이용권 확인이 되지 않았어요. 결제창에서 코드를 다시 넣어 주세요.'
          : (b.message||'리딩을 만들지 못했어요. 잠시 뒤 다시 시도해 주세요.'));
      renderAi(); return;
    }
    AI.md=b.reading.markdown;
    AI.cached=!!b.cached;
    lsDel(PENDING_KEY);
    saveAiCache(AI.md);
    renderAi();
  }).catch(function(e){
    if(timer) clearTimeout(timer);
    AI.busy=false; AI.failed=true;
    AI.err='연결이 끊겼어요. 잠시 뒤 다시 시도해 주세요.';
    renderAi();
    if(window.console) console.warn('[tarot] AI 리딩 실패:',e&&e.message);
  });
}

function mdBody(){
  var lines=String(AI.md||'').split('\n');
  while(lines.length && !lines[0].trim()) lines.shift();
  if(lines.length && /^##\s/.test(lines[0])) lines.shift();
  return lines.join('\n').replace(/^\s+/,'');
}

function mdToHtml(md){
  var lines=String(md).split('\n'), out='', inList=false;
  function closeList(){ if(inList){ out+='</ul>'; inList=false; } }
  lines.forEach(function(raw){
    var line=raw.replace(/\s+$/,'');
    if(!line.trim()){ closeList(); return; }
    var m;
    if((m=line.match(/^###\s+(.*)$/))){ closeList(); out+='<h4>'+inline(m[1])+'</h4>'; return; }
    if((m=line.match(/^##\s+(.*)$/))){ closeList(); out+='<h3 class="md-h2">'+inline(m[1])+'</h3>'; return; }
    if((m=line.match(/^[-•*]\s+(.*)$/))){ if(!inList){ out+='<ul>'; inList=true; } out+='<li>'+inline(m[1])+'</li>'; return; }
    if((m=line.match(/^>\s?(.*)$/))){ closeList(); out+='<p class="q">'+inline(m[1])+'</p>'; return; }
    closeList();
    out+='<p>'+inline(line)+'</p>';
  });
  closeList();
  return out;
}
function inline(s){
  return esc(s).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/\*(.+?)\*/g,'<em>$1</em>');
}

function renderAi(){
  var box=$('resDeep');
  var T=THEMES[state.theme];
  var d=new Date();
  var when=d.getFullYear()+'. '+(d.getMonth()+1)+'. '+d.getDate()+'.';
  var picks=state.picks;
  var head='<div class="dl-lab">SEO-A · DEEP READING</div>'+
    '<h3>서아의 심층 속마음 리딩</h3>'+
    '<div class="deep-meta">'+esc(T.name)+' · 여섯 장 · '+when+'</div>';
  if(AI.busy){
    box.innerHTML=head+
      '<div class="ai-wait">여섯 장을 겹쳐 읽는 중이에요. 서아가 자리마다 문장을 고르고 있습니다.<br />보통 10~20초 걸려요.<div class="ai-dots" style="margin-top:8px"><i></i><i></i><i></i></div></div>';
    box.hidden=false; $('resPdf').hidden=true; return;
  }
  if(AI.failed && !AI.md){
    box.innerHTML=head+
      '<div class="ai-err"><b>'+esc(AI.err||'리딩을 만들지 못했습니다.')+'</b></div>';
    var extra='';
    if(AI.code==='CODE_ALREADY_USED'||AI.code==='TOKEN_EXPIRED'||AI.code==='NEED_TOKEN'||AI.code==='BAD_TOKEN_SIGNATURE'){
      extra+='<button class="cta" type="button" id="aiNewTicket">새 이용권으로 열기 (5,900원)</button>';
    }else{
      extra+='<button class="cta" type="button" id="aiRetry">다시 시도하기</button>';
    }
    extra+='<button class="cta ghost" type="button" id="aiFallback">카드만 담은 리딩 보기</button>'+
      '<div class="deep-foot">카드만 담은 리딩은 여섯 장의 의미로 바로 만듭니다. PDF로 저장할 수 있어요.</div>';
    box.innerHTML+=extra;
    box.hidden=false;
    $('resPdf').hidden=true;
    return;
  }
  var md=AI.md||fallbackReading();
  box.innerHTML=head+mdToHtml(mdBody())+
    '<div class="deep-quote">한 줄 정리 — <b>'+esc(T.ft)+'</b><br />카드가 말한 것은 정답이 아니라 방향이에요. 오늘의 결정을 조금 덜 외롭게 하는 지도로 받아 주세요.</div>'+
    '<div class="deep-foot">이용권 1건 · 이 리딩(주제 + 여섯 장)에 열렸어요. 카드를 다시 뽑으시면 새 리딩으로 계산돼요.'+
      (AI.cached?' · 이미 만든 리딩을 그대로 불러왔어요':'')+'</div>';
  box.hidden=false;
  $('resPdf').hidden=false;
}

$('resDeep').addEventListener('click',function(e){
  var t=e.target;
  if(!t) return;
  if(t.id==='aiRetry'){ AI.reset(); runAi(true); }
  if(t.id==='aiFallback'){ AI.md=fallbackReading(); AI.failed=false; renderAi(); }
  if(t.id==='aiNewTicket'){ if(window.SEOA_DEEP) SEOA_DEEP.openPay(); }
});

/* AI가 끝내 응답하지 않을 때: 카드 데이터로 만드는 기본 리딩(서버 없이) */
function fallbackReading(){
  var picks=state.picks, T=THEMES[state.theme];
  var out=['## 서아의 심층 리딩',''];
  out.push('한 장으로는 보이지 않던 것들을 여섯 장이 채웠어요. 자리마다 짚어 드릴게요.');
  POS.forEach(function(pos,i){
    var p=picks[i]; if(!p) return;
    var c=p.c;
    out.push('');
    out.push('### '+(i+1)+'. '+pos.t);
    out.push(c.t[state.theme]+' '+(p.rev?c.rv:c.up));
    out.push('이 자리의 카드는 '+c.ko+', 키워드는 '+c.k+'예요. 흐름은 '+c.tm+' 안쪽입니다.');
  });
  out.push('');
  out.push('### 오늘 보낼 한마디');
  out.push('"'+T.ft+'" — 오늘은 이것 하나만 해 보세요.');
  out.push('');
  out.push('### 서아의 마지막 한마디');
  out.push(T.spicy+' 카드는 방향만 말합니다. 결정은 손님의 몫이에요.');
  return out.join('\n');
}



function toast(msg){
  var t=$('tarotToast'); if(!t) return;
  t.textContent=msg; t.classList.add('on');
  clearTimeout(toast._t);
  toast._t=setTimeout(function(){ t.classList.remove('on'); },3400);
}

/* ══ 진입 링크 처리 ═════════════════════════════════════════════
 *  ?t=주제                 주제만 미리 고르기
 *  ?code=이용권            코드를 들고 들어옴 (한 장 뽑은 뒤 다섯 장으로 이어짐)
 *  ?deep=1&c=…&code=…      PDF를 위해 크롬·사파리로 넘어온 이어받기 링크
 * ══════════════════════════════════════════════════════════════ */
(function(){
  var qs=location.search;
  var mT=qs.match(/[?&]t=(again|crush|exam|job|wind|deal)/);
  var mC=qs.match(/[?&]code=([^&\s]+)/);
  var mD=qs.match(/[?&]deep=1/);
  var mCards=qs.match(/[?&]c=([0-9ru,]+)/);
  var mQ=qs.match(/[?&]q=([^&]*)/);

  var tok='';
  if(mC){ try{ tok=decodeURIComponent(mC[1]); }catch(e){ tok=mC[1]; } }

  if(tok && tokenRegex(tok)){
    var info=parseTarotToken(tok)||{};
    lsSet(PENDING_KEY,JSON.stringify({tok:tok,exp:info.exp||0,ts:Date.now()}));
    lsSet(TOKEN_KEY,tok);
  }

  /* 주제 */
  if(mT){
    var b=document.querySelector('.theme[data-t="'+mT[1]+'"]');
    if(b) b.click();
  }
  /* 고민 */
  if(mQ){
    try{
      var c=decodeURIComponent(mQ[1]);
      if(c){ ta.value=c; state.concern=c; $('concernCnt').textContent=c.length+'/80'; }
    }catch(e){}
  }

  /* 이어받기(크롬·사파리에서 다시 연 경우) — 카드를 그대로 되살린다 */
  if(mD && mCards){
    var idx=decodeURIComponent(mCards[1]).split(',');
    var picks=[];
    idx.forEach(function(s){
      var m2=String(s).match(/^(\d+)([ru])$/);
      if(!m2) return;
      var card=CARDS[parseInt(m2[1],10)];
      if(!card) return;
      picks.push({c:card,rev:m2[2]==='r',picked:true});
    });
    if(picks.length===6 && state.theme){
      state.picks=picks;
      state.deep=true;
      $('screenStart').hidden=true;
      $('screenPick').hidden=true;
      goResult();
      return;
    }
  }

  if(tok && tokenRegex(tok)){
    document.addEventListener('DOMContentLoaded',function(){
      var note=$('codeNote');
      if(note && !note.hidden) return;
      if(note){
        note.hidden=false;
        note.innerHTML='이용권 코드를 받았어요. 먼저 <b>한 장</b>을 뽑아 지금 마음을 보고, 바로 이어서 <b>다섯 장</b>을 뽑아 여섯 장 스프레드를 완성하시면 돼요.';
      }
    });
  }
})();

window.addEventListener('resize',function(){ if(els.length) layoutFan(false); });

/* ══ 다른 파일과 나누는 값 ═════════════════════════════════════ */
window.SEOA_APP={
  state:state, AI:AI, POS:POS, THEMES:THEMES, CARDS:CARDS,
  esc:esc, inline:inline, toast:toast, $:$, TAROT_BIZ:TAROT_BIZ,
  savedToken:savedToken, pendingToken:pendingToken, pickSig:pickSig,
  BANK_ACCOUNT:BANK_ACCOUNT, redeemTarotCode:redeemTarotCode, applyCardToken:applyCardToken
};

})();
