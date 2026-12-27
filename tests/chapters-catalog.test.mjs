import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs/promises';
import {renderChapterIndex,renderChapterGuide} from '../chapters.js';
const posts=JSON.parse(await fs.readFile('data/posts.json'));const catalog=JSON.parse(await fs.readFile('data/catalog.json'));const markers=JSON.parse(await fs.readFile('data/map-explorer.json')).markers;
test('five ordered chapter guides have story, completion, collecting, finale and distinct real covers',async()=>{
 const chapters=posts.filter(p=>p.layout==='chapter-guide').sort((a,b)=>a.chapter.number-b.chapter.number);assert.deepEqual(chapters.map(p=>p.chapter.number),[1,2,3,4,5]);assert.equal(new Set(chapters.map(p=>p.image)).size,5);
 for(const p of chapters){assert.ok(p.chapter.story.length>=2&&p.chapter.route.length>=4&&p.chapter.collect.length>=4&&p.chapter.finale.length>=3);assert.equal(p.chapter.finalMission,p.chapter.missionNames.at(-1));assert.ok(p.sources.length>=2);assert.ok((await fs.stat(p.image)).size>10000);const html=renderChapterGuide(p);assert.match(html,/data-chapter-check/);assert.match(html,/<details class="chapter-story">/);assert.doesNotMatch(html,/<details class="chapter-story" open/);}
 assert.equal((renderChapterIndex(posts).match(/class="chapter-card"/g)||[]).length,5);
});
test('rare badges correspond to real standout or unique locations and every rare record has a usable image',async()=>{
 for(const [key,category] of [['vehicles','standout-vehicle'],['weapons','unique-weapon']]){
  const rare=catalog[key].filter(i=>i.rare);assert.ok(rare.length>=24);
  for(const i of rare){const pin=markers.find(m=>m.id===i.mapLocationId);if(i.mapLocationId){assert.ok(pin);assert.equal(pin.category,category);assert.equal(i.name,pin.name)}else{assert.ok(i.acquisition?.chapter);assert.ok(i.acquisition.sourceURLs?.length);assert.ok(i.acquisition.steps?.length)}assert.equal(i.confirmed,true);assert.ok(i.rarityReason&&i.locationDescription);assert.ok((await fs.stat(i.image)).size>1000);}
 }
});
test('every new in-game confirmation has evidence, while old references stay separate',()=>{
 for(const key of ['vehicles','weapons'])for(const item of catalog[key].filter(i=>i.confirmed)){assert.equal(item.game,'VI');assert.ok(item.confirmationSource?.startsWith('https://'));assert.ok(item.imageSource?.startsWith('https://'));}
 assert.ok(catalog.vehicles.filter(i=>i.confirmed).length>=300);assert.ok(catalog.weapons.filter(i=>i.confirmed).length>=80);
});
