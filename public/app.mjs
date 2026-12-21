import {dayKey,shiftDay,recent,weekDays,busyHours,collectionLate} from './date.mjs';
let offset=0;
function boardNow(){return Date.now()+offset;}
function schoolDay(){return dayKey(new Date(boardNow()));}
function seoulTime(ms){return new Date(ms+32400000).toISOString().slice(5,16).replace('T',' ');}
function digits(n){return n<10?'0'+n:String(n);}
const $=id=>document.getElementById(id);let data={meals:[],events:[],notices:[],competitions:[],sources:{}},filter='all',slides=[],index=0,paused=false,elapsed=0,mealIndex=0,lastDay=schoolDay(),connected=false;
const infoUrl='https://www.schoolinfo.go.kr/ei/ss/Pneiss_b01_s0.do?SHL_IDF_CD=8a51e0e3-7675-451e-8dfc-64f72264cef0';
const promotionScreen=document.createElement('div');promotionScreen.id='promotion-screen';promotionScreen.hidden=true;document.body.append(promotionScreen);
const promotionProgress=document.createElement('div');promotionProgress.id='promotion-progress';promotionProgress.setAttribute('aria-hidden','true');const promotionProgressFill=document.createElement('div');promotionProgress.append(promotionProgressFill);
function replaceContent(element,...children){
  element.textContent='';
  if(children.length)element.append(...children);
}
function setPromotionScreen(active){promotionScreen.hidden=!active;document.body.classList.toggle('promotion-fullscreen',active);document.querySelector('.shell').inert=active;if(!active)replaceContent(promotionScreen);}
const panelQuery=window.matchMedia('(min-width:741px) and (min-height:400px)');
const shell=document.querySelector('.shell');
function fitBoard(){
 const w=window.innerWidth,h=window.innerHeight;
 const fitted=panelQuery.matches;
 document.documentElement.classList.toggle('panel',fitted);
 const scale=Math.min(1,h/740,w/1040);
 shell.style.width=fitted?Math.floor(w/scale)+'px':'';
 shell.style.height=fitted?Math.floor(h/scale)+'px':'';
 shell.style.transform=fitted?'scale('+scale+')':'';
 promotionScreen.style.width=w+'px';
 promotionScreen.style.height=h+'px';
}
fitBoard();
function chunks(text){const out=[],body=$('post-body'),fitted=panelQuery.matches&&body.clientHeight>0;let remaining=text.trim();while(remaining){let end=Math.min(remaining.length,fitted?900:240);if(fitted){let lo=1,hi=end;while(lo<=hi){const mid=Math.floor((lo+hi)/2);body.textContent=remaining.slice(0,mid);if(body.scrollHeight<=body.clientHeight+1){lo=mid+1;}else hi=mid-1;}end=Math.max(1,hi);}if(end<remaining.length){const boundary=Math.max(remaining.lastIndexOf('\n',end),remaining.lastIndexOf(' ',end));if(boundary>end*.6)end=boundary;}out.push(remaining.slice(0,end).trim());remaining=remaining.slice(end).trim();}return out.length?out:['자세한 내용은 원문과 첨부파일에서 확인해 주세요.'];}
function buildSlides(preserve){
 const old=preserve===true?slides[index]:null;
 const seconds=elapsed;
 setPromotionScreen(false);
 const texts=[...data.notices.map(x=>Object.assign({},x,{kind:'notice'})),...data.competitions.map(x=>Object.assign({},x,{kind:'competition'}))].filter(x=>recent(x.date,schoolDay())).sort((a,b)=>b.date.localeCompare(a.date));
 const promotions=(data.promotions||[]).filter(x=>recent(x.date,schoolDay())).map(x=>Object.assign({},x,{kind:'promotion'})).sort((a,b)=>b.date.localeCompare(a.date));
 const posts=[];for(let n=0;n<Math.max(texts.length,promotions.length);n++){if(texts[n])posts.push(texts[n]);if(promotions[n])posts.push(promotions[n]);}
 $('all-count').textContent=posts.length;document.querySelector('.notice.card').classList.remove('image-mode');
 slides=[].concat(...posts.filter(x=>filter==='all'||x.kind===filter).map(p=>{if(p.kind==='promotion'&&p.images&&p.images.length)return p.images.map((image,n)=>Object.assign({},p,{image,page:n+1,total:p.images.length}));$('post-title').textContent=p.title;const pages=chunks(p.kind==='promotion'?'표시할 이미지가 없습니다. 원문 첨부파일을 확인해 주세요.':p.body);return pages.map((body,n)=>Object.assign({},p,{body,page:n+1,total:pages.length}));}));
 index=0;
 if(old){
   const matches=slides.filter(item=>item.kind===old.kind&&item.id===old.id);
   if(matches.length)index=slides.indexOf(matches[Math.min(old.page,matches.length)-1]);
 }
 renderPost();
 if(old&&slides[index]&&slides[index].id===old.id)elapsed=seconds;
}
function renderPost(){elapsed=0;setPromotionScreen(false);const s=slides[index];document.querySelector('.notice.card').classList.toggle('image-mode',!!(s&&s.image));$('progress').style.width='0';replaceContent($('attachments'));$('prev').disabled=$('next').disabled=!slides.length;
 if(!s){$('category').textContent='학교 소식';$('post-date').textContent='';$('post-title').textContent=connected?'최근 평일 7일간 새로운 게시글이 없습니다':'학교 소식을 연결하고 있습니다';$('post-body').textContent=connected?'새로운 소식이 등록되면 이곳에 표시됩니다.':'잠시 후 자동으로 다시 확인합니다.';$('original').removeAttribute('href');$('counter').textContent='00 / 00';$('page-label').textContent='';return;}
 $('category').textContent=s.kind==='notice'?'공지사항':s.kind==='promotion'?'홍보 이미지':'대회 안내';$('category').className='category category-'+s.kind;$('post-date').textContent=s.date.split('-').join('. ');$('post-title').textContent=s.title;$('post-body').textContent=s.body||'';if(s.image){const img=document.createElement('img');img.alt=s.title+' · 이미지 '+s.image.imageNumber+' '+s.image.label;let retried=false;
 img.onload=()=>{
   if(!promotionScreen.contains(img))return;
   window.panelImage=(retried?'JPEG':'WebP')+' '+img.naturalWidth+'×'+img.naturalHeight;
 };
 img.onerror=()=>{
   if(!promotionScreen.contains(img))return;
   if(!retried&&s.image.fallback){
     retried=true;
     img.src='./'+s.image.fallback;
     return;
   }
   window.panelImage='로드 실패';
   if(slides[index]===s){setPromotionScreen(false);document.querySelector('.notice.card').classList.remove('image-mode');$('post-body').textContent='이미지를 불러오지 못했습니다. 원문 보기에서 확인해 주세요.';}};replaceContent($('post-body'));promotionProgressFill.style.width='0%';replaceContent(promotionScreen,img,promotionProgress);setPromotionScreen(true);window.panelImage='로드 중';img.src='./'+s.image.src;}$('original').href=s.url;$('counter').textContent=digits(index+1)+' / '+digits(slides.length);$('page-label').textContent=s.image?`이미지 ${s.image.imageNumber} · ${s.image.label} (${s.page}/${s.total})`:s.total>1?`본문 ${s.page} / ${s.total}`:'';
 if(s.attachments&&s.attachments.length){const a=document.createElement('a');a.href=s.url;a.target='_blank';a.rel='noopener noreferrer';a.textContent=`첨부파일 ${s.attachments.length}개 · 원문에서 확인 ↗`;$('attachments').append(a);}}
function renderMeals(){const today=schoolDay(), meals=data.meals.filter(m=>m.date===today&&['중식','석식'].includes(m.type));const type=mealIndex%2===0?'중식':'석식';const m=meals.find(x=>x.type===type);$('meal-type').textContent=type+' 메뉴';$('meal-date').textContent=today.slice(5).replace('-','월 ')+'일';$('lunch').classList.toggle('selected',type==='중식');$('dinner').classList.toggle('selected',type==='석식');$('lunch').setAttribute('aria-pressed',type==='중식');$('dinner').setAttribute('aria-pressed',type==='석식');replaceContent($('meal-items'));for(const item of (m&&m.items)||[`${type} 정보가 아직 없습니다.`]){const li=document.createElement('li');li.textContent=item.replace(/\s*[（(]+\s*\d+(?:[.，,\s]+\d+)*[.\s]*[)）]+/g,'').replace(/[（(]+\s*$/,'').trim();$('meal-items').append(li);}}
function renderWeek(){const today=schoolDay(),days=weekDays(today);$('week-range').textContent=days[0].slice(5).replace('-','. ')+' — '+days[6].slice(5).replace('-','. ');replaceContent($('week'));days.forEach((day,i)=>{const div=document.createElement('div');div.className='day'+(day===today?' today':'')+(i===5?' saturday':i===6?' sunday':'');const number=document.createElement('div');number.className='day-num';const b=document.createElement('b');b.textContent=day.slice(8);const label=document.createElement('span');label.textContent=['월','화','수','목','금','토','일'][i];number.append(b,label);const events=document.createElement('div');events.className='day-events';if(day===today){const tag=document.createElement('span');tag.className='today-label';tag.textContent='TODAY';events.append(tag);}const list=data.events.filter(e=>e.date===day);for(const item of list.length?list:[{title:'등록된 일정 없음',empty:true}]){const p=document.createElement('p');p.textContent=item.title;p.className=item.empty?'empty':'';events.append(p);}div.append(number,events);$('week').append(div);});}
let failure='자료 연결 중', savedAt=0, retryTimer, pending=false, failures=0;
const cacheKey='board-v1:'+location.pathname;
function status(){
 const names={meals:'급식',events:'일정',notices:'공지',competitions:'대회',promotions:'홍보 이미지'};
 const keys=Object.keys(names);
 const times=keys.map(key=>Date.parse((data.sources[key]||{}).lastSuccess)).filter(Number.isFinite);
 const delayed=keys.filter(key=>{
   const source=data.sources[key];
   return !source||source.error||!source.lastSuccess||collectionLate(Date.parse(source.lastSuccess),boardNow());
 });
 const warning=delayed.length>0;
 $('status-dot').classList.toggle('warning',!connected||warning);
 const title=delayed.length===keys.length?'수집 지연':warning?'일부 자료 갱신 지연':'자료 업데이트';
 const time=times.length?seoulTime(Math.max(...times)):'';
 $('status').textContent=connected?title+' '+time+' · '+(busyHours(boardNow())?'15분':'1시간')+'마다 수집':failure+(savedAt?' · '+seoulTime(savedAt+offset)+' 저장본':'');
 $('status').title=keys.map(key=>{
    const source=data.sources[key]||{};
    return names[key]+': '+(source.lastSuccess||'미수집')+' '+(source.error||'');
 }).join('\n');
 if(window.boardCheck)window.boardCheck.delayed=delayed.map(k=>names[k]).join(', ')||'없음';
}
function validBoard(value){
  return value && value.sources && typeof value.sources==='object' &&
    ['notices','competitions','events','meals'].every(key=>Array.isArray(value[key])) &&
    (!value.promotions || Array.isArray(value.promotions));
}
function display(next,live){
  const previous=data;
  const changed=lastDay!==schoolDay()||['notices','competitions','promotions'].some(key=>
    JSON.stringify(next[key])!==JSON.stringify(previous[key]));
  data=next;
  connected=live;
  try{
    const available=data.meals.filter(m=>m.date===schoolDay());
    if(available.length===1)mealIndex=available[0].type==='석식'?1:0;
    if(changed||!slides.length)buildSlides();
    renderMeals();
    renderWeek();
    status();
  }catch(error){
    data=previous;
    connected=false;
    buildSlides();
    renderMeals();
    renderWeek();
    throw error;
  }
}
function restore(){
  try{
    const entry=JSON.parse(localStorage.getItem(cacheKey));
    if(!entry)return;
    if(!Number.isFinite(entry.time)||entry.time>Date.now()||Date.now()-entry.time>86400000||!validBoard(entry.data)){
      localStorage.removeItem(cacheKey);
      return;
    }
    if(Number.isFinite(entry.offset))offset=entry.offset;
    display(entry.data,false);
    savedAt=entry.time;
    status();
  }catch(error){console.warn('저장 자료 복원 실패',error);}
}
function load(){
  if(pending)return;
  pending=true;
  const check=window.boardCheck={http:'요청 중'};
  clearTimeout(retryTimer);
  const request=new XMLHttpRequest();
  function finish(reason){
    pending=false;
    if(reason && check.http==='요청 중')check.http=reason;
    connected=!reason;
    failure=reason?reason+' · 재시도 예정':'';
    failures=reason?failures+1:0;
    const delay=failures===1?10000:failures===2?30000:60000;
    retryTimer=setTimeout(load,delay);
    status();
  }
  request.onerror=()=>finish('네트워크 오류');
  request.ontimeout=()=>finish('응답 시간 초과');
  request.onload=()=>{
    check.http='HTTP '+request.status;
    if(request.status!==200)return finish('서버 응답 '+request.status);
    check.format='해석 실패';
    let next;
    try{next=JSON.parse(request.responseText);}
    catch(error){return finish('자료 해석 오류');}
    if(!validBoard(next))return finish('자료 형식 오류');
    check.format='정상';
    const stamp=Date.parse(request.getResponseHeader('Date'));
    if(Number.isFinite(stamp)){
      const delta=stamp-Date.now();
      offset=Math.abs(delta)>120000?delta:0;
    }
    check.clock=offset?'서버 시각으로 보정':'기기 시각 사용';
    check.render='표시 실패';
    try{display(next,true);check.render='완료 · 게시글 '+$('all-count').textContent+'건';}
    catch(error){console.error(error);return finish('화면 표시 오류');}
    savedAt=Date.now();
    try{localStorage.setItem(cacheKey,JSON.stringify({time:savedAt,data:next,offset}));check.storage='정상';}
    catch(error){check.storage='저장 불가';console.warn('자료 저장 불가',error);}
    finish('');
  };
  try{
    request.open('GET','/api/board?t='+Date.now());
    request.timeout=15000;
    request.send();
  }catch(error){finish('요청 실패');}
}
function clock(){
 const date=new Date(boardNow()+32400000);
 $('date').textContent=date.getUTCFullYear()+'년 '+(date.getUTCMonth()+1)+'월 '+date.getUTCDate()+'일 '+ '일월화수목금토'[date.getUTCDay()]+'요일';
 $('clock').textContent=digits(date.getUTCHours())+':'+digits(date.getUTCMinutes());
 if(lastDay!==schoolDay()){lastDay=schoolDay();buildSlides();renderMeals();renderWeek();load();}status();}
function move(n){if(slides.length){index=(index+n+slides.length)%slides.length;renderPost();}}
$('next').onclick=()=>move(1);$('prev').onclick=()=>move(-1);$('pause').onclick=()=>{paused=!paused;$('pause').textContent=paused?'▶':'Ⅱ';$('pause').setAttribute('aria-label',paused?'자동 전환 재생':'자동 전환 일시정지');};
Array.from(document.querySelectorAll('.tab')).forEach(b=>b.onclick=()=>{filter=b.dataset.filter;Array.from(document.querySelectorAll('.tab')).forEach(t=>{t.classList.toggle('active',t===b);t.setAttribute('aria-pressed',t===b);});buildSlides();});
$('lunch').onclick=()=>{mealIndex=0;renderMeals();};$('dinner').onclick=()=>{mealIndex=1;renderMeals();};
$('fullscreen').onclick=()=>{
 const failed=()=>{$('fullscreen').title='브라우저의 전체 화면 기능을 사용해 주세요';};
 try{
   const result=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();
   if(result&&result.catch)result.catch(failed);
 }catch(error){failed();}
};
document.addEventListener('keydown',event=>{if(promotionScreen.hidden)return;if(event.key==='Escape'){setPromotionScreen(false);$('post-body').textContent='홍보 이미지 표시를 닫았습니다. 다음 소식은 자동으로 이어집니다.';}else if(event.key==='ArrowRight'){event.preventDefault();move(1);}else if(event.key==='ArrowLeft'){event.preventDefault();move(-1);}});
let mealTick=0;setInterval(()=>{try{clock();}catch(error){console.warn(error);}if(!paused&&!document.hidden){elapsed++;promotionProgressFill.style.width=Math.min(elapsed/20*100,100)+'%';$('progress').style.width=Math.min(elapsed/(slides[index]&&slides[index].image?20:7)*100,100)+'%';if(elapsed>=(slides[index]&&slides[index].image?20:7))move(1);mealTick++;if(mealTick>=10){mealTick=0;const meals=data.meals.filter(m=>m.date===schoolDay());if(meals.some(m=>m.type==='중식')&&meals.some(m=>m.type==='석식')){mealIndex++;renderMeals();}}}},1000);
let resizeTimer;
function resizeBoard(){
 fitBoard();
 clearTimeout(resizeTimer);
 resizeTimer=setTimeout(()=>{fitBoard();buildSlides(true);},200);
}
window.addEventListener('resize',resizeBoard);
window.addEventListener('orientationchange',resizeBoard);
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>{if(slides.length)buildSlides(true);});clock();renderWeek();restore();load();
window.addEventListener('online',load);
document.addEventListener('visibilitychange',()=>{if(!document.hidden){resizeBoard();clock();load();}});
window.boardStarted=true;
