import {normalizedTitle} from './news-sources.mjs';

// Retrieve related archive records instead of resending the ever-growing archive.
// Full-record ID, alias and source checks still run before any change is applied.
export function relatedNewsInventory(posts,context,{limit=12,maxCharacters=2400}={}){
 const text=JSON.stringify(context).toLowerCase();
 const terms=new Set(text.match(/[\p{L}\p{N}]{4,}/gu)||[]);
 const normalized=normalizedTitle(text);
 const ranked=posts.map((post,index)=>{
  const value=[post.id,post.title,...(post.aliases||[]),post.source,...(post.sourceUrls||[])].filter(Boolean).join(' ').toLowerCase();
  const words=new Set(value.match(/[\p{L}\p{N}]{4,}/gu)||[]);
  let score=[...words].filter(w=>terms.has(w)).length;
  if(post.title&&normalized.includes(normalizedTitle(post.title)))score+=100;
  return {post,index,score};
 }).sort((a,b)=>b.score-a.score||a.index-b.index);
 const news=[];
 for(const {post}of ranked.slice(0,limit)){
  const row={id:post.id,title:post.title};
  if(JSON.stringify({news:[...news,row]}).length>maxCharacters)continue;
  news.push(row);
 }
 return {news};
}
