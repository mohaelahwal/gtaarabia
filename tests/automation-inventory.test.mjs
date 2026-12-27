import test from 'node:test';
import assert from 'node:assert/strict';
import {relatedNewsInventory} from '../scripts/automation-inventory.mjs';

test('archive input stays bounded as the site grows and retrieves older related stories',()=>{
 const posts=Array.from({length:1000},(_,i)=>({id:'story-'+i,title:'أخبار متفرقة عن اللعبة والمركبات رقم '+i}));
 posts.push({id:'justice-soundtrack',title:'فرقة جاستيس تكشف تفاصيل الموسيقى',source:'https://example.com/justice-soundtrack'});
 const result=relatedNewsInventory(posts,{title:'GTA VI Justice soundtrack',url:'https://example.com/justice-soundtrack'});
 assert.ok(result.news.some(p=>p.id==='justice-soundtrack'));
 assert.ok(result.news.length<=12);
 assert.ok(JSON.stringify(result).length<=2400);
 assert.equal(posts.length,1001);
});
test('Arabic title and aliases bring existing records into the duplicate review',()=>{
 const posts=[{id:'other',title:'خبر آخر'},{id:'target',title:'تفاصيل الخريطة الجديدة',aliases:['Leonida geography']}];
 assert.equal(relatedNewsInventory(posts,{title:'Leonida geography update'},{limit:1}).news[0].id,'target');
 assert.equal(relatedNewsInventory(posts,{title:'تفاصيل الخريطة الجديدة'},{limit:1}).news[0].id,'target');
});
