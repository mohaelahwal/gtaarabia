import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {MOBILE_PIN_LIMIT,mobileMatches,visibleMobilePins} from '../assets/map-mobile/mobile.js';
import {renderPinnedVideo} from '../assets/pinned-video.js';
const raw=await fs.readFile(new URL('../data/map-mobile.json',import.meta.url));
const data=JSON.parse(raw);
test('mobile map stays compact and retains real source coordinates and practical locations',async()=>{
 const full=JSON.parse(await fs.readFile(new URL('../data/map-explorer.json',import.meta.url)));
 const source=new Map(full.markers.map(m=>[m.id,m]));
 assert.ok(data.markers.length>=300&&data.markers.length<=600);
 assert.ok(raw.length<200000);
 assert.ok((await fs.stat(new URL('../assets/map-mobile/overview.webp',import.meta.url))).size<180000);
 assert.equal(new Set(data.markers.map(m=>m.id)).size,data.markers.length);
 for(const m of data.markers){assert.equal(m.x,source.get(m.id).x);assert.equal(m.y,source.get(m.id).y);assert.ok(m.nameAr&&m.descriptionAr);}
});
test('viewport markers are bounded and distributed, while search reaches all mobile records',()=>{
 const selected=visibleMobilePins(data.markers,{west:-20000,east:20000,south:-20000,north:20000});
 assert.equal(selected.length,MOBILE_PIN_LIMIT);
 assert.notEqual(selected.at(-1).id,data.markers[MOBILE_PIN_LIMIT-1].id);
 assert.equal(visibleMobilePins(data.markers,{west:100000,east:100001,south:100000,north:100001}).length,0);
 const m=data.markers[0];assert.ok(mobileMatches(data.markers,m.name,m.category).some(x=>x.id===m.id));
 assert.deepEqual(mobileMatches(data.markers,'__no_such_place__'),[]);
});
test('retired pinned stream never renders an autoplay player',()=>{
 assert.equal(renderPinnedVideo([{id:'ysbqpxsaDb0',pinned:true}]),'');
});
