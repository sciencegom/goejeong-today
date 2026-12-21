(function(){
  if(!/(?:^|[?&])check=1(?:&|$)/.test(location.search))return;
  var box=document.createElement('div'), output=document.createElement('div');
  box.style.cssText='position:fixed;left:2%;top:2%;width:85%;max-width:680px;max-height:85%;overflow:auto;z-index:2147483647;background:#123832;color:white;padding:18px;font:18px/1.55 sans-serif;white-space:pre-wrap;word-break:break-word';
  var close=document.createElement('button');
  close.textContent='진단 닫기';
  close.style.cssText='background:white;color:#123832;padding:8px;font-size:18px';
  close.onclick=function(){clearInterval(timer);box.parentNode.removeChild(box);};
  box.appendChild(close);
  box.appendChild(output);
  document.body.appendChild(box);
  var error='',start=Date.now();
  window.addEventListener('error',function(e){error=e.message||'스크립트 오류';});
  function show(){
    var state=window.boardCheck||{};
    var overlay=document.getElementById('promotion-screen');
    var elapsed=Math.floor((Date.now()-start)/1000);
    output.textContent='전자칠판 자체 진단 · '+elapsed+'초\n'+navigator.userAgent+
      '\n① 화면 스크립트  '+(window.boardStarted?'실행됨':elapsed>=15?'시작 실패':'시작 대기')+
      '\n② 자료 요청  '+(state.http||'대기')+
      '\n③ 자료 형식  '+(state.format||'대기')+
      '\n④ 화면 구성  '+(state.render||'대기')+
      '\n⑤ 기기 저장  '+(state.storage||'대기')+
      '\n⑥ 시각  '+(state.clock||'대기')+'\n지연 출처  '+(state.delayed||'확인 중')+'\n화면  '+innerWidth+'×'+innerHeight+' / '+(document.documentElement.classList.contains('panel')?'한 화면':'일반')+
      '\n홍보  '+(window.panelImage||'대기')+(overlay&&!overlay.hidden?' / 영역 '+overlay.offsetWidth+'×'+overlay.offsetHeight:'')+
      '\n현재 상태  '+document.getElementById('status').textContent+
      (error?'\n오류  '+error:'');
  }
  show();
  var timer=setInterval(show,1000);
})();
setTimeout(function(){
  if(!window.boardStarted)document.getElementById('status').textContent='시작 실패 · 브라우저 버전과 스크립트 연결을 확인해 주세요';
},15000);
