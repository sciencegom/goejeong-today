import sharp from 'sharp';
import {createHash} from 'node:crypto';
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
await pruneMedia('dist',data,{includeJpeg:true});
for(const post of data.promotions)for(const img of post.images||[]){if(!/^media\/[a-f0-9]{64}-[01]\.webp$/.test(img.src))throw Error('Invalid image path');await copyFile(resolve(process.env.DATA_DIR||'data',img.src),resolve('dist',img.src));
 img.fallback=img.src.replace(/\.webp$/,'.jpg');
 await sharp(resolve('dist',img.src)).flatten({background:'#fff'}).jpeg({quality:92,chromaSubsampling:'4:4:4'}).toFile(resolve('dist',img.fallback));
}
let html=(await readFile('public/index.html','utf8')).replace('href="/style.css"','href="./style.css"').replace('type="module" src="/app.mjs"','src="./board-v1.js"');
const app=(await readFile('public/app.mjs','utf8')).replace("request.open('GET','/api/board?","request.open('GET','./board.json?").replace('10분마다 수집','10분 주기 수집 예약');
// Classic script for older Android browsers without module support.
const dates=(await readFile('public/date.mjs','utf8')).replace(/^export const /gm,'const ');
const classic=app.replace(/^import .* from '\.\/date\.mjs';/,'');
if(!html.includes('src="./board-v1.js"') || !classic.includes("'./board.json?") || /^(import|export) /m.test(classic+'\n'+dates)){
  throw Error('Invalid standalone board script or data URL');
}
await writeFile('dist/board-v1.js',"(function(){'use strict';\n"+dates+"\n"+classic+"\n})();");
await copyFile('public/diagnostics.js','dist/diagnostics.js');
html=html.replace('src="/diagnostics.js"','src="./diagnostics.js"');
await copyFile('public/style.css','dist/style.css');
for(const file of ['board-v1.js','diagnostics.js','style.css']){
 const version=createHash('sha256').update(await readFile('dist/'+file)).digest('hex').slice(0,12);
 html=html.replace('./'+file,'./'+file+'?v='+version);
}
await writeFile('dist/index.html',html);await writeFile('dist/app.mjs',app);await writeFile('dist/board.json',JSON.stringify(data));await writeFile('dist/.nojekyll','');
await copyFile('public/date.mjs','dist/date.mjs');
console.log('Pages build ready: dist/');
