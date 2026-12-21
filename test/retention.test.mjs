import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,readdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve,sep} from 'node:path';
import {retainedData,persistRetainedData,pruneMedia} from '../retention.mjs';
import {cleanupActions} from '../cleanup-actions.mjs';

const old='a'.repeat(64)+'-0.webp',active='b'.repeat(64)+'-0.webp',orphan='c'.repeat(64)+'-0.webp';
const post=(date,name)=>({date,title:'안내',body:'본문',attachments:[{name:'원본.png'}],images:[{src:'media/'+name}]});
const fixture=()=>({meals:[],notices:[post('2026-11-01',old)],competitions:[],promotions:[post('2026-11-01',old),post('2026-12-07',active)],sources:{promotions:{error:'수집 실패'}}});

test('수집 실패 자료도 만료 본문·첨부·이미지 제거, 활성 이미지와 다른 파일 보존',async t=>{
 const root=resolve(tmpdir()),dir=await mkdtemp(resolve(root,'retention-test-'));
 t.after(async()=>{assert.ok(dir.startsWith(root+sep));await rm(dir,{recursive:true});});
 await mkdir(resolve(dir,'media'));
 for(const name of [old,active,orphan,'unmanaged.txt'])await writeFile(resolve(dir,'media',name),'test');
 const result=await persistRetainedData(fixture(),dir,'2026-12-07');
 assert.equal(result.notices.length,0);assert.equal(result.promotions.length,1);
 assert.equal(JSON.parse(await readFile(resolve(dir,'board.json'),'utf8')).promotions.length,1);
 assert.deepEqual((await readdir(resolve(dir,'media'))).sort(),[active,'unmanaged.txt'].sort());
 // Repeated builds clean an image that was published previously but is now expired.
 await pruneMedia(dir,retainedData(result,'2026-12-16'));
 assert.deepEqual(await readdir(resolve(dir,'media')),['unmanaged.txt']);
});

test('경로를 벗어나는 이미지 참조가 있으면 파일 삭제 거부',async()=>{
 await assert.rejects(pruneMedia('data',{promotions:[{images:[{src:'media/../board.json'}]}]}),/Invalid retained/);
});

test('GitHub 정리는 현재 복구 캐시와 무관한 캐시·산출물 보존',async()=>{
 const deleted=[];const current=`school-data-123-${process.env.GITHUB_RUN_ATTEMPT||'1'}`;
 const api={getActionsCacheList:'caches',listArtifactsForRepo:'artifacts',deleteActionsCacheById:async x=>deleted.push(['cache',x.cache_id]),deleteArtifact:async x=>deleted.push(['artifact',x.artifact_id])};
 const github={rest:{actions:api},paginate:async endpoint=>endpoint==='caches'?[{id:1,key:'school-data-previous'},{id:2,key:current},{id:3,key:'unrelated-cache'}]:[{id:4,name:'github-pages',workflow_run:{head_branch:'main'}},{id:5,name:'report',workflow_run:{head_branch:'main'}},{id:6,name:'github-pages',workflow_run:{head_branch:'preview'}}]};
 await cleanupActions(github,{repo:{owner:'test',repo:'test'},runId:123});
 assert.deepEqual(deleted,[['cache',1],['artifact',4]]);
 deleted.length=0;
 await assert.rejects(cleanupActions(github,{repo:{},runId:999}),/recovery cache missing/);
 assert.equal(deleted.length,0);
});

test('배포용 JPEG는 같은 WebP가 만료되면 함께 정리',async t=>{
 const dir=await mkdtemp(resolve(tmpdir(),'board-images-'));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 const media=resolve(dir,'media');
 await mkdir(media);
 const jpg=name=>name.replace('.webp','.jpg');
 for(const name of [old,active,jpg(old),jpg(active),'photo.jpg'])await writeFile(resolve(media,name),'fixture');
 await pruneMedia(dir,{promotions:[post('2026-12-07',active)]},{includeJpeg:true});
 assert.deepEqual((await readdir(media)).sort(),[active,jpg(active),'photo.jpg'].sort());
});
