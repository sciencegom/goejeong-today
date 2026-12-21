import {mkdir,writeFile,rename,readdir,lstat,unlink} from 'node:fs/promises';
import {resolve} from 'node:path';
import {dayKey,recent,todayMeals} from './public/date.mjs';

const managedImage=/^[a-f0-9]{64}-[01]\.webp$/;
export function retainedData(data,today=dayKey()){
 const result={...data,today,meals:todayMeals(data.meals||[],today)};
 for(const key of ['notices','competitions','promotions'])result[key]=(data[key]||[]).filter(post=>recent(post.date,today));
 return result;
}
export function referencedImages(data){
 const names=new Set();
 for(const post of data.promotions||[])for(const image of post.images||[]){
  const name=image.src?.startsWith('media/')?image.src.slice(6):'';
  if(!managedImage.test(name))throw Error('Invalid retained image path');
  names.add(name);
 }
 return names;
}
export async function pruneMedia(directory,data,{includeJpeg=false}={}){
 const keep=referencedImages(data),media=resolve(directory,'media');
 let stat;try{stat=await lstat(media);}catch(e){if(e.code==='ENOENT')return 0;throw e;}
 if(!stat.isDirectory()||stat.isSymbolicLink())throw Error('Media directory must be a real directory');
 let removed=0;
 for(const entry of await readdir(media,{withFileTypes:true})){
  // Only generated files directly inside this media directory are owned by the collector.
  const name=includeJpeg?entry.name.replace(/\.jpg$/,'.webp'):entry.name;
  if(entry.isFile()&&managedImage.test(name)&&!keep.has(name)){
   await unlink(resolve(media,entry.name));removed++;
  }
 }
 return removed;
}
export async function persistRetainedData(data,directory,today=dayKey()){
 const result=retainedData(data,today);referencedImages(result);
 await mkdir(directory,{recursive:true});
 const file=resolve(directory,'board.json');
 await writeFile(file+'.tmp',JSON.stringify(result,null,2));
 await rename(file+'.tmp',file);
 await pruneMedia(directory,result);
 return result;
}
