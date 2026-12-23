(function(){
'use strict';
/* 서아 타로 — PDF 저장 · 인앱(카카오톡) 안내 · 계좌이체 결제창
 * 화면 흐름은 tarot-app.js에 있고, 여기서는 그 값(SEO A_APP)만 받아 쓴다. */
var A=window.SEOA_APP;
var state=A.state, AI=A.AI, POS=A.POS, THEMES=A.THEMES, CARDS=A.CARDS;
var $=A.$, esc=A.esc, toast=A.toast, TAROT_BIZ=A.TAROT_BIZ;
var savedToken=A.savedToken, pendingToken=A.pendingToken;
var BANK_ACCOUNT=A.BANK_ACCOUNT, redeemTarotCode=A.redeemTarotCode;
/* 2026-12-21 — 실운영 카드 결제(포트원 V2 · 이지페이 KICC). 사주 앱(app.js)과 같은 상점·채널·검증서버를 쓴다. */
var CARD_PAY={storeId:'store-1884eb8a-c506-4d95-af9c-c3e742cbd981',channelKey:'channel-key-24d6cfdf-43c8-4691-a8c9-8e8078984475',verifyUrl:'https://saju-payment.saju-jungjinyoung.workers.dev/verify-payment',tier:1,price:5900};
function inline(s){ return A.inline(s); }

/* ══ PDF 저장 ══════════════════════════════════════════════════ */
var PDF={busy:false};
var PDF_W=794, PDF_H=1123;

function inAppKind(){
  var ua=navigator.userAgent||'';
  if(/KAKAOTALK/i.test(ua)) return 'kakao';
  if(/Instagram|FBAN|FBAV/i.test(ua)) return 'sns';
  if(/NAVER\(inapp/i.test(ua)) return 'naver';
  return '';
}
function isIos(){ return /iPhone|iPad|iPod/i.test(navigator.userAgent||''); }
function isAndroid(){ return /Android/i.test(navigator.userAgent||''); }

function pdfModal(title,msg,sub){
  var m=$('pdfModal');
  $('pdfTitle').textContent=title;
  $('pdfMsg').innerHTML=msg||'';
  $('pdfSub').textContent=sub||'';
  $('pdfBarFill').style.width='0%';
  $('pdfExtra').innerHTML='';
  m.classList.add('on'); m.setAttribute('aria-hidden','false');
}
function pdfProgress(done,total){
  $('pdfBarFill').style.width=Math.round(done/Math.max(1,total)*100)+'%';
  $('pdfSub').textContent=done+' / '+total+'쪽 만들었습니다';
}
function closePdfModal(){
  var m=$('pdfModal'); if(!m) return;
  m.classList.remove('on'); m.setAttribute('aria-hidden','true');
}
[].slice.call(document.querySelectorAll('[data-pdf-close]')).forEach(function(x){
  x.addEventListener('click',closePdfModal);
});

function pdfFooterHtml(pageNo,total){
  return '<b>'+esc(TAROT_BIZ.name)+'</b> · 대표 '+esc(TAROT_BIZ.ceo)+' · 사업자등록번호 '+esc(TAROT_BIZ.num)+
    ' · 통신판매업신고번호 '+esc(TAROT_BIZ.mopt)+' · 고객문의 '+esc(TAROT_BIZ.mail)+
    ' · 타로 리딩은 자기이해·엔터테인먼트용 콘텐츠이며 의료·투자·법률 판단의 근거가 아닙니다.'+
    '<span class="pdf-num">'+(pageNo||1)+(total?' / '+total:'')+'</span>';
}

function pdfCardTable(){
  var rows='<div class="row"><div class="p">자리</div><div class="pos">위치</div><div class="nm">카드</div><div class="dir">방향</div></div>';
  state.picks.slice(0,6).forEach(function(p,i){
    rows+='<div class="row"><div class="p">'+(i+1)+'</div><div class="pos">'+esc(POS[i].t)+'</div>'+
      '<div class="nm">'+esc(p.c.ko)+' · '+esc(p.c.n)+'</div><div class="dir">'+(p.rev?'역방향':'정방향')+'</div></div>';
  });
  var el=document.createElement('div');
  el.className='pdf-cards';
  el.innerHTML=rows;
  return el;
}

/* 마크다운 → PDF 블록(요소 목록) */
function mdBlocks(md){
  var blocks=[], listEl=null;
  String(md).split('\n').forEach(function(raw){
    var line=raw.replace(/\s+$/,'');
    if(!line.trim()) return;
    var m;
    if((m=line.match(/^###\s+(.*)$/))){ listEl=null; var h3=document.createElement('h3'); h3.textContent=m[1]; blocks.push(h3); return; }
    if((m=line.match(/^##\s+(.*)$/))){ listEl=null; var h2=document.createElement('h2'); h2.textContent=m[1]; blocks.push(h2); return; }
    if((m=line.match(/^[-•*]\s+(.*)$/))){ if(!listEl){ listEl=document.createElement('ul'); blocks.push(listEl); } var li=document.createElement('li'); li.textContent=m[1]; listEl.appendChild(li); return; }
    listEl=null;
    var p=document.createElement('p');
    p.innerHTML=inline(line);
    blocks.push(p);
  });
  return blocks;
}

function pdfBlocks(){
  var blocks=[];
  var T=THEMES[state.theme];
  var d=new Date();
  var head=document.createElement('div');
  head.className='pdf-title';
  head.innerHTML='<b>서아 · 속마음 타로 — 심층 리딩</b><span>'+esc(T.name)+' · 여섯 장 스프레드 · '+
    d.getFullYear()+'. '+(d.getMonth()+1)+'. '+d.getDate()+'. · 스마일브라더</span>';
  blocks.push(head);

  if(state.concern && state.concern.trim()){
    var c=document.createElement('p');
    c.innerHTML='<b>적어 주신 고민</b> — '+esc(state.concern.trim());
    blocks.push(c);
  }
  blocks.push(pdfCardTable());

  var note=document.createElement('div');
  note.className='pdf-note';
  note.textContent='① 번 자리는 무료로 뽑으신 카드이고, ②~⑥ 번은 서아의 테이블에서 직접 뽑으신 카드입니다. 방향(정·역)은 카드가 정했습니다.';
  blocks.push(note);

  mdBlocks(AI.md?mdBody():fallbackReading()).forEach(function(el){ blocks.push(el); });
  return blocks;
}

function paginatePdf(blocks){
  var stage=document.createElement('div');
  stage.className='pdf-staging';
  document.body.appendChild(stage);
  var pages=[];
  var limit=PDF_H-38-34-12;
  function newPage(){
    var p=document.createElement('div'); p.className='pdf-page';
    p.style.minHeight=(PDF_H-2)+'px';
    var bodyEl=document.createElement('div'); bodyEl.className='pdf-body';
    var foot=document.createElement('div'); foot.className='pdf-page-foot';
    foot.innerHTML=pdfFooterHtml(1,0);
    p.appendChild(bodyEl); p.appendChild(foot);
    return p;
  }
  function bodyOf(pg){ return pg.firstChild; }
  var page=newPage(); stage.appendChild(page);
  blocks.forEach(function(b){
    var bodyEl=bodyOf(page);
    var node=b.cloneNode(true);
    bodyEl.appendChild(node);
    if(bodyEl.scrollHeight>limit && bodyEl.childNodes.length>1){
      bodyEl.removeChild(node);
      pages.push(page);
      page=newPage(); stage.appendChild(page);
      bodyOf(page).appendChild(node);
    }
  });
  pages.push(page);
  while(pages.length>1 && pages[pages.length-1].textContent.replace(/\s/g,'').length<40){
    var last=pages.pop();
    if(last.parentNode) last.parentNode.removeChild(last);
  }
  pages.forEach(function(p,i){
    var foot=p.lastChild;
    if(foot && foot.className==='pdf-page-foot') foot.innerHTML=pdfFooterHtml(i+1,pages.length);
  });
  return {pages:pages,stage:stage};
}

function loadScript(src){
  return new Promise(function(resolve,reject){
    var s=document.createElement('script'); s.src=src; s.async=true;
    s.onload=function(){resolve(true)};
    s.onerror=function(){reject(new Error('script: '+src))};
    document.head.appendChild(s);
  });
}
function ensurePdfLibs(){
  var needHC=typeof window.html2canvas!=='function';
  var needJ=!(window.jspdf&&window.jspdf.jsPDF);
  if(!needHC&&!needJ) return Promise.resolve(true);
  var chain=Promise.resolve();
  if(needHC) chain=chain.then(function(){ return loadScript('html2canvas.min.js'); });
  if(needJ) chain=chain.then(function(){ return loadScript('jspdf.umd.min.js'); });
  return chain.then(function(){
    if(typeof window.html2canvas!=='function'||!(window.jspdf&&window.jspdf.jsPDF)){
      throw new Error('PDF 라이브러리를 불러오지 못했습니다(연결 확인)');
    }
    return true;
  });
}

function capturePdf(pages){
  var out=[]; var i=0;
  return new Promise(function(resolve,reject){
    (function next(){
      if(i>=pages.length){ resolve(out); return; }
      var el=pages[i];
      window.html2canvas(el,{
        scale:1.5,backgroundColor:'#ffffff',useCORS:true,logging:false,
        width:PDF_W,windowWidth:PDF_W,scrollX:0,scrollY:0
      }).then(function(canvas){
        var url=canvas.toDataURL('image/jpeg',0.72);
        out.push({url:url,w:canvas.width,h:canvas.height});
        canvas.width=0; canvas.height=0;
        if(el.parentNode) el.parentNode.removeChild(el);
        i++; pdfProgress(i,pages.length);
        setTimeout(next,10);
      },function(err){ reject(err||new Error('화면을 그리지 못했습니다')); });
    })();
  });
}

function pdfFileName(){
  var T=THEMES[state.theme];
  var d=new Date();
  function p2(n){ return ('0'+n).slice(-2); }
  return '서아_속마음타로_'+(T?T.short||'리딩':'리딩')+'_'+d.getFullYear()+p2(d.getMonth()+1)+p2(d.getDate())+'.pdf';
}

/* 인앱(카카오톡·인스타·네이버) 브라우저는 blob 다운로드를 막는다.
 * 그래서 여기서는 파일을 만들지 않고, 크롬·사파리로 넘어갈 길만 안내한다.
 * 넘어갈 주소에는 이용권과 뽑은 카드가 담겨 있어 같은 리딩이 그대로 다시 열린다. */
function resumeUrl(){
  var q=[];
  var tok=savedToken()||((pendingToken()||{}).tok||'');
  if(tok) q.push('code='+encodeURIComponent(tok));
  q.push('t='+encodeURIComponent(state.theme||'again'));
  q.push('c='+state.picks.slice(0,6).map(function(p){ return CARDS.indexOf(p.c)+(p.rev?'r':'u'); }).join(','));
  if(state.concern) q.push('q='+encodeURIComponent(state.concern));
  q.push('deep=1');
  return location.origin+location.pathname+'?'+q.join('&');
}

function pdfInAppGuide(){
  var kind=inAppKind();
  var kakao=kind==='kakao';
  var appName=kakao?'카카오톡':(kind==='naver'?'네이버 앱':'이 앱');
  var title=kakao?'카카오톡 안에서는 PDF 저장이 막혀 있어요':appName+' 안에서는 PDF 저장이 막혀 있어요';
  var msg='지금 여는 화면은 <b>'+appName+' 안 브라우저</b>라서 PDF 파일 내려받기가 막혀 있습니다.<br />'+
    '크롬·사파리에서 열면 같은 리딩을 <b>PDF 파일</b>로 저장해 보내실 수 있어요.';
  var extra='';
  var url=resumeUrl();
  if(isAndroid()){
    extra+='<button class="btn" type="button" id="pdfOpenChrome">크롬(Chrome)으로 바로 열기</button>';
    extra+='<button class="btn ghost" type="button" id="pdfCopyLink">링크 복사하기</button>';
    extra+='<div class="note">크롬이 안 열리면 <b>링크 복사하기</b>를 누른 뒤 크롬 주소창에 붙여넣어 주세요.</div>';
  }else if(isIos()){
    extra+='<ul class="guide">'+
      '<li>화면 오른쪽 아래 <b>···</b>(또는 공유 아이콘)를 누릅니다</li>'+
      '<li><b>「Safari로 열기」</b>를 누릅니다</li>'+
      '<li>Safari에서 리딩이 다시 열리면 <b>PDF로 저장하기</b>를 누릅니다</li>'+
      '</ul>'+
      '<button class="btn ghost" type="button" id="pdfCopyLink">링크 복사하기</button>'+
      '<div class="note">··· 메뉴가 안 보이면 링크를 복사해 Safari 주소창에 붙여넣어 주세요.</div>';
  }else{
    extra+='<button class="btn" type="button" id="pdfOpenNew">새 창에서 열기</button>'+
      '<button class="btn ghost" type="button" id="pdfCopyLink">링크 복사하기</button>';
  }
  extra+='<div class="note">열면 받으신 이용권과 뽑으신 여섯 장이 그대로 이어져 같은 리딩이 열립니다.</div>'+
    '<button class="btn ghost" type="button" id="pdfGuideClose">닫기</button>';

  pdfModal(title,msg,'');
  $('pdfExtra').innerHTML=extra;
  var m=$('pdfModal'); var bar=m.querySelector('.pdf-bar'); if(bar) bar.style.display='none';

  var oc=$('pdfOpenChrome');
  if(oc) oc.onclick=function(){
    var target='intent://'+url.replace(/^https?:\/\//i,'')+'#Intent;scheme=https;package=com.android.chrome;end';
    try{ location.href=target; }catch(e){}
    setTimeout(function(){ $('pdfSub').textContent='크롬이 안 열렸다면 링크 복사하기를 눌러 주세요.'; },1600);
  };
  var on=$('pdfOpenNew');
  if(on) on.onclick=function(){ try{ window.open(url,'_blank'); }catch(e){} };
  var cl=$('pdfCopyLink');
  if(cl) cl.onclick=function(){
    copyText(url).then(function(ok){
      if(!ok){ showResumeUrl(url); return; }
      toast('링크를 복사했어요');
      $('pdfSub').textContent='크롬(Safari) 주소창에 붙여넣으면 같은 리딩이 열립니다.';
    });
  };
  var gc=$('pdfGuideClose');
  if(gc) gc.onclick=closePdfModal;
}

function copyText(text){
  if(navigator.clipboard && navigator.clipboard.writeText){
    return navigator.clipboard.writeText(text).then(function(){return true;},function(){return false;});
  }
  try{
    var t=document.createElement('textarea');
    t.value=text; t.style.position='fixed'; t.style.left='-9999px';
    document.body.appendChild(t); t.select();
    var ok=document.execCommand('copy');
    document.body.removeChild(t);
    return Promise.resolve(!!ok);
  }catch(e){ return Promise.resolve(false); }
}
function showResumeUrl(url){
  var box=$('pdfExtra');
  if(!box) return;
  var old=$('pdfUrlBox'); if(old) old.parentNode.removeChild(old);
  var wrap=document.createElement('div'); wrap.id='pdfUrlBox';
  wrap.innerHTML='<div class="note">복사가 막혔습니다. 아래 주소를 <b>길게 눌러 전체 선택 → 복사</b>한 뒤 크롬(Safari) 주소창에 붙여넣어 주세요.</div><input class="url" type="text" readonly />';
  box.insertBefore(wrap,box.firstChild);
  var inp=wrap.querySelector('input'); inp.value=url;
  setTimeout(function(){ try{ inp.focus(); inp.select(); }catch(e){} },30);
}

function pdfFail(reason){
  pdfModal('PDF 파일을 만들지 못했습니다',
    '이 브라우저에서는 파일을 바로 만들지 못했습니다. 아래 <b>인쇄 화면으로 저장</b>을 누르면 인쇄 창이 열리고, 대상을 <b>PDF로 저장</b>으로 고르면 파일이 됩니다.','');
  var bar=$('pdfModal').querySelector('.pdf-bar'); if(bar) bar.style.display='none';
  $('pdfExtra').innerHTML='<div class="fail">'+esc(reason||'')+'</div>'+
    '<button class="btn" type="button" id="pdfPrint">인쇄 화면으로 저장</button>'+
    '<button class="btn ghost" type="button" id="pdfClose2">닫기</button>';
  $('pdfPrint').onclick=function(){ closePdfModal(); try{ window.print(); }catch(e){} };
  $('pdfClose2').onclick=closePdfModal;
}

function savePdf(){
  if(PDF.busy) return;
  if(state.picks.length<6){ toast('여섯 장을 먼저 뽑아 주세요'); return; }
  if(!AI.md){ toast('리딩을 먼저 받아 주세요'); return; }
  if(inAppKind()){ pdfInAppGuide(); return; }
  PDF.busy=true;
  pdfModal('PDF를 만들고 있습니다',
    '여섯 장 카드와 리딩 전문을 한 장씩 그려 PDF로 묶는 중입니다.<br />20~40초 걸릴 수 있어요. 화면을 닫지 마세요.',
    '준비 중…');
  var bar=$('pdfModal').querySelector('.pdf-bar'); if(bar) bar.style.display='';
  var stage=null;
  ensurePdfLibs()
    .then(function(){
      var pg=paginatePdf(pdfBlocks());
      stage=pg.stage;
      return capturePdf(pg.pages);
    })
    .then(function(shots){
      if(!shots.length) throw new Error('그릴 쪽이 없습니다');
      var jsPDF=window.jspdf.jsPDF;
      var pdf=new jsPDF({unit:'pt',format:'a4',orientation:'portrait',compress:true});
      var pw=pdf.internal.pageSize.getWidth();
      var ph=pdf.internal.pageSize.getHeight();
      shots.forEach(function(s2,i){
        if(i>0) pdf.addPage();
        var k=Math.min(pw/s2.w,ph/s2.h);
        var w=s2.w*k,h=s2.h*k;
        pdf.addImage(s2.url,'JPEG',(pw-w)/2,0,w,h,undefined,'FAST');
        shots[i].url=null;
      });
      pdf.save(pdfFileName());
      return shots.length;
    })
    .then(function(n){
      if(stage&&stage.parentNode) stage.parentNode.removeChild(stage);
      PDF.busy=false;
      $('pdfTitle').textContent='PDF를 저장했습니다';
      $('pdfMsg').innerHTML='내려받은 PDF 파일을 열어 확인해 주세요.<br />'+n+'쪽 · 여섯 장 카드와 서아의 리딩 전문이 들어 있습니다.';
      $('pdfSub').textContent='파일이 안 보이면 브라우저의 다운로드 목록을 확인해 주세요.';
      $('pdfExtra').innerHTML='<button class="btn" type="button" id="pdfDone">닫기</button>';
      $('pdfDone').onclick=closePdfModal;
    })
    .catch(function(err){
      if(stage&&stage.parentNode) stage.parentNode.removeChild(stage);
      PDF.busy=false;
      pdfFail(err&&err.message?err.message:'알 수 없는 오류');
    });
}
$('btnPdf').addEventListener('click',savePdf);/* ══ 결제 모달 본문 ════════════════════════════════════════════ */
/* ══ 카드 결제 — 포트원 V2 브라우저 SDK → 워커 /verify-payment → 이용권 토큰 ──
 * 결제창이 성공하면 서버가 포트원에서 결제를 다시 조회해 확인한 뒤에만
 * HMAC 서명 이용권 토큰(vb.token)을 발급한다. 그 토큰으로 여섯 장 심층을 연다. */
function payByCard(){
  var err=$('payErr');
  if(err) err.textContent='';
  var agree=$('payAgree');
  if(!agree||!agree.checked){ if(err) err.innerHTML='이용약관 및 환불 규정에 <b>동의</b>하시면 결제할 수 있어요.'; return; }
  if(typeof PortOne==='undefined'||!PortOne.requestPayment){ if(err) err.textContent='결제 모듈을 불러오지 못했어요. 새로고침한 뒤 다시 시도해 주세요.'; return; }
  var btn=$('payCard'); if(btn) btn.disabled=true;
  var paymentId='tarot-'+Date.now()+'-'+Math.random().toString(36).slice(2,8);
  PortOne.requestPayment({
    storeId:CARD_PAY.storeId,
    channelKey:CARD_PAY.channelKey,
    paymentId:paymentId,
    orderName:'서아 · 속마음 타로 · 심층 리딩 (1건)',
    totalAmount:CARD_PAY.price,
    currency:'CURRENCY_KRW',
    payMethod:'CARD'
  }).then(function(res){
    if(btn) btn.disabled=false;
    if(!res||res.code){
      if(err) err.textContent='결제가 완료되지 않았어요. '+(res&&res.message?res.message:'결제창을 닫으셨다면 다시 시도해 주세요.');
      return;
    }
    if(err) err.textContent='결제를 확인하는 중이에요…';
    fetch(CARD_PAY.verifyUrl,{
      method:'POST',headers:{'content-type':'application/json'},
      body:JSON.stringify({paymentId:paymentId,tier:CARD_PAY.tier})
    }).then(function(r){ return r.json(); }).then(function(vb){
      if(!vb||!vb.ok||!vb.token){
        if(err) err.textContent='결제는 됐는데 확인에 실패했어요. 고객문의 '+TAROT_BIZ.mail+' 로 알려 주세요.'+(vb&&vb.code?' ('+vb.code+')':'');
        return;
      }
      A.applyCardToken(vb.token);
    }).catch(function(){
      if(err) err.textContent='결제는 됐는데 확인에 실패했어요. 고객문의 '+TAROT_BIZ.mail+' 로 알려 주세요.';
    });
  }).catch(function(e){
    if(btn) btn.disabled=false;
    if(err) err.textContent='결제창을 여는 중 문제가 생겼어요. '+(e&&e.message?e.message:'잠시 후 다시 시도해 주세요.');
  });
}

function payBodyHtml(){
  var won='5,900원';
  var smsBody=encodeURIComponent('서아 타로 심층 리딩 '+won+' 입금했어요 · 이름: ');
  return '<div class="pay-price"><b>🔮 서아의 심층 속마음 리딩</b><span>'+won+'</span></div>'+
    '<div class="pay-unit">이용권 <b>1건</b> · 지금 뽑으신 한 장에 다섯 장을 더해 여섯 장으로 읽어요</div>'+
    '<ul class="pay-list">'+
      '<li>여섯 장 스프레드 — 무료 카드는 ①번 자리에 그대로</li>'+
      '<li>자리마다 3,000자 안팎의 장문 리딩</li>'+
      '<li>상대의 진짜 속마음 · 숨겨진 변수 · 연락 타이밍</li>'+
      '<li>피해야 할 말 · 그대로 보낼 카톡 한마디 · 디데이</li>'+
      '<li>PDF 저장 — 카드와 리딩 전문을 한 파일로</li>'+
    '</ul>'+
    '<label class="consent"><input type="checkbox" id="payAgree" />'+
      '<span><b>[필수]</b> 이용약관 및 디지털 콘텐츠 환불 규정에 동의합니다.</span></label>'+
    '<button type="button" class="pay-card-btn" id="payCard">'+
      '<span class="pcb-main">카드로 바로 결제하기</span>'+
      '<span class="pcb-sub">이지페이(KICC) · 신용·체크카드 · 24시간 언제든 바로</span>'+
    '</button>'+
    '<div class="pay-card-note">승인 즉시 여섯 장 심층 리딩이 열립니다 · 카드 정보는 결제사가 직접 처리해요</div>'+
    '<div class="err" id="payErr" role="alert"></div>'+
    '<details class="pay-alt">'+
      '<summary><span>카드가 안 될 때 / 계좌이체로 결제하기</span><i aria-hidden="true">▾</i></summary>'+
      '<div class="pay-alt-body">'+
        '<div class="bank-box">'+
          '<div class="bank-head"><b>🏦 계좌이체로 열기</b><span>'+won+'</span></div>'+
          '<div class="bank-num"><b>'+BANK_ACCOUNT.bank+'</b> <span>'+BANK_ACCOUNT.number+'</span><br />예금주 <b>'+BANK_ACCOUNT.holder+'</b></div>'+
          '<button type="button" class="copy-btn" id="bankCopy">계좌번호 복사</button>'+
          '<ol>'+
            '<li>위 계좌로 <b>'+won+'</b>을 입금해 주세요.</li>'+
            '<li><b>입금자명을 본인 이름</b>으로 넣어 주세요.</li>'+
            '<li>입금하시면 카카오톡·문자로 <b>이용권 코드</b>를 보내 드려요. 받은 코드를 아래 칸에 넣으시면 여섯 장이 열려요.<br />'+
              '<a href="sms:01085447009?body='+smsBody+'">카톡·문자로 한 줄</a> 남겨 주시면 더 빠릅니다.</li>'+
          '</ol>'+
          '<div class="bank-note">⏱ 입금 확인 후 보통 <b>10분 안에</b> 코드를 보내 드려요. 밤 10시 이후·새벽 입금은 다음 날 오전에 보내 드립니다.<br />'+
            '<b>현금영수증</b> 발급해 드려요 — 입금 후 휴대폰번호나 사업자등록번호를 남겨 주세요.<br />'+
            '<b>환불</b> — 리딩을 열기 전에는 7일 이내 전액 환불되고, 코드로 여는 순간부터는 디지털 콘텐츠 제공이 시작되어 환불이 제한됩니다(전자상거래법 제17조 제2항).</div>'+
        '</div>'+
        '<div class="pay-code-label">강연장 패스 코드 · 이용권 코드로 열기</div>'+
        '<div class="code-row"><input type="text" id="payCode" placeholder="이용권 코드 또는 받은 링크" autocomplete="off" maxlength="400" />'+
          '<button type="button" id="payApply">열기</button></div>'+
        '<div class="err" id="payErrAlt" role="alert"></div>'+
      '</div>'+
    '</details>'+
    '<div class="pay-help">결제·환불 문의: '+TAROT_BIZ.mail+' · '+TAROT_BIZ.tel+' ('+TAROT_BIZ.name+' · 대표 '+TAROT_BIZ.ceo+')</div>';
}

function openPay(){
  var m=$('payModal'), body=$('payBody');
  if(!m||!body) return;
  body.innerHTML=payBodyHtml();
  m.classList.add('on'); m.setAttribute('aria-hidden','false');
  document.body.style.overflow='hidden';
  var pc=$('payCard'); if(pc) pc.onclick=payByCard;
  var cp=$('bankCopy');
  if(cp) cp.onclick=function(){
    var txt=BANK_ACCOUNT.bank+' '+BANK_ACCOUNT.number;
    if(navigator.clipboard&&navigator.clipboard.writeText){
      navigator.clipboard.writeText(txt).then(function(){toast('계좌번호를 복사했어요')},function(){toast('복사가 막혔어요. 번호를 길게 눌러 선택해 주세요')});
    }else{ toast('번호를 길게 눌러 선택해 주세요'); }
  };
  var apply=$('payApply'), input=$('payCode'), err=($('payErrAlt')||$('payErr'));
  function submit(){
    err.textContent='';
    var agree=$('payAgree');
    if(!agree||!agree.checked){ err.innerHTML='이용약관 및 환불 규정에 <b>동의</b>하셔야 열 수 있어요.'; return; }
    var typed=(input.value||'').trim();
    if(!typed){ err.textContent='이용권 코드나 받은 링크를 넣어 주세요.'; return; }
    var tok=typed;
    var m2=typed.match(/[?&]code=([^&\s]+)/);
    if(m2){ try{ tok=decodeURIComponent(m2[1]); }catch(e){ tok=m2[1]; } }
    redeemTarotCode(tok,err);
  }
  apply.onclick=submit;
  input.onkeydown=function(e){ if(e.key==='Enter') submit(); };
  var mc=m.querySelector('.modal-card'); if(mc) mc.scrollTop=0;
}
function closePay(){
  var m=$('payModal'); if(!m) return;
  m.classList.remove('on'); m.setAttribute('aria-hidden','true');
  document.body.style.overflow='';
}

/* ══ 유료 심층 — 결제 모달 ═════════════════════════════════════ */
(function(){
  var b=$('btnDeep');
  if(b) b.addEventListener('click',openPay);
  [].slice.call(document.querySelectorAll('[data-pay-close]')).forEach(function(x){
    x.addEventListener('click',closePay);
  });
  document.addEventListener('keydown',function(e){ if(e.key==='Escape'){ closePay(); closePdfModal(); } });
})();


/* app에서 부를 수 있게 */
window.SEOA_DEEP={openPay:openPay, closePay:closePay, savePdf:savePdf, closePdf:closePdfModal, guide:pdfInAppGuide};
window.SEOA_PDF={savePdf:savePdf, close:closePdfModal, guide:pdfInAppGuide};
$('btnPdf').addEventListener('click',savePdf);
})();
