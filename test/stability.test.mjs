import test from 'node:test';
import assert from 'node:assert/strict';
import {board,updateSources} from '../collector.mjs';
import {dayKey} from '../public/date.mjs';
import {cp,readFile,mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
import {Script} from 'node:vm';

const today=dayKey();
const row=(id,date=today)=>`<tr><td><a onclick="goView('1','${id}')">글</a></td><td>${date}</td></tr>`;
test('고정글과 11개 최근 글, 반복 페이지, 실패 글 하나의 캐시 복구',async()=>{
 let pages=0;
 const get=async url=>{
   if(url.includes('list.do')){
     pages++;
     const rows=pages===1?Array.from({length:10},(_,i)=>row(i)).join(''):row(10);
     return new Response('<table>'+row(100,'2000-01-01')+rows+'</table>');
   }
   if(url.includes('boardSeq=3&'))throw Error('HTTP 500');
   return new Response('<div class="viewBox">새 본문</div>');
 };
 const result=await board('1','2',[{id:'3',date:today,body:'저장본'}],get);
 assert.equal(pages,3);
 assert.equal(result.rows.length,11);
 assert.equal(result.rows.find(x=>x.id==='3').body,'저장본');
 assert.equal(result.rows.find(x=>x.id==='10').body,'새 본문');
 assert.deepEqual(result.failures,['HTTP 500']);
});
test('출처 전체 실패 시 이전 자료 보존, 부분 실패와 성공 구분',async()=>{
 const data={sources:{a:{lastSuccess:'old'}},a:[1],b:[],c:[]};
 const logs=[];
 const {successes,summary}=await updateSources(data,{
  a:async()=>{throw Error('secret-url');},
  b:async()=>({rows:[2],failures:['HTTP 500']}),c:async()=>[3]
 },line=>logs.push(line));
 assert.equal(logs.filter(line=>line.startsWith('::warning::')).length,2);
 assert.equal(successes,1);
 assert.equal(data.sources.a.lastSuccess,'old');
 assert.deepEqual(data.a,[1]);
 assert.equal(data.sources.b.partial,true);
 assert.deepEqual(data.b,[2]);
 assert.ok(!summary.join('').includes('secret-url'));
});
test('정적 빌드의 버전 주소와 독립 실행 스크립트 확인',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'board-build-'));
 try{
   await writeFile(join(dir,'board.json'),JSON.stringify({sources:{meals:{lastSuccess:new Date().toISOString()}},events:[]}));
   await cp(resolve("public"),join(dir,"public"),{recursive:true});
   execFileSync(process.execPath,[resolve('build-pages.mjs')],{cwd:dir,env:{...process.env,DATA_DIR:dir}});
   const html=await readFile(join(dir,'dist/index.html'),'utf8');
   assert.equal(html.match(/\?v=[a-f0-9]{12}/g).length,3);
   const js=await readFile(join(dir,'dist/board-v1.js'),'utf8');
   new Script(js);
   assert.match(js,/board\.json\?t=/);
   assert.doesNotMatch(js,/\.padStart\(|Intl\.|async\s*\(|\.flatMap\(|\.replaceChildren\(/);
 }finally{await rm(dir,{recursive:true,force:true});}
});
