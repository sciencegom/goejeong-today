import {load} from 'cheerio';
import {appendFile,readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {dayKey,shiftDay,recent,nextCollection} from './public/date.mjs';
import {persistRetainedData} from './retention.mjs';
import {promotionCandidates,createPromotionSlides} from './promotion.mjs';
export const schoolInfo='https://www.schoolinfo.go.kr/ei/ss/Pneiss_b01_s0.do?SHL_IDF_CD=8a51e0e3-7675-451e-8dfc-64f72264cef0';
const school='https://goejeonghs.djsch.kr';
const directory=resolve(process.env.DATA_DIR || 'data');
const cacheFile=resolve(directory,'board.json');
const empty=()=>({meals:[],events:[],notices:[],competitions:[],promotions:[],sources:{}});
export async function readCache(){try{return JSON.parse(await readFile(cacheFile,'utf8'));}catch{return empty();}}
async function request(url,options={}){for(let attempt=0;attempt<3;attempt++){try{const r=await fetch(url,{...options,signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error('HTTP '+r.status);return r;}catch(e){if(attempt===2)throw e;await new Promise(r=>setTimeout(r,1000*2**attempt));}}}
export function parseList(html,boardID,menu,today=dayKey()){
 const $=load(html), map=new Map();
 $('tr').each((_,row)=>{const a=$(row).find('a[onclick*="goView"]').first();const args=a.attr('onclick')?.match(/goView\('([^']+)'\s*,\s*'([^']+)'/);if(!args)return;const date=$(row).text().match(/\d{4}-\d{2}-\d{2}/)?.[0];if(!date)return;
 const id=args[2]; map.set(id,{id,date,title:a.attr('title')||a.text().trim(),url:school+`/boardCnts/view.do?boardID=${boardID}&boardSeq=${id}&lev=0&statusYN=W&page=1&pSize=10&s=goejeonghs&m=${menu}&opType=N`});});
 return {all:[...map.values()],selected:[...map.values()].filter(x=>recent(x.date,today))};
}
export function parseDetail(html){const $=load(html);const box=$('.viewBox');if(!box.length)throw Error('본문 구조를 확인할 수 없습니다');box.find('script,style').remove();box.find('br').replaceWith('\n');box.find('p,div,li,tr').append('\n');
 const text=box.text().split('\n').map(x=>x.replace(/[\t\r ]+/g,' ').trim()).filter(Boolean).join('\n');
 const attachments=[];$('.fieldBox a[href*="fileDown.do"]').each((_,a)=>attachments.push({name:$(a).text().trim(),url:new URL($(a).attr('href'),school).href}));
 return {body:text || '이 게시글은 이미지 또는 첨부파일로 제공됩니다. 원문에서 확인해 주세요.',attachments};
}
export async function board(boardID,menu,previous=[],fetchPage=request){
 const items=new Map(), failures=[];
 let recognized=false;for(let page=1;page<=30;page++){
 const html=await (await fetchPage(school+`/boardCnts/list.do?boardID=${boardID}&m=${menu}&s=goejeonghs&page=${page}`)).text();const parsed=parseList(html,boardID,menu);recognized ||= parsed.all.length>0;
 if(!parsed.all.length){if(!recognized)throw Error('게시판 목록 구조를 확인할 수 없습니다');break;}
 const count=items.size;
 for(const post of parsed.selected)items.set(post.id,post);
 if(count===items.size)break;

 if(page===30)throw Error('게시판 조회 페이지 한도 초과');
 }
 const results=[];
 const cached=new Map(previous.map(post=>[post.id,post]));
 for(const item of items.values()){
   try{
     const html=await (await fetchPage(item.url)).text();
     Object.assign(item,parseDetail(html));
     if(boardID==='139045'){
       item.images=await createPromotionSlides(promotionCandidates(html),fetchPage,directory,item.url);
     }
     results.push(item);
   }catch(error){
     failures.push(errorCategory(error));
     const old=cached.get(item.id);
     if(old && old.date===item.date && recent(old.date))results.push(old);
   }
 }
 if(failures.length && !results.length)throw Error('게시글 전체 실패');
 return {rows:results.sort((a,b)=>b.date.localeCompare(a.date)),failures};
}
async function info(kind){const today=dayKey(), compact=x=>x.replaceAll('-','');
 const params=new URLSearchParams({sdSchulCode:'7430237',atptOfcdcScCode:'G10'});
 if(kind==='meals'){params.set('mlsvFromYmd',compact(today));params.set('mlsvToYmd',compact(today));}
 else {params.set('aaFromYmd',compact(shiftDay(today,-31)));params.set('aaToYmd',compact(shiftDay(today,40)));}
 const endpoint=kind==='meals'?'getMealInfoApiUrl':'getSchoolScheduleApiUrl';
 const response=await request('https://www.schoolinfo.go.kr/'+endpoint+'.do',{method:'POST',body:params,headers:{Referer:schoolInfo}});
 let target=(await response.text()).trim().replace(/^"|"$/g,'');
 const url=new URL(target);if(!['open.neis.go.kr','www.schoolinfo.go.kr'].includes(url.hostname))throw Error('학교알리미 응답 주소 변경');
 // The schoolinfo page returns the public NEIS data URL; never expose it (or its key) to clients/logs.
 if(url.protocol==='http:')url.protocol='https:';
 const json=await(await request(url)).json(); const key=kind==='meals'?'mealServiceDietInfo':'SchoolSchedule';
 const rows=json[key]?.find(x=>Array.isArray(x.row))?.row;
 if(!rows){if(json.RESULT?.CODE==='INFO-200')return [];throw Error('학교알리미 데이터 응답 오류');}
 const date=v=>String(v).replace(/^(\d{4})(\d{2})(\d{2})$/,'$1-$2-$3');
 if(kind==='meals')return rows.map(r=>({date:date(r.MLSV_YMD),type:r.MMEAL_SC_NM,items:load('<div>'+r.DDISH_NM.replace(/<br\s*\/?\s*>/gi,'\n')+'</div>')('div').text().split('\n').map(s=>s.trim()).filter(Boolean)})).filter(r=>r.date===today&&['중식','석식'].includes(r.type));
 return [...new Map(rows.map(r=>[r.AA_YMD+r.EVENT_NM,{date:date(r.AA_YMD),title:r.EVENT_NM,detail:r.EVENT_CNTNT||''}])).values()];
}
let running;
export function collect(){if(running)return running;running=run().finally(()=>running=null);return running;}
function errorCategory(error){
 if(/^HTTP [0-9]{3}$/.test(error.message))return error.message;
 if(error.name==='TimeoutError')return '응답 시간 초과';
 if(error.message==='게시글 전체 실패')return error.message;
 if(error.message.includes('구조'))return '페이지 구조 변경';
 return error.name==='TypeError'?'통신 또는 자료형 오류':'자료 처리 오류';
}

export async function updateSources(data,jobs,log=console.log){
 const summary=[];
 let successes=0;
 for(const [key,job] of Object.entries(jobs)){
   const old=data.sources[key]||{};
   let problem='', partial=false;
   try{
     const result=await job();
     if(Array.isArray(result))data[key]=result;
     else {
       data[key]=result.rows;
       if(result.failures.length){
         partial=true;
         problem='부분 실패 '+result.failures.length+'건 ('+[...new Set(result.failures)].join(', ')+')';
       }
     }
   }catch(error){problem=errorCategory(error);}
   const now=new Date().toISOString();
   if(!problem)successes++;
   data.sources[key]={
     lastSuccess:problem?(old.lastSuccess||null):now,
     lastAttempt:now,error:problem||null,partial
   };
   const line=key+' · '+(problem||'정상')+' · 표시 '+data[key].length+'건';
   log((problem?'::warning::':'')+line);
   summary.push('- '+line);
 }
 return {summary,successes};
}

async function run(){
 const data=await persistRetainedData(await readCache(),directory);
 const previous=Date.parse(data.collectedAt)||Math.max(...Object.values(data.sources).map(s=>Date.parse(s.lastSuccess)).filter(Number.isFinite));
 const gap=Math.round((Date.now()-previous)/60000);
 const jobs={
   meals:()=>info('meals'), events:()=>info('events'),
   notices:()=>board('49782','0301',data.notices),
   competitions:()=>board('49793','0208',data.competitions),
   promotions:()=>board('139045','0204',data.promotions)
 };
 const {summary,successes}=await updateSources(data,jobs);
 if(Number.isFinite(gap)){
   summary.unshift('- 이전 수집과의 간격 '+gap+'분');
   if(Date.now()>nextCollection(previous)+900000)console.log('::warning::수집 간격 '+gap+'분');
 }
 data.collectedAt=new Date().toISOString();
 data.collectionFailed=!successes&&!Object.values(data.sources).some(source=>source.partial);
 if(process.env.GITHUB_STEP_SUMMARY){
   await appendFile(process.env.GITHUB_STEP_SUMMARY,['## 학교 자료 수집 결과',...summary,''].join('\n'));
 }
 return persistRetainedData(data,directory);
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const result=await collect();
 if(result.collectionFailed){
   console.error('전체 수집 실패 · 운영 배포 중단');
   process.exitCode=1;
 }
}
