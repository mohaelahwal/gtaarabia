import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {matchesCatalogFocus,renderAcquisition,renderCatalogFilters} from '../catalog-acquisition.js';
const catalog=JSON.parse(await fs.readFile('data/catalog.json'));
test('collection filters combine chapter, exotic, protection and missable data',()=>{
 const honey=catalog.vehicles.find(i=>i.name==='Progen Honeycomb Emerus');
 assert.ok(matchesCatalogFocus(honey,'exotic','3'));
 assert.equal(matchesCatalogFocus(honey,'exotic','4'),false);
 assert.match(honey.acquisition.retention,/4/);
 const tires=catalog.vehicles.find(i=>i.name==='Granforma Tsunami Zorrusso');
 assert.ok(matchesCatalogFocus(tires,'protected','3'));
 assert.match(tires.protection.label,/فقط/);
 const brian=catalog.weapons.find(i=>i.name==='Brian’s 1922');
 assert.ok(matchesCatalogFocus(brian,'featured','postgame'));
 assert.equal(matchesCatalogFocus(brian,'missable','postgame'),false);
 const gil=catalog.weapons.find(i=>i.name==='Gil’s Kalinga .50');
 assert.ok(matchesCatalogFocus(gil,'missable','3'));
 assert.match(renderCatalogFilters(true),/التدريع والحماية/);
});
test('new collection guides have evidence, honest image labels and no invented pins',()=>{
 for(const key of ['vehicles','weapons'])for(const i of catalog[key].filter(i=>i.featured)){
  const a=i.acquisition;assert.ok(a.chapterLabel&&a.location&&a.sourceURLs.length);
  assert.ok([null,1,2,3,4,5,'postgame'].includes(a.chapter));
  for(const u of a.sourceURLs)assert.equal(new URL(u).protocol,'https:');
  const html=renderAcquisition(i);assert.match(html,/فصل الوصول/);
  if(!i.mapLocationId)assert.doesNotMatch(html,/map\/index/);
  if(i.imageRole==='base-model-reference')assert.match(i.imageGame,/الأساسي/);
 }
 const unknown=catalog.vehicles.find(i=>i.name==='Truffade Andrew Node\'s Thrax');
 assert.ok(matchesCatalogFocus(unknown,'featured','unknown'));
 assert.match(unknown.acquisition.chapterLabel,/غير موثق/);
});
test('acquisition text escapes markup and preserves component protection limits',()=>{
 const html=renderAcquisition({acquisition:{chapterLabel:'<script>',location:'"&',steps:['<img>']}});
 assert.doesNotMatch(html,/<script>|<img>/);assert.match(html,/&lt;script&gt;/);
 const armor=catalog.vehicles.filter(i=>i.protection);
 assert.equal(armor.length,4);
 for(const i of armor)assert.ok(i.protection.limits);
});
