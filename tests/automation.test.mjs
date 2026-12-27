import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {runAutomation} from '../scripts/update-content.mjs';
import {extractMedia,fetchImage,findExisting,applyCandidate,categories} from '../scripts/content-library.mjs';
import {publicationDate,isRecent,allowedURL} from '../scripts/news-sources.mjs';
const now=new Date('2026-11-06T04:00:00Z'),url='https://www.rockstargames.com/newswire/article/new-gta-vi',imageURL='https://media.rockstargames.com/new.jpg',videoURL='https://www.youtube.com/watch?v=abcdefghijk';
const body=Array.from({length:3},()=> 'هذه فقرة عربية توضح تفاصيل الإعلان الرسمي الجديد اعتماداً على المصدر المرفق دون إضافة أرقام أو شائعات أو مواصفات غير معلنة.');
const base={action:'add',id:'new-item',title:'إعلان رسمي جديد عن عالم اللعبة',description:body[0],body,sourceUrls:[url],evidenceQuote:'New GTA VI announcement.',reason:'New confirmed information',imageUrl:imageURL,aliases:[]};
const env={AUTOMATION_ENABLED:'true',GEMINI_API_KEY:'mock-secret'};
const jpeg=Buffer.concat([Buffer.from([255,216,255]),Buffer.alloc(1200)]);
const json=x=>new Response(JSON.stringify(x),{headers:{'content-type':'application/json'}});
const gen=x=>json({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify(x)}]}}]});
async function setup(t){const root=await fs.mkdtemp(path.join(os.tmpdir(),'gta-auto-'));t.after(()=>fs.rm(root,{recursive:true,force:true}));await fs.mkdir(root+'/data');const files={posts:[],videos:[],catalog:{vehicles:[],weapons:[]},research:{characters:[]},'map-locations':[],'map-placements':{calibrated:{x:50,y:100,type:'city'}},automation:{enabled:false,textModel:'test-model',maxAgeHours:72,maxCharactersPerSource:16000,maxSources:14,maxCandidates:35,maxChanges:10,allowedHosts:['www.rockstargames.com'],mediaHosts:['media.rockstargames.com','i.ytimg.com'],sourcePages:[],discoveryPages:[]}};for(const [n,v]of Object.entries(files))await fs.writeFile(`${root}/data/${n}.json`,JSON.stringify(v));return root}
function fixture(changes=[{...base,category:'news'}],options={}){const requests=[];const fetchImpl=async(u,opts={})=>{requests.push(u);if(u.startsWith('https://generativelanguage.googleapis.com/')){if(options.apiStatus)return new Response('',{status:options.apiStatus});const req=JSON.parse(opts.body);if(req.tools)return json({candidates:[{groundingMetadata:{groundingChunks:[{web:{uri:options.source||url}}]}}]});const prompt=req.contents[0].parts[0].text;if(prompt.startsWith('You edit'))return gen({changes,coverage:{}});if(prompt.startsWith('Check this actual image'))return gen({relevant:!options.irrelevantImage});return gen(options.review||{supported:true,duplicate:false,mediaRelevant:true,mediaComplete:true,reason:'supported'})}
 if(u===url)return new Response(`<head><meta property="article:published_time" content="${options.date||'2026-11-05'}"><meta property="og:image" content="${imageURL}"></head><article><a href="${videoURL}">Video</a>${'New GTA VI announcement. '.repeat(40)}</article>`);
 if(u===imageURL||u==='https://i.ytimg.com/vi/abcdefghijk/hqdefault.jpg'){if(options.badImage)return new Response('<html>not an image</html>',{headers:{'content-type':'text/html'}});return new Response(jpeg,{headers:{'content-type':'image/jpeg'}})}
 if(u.startsWith('https://www.youtube.com/oembed'))return json({type:'video',title:'Original footage',author_name:'Rockstar Games',author_url:'https://www.youtube.com/@RockstarGames',html:options.noEmbed?'':'<iframe src="https://www.youtube.com/embed/abcdefghijk"></iframe>'});
 throw Error('Unexpected request '+u)};return {fetchImpl,requests}}
const read=async(root,n)=>JSON.parse(await fs.readFile(root+'/data/'+n+'.json'));
test('all seven categories searched; draft changes never mutate public data or assets',async t=>{const root=await setup(t),f=fixture();const r=await runAutomation({root,env,fetchImpl:f.fetchImpl,now});assert.equal(r.status,'draft-created');assert.deepEqual(Object.keys(r.categories),categories);assert.ok(Object.values(r.categories).every(c=>c.searched));assert.deepEqual(await read(root,'posts'),[]);await assert.rejects(fs.access(root+'/assets'));assert.match(await fs.readFile(root+'/drafts/preview.html','utf8'),/مسودة للمراجعة/)});
test('publish all seven categories with correct schemas and video deduplication',async t=>{const root=await setup(t);const items=categories.map((category,i)=>({...base,category,id:category==='locations'?'calibrated':'item-'+i,title:base.title+i,name:'Name '+i,...(category==='videos'?{videoUrl:videoURL}:{}),...(category==='events'?{eventDate:'2026-11-19'}:{})}));const r=await runAutomation({root,env:{...env,AUTO_PUBLISH:'true'},fetchImpl:fixture(items).fetchImpl,now});assert.equal(r.status,'ready-to-publish');assert.equal((await read(root,'posts')).length,2);assert.equal((await read(root,'posts')).filter(p=>p.kind==='event').length,1);assert.equal((await read(root,'videos')).length,1);assert.equal((await read(root,'catalog')).vehicles.length,1);assert.equal((await read(root,'catalog')).weapons.length,1);assert.equal((await read(root,'research')).characters.length,1);assert.equal((await read(root,'map-locations'))[0].x,50);assert.equal(r.changes.filter(c=>c.status==='accepted').length,7)});
test('associated video is embedded in news and added once to video library',async t=>{const root=await setup(t);await runAutomation({root,env:{...env,AUTO_PUBLISH:'true'},fetchImpl:fixture([{...base,category:'news',videoUrl:videoURL}]).fetchImpl,now});assert.equal((await read(root,'posts'))[0].videoId,'abcdefghijk');assert.equal((await read(root,'videos')).length,1)});
test('repeat same article is blocked deterministically',async t=>{const root=await setup(t);const args={root,env:{...env,AUTO_PUBLISH:'true'},now};await runAutomation({...args,fetchImpl:fixture().fetchImpl});const r=await runAutomation({...args,fetchImpl:fixture().fetchImpl});assert.equal(r.status,'no-new-news');assert.equal((await read(root,'posts')).length,1)});
test('update preserves ID and replaces existing record without appending',async t=>{const root=await setup(t);const first={...base,category:'vehicles',name:'Test Car'};await runAutomation({root,env:{...env,AUTO_PUBLISH:'true'},fetchImpl:fixture([first]).fetchImpl,now});const r=await runAutomation({root,env:{...env,AUTO_PUBLISH:'true'},fetchImpl:fixture([{...first,action:'update',targetId:'new-item',description:body[0]+' معلومة جديدة'}]).fetchImpl,now});assert.equal(r.changes[0].status,'accepted');const rows=(await read(root,'catalog')).vehicles;assert.equal(rows.length,1);assert.equal(rows[0].id,'new-item');assert.match(rows[0].description,/معلومة جديدة/)});
test('missing image, bad image, invented media, and unembeddable video remain held',async t=>{for(const [item,options]of [[{...base,imageUrl:''},{}],[base,{badImage:true}],[base,{irrelevantImage:true}],[{...base,imageUrl:'https://media.rockstargames.com/invented.jpg'},{}],[{...base,videoUrl:videoURL},{noEmbed:true}]]){const root=await setup(t);const r=await runAutomation({root,env:{...env,AUTO_PUBLISH:'true'},fetchImpl:fixture([{...item,category:'news'}],options).fetchImpl,now});assert.equal(r.changes[0].status,'held');assert.deepEqual(await read(root,'posts'),[])}});
test('new map pin without calibrated position stays pending despite model coordinates',async t=>{const root=await setup(t);const r=await runAutomation({root,env:{...env,AUTO_PUBLISH:'true'},fetchImpl:fixture([{...base,category:'locations',x:123,y:456}]).fetchImpl,now});assert.match(r.changes[0].reason,/calibration/);assert.deepEqual(await read(root,'map-locations'),[])});
test('old reference page can update catalog but cannot be fresh news',async t=>{const root=await setup(t);const r=await runAutomation({root,env,fetchImpl:fixture([{...base,category:'news'},{...base,category:'vehicles',id:'car',name:'Test car'}],{date:'2025-01-01'}).fetchImpl,now});assert.equal(r.changes[0].status,'held');assert.equal(r.changes[1].status,'accepted')});
test('unapproved source is never fetched',async t=>{const root=await setup(t),f=fixture([],{source:'https://evil.example/test'});await runAutomation({root,env,fetchImpl:f.fetchImpl,now});assert.ok(!f.requests.some(u=>u.includes('evil.example')))});
test('unsupported claims and missing exact evidence cannot publish',async t=>{const root=await setup(t);const r=await runAutomation({root,env:{...env,AUTO_PUBLISH:'true'},fetchImpl:fixture([{...base,category:'news'}],{review:{supported:false,reason:'unsupported'}}).fetchImpl,now});assert.equal(r.changes[0].status,'held');assert.deepEqual(await read(root,'posts'),[])});
test('API failure produces report without exposing secret',async t=>{const root=await setup(t);await assert.rejects(runAutomation({root,env,fetchImpl:fixture([],{apiStatus:429}).fetchImpl,now}),/Discovery failed/);const r=JSON.parse(await fs.readFile(root+'/drafts/report.json'));assert.equal(r.status,'failed');assert.ok(!JSON.stringify(r).includes(env.GEMINI_API_KEY))});
test('disabled automation makes no requests',async t=>{const root=await setup(t);assert.equal((await runAutomation({root,env:{},fetchImpl:()=>{throw Error('network')}})).status,'disabled')});
test('media extraction only uses source HTML/JSONLD links',()=>{const result=extractMedia(`<meta content="${imageURL}" property="og:image"><iframe src="https://www.youtube.com/embed/abcdefghijk"></iframe>`,url);assert.deepEqual(result.images,[imageURL]);assert.deepEqual(result.videos,[videoURL])});
test('media redirects cannot reach unapproved/private hosts',async()=>{await assert.rejects(fetchImage(imageURL,['media.rockstargames.com'],async()=>new Response('',{status:302,headers:{location:'https://127.0.0.1/private'}})),/Unapproved/)});
test('alias matching blocks spelling duplicates',()=>assert.throws(()=>findExisting({...base,action:'add',name:'DreQuan',category:'characters'},[{name:'Dre Quan',nameAr:'دري'}]),/duplicate/));
test('publication validation ignores modified/footer dates and rejects future dates',()=>{assert.equal(publicationDate('<footer>2026-11-06</footer>'),null);assert.equal(isRecent(Date.parse('2027-01-01'),now,72),false);assert.equal(allowedURL('https://user@www.rockstargames.com/x',['www.rockstargames.com']),false)});

test('news-only configuration searches once and rejects other categories',async t=>{
 const root=await setup(t);const cfg=await read(root,'automation');Object.assign(cfg,{categories:['news'],maxChanges:2});await fs.writeFile(root+'/data/automation.json',JSON.stringify(cfg));
 const f=fixture([{...base,category:'news'},{...base,category:'vehicles',id:'unwanted',name:'Unwanted'}]);
 const r=await runAutomation({root,env:{...env,AUTO_PUBLISH:'true'},fetchImpl:f.fetchImpl,now});
 assert.deepEqual(Object.keys(r.categories),['news']);assert.equal(r.changes[1].status,'held');assert.deepEqual((await read(root,'catalog')).vehicles,[]);
 assert.equal(f.requests.filter(u=>u.includes('generativelanguage')).length,4);
 const repeat=fixture();const r2=await runAutomation({root,env,fetchImpl:repeat.fetchImpl,now});assert.equal(r2.status,'no-new-news');assert.equal(repeat.requests.filter(u=>u.includes('generativelanguage')).length,1);
});
test('publisher discovery saves fresh evidence with zero model requests or API key',async t=>{
 const root=await setup(t);const cfg=await read(root,'automation');Object.assign(cfg,{categories:['news'],discoveryMode:'publishers',publishers:[{name:'Publisher',endpoints:['https://www.rockstargames.com/feed']} ]});await fs.writeFile(root+'/data/automation.json',JSON.stringify(cfg));
 const f=fixture();let apiCalls=0;const fetchImpl=async(u,o)=>{if(u.includes('generativelanguage'))apiCalls++;if(u.endsWith('/feed'))return new Response('<rss><channel><item><title>GTA VI new announcement</title><link>'+url+'</link><description>'+('New announcement '.repeat(30))+'</description></item></channel></rss>');return f.fetchImpl(u,o)};
 const r=await runAutomation({root,env:{AUTOMATION_ENABLED:'true',DISCOVERY_ONLY:'true'},fetchImpl,now});assert.equal(r.status,'discovery-ready');assert.equal(apiCalls,0);assert.equal(JSON.parse(await fs.readFile(root+'/drafts/discovered-news.json'))[0].url,url);assert.deepEqual(await read(root,'posts'),[]);
});
test('blocked publishers report unavailable instead of claiming no news',async t=>{
 const root=await setup(t);const cfg=await read(root,'automation');Object.assign(cfg,{categories:['news'],discoveryMode:'publishers',publishers:[{name:'Publisher',endpoints:['https://www.rockstargames.com/feed']}]});await fs.writeFile(root+'/data/automation.json',JSON.stringify(cfg));let requests=0;
 const r=await runAutomation({root,env,fetchImpl:async()=>{requests++;return new Response('',{status:403})},now});assert.equal(r.status,'source-unavailable');assert.equal(requests,1);
});
test('daily Qatar publication cap prevents additional discovery on manual reruns',async t=>{
 const root=await setup(t);const cfg=await read(root,'automation');Object.assign(cfg,{categories:['news'],dailyLimits:{news:2,leaks:1}});await fs.writeFile(root+'/data/automation.json',JSON.stringify(cfg));
 await fs.writeFile(root+'/data/automation-state.json',JSON.stringify({seen:[],daily:{'2026-11-07':{news:2,leaks:1}}}));
 const r=await runAutomation({root,env,now:new Date('2026-11-06T22:00:00Z'),fetchImpl:()=>{throw Error('No discovery allowed after daily cap')}});assert.equal(r.status,'daily-limit-reached');assert.deepEqual(await read(root,'posts'),[]);
});
test('Groq draft pipeline completes source, text, image and video validation without Gemini',async t=>{
 const root=await setup(t),cfg=await read(root,'automation');Object.assign(cfg,{aiProvider:'groq',groqTextModel:'qwen/qwen3.8-27b',groqVisionModel:'qwen/qwen3.8-27b',aiMinIntervalMs:0,categories:['news'],discoveryMode:'publishers',publishers:[{name:'Publisher',endpoints:['https://www.rockstargames.com/feed']}],sourcePages:[],maxNewsPerRun:2,dailyLimits:{news:2,leaks:1}});await fs.writeFile(root+'/data/automation.json',JSON.stringify(cfg));
 const f=fixture([{...base,category:'news',videoUrl:videoURL}]);let groqCalls=0;
 const fetchImpl=async(u,o)=>{if(u.endsWith('/feed'))return new Response('<rss><item><title>GTA VI announcement</title><link>'+url+'</link><description>'+('New details '.repeat(40))+'</description></item></rss>');assert.ok(!u.startsWith('https://generativelanguage.googleapis.com/'));if(u.startsWith('https://api.groq.com/')){groqCalls++;const b=JSON.parse(o.body);const parts=b.messages[0].content.map(x=>x.type==='text'?{text:x.text}:{inlineData:{mimeType:'image/jpeg',data:'aGVsbG8='}});const r=await f.fetchImpl('https://generativelanguage.googleapis.com/mock',{body:JSON.stringify({contents:[{parts}]})});const j=await r.json();return json({choices:[{finish_reason:'stop',message:{content:j.candidates[0].content.parts[0].text}}]})}return f.fetchImpl(u,o)};
 const r=await runAutomation({root,env:{AUTOMATION_ENABLED:'true',GROQ_API_KEY:'mock-groq'},fetchImpl,now});assert.equal(r.status,'draft-created',JSON.stringify(r));assert.equal(groqCalls,2);assert.deepEqual(await read(root,'posts'),[]);assert.match(await fs.readFile(root+'/drafts/preview.html','utf8'),/مسودة/);
});
test('held article retains its image while the reader preview hides raw errors and source links',async t=>{
 const root=await setup(t),cfg=await read(root,'automation');Object.assign(cfg,{aiProvider:'groq',groqTextModel:'qwen/qwen3.8-27b',groqVisionModel:'qwen/qwen3.8-27b',aiMinIntervalMs:0,categories:['news'],discoveryMode:'publishers',publishers:[{name:'Publisher',endpoints:['https://www.rockstargames.com/feed']}],maxNewsPerRun:2});await fs.writeFile(root+'/data/automation.json',JSON.stringify(cfg));const f=fixture();let calls=0;
 const fetchImpl=async(u,o)=>{if(u.endsWith('/feed'))return new Response('<rss><item><title>GTA VI announcement</title><link>'+url+'</link><description>'+('New details '.repeat(40))+'</description></item></rss>');if(u.startsWith('https://api.groq.com')){calls++;if(calls===1)return json({choices:[{finish_reason:'stop',message:{content:JSON.stringify({changes:[{...base,category:'news'}]})}}]});return new Response(JSON.stringify({error:{message:'daily quota reached; secret org_detail'}}),{status:429})}return f.fetchImpl(u,o)};
 const r=await runAutomation({root,env:{AUTOMATION_ENABLED:'true',GROQ_API_KEY:'mock'},fetchImpl,now});assert.equal(r.status,'held-for-review');const html=await fs.readFile(root+'/drafts/preview.html','utf8');assert.match(html,/data:image\/jpeg;base64,/);assert.match(html,/لم تكتمل المراجعة/);assert.doesNotMatch(html,/Groq HTTP|org_detail|daily quota|held|update|rockstargames.com|<pre|<a href/);assert.match(await fs.readFile(root+'/drafts/changes.json','utf8'),/daily quota/);assert.deepEqual(await read(root,'posts'),[]);
});

test('rejected publisher candidate does not consume daily slots; next story is accepted',async t=>{
 const root=await setup(t),cfg=await read(root,'automation');Object.assign(cfg,{aiProvider:'groq',groqTextModel:'test',groqVisionModel:'test',aiMinIntervalMs:0,categories:['news'],discoveryMode:'publishers',publishers:[{name:'Publisher',endpoints:['https://www.rockstargames.com/feed']}],maxNewsPerRun:1,includeNewsVideos:true});await fs.writeFile(root+'/data/automation.json',JSON.stringify(cfg));
 const second=url+'-second',f=fixture();let generations=0;
 const fetchImpl=async(u,o)=>{
  if(u.endsWith('/feed'))return new Response([url,second].map(x=>`<item><title>GTA VI announcement</title><link>${x}</link></item>`).join(''));
  if(u===second)return f.fetchImpl(url,o);
  if(u.startsWith('https://api.groq.com')){
   const b=JSON.parse(o.body),prompt=b.messages[0].content[0].text;let result;
   if(prompt.startsWith('You edit')){generations++;result={changes:[{...base,id:'candidate-'+generations,category:'news',sourceUrls:[generations===1?url:second]}]}}
   else result={supported:generations!==1,duplicate:false,mediaRelevant:true,mediaComplete:true,reason:'reviewed'};
   return json({choices:[{finish_reason:'stop',message:{content:JSON.stringify(result)}}]});
  }
  return f.fetchImpl(u,o);
 };
 const r=await runAutomation({root,env:{AUTOMATION_ENABLED:'true',GROQ_API_KEY:'mock',AUTO_PUBLISH:'true'},fetchImpl,now});
 assert.equal(r.status,'ready-to-publish');assert.deepEqual(r.changes.map(c=>c.status),['held','accepted']);assert.equal((await read(root,'posts')).length,1);assert.equal((await read(root,'videos')).length,1);
});

test('publisher leak publishes to article, leaks and video library with its own daily cap',async t=>{
 const root=await setup(t),cfg=await read(root,'automation');Object.assign(cfg,{aiProvider:'groq',groqTextModel:'test',groqVisionModel:'test',aiMinIntervalMs:0,categories:['news'],discoveryMode:'publishers',leakDiscoveryMode:'publishers',publishers:[{name:'Publisher',endpoints:['https://www.rockstargames.com/feed']}],includeNewsVideos:true,dailyLimits:{news:2,leaks:1}});await fs.writeFile(root+'/data/automation.json',JSON.stringify(cfg));
 const source=url+'-leak',f=fixture();
 const fetchImpl=async(u,o)=>{
  assert.ok(!u.startsWith('https://x.com'));
  if(u.endsWith('/feed'))return new Response(`<item><title>GTA VI new leak</title><link>${source}</link></item>`);
  if(u===source)return f.fetchImpl(url,o);
  if(u.startsWith('https://api.groq.com')){
   const prompt=JSON.parse(o.body).messages[0].content[0].text;
   const result=prompt.startsWith('You edit')?{changes:[{...base,category:'news',title:'تسريب غير مؤكد عن اللعبة الجديدة',sourceUrls:[source]}]}:{supported:true,duplicate:false,mediaRelevant:true,mediaComplete:true};
   return json({choices:[{finish_reason:'stop',message:{content:JSON.stringify(result)}}]});
  }return f.fetchImpl(u,o);
 };
 const args={root,env:{AUTOMATION_ENABLED:'true',GROQ_API_KEY:'mock',AUTO_PUBLISH:'true'},fetchImpl,now,kind:'leaks'};
 const r=await runAutomation(args);assert.equal(r.status,'ready-to-publish',JSON.stringify(r));
 assert.equal((await read(root,'leaks')).length,1);assert.equal((await read(root,'posts'))[0].status,'تسريب غير مؤكد');assert.equal((await read(root,'leaks'))[0].articleId,(await read(root,'posts'))[0].id);assert.equal((await read(root,'videos')).length,1);
 const state=await read(root,'automation-state');assert.equal(state.daily['2026-11-06'].leaks,1);assert.equal(state.daily['2026-11-06'].news,undefined);
 const repeat=await runAutomation({...args,fetchImpl:()=>{throw Error('must not fetch after cap')}});assert.equal(repeat.status,'daily-limit-reached');
});

test('a large Arabic archive cannot overflow writer or visual-review context',async t=>{
 const root=await setup(t),cfg=await read(root,'automation');
 Object.assign(cfg,{aiProvider:'groq',groqTextModel:'test',groqVisionModel:'test',aiMinIntervalMs:0,categories:['news'],discoveryMode:'publishers',publishers:[{name:'Publisher',endpoints:['https://www.rockstargames.com/feed']}],sourcePages:[]});
 await fs.writeFile(root+'/data/automation.json',JSON.stringify(cfg));
 await fs.writeFile(root+'/data/posts.json',JSON.stringify(Array.from({length:1000},(_,i)=>({id:'archived-'+i,title:'أخبار مختلفة وتفاصيل جديدة في عالم اللعبة رقم '+i}))));
 const f=fixture([{...base,category:'news'}]);let calls=0;
 const fetchImpl=async(u,o)=>{
  if(u.endsWith('/feed'))return new Response(`<item><title>GTA VI new announcement</title><link>${url}</link></item>`);
  if(u.startsWith('https://api.groq.com/')){
   calls++;const b=JSON.parse(o.body),prompt=b.messages[0].content[0].text;
   assert.ok(prompt.length<12000,`Unbounded context: ${prompt.length} characters`);
   const parts=b.messages[0].content.map(x=>x.type==='text'?{text:x.text}:{inlineData:{mimeType:'image/jpeg',data:'aGVsbG8='}});
   const r=await f.fetchImpl('https://generativelanguage.googleapis.com/mock',{body:JSON.stringify({contents:[{parts}]})});
   const j=await r.json();return json({choices:[{finish_reason:'stop',message:{content:j.candidates[0].content.parts[0].text}}]});
  }
  return f.fetchImpl(u,o);
 };
 const r=await runAutomation({root,env:{AUTOMATION_ENABLED:'true',GROQ_API_KEY:'mock'},fetchImpl,now});
 assert.equal(r.status,'draft-created',JSON.stringify(r));assert.equal(calls,2);
});
