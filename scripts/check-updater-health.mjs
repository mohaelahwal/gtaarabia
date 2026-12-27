import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

export async function checkUpdaterHealth({root=process.cwd(),now=new Date()}={}){
 const errors=[],warnings=[];
 let accepted=0;
 for(const file of ['report.json','leaks-report.json']){
  let report;
  try{report=JSON.parse(await fs.readFile(path.join(root,'drafts',file),'utf8'))}
  catch{errors.push(`${file}: missing or unreadable updater report`);continue}
  if(report.status==='ready-to-publish')accepted+=(report.changes||[]).filter(c=>c.status==='accepted').length;
  const technical=report.technicalFailure||report.aiDeferred||['failed','source-unavailable','source-fetch-failed','discovery-incomplete','ai-deferred'].includes(report.status);
  if(technical)errors.push(`${file}: ${report.aiDeferred||report.message||report.status}`);
 }
 const state=JSON.parse(await fs.readFile(path.join(root,'data/automation-state.json'),'utf8'));
 const last=Date.parse(state.lastRun);
 if(!Number.isFinite(last)||now.getTime()-last>7*86400000)warnings.push('No verified content has been published for at least 7 days. Inspect the discovery and held-story reports.');
 return {errors,warnings,accepted};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const result=await checkUpdaterHealth();
 for(const message of result.warnings)console.log('::warning::'+message.replace(/[\r\n]/g,' '));
 for(const message of result.errors)console.log((result.accepted?'::warning::':'::error::')+message.replace(/[\r\n]/g,' '));
 if(result.errors.length&&!result.accepted)process.exitCode=1;
}
