import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import {checkUpdaterHealth} from '../scripts/check-updater-health.mjs';
async function setup(t,reports,state={lastRun:'2026-12-26T04:00:00Z'}){
 const root=await fs.mkdtemp(os.tmpdir()+'/health-');t.after(()=>fs.rm(root,{recursive:true,force:true}));
 await fs.mkdir(root+'/drafts');await fs.mkdir(root+'/data');
 await fs.writeFile(root+'/data/automation-state.json',JSON.stringify(state));
 for(const [name,report]of Object.entries(reports))await fs.writeFile(root+'/drafts/'+name,JSON.stringify(report));
 return {root,now:new Date('2026-12-27T04:00:00Z')};
}
test('technical holds do not masquerade as a healthy no-news run',async t=>{
 const args=await setup(t,{'report.json':{status:'held-for-review',technicalFailure:true,aiDeferred:'Groq HTTP 413'},'leaks-report.json':{status:'ai-deferred',aiDeferred:'budget exhausted'}});
 const result=await checkUpdaterHealth(args);assert.equal(result.errors.length,2);assert.equal(result.accepted,0);
});
test('genuine no-news and editorial holds remain successful',async t=>{
 const result=await checkUpdaterHealth(await setup(t,{'report.json':{status:'no-new-news'},'leaks-report.json':{status:'held-for-review'}}));
 assert.deepEqual(result.errors,[]);assert.deepEqual(result.warnings,[]);
});
test('missing reports and stale publication history are visible',async t=>{
 const result=await checkUpdaterHealth(await setup(t,{}, {lastRun:'2026-12-08T04:00:00Z'}));
 assert.equal(result.errors.length,2);assert.equal(result.warnings.length,1);
});
