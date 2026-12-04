import {load} from 'cheerio';
import sharp from 'sharp';
import {createHash} from 'node:crypto';
import {mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
const origin='https://goejeonghs.djsch.kr';
export function promotionCandidates(html){
 const $=load(html),attached=[],inline=[];
 const add=(list,value,name)=>{try{const url=new URL(value,origin);if(url.origin===origin)list.push({url:url.href,name});}catch{}};
 $('.fieldBox a[href*="fileDown.do"]').each((i,e)=>{const name=$(e).text().trim();if(/\.(png|jpe?g|webp|gif)$/i.test(name))add(attached,$(e).attr('href'),name);});
 $('.viewBox img[src]').each((i,e)=>add(inline,$(e).attr('src'),$(e).attr('alt')||`본문 이미지 ${i+1}`));
 return [...new Map((attached.length?attached:inline).map(x=>[x.url,x])).values()];
}
export function imageRegions(width,height){if(height<=width)return [{left:0,top:0,width,height,label:'전체'}];const top=Math.ceil(height/2);return [{left:0,top:0,width,height:top,label:'위'},{left:0,top:top,width,height:height-top,label:'아래'}];}
export async function createPromotionSlides(candidates,request,directory,referer){
 const result=[],seen=new Set();await mkdir(resolve(directory,'media'),{recursive:true});
 for(let i=0;i<candidates.length;i++){
  const candidate=candidates[i],response=await request(candidate.url,{headers:{Referer:referer}});
  if(!response.ok)throw Error('홍보 이미지 요청 실패');
  if(Number(response.headers.get('content-length'))>20*1024*1024)throw Error('홍보 이미지 20MB 초과');
  const chunks=[];let size=0;for await(const chunk of response.body){size+=chunk.length;if(size>20*1024*1024)throw Error('홍보 이미지 20MB 초과');chunks.push(chunk);}const bytes=Buffer.concat(chunks);
  const hash=createHash('sha256').update(bytes).digest('hex');if(seen.has(hash))continue;seen.add(hash);
  const normalized=await sharp(bytes,{limitInputPixels:40000000}).rotate().png().toBuffer();const meta=await sharp(normalized).metadata();
  for(const [part,region] of imageRegions(meta.width,meta.height).entries()){
   const {label,...rect}=region;const filename=`${hash}-${part}.webp`;
   await sharp(normalized).extract(rect).resize({width:2200,height:1600,fit:'inside',withoutEnlargement:true}).webp({quality:90}).toFile(resolve(directory,'media',filename));
   result.push({src:`media/${filename}`,label,imageNumber:i+1,name:candidate.name});
  }
 }
 return result;
}
