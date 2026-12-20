import {mkdir,readFile,writeFile,copyFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {retainedData,pruneMedia} from './retention.mjs';
import {readCache} from './collector.mjs';
import {dayKey,recent,todayMeals} from './public/date.mjs';
const data=retainedData(await readCache());
if(!Object.values(data.sources).some(s=>s.lastSuccess))throw Error('No successfully collected data; refusing to publish an empty board');
data.meals=todayMeals(data.meals);data.notices=data.notices.filter(x=>recent(x.date));data.competitions=data.competitions.filter(x=>recent(x.date));data.today=dayKey();
await mkdir('dist',{recursive:true});
data.promotions=(data.promotions||[]).filter(x=>recent(x.date));
await mkdir('dist/media',{recursive:true});
await pruneMedia('dist',data);
for(const post of data.promotions)for(const img of post.images||[]){if(!/^media\/[a-f0-9]{64}-[01]\.webp$/.test(img.src))throw Error('Invalid image path');await copyFile(resolve(process.env.DATA_DIR||'data',img.src),resolve('dist',img.src));}
const html=(await readFile('public/index.html','utf8')).replace('href="/style.css"','href="./style.css"').replace('type="module" src="/app.mjs"','src="./board-v1.js"');
const app=(await readFile('public/app.mjs','utf8')).replace("request.open('GET','/api/board?","request.open('GET','./board.json?").replace('10분마다 수집','10분 주기 수집 예약');
// Classic script for older Android browsers without module support.
const dates=(await readFile('public/date.mjs','utf8')).replace(/^export const /gm,'const ');
const classic=app.replace(/^import .* from '\.\/date\.mjs';/,'');
if(!html.includes('src="./board-v1.js"') || !classic.includes("'./board.json?") || /^(import|export) /m.test(classic+'\n'+dates)){
  throw Error('Invalid standalone board script or data URL');
}
await writeFile('dist/board-v1.js',"(function(){'use strict';\n"+dates+"\n"+classic+"\n})();");
await writeFile('dist/index.html',html);await writeFile('dist/app.mjs',app);await writeFile('dist/board.json',JSON.stringify(data));await writeFile('dist/.nojekyll','');
for(const file of ['date.mjs','style.css'])await copyFile('public/'+file,'dist/'+file);
console.log('Pages build ready: dist/');
